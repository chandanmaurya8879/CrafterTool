/* ============================================================
   script.js — CrafterTools · Split PDF
   Uses PDF.js (page count + thumbnail/preview rendering) and
   pdf-lib (splitting). Everything runs in the browser.
   ============================================================ */

// ---------- Configure PDF.js worker ----------
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ---------- DOM refs ----------
const uploadArea       = document.getElementById('uploadArea');
const browseBtn        = document.getElementById('browseBtn');
const fileInput        = document.getElementById('fileInput');
const workspace        = document.getElementById('workspace');
const removeFileBtn    = document.getElementById('removeFile');
const fileNameEl       = document.getElementById('fileName');
const fileSizeEl       = document.getElementById('fileSize');
const filePagesEl      = document.getElementById('filePages');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

const selectionCount   = document.getElementById('selectionCount');
const selectAllBtn     = document.getElementById('selectAllBtn');
const clearAllBtn      = document.getElementById('clearAllBtn');
const modeTabs         = document.getElementById('modeTabs');
const pageGrid         = document.getElementById('pageGrid');
const rangeInputs      = document.getElementById('rangeInputs');
const fromPageInput    = document.getElementById('fromPage');
const toPageInput      = document.getElementById('toPage');
const everyInfo        = document.getElementById('everyInfo');

const outputNameInput  = document.getElementById('outputName');
const keepQualityToggle = document.getElementById('keepQuality');
const mergeSelectedToggle = document.getElementById('mergeSelected');
const livePages        = document.getElementById('livePages');
const liveOutput       = document.getElementById('liveOutput');
const liveEstimate     = document.getElementById('liveEstimate');
const splitBtn         = document.getElementById('splitBtn');

