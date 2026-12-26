/* ============================================================
   script.js — CrafterTools · Rearrange PDF Pages
   Uses PDF.js (page count + thumbnail/preview rendering) and
   pdf-lib (reordering pages). Everything runs in the browser.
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
const fileOrderEl      = document.getElementById('fileOrder');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

const selectAllBtn     = document.getElementById('selectAllBtn');
const deselectAllBtn   = document.getElementById('deselectAllBtn');
const moveStartBtn     = document.getElementById('moveStartBtn');
const moveEndBtn       = document.getElementById('moveEndBtn');
const resetOrderBtn    = document.getElementById('resetOrderBtn');

const selectionCount   = document.getElementById('selectionCount');
const applyOrderBtn    = document.getElementById('applyOrderBtn');
const pageGrid         = document.getElementById('pageGrid');

const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveChanges      = document.getElementById('liveChanges');
const liveEstimate     = document.getElementById('liveEstimate');
const saveBtn          = document.getElementById('saveBtn');

const saveOverlay      = document.getElementById('saveOverlay');
const saveParticles    = document.getElementById('saveParticles');
const savePagesRow     = document.getElementById('savePagesRow');
const saveCounterNum   = document.getElementById('saveCounterNum');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const saveStatus       = document.getElementById('saveStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultTotal      = document.getElementById('resultTotal');
const resultOrder      = document.getElementById('resultOrder');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewRearrangedBtn = document.getElementById('previewRearrangedBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const rearrangeAnotherBtn = document.getElementById('rearrangeAnotherBtn');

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
let pageOrder = [];          // Array of original page numbers (1-based), in current display order
let selectedPages = new Set(); // Set of original page numbers that are selected
let outputBlob = null;       // The generated rearranged PDF blob
let outputFile = null;       // { name, size, pdfDoc, newOrder }
let isSaving = false;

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

// Count how many positions differ from the original order
function countChanges() {
  let changes = 0;
  for (let i = 0; i < pageOrder.length; i++) {
    if (pageOrder[i] !== i + 1) changes++;
  }
  return changes;
}

// ---------- Live preview ----------
function updateLivePreview() {
  liveTotal.textContent = pdfPageCount;
  const changes = countChanges();
  liveChanges.textContent = changes;
  fileOrderEl.textContent = changes + ' change' + (changes !== 1 ? 's' : '');

  if (!pdfFile) {
    liveEstimate.textContent = '—';
  } else {
    liveEstimate.textContent = '≈ ' + formatBytes(Math.round(pdfFile.size * 1.02));
  }

  saveBtn.disabled = !pdfFile || pdfPageCount === 0;

  // Update bulk buttons
  moveStartBtn.disabled = selectedPages.size === 0;
  moveEndBtn.disabled = selectedPages.size === 0;
  resetOrderBtn.disabled = changes === 0;

  // Selection count badge
  selectionCount.textContent = selectedPages.size + ' selected';
}

// ---------- Page thumbnails ----------
async function renderPageThumbnails() {
  pageGrid.innerHTML = '';
  if (!pdfDoc) return;

  // Render in pageOrder order
  for (let pos = 0; pos < pageOrder.length; pos++) {
    const originalPageNum = pageOrder[pos];
    const displayPos = pos + 1;

    const card = document.createElement('div');
    card.className = 'page-card';
    card.draggable = true;
    card.dataset.page = originalPageNum;      // Original page number
    card.dataset.pos = pos;                   // Display position (0-based)

    card.innerHTML = `
      <div class="page-card-thumb">
        <span class="page-card-num">P.${originalPageNum}</span>
        <span class="page-card-position">${displayPos}</span>
        <span class="page-card-handle">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="6" r="1.5" fill="currentColor"/>
            <circle cx="15" cy="6" r="1.5" fill="currentColor"/>
            <circle cx="9" cy="12" r="1.5" fill="currentColor"/>
            <circle cx="15" cy="12" r="1.5" fill="currentColor"/>
            <circle cx="9" cy="18" r="1.5" fill="currentColor"/>
            <circle cx="15" cy="18" r="1.5" fill="currentColor"/>
          </svg>
        </span>
        <span class="page-card-checkbox" data-action="toggle" data-page="${originalPageNum}">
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
      const page = await pdfDoc.getPage(originalPageNum);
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
      console.warn('Thumbnail render failed for page', originalPageNum, e);
    }
  }

  applyStates();
  updateLivePreview();
}

// Apply selected + changed visual states
function applyStates() {
  const cards = pageGrid.querySelectorAll('.page-card');
  cards.forEach((card, idx) => {
    const originalPageNum = parseInt(card.dataset.page, 10);
    // Update display position
    card.dataset.pos = idx;
    const posBadge = card.querySelector('.page-card-position');
    if (posBadge) posBadge.textContent = idx + 1;

    // Selected state
    card.classList.toggle('selected', selectedPages.has(originalPageNum));

    // Changed state (original page number does not match current position + 1)
    const isChanged = originalPageNum !== idx + 1;
    card.classList.toggle('changed', isChanged);
  });
}

// Fast-path: only update positions and selected states without re-rendering
function fastRefreshOrder() {
  pageGrid.innerHTML = '';
  pageOrder.forEach((originalPageNum, pos) => {
    const existingCard = document.querySelector(`.page-card[data-page="${originalPageNum}"]`);
    // Cards are re-built in renderPageThumbnails; here we need to preserve canvases.
    // For simplicity, re-render only if needed. We'll just re-order existing DOM nodes.
  });
}

// Re-order DOM nodes without re-rendering canvases (fast)
function reorderDOM() {
  // Map existing cards by original page number
  const cards = Array.from(pageGrid.querySelectorAll('.page-card'));
  const cardMap = {};
  cards.forEach(c => { cardMap[parseInt(c.dataset.page, 10)] = c; });

  // Clear grid and append in new order
  pageGrid.innerHTML = '';
  pageOrder.forEach(originalPageNum => {
    const card = cardMap[originalPageNum];
    if (card) pageGrid.appendChild(card);
  });

  applyStates();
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
  pageOrder = [];
  selectedPages = new Set();
  outputBlob = null;
  outputFile = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';
  fileOrderEl.textContent = '0 changes';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Initialize order: 1, 2, 3, ..., N
    pageOrder = Array.from({ length: pdfPageCount }, (_, i) => i + 1);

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
  pageOrder = [];
  selectedPages = new Set();
  outputBlob = null;
  outputFile = null;
  isSaving = false;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  saveOverlay.classList.add('hidden');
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

// ---------- Drag & drop upload ----------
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

// ---------- Checkbox / select toggle ----------
pageGrid.addEventListener('click', e => {
  const btn = e.target.closest('[data-action="toggle"]');
  if (!btn) return;
  e.stopPropagation();
  const pageNum = parseInt(btn.dataset.page, 10);
  if (selectedPages.has(pageNum)) selectedPages.delete(pageNum);
  else selectedPages.add(pageNum);
  applyStates();
  updateLivePreview();
});

// ---------- Drag & drop page reordering ----------
let dragSrcPage = null;        // The original page number being dragged
let dragSrcPos = -1;           // The display position being dragged
let dragSelectedList = [];     // If multiple selected, these are the page numbers moved together

pageGrid.addEventListener('dragstart', e => {
  const card = e.target.closest('.page-card');
  if (!card) return;

  const pageNum = parseInt(card.dataset.page, 10);
  dragSrcPage = pageNum;
  dragSrcPos = parseInt(card.dataset.pos, 10);

  // If the dragged page is part of a multi-selection, we move all selected pages together.
  // Otherwise, we only move this single page.
  if (selectedPages.has(pageNum) && selectedPages.size > 1) {
    dragSelectedList = Array.from(selectedPages);
  } else {
    dragSelectedList = [pageNum];
  }

  // Mark cards that are being dragged
  dragSelectedList.forEach(p => {
    const c = pageGrid.querySelector(`.page-card[data-page="${p}"]`);
    if (c) c.classList.add('dragging');
  });

  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', String(pageNum)); } catch (err) {}
});

pageGrid.addEventListener('dragend', e => {
  document.querySelectorAll('.page-card.dragging').forEach(c => c.classList.remove('dragging'));
  document.querySelectorAll('.page-card.drag-over').forEach(c => c.classList.remove('drag-over'));
  dragSrcPage = null;
  dragSrcPos = -1;
  dragSelectedList = [];
});

pageGrid.addEventListener('dragover', e => {
  const card = e.target.closest('.page-card');
  if (!card) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';

  const targetPage = parseInt(card.dataset.page, 10);
  if (dragSelectedList.includes(targetPage)) return;

  // Highlight drop target
  document.querySelectorAll('.page-card.drag-over').forEach(c => c.classList.remove('drag-over'));
  card.classList.add('drag-over');
});

pageGrid.addEventListener('dragleave', e => {
  const card = e.target.closest('.page-card');
  if (card) card.classList.remove('drag-over');
});

pageGrid.addEventListener('drop', e => {
  const card = e.target.closest('.page-card');
  if (!card) return;
  e.preventDefault();
  e.stopPropagation();
  card.classList.remove('drag-over');

  const targetPage = parseInt(card.dataset.page, 10);
  if (!dragSelectedList.length) return;
  if (dragSelectedList.includes(targetPage)) return;

  // Remove all dragged pages from pageOrder
  const draggedSet = new Set(dragSelectedList);
  const remaining = pageOrder.filter(p => !draggedSet.has(p));

  // Find target page position in the remaining array
  const targetIdx = remaining.indexOf(targetPage);
  if (targetIdx === -1) return;

  // Determine whether we insert before or after the target based on original direction
  const draggedOriginalPos = pageOrder.indexOf(dragSelectedList[0]);
  const targetOriginalPos = pageOrder.indexOf(targetPage);

  // Build the new order: insert dragged pages at targetIdx (or targetIdx+1 if moving forward)
  let insertAt = targetIdx;
  if (draggedOriginalPos < targetOriginalPos) {
    insertAt = targetIdx + 1;
  }

  const newOrder = [
    ...remaining.slice(0, insertAt),
    ...dragSelectedList,
    ...remaining.slice(insertAt)
  ];

  pageOrder = newOrder;
  dragSrcPage = null;
  dragSelectedList = [];

  // Re-order DOM without re-rendering canvases (fast)
  reorderDOM();

  // Clear the selection after a multi-move so the user can see the result clearly
  if (selectedPages.size > 1) {
    // keep selection on the moved pages
  }
});

// ---------- Bulk actions ----------
selectAllBtn.addEventListener('click', () => {
  selectedPages = new Set(pageOrder);
  applyStates();
  updateLivePreview();
});

deselectAllBtn.addEventListener('click', () => {
  selectedPages = new Set();
  applyStates();
  updateLivePreview();
});

// Move selected pages to start
moveStartBtn.addEventListener('click', () => {
  if (selectedPages.size === 0) return;
  const selectedList = pageOrder.filter(p => selectedPages.has(p));
  const remaining = pageOrder.filter(p => !selectedPages.has(p));
  pageOrder = [...selectedList, ...remaining];
  reorderDOM();
});

// Move selected pages to end
moveEndBtn.addEventListener('click', () => {
  if (selectedPages.size === 0) return;
  const selectedList = pageOrder.filter(p => selectedPages.has(p));
  const remaining = pageOrder.filter(p => !selectedPages.has(p));
  pageOrder = [...remaining, ...selectedList];
  reorderDOM();
});

// Reset to original order
resetOrderBtn.addEventListener('click', () => {
  pageOrder = Array.from({ length: pdfPageCount }, (_, i) => i + 1);
  reorderDOM();
});

// ---------- Apply order (clear changed flags by resetting "original order" baseline) ----------
// Note: the "changed" indicator compares to the original file order (1..N).
// There's no separate "apply" step needed — changes are live.
applyOrderBtn.addEventListener('click', () => {
  // Just scroll to the save button and highlight it
  saveBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
  saveBtn.classList.add('pulse-highlight');
  setTimeout(() => saveBtn.classList.remove('pulse-highlight'), 1200);
});

// ============================================================
// SAVE ANIMATION + PIPELINE
// ============================================================

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnSaveParticle() {
  const p = document.createElement('div');
  p.className = 'save-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 120;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  saveParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

// Build the row of flying cards (one per page in the new order, capped at 8)
function buildFlyingCards() {
  savePagesRow.innerHTML = '';
  const list = pageOrder.slice(0, 8);

  list.forEach((originalPageNum, i) => {
    const card = document.createElement('div');
    card.className = 'save-flying-card align';
    card.style.animationDelay = (i * 0.06) + 's';
    // Alternate directions for a subtle sliding effect
    const dir = i % 2 === 0 ? -1 : 1;
    card.style.setProperty('--tx', (dir * 40) + 'px');
    savePagesRow.appendChild(card);
  });
}

// ---------- Save pipeline ----------
async function runSave() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument } = window.PDFLib;

  // Build flying cards UI
  buildFlyingCards();

  saveStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Custom output name
  const customName = outputNameInput.value.trim();
  const baseName = customName
    ? customName.replace(/\.pdf$/i, '')
    : 'Rearranged_PDF';

  // Build a new PDF in the new order
  saveStatus.textContent = 'Building new order…';
  const outDoc = await PDFDocument.create();

  // Copy pages in the new order — pdf-lib copyPages accepts an array of 0-based indices
  const indicesInNewOrder = pageOrder.map(p => p - 1); // 0-based

  // Copy all pages at once (more efficient and preserves all resources)
  const copiedPages = await outDoc.copyPages(srcDoc, indicesInNewOrder);
  copiedPages.forEach(page => outDoc.addPage(page));

  // Animate the progress while pages are added
  for (let i = 0; i < pageOrder.length; i++) {
    saveCounterNum.textContent = i + 1;
    saveCounterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { saveCounterNum.style.transform = 'scale(1)'; }, 150);

    const progress = ((i + 1) / pageOrder.length) * 100;
    setProgress(progress);

    if (i % 3 === 0) spawnSaveParticle();

    await new Promise(r => setTimeout(r, 60));
  }

  saveStatus.textContent = 'Saving PDF…';
  const outBytes = await outDoc.save();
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
    pdfDoc: previewDocLib,
    newOrder: pageOrder.slice()
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isSaving) return;

  isSaving = true;
  saveBtn.disabled = true;

  // Show overlay
  saveOverlay.classList.remove('hidden');
  setProgress(0);
  saveCounterNum.textContent = '0';
  saveStatus.textContent = 'Preparing pages…';

  await new Promise(r => setTimeout(r, 150));

  try {
    await runSave();
  } catch (err) {
    console.error('Save failed:', err);
    saveOverlay.classList.add('hidden');
    saveBtn.disabled = false;
    isSaving = false;
    alert('Save failed: ' + err.message);
    return;
  }

  // Hide overlay
  saveOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Confetti
  launchConfetti();

  // Populate result panel
  resultTotal.textContent = pdfPageCount;
  // Show new order as compact summary (e.g. "3-1-2-4-5" if short, else "N pages reordered")
  if (pageOrder.length <= 10) {
    resultOrder.textContent = pageOrder.join('→');
  } else {
    resultOrder.textContent = pageOrder.length + ' pages reordered';
  }
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  previewRearrangedBtn.disabled = !outputFile.pdfDoc;
  previewRearrangedBtn.style.opacity = outputFile.pdfDoc ? '1' : '0.5';

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  saveBtn.disabled = false;
  isSaving = false;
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

// ---------- Preview rearranged PDF ----------
previewRearrangedBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name);
});

// ---------- Rearrange another ----------
rearrangeAnotherBtn.addEventListener('click', () => {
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