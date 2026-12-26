/* ============================================================
   script.js — CrafterTools · Remove PDF Pages
   Uses PDF.js (page count + thumbnail/preview rendering) and
   pdf-lib (removing pages). Everything runs in the browser.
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
const fileRemovedEl    = document.getElementById('fileRemoved');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

const selectAllBtn     = document.getElementById('selectAllBtn');
const deselectAllBtn   = document.getElementById('deselectAllBtn');
const undoBtn          = document.getElementById('undoBtn');
const restoreAllBtn    = document.getElementById('restoreAllBtn');

const selectionCount   = document.getElementById('selectionCount');
const rangeBtn         = document.getElementById('rangeBtn');
const rangePanel       = document.getElementById('rangePanel');
const rangeFrom        = document.getElementById('rangeFrom');
const rangeTo          = document.getElementById('rangeTo');
const rangeApplyBtn    = document.getElementById('rangeApplyBtn');
const rangeCancelBtn   = document.getElementById('rangeCancelBtn');
const pageGrid         = document.getElementById('pageGrid');

const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveRemoving     = document.getElementById('liveRemoving');
const liveRemaining    = document.getElementById('liveRemaining');
const saveBtn          = document.getElementById('saveBtn');

const removeOverlay    = document.getElementById('removeOverlay');
const removeParticles  = document.getElementById('removeParticles');
const removePagesRow   = document.getElementById('removePagesRow');
const removeCounterNum = document.getElementById('removeCounterNum');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const removeStatus     = document.getElementById('removeStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultOriginal   = document.getElementById('resultOriginal');
const resultRemoved    = document.getElementById('resultRemoved');
const resultRemaining  = document.getElementById('resultRemaining');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewUpdatedBtn = document.getElementById('previewUpdatedBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const removeMoreBtn    = document.getElementById('removeMoreBtn');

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
let markedPages = new Set(); // 1-based page numbers marked for removal
let removedHistory = [];     // Stack of removed page numbers for undo
let outputBlob = null;       // The generated updated PDF blob
let outputFile = null;       // { name, size, pages, pdfDoc, removedCount }
let isRemoving = false;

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

function remainingCount() {
  return pdfPageCount - markedPages.size;
}

// ---------- Live preview ----------
function updateLivePreview() {
  liveTotal.textContent = pdfPageCount;
  liveRemoving.textContent = markedPages.size;
  liveRemaining.textContent = remainingCount();
  fileRemovedEl.textContent = markedPages.size + ' removed';

  saveBtn.disabled = !pdfFile || markedPages.size === 0 || remainingCount() === 0;

  // Update undo / restore buttons
  undoBtn.disabled = removedHistory.length === 0;
  restoreAllBtn.disabled = markedPages.size === 0;

  // Selection count badge
  selectionCount.textContent = markedPages.size + ' marked';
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
        <canvas></canvas>
        <div class="page-card-overlay">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </div>
      </div>
      <span class="page-card-checkbox" data-action="toggle" data-page="${i}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </span>
      <button class="page-card-trash" data-action="toggle" data-page="${i}" title="Remove page" type="button">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
          <line x1="10" y1="11" x2="10" y2="17"/>
          <line x1="14" y1="11" x2="14" y2="17"/>
        </svg>
      </button>
    `;

    pageGrid.appendChild(card);

    // Render thumbnail into the canvas
    try {
      const page = await pdfDoc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const scale = Math.min(160 / vp.width, 210 / vp.height);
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

  applyMarkStates();
  updateLivePreview();
}

// Apply visual state to each card
function applyMarkStates() {
  const cards = pageGrid.querySelectorAll('.page-card');
  cards.forEach(card => {
    const p = parseInt(card.dataset.page, 10);
    card.classList.toggle('marked', markedPages.has(p));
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
  markedPages = new Set();
  removedHistory = [];
  outputBlob = null;
  outputFile = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';
  fileRemovedEl.textContent = '0 removed';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Range input limits
    rangeFrom.min = 1;
    rangeFrom.max = pdfPageCount;
    rangeTo.min = 1;
    rangeTo.max = pdfPageCount;
    rangeFrom.value = 1;
    rangeTo.value = pdfPageCount;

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
  markedPages = new Set();
  removedHistory = [];
  outputBlob = null;
  outputFile = null;
  isRemoving = false;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  removeOverlay.classList.add('hidden');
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

// ---------- Per-page actions (event delegation) ----------
function togglePageMark(pageNum) {
  if (pageNum < 1 || pageNum > pdfPageCount) return;
  if (markedPages.has(pageNum)) {
    markedPages.delete(pageNum);
    // Also remove from history if present
    removedHistory = removedHistory.filter(p => p !== pageNum);
  } else {
    // Don't allow marking all pages
    if (markedPages.size + 1 >= pdfPageCount) {
      alert('You cannot remove all pages. At least one page must remain.');
      return;
    }
    markedPages.add(pageNum);
    removedHistory.push(pageNum);
  }
  applyMarkStates();
  updateLivePreview();
}

pageGrid.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (btn) {
    const pageNum = parseInt(btn.dataset.page, 10);
    togglePageMark(pageNum);
    return;
  }
  // Clicking the thumbnail area also toggles
  const thumb = e.target.closest('.page-card-thumb');
  if (thumb) {
    const card = thumb.closest('.page-card');
    if (card) {
      const pageNum = parseInt(card.dataset.page, 10);
      togglePageMark(pageNum);
    }
  }
});

// ---------- Select all / deselect all ----------
selectAllBtn.addEventListener('click', () => {
  if (pdfPageCount <= 1) return;
  markedPages = new Set();
  removedHistory = [];
  for (let i = 1; i <= pdfPageCount - 1; i++) {
    markedPages.add(i);
    removedHistory.push(i);
  }
  applyMarkStates();
  updateLivePreview();
});

deselectAllBtn.addEventListener('click', () => {
  markedPages = new Set();
  removedHistory = [];
  applyMarkStates();
  updateLivePreview();
});

// ---------- Undo last ----------
undoBtn.addEventListener('click', () => {
  if (removedHistory.length === 0) return;
  const last = removedHistory.pop();
  markedPages.delete(last);
  applyMarkStates();
  updateLivePreview();
});

// ---------- Restore all ----------
restoreAllBtn.addEventListener('click', () => {
  markedPages = new Set();
  removedHistory = [];
  applyMarkStates();
  updateLivePreview();
});

// ---------- Range selection ----------
rangeBtn.addEventListener('click', () => {
  rangePanel.classList.toggle('hidden');
});

rangeCancelBtn.addEventListener('click', () => {
  rangePanel.classList.add('hidden');
});

rangeApplyBtn.addEventListener('click', () => {
  let from = parseInt(rangeFrom.value, 10) || 1;
  let to = parseInt(rangeTo.value, 10) || 1;
  from = Math.max(1, Math.min(pdfPageCount, from));
  to = Math.max(1, Math.min(pdfPageCount, to));
  if (from > to) [from, to] = [to, from];

  // Mark the range, but keep at least 1 page remaining
  for (let i = from; i <= to; i++) {
    if (!markedPages.has(i)) {
      if (markedPages.size + 1 >= pdfPageCount) break;
      markedPages.add(i);
      removedHistory.push(i);
    }
  }
  rangePanel.classList.add('hidden');
  applyMarkStates();
  updateLivePreview();
});

// ============================================================
// REMOVE ANIMATION + PIPELINE
// ============================================================

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnRemoveParticle() {
  const p = document.createElement('div');
  p.className = 'remove-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 120;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#EF4444', '#DC2626', '#F87171', '#FCA5A5'][Math.floor(Math.random() * 4)];
  removeParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

// Build the row of dissolving cards (one per removed page, capped at 8)
function buildDissolvingCards() {
  removePagesRow.innerHTML = '';
  const removedList = Array.from(markedPages).sort((a, b) => a - b);
  const list = removedList.length > 0 ? removedList.slice(0, 8) : [1];

  list.forEach((pageNum, i) => {
    const card = document.createElement('div');
    card.className = 'remove-flying-card';
    card.style.animationDelay = (i * 0.08) + 's';
    removePagesRow.appendChild(card);
  });
}

// ---------- Remove pipeline ----------
async function runRemove() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument } = window.PDFLib;

  const removedList = Array.from(markedPages).sort((a, b) => a - b);
  const removedCount = removedList.length;

  // Build dissolving cards UI
  buildDissolvingCards();

  removeStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Custom output name
  const customName = outputNameInput.value.trim();
  const baseName = customName
    ? customName.replace(/\.pdf$/i, '')
    : 'Updated_PDF';

  // Remove pages from highest index to lowest (so indices stay valid)
  removeStatus.textContent = 'Removing pages…';
  const sortedIndices = removedList.slice().sort((a, b) => b - a); // descending

  for (let i = 0; i < sortedIndices.length; i++) {
    const pageNum = sortedIndices[i];
    try {
      pdfDocLib.removePage(pageNum - 1); // 0-based index
    } catch (err) {
      console.warn('Failed to remove page', pageNum, err);
    }

    // Update counter & progress
    removeCounterNum.textContent = i + 1;
    removeCounterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { removeCounterNum.style.transform = 'scale(1)'; }, 150);

    const progress = ((i + 1) / sortedIndices.length) * 100;
    setProgress(progress);

    for (let k = 0; k < 3; k++) setTimeout(spawnRemoveParticle, k * 60);

    await new Promise(r => setTimeout(r, 160));
  }

  removeStatus.textContent = 'Saving PDF…';
  const outBytes = await pdfDocLib.save();
  outputBlob = new Blob([outBytes], { type: 'application/pdf' });

  // Load into PDF.js for preview
  let previewDocLib = null;
  try {
    const ab = outBytes.buffer.slice(outBytes.byteOffset, outBytes.byteOffset + outBytes.byteLength);
    previewDocLib = await pdfjsLib.getDocument({ data: ab }).promise;
  } catch (e) { console.warn('Preview doc load failed:', e); }

  outputFile = {
    name: baseName + '.pdf',
    size: outputBlob.size,
    originalPages: pdfPageCount,
    removedCount: removedCount,
    remainingPages: pdfDocLib.getPageCount(),
    pdfDoc: previewDocLib
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isRemoving) return;
  if (markedPages.size === 0) {
    alert('Select at least one page to remove.');
    return;
  }
  if (remainingCount() === 0) {
    alert('You cannot remove all pages. At least one page must remain.');
    return;
  }

  isRemoving = true;
  saveBtn.disabled = true;

  // Show overlay
  removeOverlay.classList.remove('hidden');
  setProgress(0);
  removeCounterNum.textContent = '0';
  removeStatus.textContent = 'Preparing pages…';

  await new Promise(r => setTimeout(r, 150));

  try {
    await runRemove();
  } catch (err) {
    console.error('Remove failed:', err);
    removeOverlay.classList.add('hidden');
    saveBtn.disabled = false;
    isRemoving = false;
    alert('Remove failed: ' + err.message);
    return;
  }

  // Hide overlay
  removeOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Confetti
  launchConfetti();

  // Populate result panel
  resultOriginal.textContent = outputFile.originalPages;
  resultRemoved.textContent = outputFile.removedCount;
  resultRemaining.textContent = outputFile.remainingPages;
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  // Preview button enabled if we have a preview doc
  previewUpdatedBtn.disabled = !outputFile.pdfDoc;
  previewUpdatedBtn.style.opacity = outputFile.pdfDoc ? '1' : '0.5';

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  saveBtn.disabled = false;
  isRemoving = false;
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

// ---------- Preview updated PDF ----------
previewUpdatedBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name);
});

// ---------- Remove more ----------
removeMoreBtn.addEventListener('click', () => {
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