const splitOverlay     = document.getElementById('splitOverlay');
const splitParticles   = document.getElementById('splitParticles');
const splitTargetInner = document.getElementById('splitTargetInner');
const splitCounterNum  = document.getElementById('splitCounterNum');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const splitStatus      = document.getElementById('splitStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultExtracted  = document.getElementById('resultExtracted');
const resultTotal      = document.getElementById('resultTotal');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewSplitBtn  = document.getElementById('previewSplitBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const splitAnotherBtn  = document.getElementById('splitAnotherBtn');

const previewModal     = document.getElementById('previewModal');
const previewModalTitle = document.getElementById('previewModalTitle');
const previewCanvas    = document.getElementById('previewCanvas');
const previewModalBody = document.getElementById('previewModalBody');
const zoomLevel        = document.getElementById('zoomLevel');
const zoomInBtn        = document.getElementById('zoomInBtn');
const zoomOutBtn       = document.getElementById('zoomOutBtn');
const fullscreenBtn    = document.getElementById('fullscreenBtn');
const closePreviewBtn  = document.getElementById('closePreviewBtn');
const prevPageBtn      = document.getElementById('prevPageBtn');
const nextPageBtn      = document.getElementById('nextPageBtn');
const currentPageNum   = document.getElementById('currentPageNum');
const totalPageNum     = document.getElementById('totalPageNum');

const navLinks         = document.getElementById('navLinks');
const menuToggle       = document.getElementById('menuToggle');

// ---------- State ----------
let pdfFile = null;          // The selected File object
let pdfDoc = null;           // The PDF.js document
let pdfPageCount = 0;
let selectedPages = new Set();  // 1-based page numbers
let splitMode = 'individual';   // 'individual' | 'range' | 'every'
let outputBlob = null;          // The generated split PDF blob
let outputFile = null;          // { name, size, pages, pdfDoc }
let isSplitting = false;

// Preview state
let previewDoc = null;
let previewPage = 1;
let previewZoom = 1;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// ---------- Helpers ----------
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Get the current effective list of pages to extract
function getEffectivePages() {
  if (splitMode === 'range') {
    const from = parseInt(fromPageInput.value, 10) || 1;
    const to = parseInt(toPageInput.value, 10) || 1;
    const start = Math.max(1, Math.min(from, to));
    const end = Math.min(pdfPageCount, Math.max(from, to));
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }
  if (splitMode === 'every') {
    return Array.from({ length: pdfPageCount }, (_, i) => i + 1);
  }
  // individual
  return Array.from(selectedPages).sort((a, b) => a - b);
}

// ---------- Live preview ----------
function updateLivePreview() {
  const pages = getEffectivePages();

  livePages.textContent = pages.length;
  selectionCount.textContent = pages.length;

  // Output description
  if (splitMode === 'every') {
    liveOutput.textContent = `${pdfPageCount} files (ZIP)`;
  } else if (mergeSelectedToggle.checked) {
    liveOutput.textContent = '1 PDF';
  } else {
    liveOutput.textContent = `${pages.length} files (ZIP)`;
  }

  // Estimate size
  if (pages.length === 0 || !pdfFile) {
    liveEstimate.textContent = '—';
  } else {
    const avgPageSize = pdfFile.size / Math.max(1, pdfPageCount);
    let total = Math.round(avgPageSize * pages.length);
    if (splitMode !== 'every' && mergeSelectedToggle.checked) total = Math.round(total * 1.02);
    liveEstimate.textContent = '≈ ' + formatBytes(total);
  }

  splitBtn.disabled = !pdfFile || pages.length === 0;
}

// ---------- Page thumbnails ----------
async function renderPageThumbnails() {
  pageGrid.innerHTML = '';
  if (!pdfDoc) return;

  for (let i = 1; i <= pdfPageCount; i++) {
    const card = document.createElement('div');
    card.className = 'page-card';
    card.dataset.page = i;

    card.innerHTML = `
      <div class="page-card-thumb">
        <span class="page-card-num">${i}</span>
        <span class="page-card-check">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </span>
        <canvas></canvas>
      </div>
    `;

    pageGrid.appendChild(card);

    // Render thumbnail into the canvas
    try {
      const page = await pdfDoc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const scale = Math.min(140 / vp.width, 180 / vp.height);
      const viewport = page.getViewport({ scale });

      const canvas = card.querySelector('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
    } catch (e) {
      console.warn('Thumbnail render failed for page', i, e);
    }
  }

  applySelectionToGrid();
}

function applySelectionToGrid() {
  const cards = pageGrid.querySelectorAll('.page-card');
  cards.forEach(card => {
    const p = parseInt(card.dataset.page, 10);
    if (splitMode === 'individual') {
      card.classList.toggle('selected', selectedPages.has(p));
    } else if (splitMode === 'range') {
      const pages = getEffectivePages();
      card.classList.toggle('selected', pages.includes(p));
    } else if (splitMode === 'every') {
      card.classList.add('selected');
    }
  });
}

// ---------- File handling ----------
async function handleFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    alert('Please select a valid PDF file.');
    return;
  }

  if (pdfDoc) {
    try { await pdfDoc.destroy(); } catch (e) {}
    pdfDoc = null;
  }

  pdfFile = file;
  pdfPageCount = 0;
  selectedPages = new Set();
  outputBlob = null;
  outputFile = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Range input limits
    fromPageInput.min = 1;
    fromPageInput.max = pdfPageCount;
    toPageInput.min = 1;
    toPageInput.max = pdfPageCount;
    fromPageInput.value = 1;
    toPageInput.value = pdfPageCount;

    // Render thumbnail of page 1
    await renderThumbnail();

    // Render page grid
    await renderPageThumbnails();

    updateLivePreview();
    workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error('Failed to parse PDF:', err);
    alert('Could not read that PDF. It may be corrupted or password-protected.');
    resetUI();
  }
}

