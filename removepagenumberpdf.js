/* ============================================================
   script.js — CrafterTools · Remove Page Numbers from PDF
   Uses PDF.js (page count + preview rendering) and
   pdf-lib (covering the number area). Everything runs in the browser.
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
const fileWillCleanEl  = document.getElementById('fileWillClean');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

// Scope
const scopeGrid        = document.getElementById('scopeGrid');
const customRangeWrap  = document.getElementById('customRangeWrap');
const rangeFromInput   = document.getElementById('rangeFrom');
const rangeToInput     = document.getElementById('rangeTo');

// Position
const positionGrid     = document.getElementById('positionGrid');

// Removal area
const areaWidthSlider  = document.getElementById('areaWidth');
const areaHeightSlider = document.getElementById('areaHeight');
const areaWidthVal     = document.getElementById('areaWidthVal');
const areaHeightVal    = document.getElementById('areaHeightVal');
const areaWidthFill    = document.getElementById('areaWidthFill');
const areaHeightFill   = document.getElementById('areaHeightFill');

const marginTopSlider   = document.getElementById('marginTop');
const marginBottomSlider = document.getElementById('marginBottom');
const marginLeftSlider  = document.getElementById('marginLeft');
const marginRightSlider = document.getElementById('marginRight');
const marginTopVal      = document.getElementById('marginTopVal');
const marginBottomVal   = document.getElementById('marginBottomVal');
const marginLeftVal     = document.getElementById('marginLeftVal');
const marginRightVal    = document.getElementById('marginRightVal');
const marginTopFill     = document.getElementById('marginTopFill');
const marginBottomFill  = document.getElementById('marginBottomFill');
const marginLeftFill    = document.getElementById('marginLeftFill');
const marginRightFill   = document.getElementById('marginRightFill');

// Cover style
const coverColorInput  = document.getElementById('coverColor');
const coverColorLabel  = document.getElementById('coverColorLabel');
const coverOpacitySlider = document.getElementById('coverOpacity');
const coverOpacityVal  = document.getElementById('coverOpacityVal');
const coverOpacityFill = document.getElementById('coverOpacityFill');

// Live preview
const previewPageBadge = document.getElementById('previewPageBadge');
const prevPreviewBtn   = document.getElementById('prevPreviewBtn');
const nextPreviewBtn   = document.getElementById('nextPreviewBtn');
const livePagePreview  = document.getElementById('livePagePreview');
const livePreviewCanvas = document.getElementById('livePreviewCanvas');
const selectionOverlay = document.getElementById('selectionOverlay');
const selectionBox     = document.getElementById('selectionBox');

const liveInfoScope    = document.getElementById('liveInfoScope');
const liveInfoPosition = document.getElementById('liveInfoPosition');
const liveInfoArea     = document.getElementById('liveInfoArea');
const liveInfoPages    = document.getElementById('liveInfoPages');

// Output
const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveProcessing   = document.getElementById('liveProcessing');
const liveCover        = document.getElementById('liveCover');
const saveBtn          = document.getElementById('saveBtn');

// Save overlay
const saveOverlay      = document.getElementById('saveOverlay');
const saveParticles    = document.getElementById('saveParticles');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const saveStatus       = document.getElementById('saveStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

// Result
const resultPanel      = document.getElementById('resultPanel');
const resultTotal      = document.getElementById('resultTotal');
const resultProcessed  = document.getElementById('resultProcessed');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewBtn       = document.getElementById('previewBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const removeAnotherBtn = document.getElementById('removeAnotherBtn');

// Preview modal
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
let outputBlob = null;       // The generated PDF blob
let outputFile = null;       // { name, size, pdfDoc, processedCount }
let isSaving = false;

// Live preview page (1-based)
let previewPageNum = 1;

// PDF page dimensions (for the current preview page)
let currentPageWidth = 612;  // default letter width in pt
let currentPageHeight = 792; // default letter height in pt

let settings = {
  scope: 'all',              // 'all' | 'first' | 'last' | 'custom'
  rangeFrom: 1,
  rangeTo: 1,
  position: 'bottom-left',   // top-left | top-center | ... | bottom-right
  areaWidth: 120,
  areaHeight: 30,
  marginTop: 24,
  marginBottom: 24,
  marginLeft: 24,
  marginRight: 24,
  coverColor: '#ffffff',
  coverOpacity: 1
};

// Preview state (for the modal)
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

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return {
    r: ((bigint >> 16) & 255) / 255,
    g: ((bigint >> 8) & 255) / 255,
    b: (bigint & 255) / 255
  };
}

// Compute the removal rectangle (in PDF points, bottom-left origin)
// from settings, given a page width/height
function computeRemovalRect(pageWidth, pageHeight) {
  const [vPos, hPos] = settings.position.split('-');
  const w = settings.areaWidth;
  const h = settings.areaHeight;

  let x, y;

  // Horizontal anchor
  if (hPos === 'left') {
    x = settings.marginLeft;
  } else if (hPos === 'center') {
    x = (pageWidth - w) / 2;
  } else {
    x = pageWidth - settings.marginRight - w;
  }

  // Vertical anchor (PDF origin is bottom-left)
  if (vPos === 'top') {
    y = pageHeight - settings.marginTop - h;
  } else if (vPos === 'middle') {
    y = (pageHeight - h) / 2;
  } else {
    y = settings.marginBottom;
  }

  // Clamp within the page
  x = Math.max(0, Math.min(pageWidth - w, x));
  y = Math.max(0, Math.min(pageHeight - h, y));

  return { x, y, w, h };
}

// Determine which pages will be processed
function getPagesToProcess() {
  if (pdfPageCount === 0) return [];
  switch (settings.scope) {
    case 'all':    return Array.from({ length: pdfPageCount }, (_, i) => i + 1);
    case 'first':  return [1];
    case 'last':   return [pdfPageCount];
    case 'custom': {
      const from = Math.max(1, Math.min(pdfPageCount, settings.rangeFrom || 1));
      const to = Math.max(1, Math.min(pdfPageCount, settings.rangeTo || 1));
      const start = Math.min(from, to);
      const end = Math.max(from, to);
      const pages = [];
      for (let i = start; i <= end; i++) pages.push(i);
      return pages;
    }
    default: return [];
  }
}

function scopeLabelForDisplay() {
  switch (settings.scope) {
    case 'all':    return 'All Pages';
    case 'first':  return 'First Page Only';
    case 'last':   return 'Last Page Only';
    case 'custom': return `Pages ${Math.min(settings.rangeFrom, settings.rangeTo)}–${Math.max(settings.rangeFrom, settings.rangeTo)}`;
    default: return 'All Pages';
  }
}

function positionLabelForDisplay() {
  const labels = {
    'top-left': 'Top Left',
    'top-center': 'Top Center',
    'top-right': 'Top Right',
    'middle-left': 'Middle Left',
    'middle-center': 'Middle Center',
    'middle-right': 'Middle Right',
    'bottom-left': 'Bottom Left',
    'bottom-center': 'Bottom Center',
    'bottom-right': 'Bottom Right'
  };
  return labels[settings.position] || 'Bottom Left';
}

// ---------- Range slider fill ----------
function updateRangeFill(slider, fill, value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  if (fill) fill.style.width = pct + '%';
}

// ---------- Live preview rendering ----------
function updateLivePreview() {
  const pages = getPagesToProcess();
  liveTotal.textContent = pdfPageCount;
  liveProcessing.textContent = pages.length;
  liveInfoPages.textContent = pages.length + ' of ' + pdfPageCount;
  liveInfoScope.textContent = scopeLabelForDisplay();
  liveInfoPosition.textContent = positionLabelForDisplay();
  liveInfoArea.textContent = settings.areaWidth + ' × ' + settings.areaHeight + ' pt';
  liveCover.textContent = settings.areaWidth + ' × ' + settings.areaHeight;
  fileWillCleanEl.textContent = pages.length + ' to process';

  saveBtn.disabled = !pdfFile || pages.length === 0;

  // Update the selection box position on the live preview
  updateSelectionBox();

  // Update preview page badge and nav buttons
  previewPageBadge.textContent = 'Page ' + previewPageNum;
  prevPreviewBtn.disabled = previewPageNum <= 1;
  nextPreviewBtn.disabled = previewPageNum >= pdfPageCount;
}

// Position the selection box over the live preview canvas
function updateSelectionBox() {
  if (!currentPageWidth || !currentPageHeight) return;

  const rect = computeRemovalRect(currentPageWidth, currentPageHeight);

  // Convert PDF coordinates (bottom-left origin, pt) to CSS (top-left origin, %)
  const leftPct   = (rect.x / currentPageWidth) * 100;
  const topPct    = ((currentPageHeight - rect.y - rect.h) / currentPageHeight) * 100;
  const widthPct  = (rect.w / currentPageWidth) * 100;
  const heightPct = (rect.h / currentPageHeight) * 100;

  selectionBox.style.left   = leftPct + '%';
  selectionBox.style.top    = topPct + '%';
  selectionBox.style.width  = widthPct + '%';
  selectionBox.style.height = heightPct + '%';
}

// ---------- Render the live preview page ----------
async function renderLivePreviewPage() {
  if (!pdfDoc || previewPageNum < 1) return;

  try {
    const page = await pdfDoc.getPage(previewPageNum);
    const vp = page.getViewport({ scale: 1 });

    // Store the unscaled page size for coordinate conversion
    currentPageWidth = vp.width;
    currentPageHeight = vp.height;

    // Fit the canvas to the container while keeping aspect ratio
    const container = livePagePreview;
    const containerW = container.clientWidth || 440;
    const containerH = container.clientHeight || (containerW * (vp.height / vp.width));

    const scale = Math.min(containerW / vp.width, containerH / vp.height);
    const viewport = page.getViewport({ scale });

    livePreviewCanvas.width = Math.floor(viewport.width);
    livePreviewCanvas.height = Math.floor(viewport.height);

    const ctx = livePreviewCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, livePreviewCanvas.width, livePreviewCanvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    updateSelectionBox();
    updateLivePreview();
  } catch (err) {
    console.warn('Live preview render failed:', err);
  }
}

// ---------- Scope selection ----------
scopeGrid.addEventListener('click', e => {
  const btn = e.target.closest('.scope-btn');
  if (!btn) return;
  scopeGrid.querySelectorAll('.scope-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  settings.scope = btn.dataset.scope;

  if (settings.scope === 'custom') {
    customRangeWrap.classList.remove('hidden');
  } else {
    customRangeWrap.classList.add('hidden');
  }
  updateLivePreview();
});

rangeFromInput.addEventListener('input', () => {
  const v = parseInt(rangeFromInput.value, 10);
  settings.rangeFrom = isNaN(v) || v < 1 ? 1 : Math.min(v, pdfPageCount || 1);
  updateLivePreview();
});

rangeToInput.addEventListener('input', () => {
  const v = parseInt(rangeToInput.value, 10);
  settings.rangeTo = isNaN(v) || v < 1 ? 1 : Math.min(v, pdfPageCount || 1);
  updateLivePreview();
});

// ---------- Position selection ----------
positionGrid.addEventListener('click', e => {
  const btn = e.target.closest('.pos-btn');
  if (!btn) return;
  positionGrid.querySelectorAll('.pos-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  settings.position = btn.dataset.pos;
  updateLivePreview();
});

// Preset quick buttons
document.querySelectorAll('.btn-preset').forEach(btn => {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.preset;
    const map = {
      'footer-center': { position: 'bottom-center', areaWidth: 120, areaHeight: 30, marginBottom: 24 },
      'footer-right':  { position: 'bottom-right',  areaWidth: 90,  areaHeight: 30, marginBottom: 24, marginRight: 24 },
      'header-right':  { position: 'top-right',     areaWidth: 90,  areaHeight: 30, marginTop: 24, marginRight: 24 },
      'header-center': { position: 'top-center',    areaWidth: 120, areaHeight: 30, marginTop: 24 }
    };
    const cfg = map[preset];
    if (!cfg) return;

    // Apply
    settings.position = cfg.position;
    if (cfg.areaWidth != null) settings.areaWidth = cfg.areaWidth;
    if (cfg.areaHeight != null) settings.areaHeight = cfg.areaHeight;
    if (cfg.marginBottom != null) settings.marginBottom = cfg.marginBottom;
    if (cfg.marginTop != null) settings.marginTop = cfg.marginTop;
    if (cfg.marginLeft != null) settings.marginLeft = cfg.marginLeft;
    if (cfg.marginRight != null) settings.marginRight = cfg.marginRight;

    // Sync UI
    syncSettingsToInputs();
    updateLivePreview();
  });
});

// Sync settings object back to the input controls (after presets or drag)
function syncSettingsToInputs() {
  // Position button
  positionGrid.querySelectorAll('.pos-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.pos === settings.position);
  });

  // Area size
  areaWidthSlider.value = settings.areaWidth;
  areaHeightSlider.value = settings.areaHeight;
  areaWidthVal.textContent = settings.areaWidth + ' pt';
  areaHeightVal.textContent = settings.areaHeight + ' pt';
  updateRangeFill(areaWidthSlider, areaWidthFill, settings.areaWidth, 30, 400);
  updateRangeFill(areaHeightSlider, areaHeightFill, settings.areaHeight, 10, 120);

  // Margins
  marginTopSlider.value = settings.marginTop;
  marginBottomSlider.value = settings.marginBottom;
  marginLeftSlider.value = settings.marginLeft;
  marginRightSlider.value = settings.marginRight;
  marginTopVal.textContent = settings.marginTop + ' pt';
  marginBottomVal.textContent = settings.marginBottom + ' pt';
  marginLeftVal.textContent = settings.marginLeft + ' pt';
  marginRightVal.textContent = settings.marginRight + ' pt';
  updateRangeFill(marginTopSlider, marginTopFill, settings.marginTop, 0, 200);
  updateRangeFill(marginBottomSlider, marginBottomFill, settings.marginBottom, 0, 200);
  updateRangeFill(marginLeftSlider, marginLeftFill, settings.marginLeft, 0, 200);
  updateRangeFill(marginRightSlider, marginRightFill, settings.marginRight, 0, 200);
}

// ---------- Area sliders ----------
areaWidthSlider.addEventListener('input', () => {
  const v = parseInt(areaWidthSlider.value, 10);
  settings.areaWidth = v;
  areaWidthVal.textContent = v + ' pt';
  updateRangeFill(areaWidthSlider, areaWidthFill, v, 30, 400);
  updateLivePreview();
});

areaHeightSlider.addEventListener('input', () => {
  const v = parseInt(areaHeightSlider.value, 10);
  settings.areaHeight = v;
  areaHeightVal.textContent = v + ' pt';
  updateRangeFill(areaHeightSlider, areaHeightFill, v, 10, 120);
  updateLivePreview();
});

// ---------- Margin sliders ----------
function setupMarginSlider(slider, valEl, fillEl, key) {
  slider.addEventListener('input', () => {
    const v = parseInt(slider.value, 10);
    settings[key] = v;
    valEl.textContent = v + ' pt';
    updateRangeFill(slider, fillEl, v, 0, 200);
    updateLivePreview();
  });
}

setupMarginSlider(marginTopSlider, marginTopVal, marginTopFill, 'marginTop');
setupMarginSlider(marginBottomSlider, marginBottomVal, marginBottomFill, 'marginBottom');
setupMarginSlider(marginLeftSlider, marginLeftVal, marginLeftFill, 'marginLeft');
setupMarginSlider(marginRightSlider, marginRightVal, marginRightFill, 'marginRight');

// ---------- Cover style ----------
coverColorInput.addEventListener('input', () => {
  settings.coverColor = coverColorInput.value;
  coverColorLabel.textContent = coverColorInput.value.toUpperCase();
  updateLivePreview();
});

coverOpacitySlider.addEventListener('input', () => {
  const v = parseInt(coverOpacitySlider.value, 10);
  settings.coverOpacity = v / 100;
  coverOpacityVal.textContent = v + '%';
  updateRangeFill(coverOpacitySlider, coverOpacityFill, v, 50, 100);
  updateLivePreview();
});

// ---------- Live preview page navigation ----------
prevPreviewBtn.addEventListener('click', async () => {
  if (previewPageNum <= 1) return;
  previewPageNum--;
  await renderLivePreviewPage();
});

nextPreviewBtn.addEventListener('click', async () => {
  if (previewPageNum >= pdfPageCount) return;
  previewPageNum++;
  await renderLivePreviewPage();
});

// ---------- Dragging the selection box ----------
let dragState = null;

selectionBox.addEventListener('mousedown', e => {
  // Ignore if a handle was clicked
  if (e.target.classList.contains('selection-handle')) return;
  e.preventDefault();

  const rect = selectionBox.getBoundingClientRect();
  dragState = {
    type: 'move',
    startX: e.clientX,
    startY: e.clientY,
    startLeft: rect.left,
    startTop: rect.top
  };
});

document.querySelectorAll('.selection-handle[data-handle]').forEach(handle => {
  handle.addEventListener('mousedown', e => {
    e.preventDefault();
    e.stopPropagation();
    dragState = {
      type: 'resize',
      handle: handle.dataset.handle,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: selectionBox.offsetLeft,
      startTop: selectionBox.offsetTop,
      startW: selectionBox.offsetWidth,
      startH: selectionBox.offsetHeight
    };
  });
});

document.addEventListener('mousemove', e => {
  if (!dragState) return;
  e.preventDefault();

  const containerRect = livePagePreview.getBoundingClientRect();
  const scaleX = currentPageWidth / containerRect.width;
  const scaleY = currentPageHeight / containerRect.height;

  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;

  if (dragState.type === 'move') {
    // Compute new position in CSS pixels, then convert to PDF points
    const newLeft = dragState.startLeft - containerRect.left + dx;
    const newTop = dragState.startTop - containerRect.top + dy;

    // Convert from CSS (top-left) to PDF (bottom-left)
    const pdfX = newLeft * scaleX;
    const pdfY = currentPageHeight - (newTop * scaleY) - settings.areaHeight;

    // Update margins based on the position
    const [vPos, hPos] = settings.position.split('-');
    if (hPos === 'left') settings.marginLeft = Math.max(0, Math.round(pdfX));
    else if (hPos === 'right') settings.marginRight = Math.max(0, Math.round(currentPageWidth - pdfX - settings.areaWidth));
    else settings.marginLeft = Math.max(0, Math.round(pdfX));

    if (vPos === 'top') settings.marginTop = Math.max(0, Math.round(currentPageHeight - pdfY - settings.areaHeight));
    else if (vPos === 'bottom') settings.marginBottom = Math.max(0, Math.round(pdfY));
    else settings.marginBottom = Math.max(0, Math.round(pdfY));

    syncSettingsToInputs();
    updateLivePreview();
  } else if (dragState.type === 'resize') {
    const handle = dragState.handle;
    let newW = dragState.startW;
    let newH = dragState.startH;
    let newLeft = dragState.startLeft;
    let newTop = dragState.startTop;

    if (handle.includes('e')) newW = Math.max(20, dragState.startW + dx);
    if (handle.includes('w')) {
      newW = Math.max(20, dragState.startW - dx);
      newLeft = dragState.startLeft + dx;
    }
    if (handle.includes('s')) newH = Math.max(10, dragState.startH + dy);
    if (handle.includes('n')) {
      newH = Math.max(10, dragState.startH - dy);
      newTop = dragState.startTop + dy;
    }

    // Convert to PDF points
    const newPdfW = Math.round(newW * scaleX);
    const newPdfH = Math.round(newH * scaleY);

    settings.areaWidth = Math.max(30, Math.min(400, newPdfW));
    settings.areaHeight = Math.max(10, Math.min(120, newPdfH));

    syncSettingsToInputs();
    updateLivePreview();
  }
});

document.addEventListener('mouseup', () => {
  dragState = null;
});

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
  outputBlob = null;
  outputFile = null;
  previewPageNum = 1;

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

    // Initialize range inputs
    rangeFromInput.max = pdfPageCount;
    rangeToInput.max = pdfPageCount;
    rangeFromInput.value = 1;
    rangeToInput.value = pdfPageCount;
    settings.rangeFrom = 1;
    settings.rangeTo = pdfPageCount;

    // Render thumbnail
    await renderThumbnail();

    // Render live preview page
    await renderLivePreviewPage();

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
  outputBlob = null;
  outputFile = null;
  isSaving = false;
  previewPageNum = 1;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  saveOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pdfThumbCanvas.width = 0;
  pdfThumbCanvas.height = 0;
  livePreviewCanvas.width = 0;
  livePreviewCanvas.height = 0;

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
  const dist = 60 + Math.random() * 140;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  saveParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

// ---------- Remove pipeline ----------
async function runRemove() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument, rgb } = window.PDFLib;

  const pagesToProcess = getPagesToProcess();
  if (pagesToProcess.length === 0) {
    throw new Error('No pages selected for processing.');
  }

  saveStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  const coverRgb = hexToRgb(settings.coverColor);
  const coverColor = rgb(coverRgb.r, coverRgb.g, coverRgb.b);
  const pages = pdfDocLib.getPages();

  saveStatus.textContent = 'Covering page numbers…';

  for (let i = 0; i < pagesToProcess.length; i++) {
    const pageNum = pagesToProcess[i];
    const page = pages[pageNum - 1];
    if (!page) continue;

    const { width, height } = page.getSize();
    const rect = computeRemovalRect(width, height);

    // Draw a filled rectangle covering the number area
    try {
      page.drawRectangle({
        x: rect.x,
        y: rect.y,
        width: rect.w,
        height: rect.h,
        color: coverColor,
        opacity: settings.coverOpacity
      });
    } catch (err) {
      console.warn('Could not draw cover on page', pageNum, err);
    }

    // Update progress
    const progress = ((i + 1) / pagesToProcess.length) * 100;
    setProgress(progress);

    if (i % 3 === 0) spawnSaveParticle();

    await new Promise(r => setTimeout(r, 60));
  }

  saveStatus.textContent = 'Saving PDF…';
  const outBytes = await pdfDocLib.save();
  outputBlob = new Blob([outBytes], { type: 'application/pdf' });

  // Custom output name
  const customName = outputNameInput.value.trim();
  const baseName = customName
    ? customName.replace(/\.pdf$/i, '')
    : 'Clean_PDF';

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
    processedCount: pagesToProcess.length
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isSaving) return;
  if (getPagesToProcess().length === 0) {
    alert('Please select at least one page to process.');
    return;
  }

  isSaving = true;
  saveBtn.disabled = true;

  // Show overlay
  saveOverlay.classList.remove('hidden');
  setProgress(0);
  saveStatus.textContent = 'Preparing pages…';

  await new Promise(r => setTimeout(r, 150));

  try {
    await runRemove();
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
  resultProcessed.textContent = outputFile.processedCount;
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  previewBtn.disabled = !outputFile.pdfDoc;
  previewBtn.style.opacity = outputFile.pdfDoc ? '1' : '0.5';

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

// ---------- Preview ----------
previewBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name);
});

// ---------- Remove another ----------
removeAnotherBtn.addEventListener('click', () => {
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

  coverColorLabel.textContent = settings.coverColor.toUpperCase();
  updateRangeFill(areaWidthSlider, areaWidthFill, settings.areaWidth, 30, 400);
  updateRangeFill(areaHeightSlider, areaHeightFill, settings.areaHeight, 10, 120);
  updateRangeFill(marginTopSlider, marginTopFill, settings.marginTop, 0, 200);
  updateRangeFill(marginBottomSlider, marginBottomFill, settings.marginBottom, 0, 200);
  updateRangeFill(marginLeftSlider, marginLeftFill, settings.marginLeft, 0, 200);
  updateRangeFill(marginRightSlider, marginRightFill, settings.marginRight, 0, 200);
  updateRangeFill(coverOpacitySlider, coverOpacityFill, settings.coverOpacity * 100, 50, 100);

  updateLivePreview();
}

init();