/* ============================================================
   script.js — CrafterTools · Rotate PDF
   Uses PDF.js (page count + thumbnail/preview rendering) and
   pdf-lib (rotating pages). Everything runs in the browser.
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
const fileRotatedEl    = document.getElementById('fileRotated');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

const rotateSelLeftBtn = document.getElementById('rotateSelLeftBtn');
const rotateSelRightBtn = document.getElementById('rotateSelRightBtn');
const rotateAllLeftBtn = document.getElementById('rotateAllLeftBtn');
const rotateAllRightBtn = document.getElementById('rotateAllRightBtn');
const resetAllBtn      = document.getElementById('resetAllBtn');

const selectionCount   = document.getElementById('selectionCount');
const selectAllBtn     = document.getElementById('selectAllBtn');
const clearSelectionBtn = document.getElementById('clearSelectionBtn');
const pageGrid         = document.getElementById('pageGrid');

const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveRotated      = document.getElementById('liveRotated');
const liveEstimate     = document.getElementById('liveEstimate');
const saveBtn          = document.getElementById('saveBtn');

const rotateOverlay    = document.getElementById('rotateOverlay');
const rotateParticles  = document.getElementById('rotateParticles');
const rotatePagesRow   = document.getElementById('rotatePagesRow');
const rotateCounterNum = document.getElementById('rotateCounterNum');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const rotateStatus     = document.getElementById('rotateStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultTotal      = document.getElementById('resultTotal');
const resultRotated    = document.getElementById('resultRotated');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewRotatedBtn = document.getElementById('previewRotatedBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const rotateAnotherBtn = document.getElementById('rotateAnotherBtn');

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
let pageRotations = [];      // Array of rotation degrees (0, 90, 180, 270) per page
let selectedPages = new Set();  // 1-based page numbers
let outputBlob = null;       // The generated rotated PDF blob
let outputFile = null;       // { name, size, pages, pdfDoc }
let isRotating = false;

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

function normalizeAngle(deg) {
  let d = deg % 360;
  if (d < 0) d += 360;
  return d;
}

function countRotatedPages() {
  return pageRotations.filter(r => r !== 0).length;
}

// ---------- Live preview ----------
function updateLivePreview() {
  liveTotal.textContent = pdfPageCount;
  const rotated = countRotatedPages();
  liveRotated.textContent = rotated;
  fileRotatedEl.textContent = rotated + ' rotated';

  if (!pdfFile) {
    liveEstimate.textContent = '—';
  } else {
    liveEstimate.textContent = '≈ ' + formatBytes(Math.round(pdfFile.size * 1.02));
  }

  saveBtn.disabled = !pdfFile;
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
        <span class="page-card-rotation-badge">0°</span>
        <span class="page-card-checkbox" data-action="toggle-select" data-page="${i}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </span>
        <canvas></canvas>
      </div>
      <div class="page-card-controls">
        <button class="page-ctrl-btn" data-action="rotate-left" data-page="${i}" title="Rotate left 90°" type="button">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 12a9 9 0 1 1 3 6.7"/>
            <polyline points="3 12 3 18 9 18"/>
          </svg>
          ↺
        </button>
        <button class="page-ctrl-btn" data-action="rotate-right" data-page="${i}" title="Rotate right 90°" type="button">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12a9 9 0 1 0-3 6.7"/>
            <polyline points="21 12 21 18 15 18"/>
          </svg>
          ↻
        </button>
        <button class="page-ctrl-btn reset" data-action="reset" data-page="${i}" title="Reset rotation" type="button">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
        </button>
      </div>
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

  applyRotationStates();
  updateSelectionUI();
}

// Apply rotation visual state to each card's canvas and badge
function applyRotationStates() {
  const cards = pageGrid.querySelectorAll('.page-card');
  cards.forEach(card => {
    const p = parseInt(card.dataset.page, 10);
    const rot = pageRotations[p - 1] || 0;
    const canvas = card.querySelector('canvas');
    if (canvas) {
      canvas.style.transform = `rotate(${rot}deg)`;
    }
    const badge = card.querySelector('.page-card-rotation-badge');
    if (badge) {
      badge.textContent = rot + '°';
    }
    card.classList.toggle('rotated', rot !== 0);
  });
}

// ---------- Selection UI ----------
function updateSelectionUI() {
  selectionCount.textContent = selectedPages.size + ' selected';
  const cards = pageGrid.querySelectorAll('.page-card');
  cards.forEach(card => {
    const p = parseInt(card.dataset.page, 10);
    card.classList.toggle('selected', selectedPages.has(p));
  });
  updateLivePreview();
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
  pageRotations = [];
  selectedPages = new Set();
  outputBlob = null;
  outputFile = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';
  fileRotatedEl.textContent = '0 rotated';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Initialize rotations array
    pageRotations = new Array(pdfPageCount).fill(0);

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
  pageRotations = [];
  selectedPages = new Set();
  outputBlob = null;
  outputFile = null;
  isRotating = false;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  rotateOverlay.classList.add('hidden');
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
pageGrid.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const pageNum = parseInt(btn.dataset.page, 10);
  if (!pageNum || pageNum < 1 || pageNum > pdfPageCount) return;

  if (action === 'toggle-select') {
    if (selectedPages.has(pageNum)) selectedPages.delete(pageNum);
    else selectedPages.add(pageNum);
    updateSelectionUI();
  } else if (action === 'rotate-left') {
    pageRotations[pageNum - 1] = normalizeAngle(pageRotations[pageNum - 1] - 90);
    applyRotationStates();
    updateLivePreview();
  } else if (action === 'rotate-right') {
    pageRotations[pageNum - 1] = normalizeAngle(pageRotations[pageNum - 1] + 90);
    applyRotationStates();
    updateLivePreview();
  } else if (action === 'reset') {
    pageRotations[pageNum - 1] = 0;
    applyRotationStates();
    updateLivePreview();
  }
});

// ---------- Bulk actions ----------
function rotateSelected(delta) {
  if (selectedPages.size === 0) {
    alert('Select pages first using the checkboxes.');
    return;
  }
  selectedPages.forEach(p => {
    pageRotations[p - 1] = normalizeAngle(pageRotations[p - 1] + delta);
  });
  applyRotationStates();
  updateLivePreview();
}

rotateSelLeftBtn.addEventListener('click', () => rotateSelected(-90));
rotateSelRightBtn.addEventListener('click', () => rotateSelected(90));

rotateAllLeftBtn.addEventListener('click', () => {
  for (let i = 0; i < pdfPageCount; i++) {
    pageRotations[i] = normalizeAngle(pageRotations[i] - 90);
  }
  applyRotationStates();
  updateLivePreview();
});

rotateAllRightBtn.addEventListener('click', () => {
  for (let i = 0; i < pdfPageCount; i++) {
    pageRotations[i] = normalizeAngle(pageRotations[i] + 90);
  }
  applyRotationStates();
  updateLivePreview();
});

resetAllBtn.addEventListener('click', () => {
  pageRotations = new Array(pdfPageCount).fill(0);
  applyRotationStates();
  updateLivePreview();
});

// ---------- Select all / clear ----------
selectAllBtn.addEventListener('click', () => {
  selectedPages = new Set();
  for (let i = 1; i <= pdfPageCount; i++) selectedPages.add(i);
  updateSelectionUI();
});

clearSelectionBtn.addEventListener('click', () => {
  selectedPages = new Set();
  updateSelectionUI();
});

// ============================================================
// ROTATE ANIMATION + PIPELINE
// ============================================================

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnRotateParticle() {
  const p = document.createElement('div');
  p.className = 'rotate-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 120;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  rotateParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

// Build the row of flying cards (one per rotated page, or a few for visual interest)
function buildFlyingCards() {
  rotatePagesRow.innerHTML = '';
  // Show a card for each rotated page, capped at 8 for visual clarity
  const rotatedIndices = [];
  for (let i = 0; i < pdfPageCount; i++) {
    if (pageRotations[i] !== 0) rotatedIndices.push(i);
  }
  const list = rotatedIndices.length > 0 ? rotatedIndices.slice(0, 8) : [0];

  list.forEach((pageIdx, i) => {
    const rot = pageRotations[pageIdx] || 0;
    const card = document.createElement('div');
    card.className = 'rotate-flying-card';
    card.style.animationDelay = (i * 0.08) + 's';
    // Add spin direction based on rotation
    if (rot === 90 || rot === 180 || rot === 270) {
      card.classList.add('spin-right');
    }
    rotatePagesRow.appendChild(card);
  });
}

// ---------- Rotate pipeline ----------
async function runRotate() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument, degrees } = window.PDFLib;

  const rotatedCount = countRotatedPages();

  // Build flying cards UI
  buildFlyingCards();

  rotateStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = pdfDocLib.getPages();

  // Custom output name
  const customName = outputNameInput.value.trim();
  const baseName = customName
    ? customName.replace(/\.pdf$/i, '')
    : 'Rotated_PDF';

  // Rotate each page according to pageRotations array
  // pdf-lib rotations are cumulative and applied on top of existing rotation,
  // so we need to set the absolute rotation.
  rotateStatus.textContent = 'Applying rotations…';

  for (let i = 0; i < pages.length; i++) {
    const targetRotation = pageRotations[i] || 0;
    if (targetRotation !== 0) {
      pages[i].setRotation(degrees(targetRotation));
    } else {
      // Explicitly reset to 0 if user reset a previously rotated page
      pages[i].setRotation(degrees(0));
    }

    // Update counter & progress
    rotateCounterNum.textContent = i + 1;
    rotateCounterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { rotateCounterNum.style.transform = 'scale(1)'; }, 150);

    const progress = ((i + 1) / pages.length) * 100;
    setProgress(progress);

    if (i % 3 === 0) spawnRotateParticle();

    await new Promise(r => setTimeout(r, 60));
  }

  rotateStatus.textContent = 'Saving PDF…';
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
    pages: pages.length,
    rotatedCount: rotatedCount,
    pdfDoc: previewDocLib
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isRotating) return;

  isRotating = true;
  saveBtn.disabled = true;

  // Show overlay
  rotateOverlay.classList.remove('hidden');
  setProgress(0);
  rotateCounterNum.textContent = '0';
  rotateStatus.textContent = 'Preparing pages…';

  await new Promise(r => setTimeout(r, 150));

  try {
    await runRotate();
  } catch (err) {
    console.error('Rotate failed:', err);
    rotateOverlay.classList.add('hidden');
    saveBtn.disabled = false;
    isRotating = false;
    alert('Save failed: ' + err.message);
    return;
  }

  // Hide overlay
  rotateOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Confetti
  launchConfetti();

  // Populate result panel
  resultTotal.textContent = outputFile.pages;
  resultRotated.textContent = outputFile.rotatedCount;
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  // Preview button always enabled since we always produce a single PDF
  previewRotatedBtn.disabled = !outputFile.pdfDoc;
  previewRotatedBtn.style.opacity = outputFile.pdfDoc ? '1' : '0.5';

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  saveBtn.disabled = false;
  isRotating = false;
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

// ---------- Preview rotated PDF ----------
previewRotatedBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name);
});

// ---------- Rotate another ----------
rotateAnotherBtn.addEventListener('click', () => {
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