async function renderThumbnail() {
  if (!pdfDoc) return;
  try {
    const page = await pdfDoc.getPage(1);
    const vp = page.getViewport({ scale: 1 });
    const scale = Math.min(200 / vp.width, 280 / vp.height);
    const viewport = page.getViewport({ scale });

    pdfThumbCanvas.width = Math.floor(viewport.width);
    pdfThumbCanvas.height = Math.floor(viewport.height);
    const ctx = pdfThumbCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pdfThumbCanvas.width, pdfThumbCanvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
  } catch (err) {
    console.warn('Thumbnail render failed:', err);
  }
}

function resetUI() {
  pdfFile = null;
  if (pdfDoc) { try { pdfDoc.destroy(); } catch (e) {} }
  pdfDoc = null;
  pdfPageCount = 0;
  selectedPages = new Set();
  outputBlob = null;
  outputFile = null;
  isSplitting = false;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  splitOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pdfThumbCanvas.width = 0;
  pdfThumbCanvas.height = 0;
  pageGrid.innerHTML = '';

  updateLivePreview();
}

// ---------- File input & browse ----------
browseBtn.addEventListener('click', e => {
  e.stopPropagation();
  fileInput.click();
});

fileInput.addEventListener('change', e => {
  if (e.target.files.length) {
    handleFile(e.target.files[0]);
    fileInput.value = '';
  }
});

uploadArea.addEventListener('click', e => {
  if (e.target === browseBtn) return;
  fileInput.click();
});

removeFileBtn.addEventListener('click', e => {
  e.stopPropagation();
  resetUI();
});

// ---------- Drag & drop ----------
['dragenter', 'dragover'].forEach(evt =>
  uploadArea.addEventListener(evt, e => {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.add('drag-over');
  })
);

['dragleave', 'drop'].forEach(evt =>
  uploadArea.addEventListener(evt, e => {
    e.preventDefault();
    e.stopPropagation();
    uploadArea.classList.remove('drag-over');
  })
);

uploadArea.addEventListener('drop', e => {
  const files = e.dataTransfer.files;
  if (files.length) handleFile(files[0]);
});

// ---------- Mode tabs ----------
modeTabs.addEventListener('click', e => {
  const tab = e.target.closest('.mode-tab');
  if (!tab) return;
  const mode = tab.dataset.mode;
  splitMode = mode;

  modeTabs.querySelectorAll('.mode-tab').forEach(t => t.classList.toggle('active', t === tab));

  // Show/hide panels
  if (mode === 'range') {
    rangeInputs.classList.remove('hidden');
    everyInfo.classList.add('hidden');
    pageGrid.classList.add('hidden');
  } else if (mode === 'every') {
    rangeInputs.classList.add('hidden');
    everyInfo.classList.remove('hidden');
    pageGrid.classList.add('hidden');
  } else {
    rangeInputs.classList.add('hidden');
    everyInfo.classList.add('hidden');
    pageGrid.classList.remove('hidden');
  }

  updateLivePreview();
});

// ---------- Page selection (individual mode) ----------
pageGrid.addEventListener('click', e => {
  const card = e.target.closest('.page-card');
  if (!card || splitMode !== 'individual') return;
  const pageNum = parseInt(card.dataset.page, 10);
  if (selectedPages.has(pageNum)) {
    selectedPages.delete(pageNum);
    card.classList.remove('selected');
  } else {
    selectedPages.add(pageNum);
    card.classList.add('selected');
  }
  updateLivePreview();
});

// ---------- Quick actions ----------
selectAllBtn.addEventListener('click', () => {
  if (splitMode === 'individual') {
    selectedPages = new Set();
    for (let i = 1; i <= pdfPageCount; i++) selectedPages.add(i);
  } else if (splitMode === 'range') {
    fromPageInput.value = 1;
    toPageInput.value = pdfPageCount;
  }
  applySelectionToGrid();
  updateLivePreview();
});

clearAllBtn.addEventListener('click', () => {
  if (splitMode === 'individual') {
    selectedPages = new Set();
  } else if (splitMode === 'range') {
    fromPageInput.value = 1;
    toPageInput.value = 1;
  }
  applySelectionToGrid();
  updateLivePreview();
});

// ---------- Range inputs ----------
function onRangeInputChange() {
  let from = parseInt(fromPageInput.value, 10) || 1;
  let to = parseInt(toPageInput.value, 10) || 1;
  from = Math.max(1, Math.min(pdfPageCount, from));
  to = Math.max(1, Math.min(pdfPageCount, to));
  if (from > to) {
    // Swap so the range is always valid
    [from, to] = [to, from];
    fromPageInput.value = from;
    toPageInput.value = to;
  }
  applySelectionToGrid();
  updateLivePreview();
}

fromPageInput.addEventListener('input', onRangeInputChange);
toPageInput.addEventListener('input', onRangeInputChange);

// ---------- Toggle listeners ----------
mergeSelectedToggle.addEventListener('change', updateLivePreview);

// ============================================================
// SPLIT ANIMATION + PIPELINE
// ============================================================

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnSplitParticle() {
  const p = document.createElement('div');
  p.className = 'split-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 120;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  splitParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

// ---------- Split pipeline ----------
async function runSplit() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument } = window.PDFLib;

  const pagesToExtract = getEffectivePages();
  if (pagesToExtract.length === 0) {
    throw new Error('No pages selected.');
  }

  // Load source PDF with pdf-lib
  const bytes = await pdfFile.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Custom output name (without .pdf)
  const customName = outputNameInput.value.trim();
  const baseName = customName
    ? customName.replace(/\.pdf$/i, '')
    : 'Split_PDF';

  // --- Mode: EVERY PAGE -> one PDF per page, zipped ---
  if (splitMode === 'every') {
    // We need JSZip for this mode. Fall back to merging if unavailable.
    if (typeof JSZip === 'undefined') {
      // Fallback: just save all pages in one PDF
      const outDoc = await PDFDocument.create();
      const indices = srcDoc.getPageIndices();
      const copied = await outDoc.copyPages(srcDoc, indices);
      copied.forEach(page => outDoc.addPage(page));
      const outBytes = await outDoc.save();
      outputBlob = new Blob([outBytes], { type: 'application/pdf' });
      outputFile = {
        name: baseName + '.pdf',
        size: outputBlob.size,
        pages: indices.length,
        pdfDoc: null,
        isZip: false
      };
      return;
    }

    // Use JSZip to bundle individual PDFs
    const zip = new JSZip();

    for (let i = 0; i < pdfPageCount; i++) {
      splitStatus.textContent = `Splitting page ${i + 1} of ${pdfPageCount}…`;
      const pageNum = i + 1;

      // Flash the target
      splitTargetInner.classList.add('flash');
      setTimeout(() => splitTargetInner.classList.remove('flash'), 180);

      // Build a single-page PDF
      const singleDoc = await PDFDocument.create();
      const [copiedPage] = await singleDoc.copyPages(srcDoc, [i]);
      singleDoc.addPage(copiedPage);
      const singleBytes = await singleDoc.save();
      const singleBlob = new Blob([singleBytes], { type: 'application/pdf' });

      // Add to ZIP
      const filename = `${baseName}_page_${String(pageNum).padStart(3, '0')}.pdf`;
      zip.file(filename, singleBlob);

      // Update counter & progress
      splitCounterNum.textContent = pageNum;
      splitCounterNum.style.transform = 'scale(1.3)';
      setTimeout(() => { splitCounterNum.style.transform = 'scale(1)'; }, 150);

      const progress = ((i + 1) / pdfPageCount) * 100;
      setProgress(progress);

      for (let k = 0; k < 3; k++) setTimeout(spawnSplitParticle, k * 60);

      await new Promise(r => setTimeout(r, 180));
    }

    splitStatus.textContent = 'Packing ZIP…';
    const zipBlob = await zip.generateAsync({ type: 'blob' });

    outputBlob = zipBlob;
    outputFile = {
      name: baseName + '.zip',
      size: zipBlob.size,
      pages: pdfPageCount,
      pdfDoc: null,
      isZip: true
    };
    return;
  }

  // --- Mode: INDIVIDUAL or RANGE ---
  // Decide whether to merge selected pages into one PDF, or output separate files

  if (mergeSelectedToggle.checked) {
    // Merge selected pages into ONE new PDF
    const outDoc = await PDFDocument.create();
    const indices = pagesToExtract.map(p => p - 1); // 0-based

    // Animate per page for a nice feel
    for (let i = 0; i < indices.length; i++) {
      splitStatus.textContent = `Copying page ${pagesToExtract[i]}…`;

      splitTargetInner.classList.add('flash');
      setTimeout(() => splitTargetInner.classList.remove('flash'), 180);

      const [copiedPage] = await outDoc.copyPages(srcDoc, [indices[i]]);
      outDoc.addPage(copiedPage);

      splitCounterNum.textContent = i + 1;
      splitCounterNum.style.transform = 'scale(1.3)';
      setTimeout(() => { splitCounterNum.style.transform = 'scale(1)'; }, 150);

      const progress = ((i + 1) / indices.length) * 100;
      setProgress(progress);

      for (let k = 0; k < 3; k++) setTimeout(spawnSplitParticle, k * 60);

      await new Promise(r => setTimeout(r, 140));
    }

    const outBytes = await outDoc.save();
    outputBlob = new Blob([outBytes], { type: 'application/pdf' });

    // Load into PDF.js for preview
    let mergedDoc = null;
    try {
      const ab = outBytes.buffer.slice(outBytes.byteOffset, outBytes.byteOffset + outBytes.byteLength);
      mergedDoc = await pdfjsLib.getDocument({ data: ab }).promise;
    } catch (e) { console.warn('Preview doc load failed:', e); }

    outputFile = {
      name: baseName + '.pdf',
      size: outputBlob.size,
      pages: indices.length,
      pdfDoc: mergedDoc,
      isZip: false
    };
    return;
  }

  // Separate files -> ZIP
  if (typeof JSZip === 'undefined') {
    // Fallback: merge everything into one PDF so the user still gets output
    const outDoc = await PDFDocument.create();
    const indices = pagesToExtract.map(p => p - 1);
    const copied = await outDoc.copyPages(srcDoc, indices);
    copied.forEach(p => outDoc.addPage(p));
    const outBytes = await outDoc.save();
    outputBlob = new Blob([outBytes], { type: 'application/pdf' });
    outputFile = {
      name: baseName + '.pdf',
      size: outputBlob.size,
      pages: indices.length,
      pdfDoc: null,
      isZip: false
    };
    return;
  }

  const zip = new JSZip();
  const indices = pagesToExtract.map(p => p - 1);

  for (let i = 0; i < indices.length; i++) {
    const pageNum = pagesToExtract[i];
    splitStatus.textContent = `Splitting page ${pageNum}…`;

    splitTargetInner.classList.add('flash');
    setTimeout(() => splitTargetInner.classList.remove('flash'), 180);

    const singleDoc = await PDFDocument.create();
    const [copiedPage] = await singleDoc.copyPages(srcDoc, [indices[i]]);
    singleDoc.addPage(copiedPage);
    const singleBytes = await singleDoc.save();
    const singleBlob = new Blob([singleBytes], { type: 'application/pdf' });

    const filename = `${baseName}_page_${String(pageNum).padStart(3, '0')}.pdf`;
    zip.file(filename, singleBlob);

    splitCounterNum.textContent = i + 1;
    splitCounterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { splitCounterNum.style.transform = 'scale(1)'; }, 150);

    const progress = ((i + 1) / indices.length) * 100;
    setProgress(progress);

    for (let k = 0; k < 3; k++) setTimeout(spawnSplitParticle, k * 60);

    await new Promise(r => setTimeout(r, 160));
  }

  splitStatus.textContent = 'Packing ZIP…';
  const zipBlob = await zip.generateAsync({ type: 'blob' });

  outputBlob = zipBlob;
  outputFile = {
    name: baseName + '.zip',
    size: zipBlob.size,
    pages: indices.length,
    pdfDoc: null,
    isZip: true
  };
}

// ---------- Split button ----------
splitBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isSplitting) return;
  const pages = getEffectivePages();
  if (pages.length === 0) {
    alert('Please select at least one page.');
    return;
  }

  isSplitting = true;
  splitBtn.disabled = true;

  // Show overlay
  splitOverlay.classList.remove('hidden');
  setProgress(0);
  splitCounterNum.textContent = '0';
  splitStatus.textContent = 'Preparing pages…';

  await new Promise(r => setTimeout(r, 150));

  try {
    await runSplit();
  } catch (err) {
    console.error('Split failed:', err);
    splitOverlay.classList.add('hidden');
    splitBtn.disabled = false;
    isSplitting = false;
    alert('Split failed: ' + err.message);
    return;
  }

  // Hide overlay
  splitOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Confetti
  launchConfetti();

  // Populate result panel
  resultExtracted.textContent = outputFile.pages;
  resultTotal.textContent = pdfPageCount;
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  // Preview button disabled if no preview doc available (ZIP case)
  if (outputFile.isZip || !outputFile.pdfDoc) {
    previewSplitBtn.disabled = true;
    previewSplitBtn.style.opacity = '0.5';
    previewSplitBtn.style.cursor = 'not-allowed';
    previewSplitBtn.title = 'Preview is only available for a single merged PDF';
  } else {
    previewSplitBtn.disabled = false;
    previewSplitBtn.style.opacity = '1';
    previewSplitBtn.style.cursor = 'pointer';
    previewSplitBtn.title = '';
  }

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  splitBtn.disabled = false;
  isSplitting = false;
});

// ---------- Confetti ----------
function launchConfetti() {
  confettiLayer.classList.remove('hidden');
  confettiLayer.innerHTML = '';

  const colors = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0', '#10B981', '#F59E0B'];
  const count = 70;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    const startX = window.innerWidth / 2 + (Math.random() - 0.5) * 200;
    const startY = window.innerHeight / 2 + (Math.random() - 0.5) * 100;
    piece.style.left = startX + 'px';
    piece.style.top = startY + 'px';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.width = (6 + Math.random() * 8) + 'px';
    piece.style.height = (6 + Math.random() * 8) + 'px';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';

    const angle = Math.random() * Math.PI * 2;
    const dist = 150 + Math.random() * 300;
    piece.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    piece.style.setProperty('--dy', (Math.sin(angle) * dist + 200) + 'px');
    piece.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
    piece.style.animationDelay = (Math.random() * 0.3) + 's';

    confettiLayer.appendChild(piece);
  }

  setTimeout(() => {
    confettiLayer.classList.add('hidden');
    confettiLayer.innerHTML = '';
  }, 3200);
}

// ---------- Download ----------
downloadBtn.addEventListener('click', () => {
  if (!outputBlob || !outputFile) return;
  const url = URL.createObjectURL(outputBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = outputFile.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ---------- Preview split PDF ----------
previewSplitBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is only available for a single merged PDF.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name);
});

// ---------- Split another ----------
splitAnotherBtn.addEventListener('click', () => {
  outputBlob = null;
  if (outputFile) {
    try { if (outputFile.pdfDoc) outputFile.pdfDoc.destroy(); } catch (e) {}
    outputFile = null;
  }
  resultPanel.classList.add('hidden');
  uploadArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

// ============================================================
// PREVIEW MODAL
// ============================================================

async function openPreview(pdfDocToPreview, title) {
  if (!pdfDocToPreview) {
    alert('Preview is not available for this file.');
    return;
  }
  previewDoc = pdfDocToPreview;
  previewPage = 1;
  previewZoom = 1;
  previewModalTitle.textContent = title || 'PDF Preview';
  zoomLevel.textContent = '100%';

  previewModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  totalPageNum.textContent = previewDoc.numPages;
  currentPageNum.textContent = '1';

  await renderPreviewPage();
}

async function renderPreviewPage() {
  if (!previewDoc) return;

  try {
    const page = await previewDoc.getPage(previewPage);
    const baseViewport = page.getViewport({ scale: 1 });

    const containerWidth = previewModalBody.clientWidth - 60;
    const fitScale = Math.min(1.5, containerWidth / baseViewport.width);
    const scale = fitScale * previewZoom;

    const viewport = page.getViewport({ scale });
    previewCanvas.width = Math.floor(viewport.width);
    previewCanvas.height = Math.floor(viewport.height);

    const ctx = previewCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    currentPageNum.textContent = previewPage;
    prevPageBtn.disabled = previewPage <= 1;
    nextPageBtn.disabled = previewPage >= previewDoc.numPages;
  } catch (err) {
    console.error('Preview render failed:', err);
  }
}

function closePreview() {
  previewModal.classList.add('hidden');
  document.body.style.overflow = '';
  previewDoc = null;
  previewPage = 1;
  previewZoom = 1;
}

closePreviewBtn.addEventListener('click', closePreview);

previewModal.querySelector('.preview-modal-backdrop').addEventListener('click', closePreview);

prevPageBtn.addEventListener('click', async () => {
  if (!previewDoc || previewPage <= 1) return;
  previewPage--;
  await renderPreviewPage();
});

nextPageBtn.addEventListener('click', async () => {
  if (!previewDoc || previewPage >= previewDoc.numPages) return;
  previewPage++;
  await renderPreviewPage();
});

zoomInBtn.addEventListener('click', async () => {
  previewZoom = Math.min(3, previewZoom + 0.25);
  zoomLevel.textContent = Math.round(previewZoom * 100) + '%';
  await renderPreviewPage();
});

zoomOutBtn.addEventListener('click', async () => {
  previewZoom = Math.max(0.5, previewZoom - 0.25);
  zoomLevel.textContent = Math.round(previewZoom * 100) + '%';
  await renderPreviewPage();
});

fullscreenBtn.addEventListener('click', () => {
  const el = previewModal.querySelector('.preview-modal-content');
  if (!document.fullscreenElement) {
    el.requestFullscreen && el.requestFullscreen().catch(err => {
      console.warn('Fullscreen failed:', err);
    });
  } else {
    document.exitFullscreen && document.exitFullscreen();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !previewModal.classList.contains('hidden')) {
    closePreview();
  }
  if (!previewModal.classList.contains('hidden')) {
    if (e.key === 'ArrowLeft') prevPageBtn.click();
    if (e.key === 'ArrowRight') nextPageBtn.click();
  }
});

// ============================================================
// FAQ ACCORDION
// ============================================================
document.querySelectorAll('.faq-item').forEach(item => {
  const q = item.querySelector('.faq-question');
  q.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(other => {
      if (other !== item) other.classList.remove('open');
    });
    item.classList.toggle('open', !isOpen);
  });
});

// ============================================================
// MOBILE MENU
// ============================================================
menuToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});

document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', () => navLinks.classList.remove('open'));
});

// ============================================================
// SCROLL REVEAL
// ============================================================
const revealObserver = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll('.feature-card, .step-card, .tool-card, .faq-item').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(24px)';
  el.style.transition = 'opacity 0.6s ease, transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)';
  revealObserver.observe(el);
});

// ============================================================
// INIT
// ============================================================
function init() {
  ringFill.style.strokeDasharray = RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = RING_CIRCUMFERENCE;
  updateLivePreview();
}

init();