/* ============================================================
   script.js — CrafterTools · Camera to PDF
   Uses getUserMedia (Camera API), Canvas API for image
   processing, and jsPDF to build the PDF. Everything runs
   in the browser — no uploads, no servers.
   ============================================================ */

// ---------- Configure PDF.js worker ----------
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ---------- DOM refs ----------
const openCameraBtn       = document.getElementById('openCameraBtn');
const cameraWorkspace     = document.getElementById('cameraWorkspace');
const closeCameraBtn      = document.getElementById('closeCameraBtn');
const cameraViewport      = document.getElementById('cameraViewport');
const cameraVideo         = document.getElementById('cameraVideo');
const cameraGrid          = document.getElementById('cameraGrid');
const cameraDocGuide      = document.getElementById('cameraDocGuide');
const cameraFlash         = document.getElementById('cameraFlash');
const cameraLoading       = document.getElementById('cameraLoading');
const cameraError         = document.getElementById('cameraError');
const cameraErrorText     = document.getElementById('cameraErrorText');
const retryCameraBtn      = document.getElementById('retryCameraBtn');
const flashToggleBtn      = document.getElementById('flashToggleBtn');
const gridToggleBtn       = document.getElementById('gridToggleBtn');
const docGuideToggleBtn   = document.getElementById('docGuideToggleBtn');
const switchCameraBtn     = document.getElementById('switchCameraBtn');
const zoomSlider          = document.getElementById('zoomSlider');
const zoomValue           = document.getElementById('zoomValue');
const captureBtn          = document.getElementById('captureBtn');

const pagesWorkspace      = document.getElementById('pagesWorkspace');
const pageCountBadge      = document.getElementById('pageCountBadge');
const pageCountPanel      = document.getElementById('pageCountPanel');
const openCameraAgainBtn  = document.getElementById('openCameraAgainBtn');
const pagesList           = document.getElementById('pagesList');

const editorPageNum       = document.getElementById('editorPageNum');
const beforeAfterToggleBtn = document.getElementById('beforeAfterToggleBtn');
const deletePageBtn       = document.getElementById('deletePageBtn');
const editorPreview       = document.getElementById('editorPreview');
const previewCanvas       = document.getElementById('previewCanvas');
const previewCanvasBefore = document.getElementById('previewCanvasBefore');
const previewPane         = document.getElementById('previewPane');
const previewPaneBefore   = document.getElementById('previewPaneBefore');
const editorToolbar       = document.getElementById('editorToolbar');
const brightnessSlider    = document.getElementById('brightnessSlider');
const brightnessVal       = document.getElementById('brightnessVal');
const brightnessFill      = document.getElementById('brightnessFill');
const contrastSlider      = document.getElementById('contrastSlider');
const contrastVal         = document.getElementById('contrastVal');
const contrastFill        = document.getElementById('contrastFill');

const pageSizeSelect      = document.getElementById('pageSize');
const orientationSeg      = document.getElementById('orientationSegmented');
const marginSelect        = document.getElementById('marginSelect');
const qualitySelect       = document.getElementById('qualitySelect');
const compressionSelect   = document.getElementById('compressionSelect');
const estTotalPages       = document.getElementById('estTotalPages');
const estSize             = document.getElementById('estSize');

const livePreviewPages    = document.getElementById('livePreviewPages');
const livePreviewInfo     = document.getElementById('livePreviewInfo');

const outputNameInput     = document.getElementById('outputName');
const createPdfBtn        = document.getElementById('createPdfBtn');

const createOverlay       = document.getElementById('createOverlay');
const createParticles     = document.getElementById('createParticles');
const createPagesRow      = document.getElementById('createPagesRow');
const ringFill            = document.getElementById('ringFill');
const progressPercent     = document.getElementById('progressPercent');
const createStatus        = document.getElementById('createStatus');
const successCheck        = document.getElementById('successCheck');
const confettiLayer       = document.getElementById('confettiLayer');

const resultPanel         = document.getElementById('resultPanel');
const resultTotalPages    = document.getElementById('resultTotalPages');
const resultSize          = document.getElementById('resultSize');
const resultName          = document.getElementById('resultName');
const resultTime          = document.getElementById('resultTime');
const previewBtn          = document.getElementById('previewBtn');
const downloadBtn         = document.getElementById('downloadBtn');
const scanAnotherBtn      = document.getElementById('scanAnotherBtn');

const previewModal        = document.getElementById('previewModal');
const previewModalTitle   = document.getElementById('previewModalTitle');
const previewModalCanvas  = document.getElementById('previewCanvas');
const previewModalBody    = document.getElementById('previewModalBody');
const zoomLevel           = document.getElementById('zoomLevel');
const zoomInBtn           = document.getElementById('zoomInBtn');
const zoomOutBtn          = document.getElementById('zoomOutBtn');
const rotateViewBtn       = document.getElementById('rotateViewBtn');
const fullscreenBtn       = document.getElementById('fullscreenBtn');
const closePreviewBtn     = document.getElementById('closePreviewBtn');
const prevPageBtnModal    = document.getElementById('prevPageBtn');
const nextPageBtnModal    = document.getElementById('nextPageBtn');
const currentPageNum      = document.getElementById('currentPageNum');
const totalPageNum        = document.getElementById('totalPageNum');

const navLinks            = document.getElementById('navLinks');
const menuToggle          = document.getElementById('menuToggle');

// ---------- State ----------
let stream = null;
let facingMode = 'environment';  // 'environment' (back) or 'user' (front)
let isFlashOn = false;
let flashTrack = null;
let currentZoom = 1;

// Captured pages — array of { id, imageDataUrl, originalDataUrl, edits: {...} }
let pages = [];
let currentPageIdx = 0;

// Editor state per page
// edits: { rotation, mirror, flip, brightness, contrast, bw, grayscale, sharpen, autoEnhance }
let editState = {};

// Preview state
let previewDoc = null;
let previewPage = 1;
let previewZoom = 1;
let previewRotation = 0;
let currentPdfBlob = null;
let currentPdfResult = null;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// ============================================================
// CAMERA
// ============================================================
openCameraBtn.addEventListener('click', () => {
  cameraWorkspace.classList.remove('hidden');
  pagesWorkspace.classList.add('hidden');
  cameraWorkspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  startCamera();
});

openCameraAgainBtn.addEventListener('click', () => {
  pagesWorkspace.classList.add('hidden');
  cameraWorkspace.classList.remove('hidden');
  cameraWorkspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  startCamera();
});

closeCameraBtn.addEventListener('click', () => {
  stopCamera();
  cameraWorkspace.classList.add('hidden');
  if (pages.length > 0) {
    pagesWorkspace.classList.remove('hidden');
  }
});

async function startCamera() {
  cameraLoading.classList.remove('hidden');
  cameraError.classList.add('hidden');

  // Stop existing stream
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }

  // Check for getUserMedia support
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraLoading.classList.add('hidden');
    cameraError.classList.remove('hidden');
    cameraErrorText.textContent = 'Camera API not supported in this browser.';
    return;
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    });

    cameraVideo.srcObject = stream;
    await cameraVideo.play();

    // Enable flash if supported
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      flashTrack = videoTrack;
      const caps = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};
      if (caps.torch) {
        flashToggleBtn.style.display = '';
      } else {
        flashToggleBtn.style.display = 'none';
      }
      // Check zoom capability
      if (caps.zoom) {
        zoomSlider.min = caps.zoom.min || 1;
        zoomSlider.max = caps.zoom.max || 5;
      }
    }

    cameraLoading.classList.add('hidden');
  } catch (err) {
    console.error('Camera error:', err);
    cameraLoading.classList.add('hidden');
    cameraError.classList.remove('hidden');
    if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
      cameraErrorText.textContent = 'Camera access was denied.';
    } else if (err.name === 'NotFoundError') {
      cameraErrorText.textContent = 'No camera device found.';
    } else if (err.name === 'NotReadableError') {
      cameraErrorText.textContent = 'Camera is in use by another application.';
    } else {
      cameraErrorText.textContent = 'Could not access the camera: ' + err.message;
    }
  }
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  cameraVideo.srcObject = null;
  flashTrack = null;
  isFlashOn = false;
  flashToggleBtn.classList.remove('active');
}

retryCameraBtn.addEventListener('click', startCamera);

// Flash toggle
flashToggleBtn.addEventListener('click', async () => {
  if (!flashTrack) return;
  try {
    isFlashOn = !isFlashOn;
    await flashTrack.applyConstraints({ advanced: [{ torch: isFlashOn }] });
    flashToggleBtn.classList.toggle('active', isFlashOn);
  } catch (err) {
    console.warn('Flash toggle failed:', err);
  }
});

// Grid toggle
gridToggleBtn.addEventListener('click', () => {
  cameraGrid.classList.toggle('hidden');
  gridToggleBtn.classList.toggle('active');
});

// Document guide toggle
docGuideToggleBtn.addEventListener('click', () => {
  cameraDocGuide.classList.toggle('hidden');
  docGuideToggleBtn.classList.toggle('active');
});

// Switch camera
switchCameraBtn.addEventListener('click', () => {
  facingMode = facingMode === 'environment' ? 'user' : 'environment';
  startCamera();
});

// Zoom slider
zoomSlider.addEventListener('input', async () => {
  currentZoom = parseFloat(zoomSlider.value);
  zoomValue.textContent = currentZoom.toFixed(1) + '×';
  if (flashTrack && flashTrack.getCapabilities && flashTrack.getCapabilities().zoom) {
    try {
      await flashTrack.applyConstraints({ advanced: [{ zoom: currentZoom }] });
    } catch (err) {
      // Fall back to CSS zoom
      cameraVideo.style.transform = `scale(${currentZoom})`;
    }
  } else {
    cameraVideo.style.transform = `scale(${currentZoom})`;
  }
});

// Capture button
captureBtn.addEventListener('click', () => {
  if (!cameraVideo.videoWidth) return;

  // Flash effect
  cameraFlash.classList.remove('active');
  void cameraFlash.offsetWidth;
  cameraFlash.classList.add('active');

  // Draw video frame to canvas
  const canvas = document.createElement('canvas');
  canvas.width = cameraVideo.videoWidth;
  canvas.height = cameraVideo.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(cameraVideo, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

  // Add page
  const newPage = {
    id: 'page_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    originalDataUrl: dataUrl,
    dataUrl: dataUrl,
    edits: {
      rotation: 0,
      mirror: false,
      flip: false,
      brightness: 100,
      contrast: 100,
      bw: false,
      grayscale: false,
      sharpen: false,
      autoEnhance: false
    }
  };
  pages.push(newPage);

  // Show pages workspace
  cameraWorkspace.classList.add('hidden');
  pagesWorkspace.classList.remove('hidden');
  pagesWorkspace.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Select the new page
  currentPageIdx = pages.length - 1;
  renderPagesList();
  renderLivePreview();
  loadPageIntoEditor(currentPageIdx);
  updateCounts();

  stopCamera();
});

// ============================================================
// PAGES WORKSPACE RENDERING
// ============================================================
function renderPagesList() {
  pagesList.innerHTML = '';

  pages.forEach((page, idx) => {
    const thumb = document.createElement('div');
    thumb.className = 'page-thumb';
    if (idx === currentPageIdx) thumb.classList.add('active');
    thumb.draggable = true;
    thumb.dataset.idx = idx;

    const img = document.createElement('img');
    img.src = page.dataUrl;
    img.alt = 'Page ' + (idx + 1);
    thumb.appendChild(img);

    const numBadge = document.createElement('div');
    numBadge.className = 'page-thumb-num';
    numBadge.textContent = idx + 1;
    thumb.appendChild(numBadge);

    const del = document.createElement('button');
    del.className = 'page-thumb-delete';
    del.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    del.addEventListener('click', e => {
      e.stopPropagation();
      deletePage(idx);
    });
    thumb.appendChild(del);

    thumb.addEventListener('click', () => {
      currentPageIdx = idx;
      renderPagesList();
      loadPageIntoEditor(idx);
    });

    // Drag & drop reorder
    thumb.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', String(idx));
      thumb.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    thumb.addEventListener('dragend', () => {
      thumb.classList.remove('dragging');
      document.querySelectorAll('.page-thumb.drag-over').forEach(t => t.classList.remove('drag-over'));
    });

    thumb.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!thumb.classList.contains('dragging')) {
        thumb.classList.add('drag-over');
      }
    });

    thumb.addEventListener('dragleave', () => {
      thumb.classList.remove('drag-over');
    });

    thumb.addEventListener('drop', e => {
      e.preventDefault();
      thumb.classList.remove('drag-over');
      const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
      const toIdx = idx;
      if (isNaN(fromIdx) || fromIdx === toIdx) return;

      const [moved] = pages.splice(fromIdx, 1);
      pages.splice(toIdx, 0, moved);

      // Adjust current index
      if (currentPageIdx === fromIdx) currentPageIdx = toIdx;
      else if (fromIdx < currentPageIdx && toIdx >= currentPageIdx) currentPageIdx--;
      else if (fromIdx > currentPageIdx && toIdx <= currentPageIdx) currentPageIdx++;

      renderPagesList();
      renderLivePreview();
      updateCounts();
    });

    pagesList.appendChild(thumb);
  });
}

function deletePage(idx) {
  if (pages.length <= 1) {
    // Don't allow deleting the last page — just close workspace
    pages.splice(idx, 1);
    pagesWorkspace.classList.add('hidden');
    renderPagesList();
    renderLivePreview();
    updateCounts();
    return;
  }

  pages.splice(idx, 1);
  if (currentPageIdx >= pages.length) currentPageIdx = pages.length - 1;
  if (currentPageIdx === idx) currentPageIdx = Math.max(0, currentPageIdx - 1);

  renderPagesList();
  renderLivePreview();
  loadPageIntoEditor(currentPageIdx);
  updateCounts();
}

function updateCounts() {
  pageCountBadge.textContent = pages.length;
  pageCountPanel.textContent = pages.length;
  estTotalPages.textContent = pages.length;
  livePreviewInfo.textContent = pages.length + ' page' + (pages.length !== 1 ? 's' : '');
  createPdfBtn.disabled = pages.length === 0;
  updateEstimate();
}

// ============================================================
// IMAGE EDITOR — load page into preview canvas
// ============================================================
function loadPageIntoEditor(idx) {
  if (idx < 0 || idx >= pages.length) return;
  currentPageIdx = idx;
  editorPageNum.textContent = idx + 1;

  const page = pages[idx];
  editState = page.edits || {
    rotation: 0, mirror: false, flip: false,
    brightness: 100, contrast: 100,
    bw: false, grayscale: false, sharpen: false, autoEnhance: false
  };

  // Sync sliders
  brightnessSlider.value = editState.brightness;
  brightnessVal.textContent = editState.brightness + '%';
  updateRangeFill(brightnessSlider, brightnessFill, editState.brightness, 20, 200);
  contrastSlider.value = editState.contrast;
  contrastVal.textContent = editState.contrast + '%';
  updateRangeFill(contrastSlider, contrastFill, editState.contrast, 20, 200);

  // Load image and apply edits
  const img = new Image();
  img.onload = () => {
    // Draw before-canvas
    drawToCanvas(previewCanvasBefore, img, { ...editState, rotation: 0, mirror: false, flip: false, brightness: 100, contrast: 100, bw: false, grayscale: false, sharpen: false, autoEnhance: false });
    // Draw after-canvas
    drawToCanvas(previewCanvas, img, editState);
    // Update page's dataUrl with the processed version
    page.dataUrl = previewCanvas.toDataURL('image/jpeg', 0.92);
    renderLivePreview();
  };
  img.src = page.originalDataUrl;
}

function drawToCanvas(canvas, img, edits) {
  const ctx = canvas.getContext('2d');

  let w = img.naturalWidth;
  let h = img.naturalHeight;

  // If rotation is 90 or 270, swap dimensions
  const rot = ((edits.rotation || 0) % 360 + 360) % 360;
  const swap = rot === 90 || rot === 270;

  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rot * Math.PI) / 180);

  // Mirror = horizontal flip; Flip = vertical flip
  const scaleX = edits.mirror ? -1 : 1;
  const scaleY = edits.flip ? -1 : 1;
  ctx.scale(scaleX, scaleY);

  // Build filter string for canvas
  const filters = [];
  if (edits.bw) filters.push('grayscale(100%)');
  else if (edits.grayscale) filters.push('grayscale(100%)');
  if (edits.brightness !== 100) filters.push(`brightness(${edits.brightness}%)`);
  if (edits.contrast !== 100) filters.push(`contrast(${edits.contrast}%)`);

  // Auto enhance: boost brightness slightly and contrast
  if (edits.autoEnhance) {
    filters.push('brightness(105%)');
    filters.push('contrast(115%)');
  }

  ctx.filter = filters.length > 0 ? filters.join(' ') : 'none';

  ctx.drawImage(img, -w / 2, -h / 2, w, h);

  ctx.restore();

  // Sharpen: apply convolution after drawing
  if (edits.sharpen) {
    applySharpen(canvas);
  }

  // Black & white threshold for document-like output
  if (edits.bw) {
    applyBWThreshold(canvas, 150);
  }
}

function applySharpen(canvas) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const w = canvas.width;
  const h = canvas.height;
  const output = new Uint8ClampedArray(data);

  // Sharpen kernel: [0,-1,0, -1,5,-1, 0,-1,0]
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;

      for (let c = 0; c < 3; c++) {
        const center = data[idx + c];
        const top = data[((y - 1) * w + x) * 4 + c];
        const bottom = data[((y + 1) * w + x) * 4 + c];
        const left = data[(y * w + (x - 1)) * 4 + c];
        const right = data[(y * w + (x + 1)) * 4 + c];

        let val = center * 5 - top - bottom - left - right;
        if (val < 0) val = 0;
        if (val > 255) val = 255;
        output[idx + c] = val;
      }
    }
  }

  imageData.data.set(output);
  ctx.putImageData(imageData, 0, 0);
}

function applyBWThreshold(canvas, threshold) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const val = gray > threshold ? 255 : 0;
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
  }

  ctx.putImageData(imageData, 0, 0);
}

function updateRangeFill(slider, fill, value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  if (fill) fill.style.width = pct + '%';
}

// ============================================================
// EDITOR TOOLBAR
// ============================================================
editorToolbar.addEventListener('click', e => {
  const btn = e.target.closest('.edit-tool');
  if (!btn) return;
  const tool = btn.dataset.tool;

  const page = pages[currentPageIdx];
  if (!page) return;

  const edits = page.edits;

  if (tool === 'rotate-left') {
    edits.rotation = (edits.rotation - 90) % 360;
  } else if (tool === 'rotate-right') {
    edits.rotation = (edits.rotation + 90) % 360;
  } else if (tool === 'mirror') {
    edits.mirror = !edits.mirror;
  } else if (tool === 'flip') {
    edits.flip = !edits.flip;
  } else if (tool === 'bw') {
    edits.bw = !edits.bw;
    if (edits.bw) edits.grayscale = false;
  } else if (tool === 'grayscale') {
    edits.grayscale = !edits.grayscale;
    if (edits.grayscale) edits.bw = false;
  } else if (tool === 'sharpen') {
    edits.sharpen = !edits.sharpen;
  } else if (tool === 'auto-enhance') {
    edits.autoEnhance = !edits.autoEnhance;
  } else if (tool === 'reset') {
    edits.rotation = 0;
    edits.mirror = false;
    edits.flip = false;
    edits.brightness = 100;
    edits.contrast = 100;
    edits.bw = false;
    edits.grayscale = false;
    edits.sharpen = false;
    edits.autoEnhance = false;
    brightnessSlider.value = 100;
    contrastSlider.value = 100;
    brightnessVal.textContent = '100%';
    contrastVal.textContent = '100%';
    updateRangeFill(brightnessSlider, brightnessFill, 100, 20, 200);
    updateRangeFill(contrastSlider, contrastFill, 100, 20, 200);
  } else if (tool === 'crop') {
    // Simple crop: prompt user for percentage crop from edges
    cropPage(page);
    return;
  }

  // Update UI state for toggles
  btn.classList.toggle('active', tool === 'bw' ? edits.bw :
    tool === 'grayscale' ? edits.grayscale :
    tool === 'sharpen' ? edits.sharpen :
    tool === 'auto-enhance' ? edits.autoEnhance :
    tool === 'mirror' ? edits.mirror :
    tool === 'flip' ? edits.flip : false);

  loadPageIntoEditor(currentPageIdx);
});

function cropPage(page) {
  // Simple crop: crop 5% from each edge
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    const cropPct = 0.05;
    const sx = img.width * cropPct;
    const sy = img.height * cropPct;
    const sw = img.width * (1 - cropPct * 2);
    const sh = img.height * (1 - cropPct * 2);

    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    page.originalDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    page.dataUrl = page.originalDataUrl;
    loadPageIntoEditor(currentPageIdx);
  };
  img.src = page.originalDataUrl;
}

// Brightness / Contrast sliders
brightnessSlider.addEventListener('input', () => {
  const page = pages[currentPageIdx];
  if (!page) return;
  const v = parseInt(brightnessSlider.value, 10);
  page.edits.brightness = v;
  brightnessVal.textContent = v + '%';
  updateRangeFill(brightnessSlider, brightnessFill, v, 20, 200);
  redrawCurrentEditor();
});

contrastSlider.addEventListener('input', () => {
  const page = pages[currentPageIdx];
  if (!page) return;
  const v = parseInt(contrastSlider.value, 10);
  page.edits.contrast = v;
  contrastVal.textContent = v + '%';
  updateRangeFill(contrastSlider, contrastFill, v, 20, 200);
  redrawCurrentEditor();
});

function redrawCurrentEditor() {
  const page = pages[currentPageIdx];
  if (!page) return;
  const img = new Image();
  img.onload = () => {
    drawToCanvas(previewCanvas, img, page.edits);
    page.dataUrl = previewCanvas.toDataURL('image/jpeg', 0.92);
    renderLivePreview();
  };
  img.src = page.originalDataUrl;
}

// Before / after toggle
beforeAfterToggleBtn.addEventListener('click', () => {
  previewPaneBefore.classList.toggle('hidden');
});

// Delete current page
deletePageBtn.addEventListener('click', () => {
  deletePage(currentPageIdx);
});

// ============================================================
// LIVE PREVIEW STRIP
// ============================================================
function renderLivePreview() {
  livePreviewPages.innerHTML = '';
  pages.forEach((page, idx) => {
    const thumb = document.createElement('div');
    thumb.className = 'live-preview-thumb';
    const img = document.createElement('img');
    img.src = page.dataUrl;
    img.alt = 'Page ' + (idx + 1);
    thumb.appendChild(img);

    const num = document.createElement('div');
    num.className = 'live-preview-thumb-num';
    num.textContent = idx + 1;
    thumb.appendChild(num);

    livePreviewPages.appendChild(thumb);
  });
}

// ============================================================
// PDF SETTINGS
// ============================================================
orientationSeg.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  orientationSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
});

function getOrientation() {
  const active = orientationSeg.querySelector('.seg-btn.active');
  return active ? active.dataset.value : 'portrait';
}

function getPageDimensions() {
  const size = pageSizeSelect.value;
  const orientation = getOrientation();

  let w, h;
  switch (size) {
    case 'a3': w = 297; h = 420; break;
    case 'letter': w = 215.9; h = 279.4; break;
    case 'legal': w = 215.9; h = 355.6; break;
    case 'auto': return null; // handled per-image
    case 'a4':
    default: w = 210; h = 297; break;
  }

  if (orientation === 'landscape') [w, h] = [h, w];
  return { w, h };
}

function updateEstimate() {
  if (pages.length === 0) {
    estSize.textContent = '—';
    return;
  }

  // Rough estimate: average size per page based on quality
  const quality = parseFloat(qualitySelect.value);
  const compression = compressionSelect.value;
  const compFactor = { none: 1, medium: 0.7, high: 0.45 }[compression] || 0.7;

  // Base: ~300KB per page at high quality
  const basePerPage = 300 * 1024;
  const perPage = basePerPage * quality * compFactor;
  const total = Math.round(perPage * pages.length);

  estSize.textContent = '≈ ' + formatBytes(total);
}

pageSizeSelect.addEventListener('change', updateEstimate);
marginSelect.addEventListener('change', updateEstimate);
qualitySelect.addEventListener('change', updateEstimate);
compressionSelect.addEventListener('change', updateEstimate);
orientationSeg.addEventListener('click', updateEstimate);

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ============================================================
// CREATE PDF
// ============================================================
createPdfBtn.addEventListener('click', async () => {
  if (pages.length === 0) return;
  if (isCreatingPdf) return;
  isCreatingPdf = true;
  createPdfBtn.disabled = true;

  createOverlay.classList.remove('hidden');
  setProgress(0);
  createStatus.textContent = 'Preparing pages…';

  // Launch flying cards animation
  buildFlyingCards();

  await new Promise(r => setTimeout(r, 200));

  try {
    await buildPdf();
  } catch (err) {
    console.error('PDF creation failed:', err);
    createOverlay.classList.add('hidden');
    createPdfBtn.disabled = false;
    isCreatingPdf = false;
    alert('PDF creation failed: ' + err.message);
    return;
  }

  createOverlay.classList.add('hidden');
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);
  launchConfetti();

  // Show result
  showResult();
  createPdfBtn.disabled = false;
  isCreatingPdf = false;
});

let isCreatingPdf = false;

function buildFlyingCards() {
  createPagesRow.innerHTML = '';
  const list = pages.slice(0, 8);
  list.forEach((page, i) => {
    const card = document.createElement('div');
    card.className = 'create-flying-card';
    const angle = (i / list.length) * Math.PI * 2 + Math.random() * 0.6;
    const radius = 200 + Math.random() * 100;
    card.style.setProperty('--sx', Math.cos(angle) * radius + 'px');
    card.style.setProperty('--sy', Math.sin(angle) * radius + 'px');
    card.style.setProperty('--rot', (Math.random() * 60 - 30) + 'deg');
    card.style.animationDelay = (i * 0.1) + 's';
    createPagesRow.appendChild(card);
  });
}

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnCreateParticle() {
  const p = document.createElement('div');
  p.className = 'create-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 140;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  createParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

async function buildPdf() {
  const { jsPDF } = window.jspdf;

  const quality = parseFloat(qualitySelect.value);
  const compression = compressionSelect.value;
  const margin = parseInt(marginSelect.value, 10);
  const orientation = getOrientation();
  const dims = getPageDimensions();

  let pdf = null;

  for (let i = 0; i < pages.length; i++) {
    createStatus.textContent = `Adding page ${i + 1} of ${pages.length}…`;

    // Get the processed image
    const img = await loadImage(pages[i].dataUrl);

    let pageW, pageH;
    if (dims) {
      pageW = dims.w;
      pageH = dims.h;
    } else {
      // Auto: size page to image aspect ratio at 210mm width
      const aspect = img.width / img.height;
      pageW = 210;
      pageH = pageW / aspect;
    }

    const pdfOrientation = pageW > pageH ? 'landscape' : 'portrait';
    const format = [pageW, pageH];

    if (i === 0) {
      pdf = new jsPDF({
        orientation: pdfOrientation,
        unit: 'mm',
        format: format
      });
    } else {
      pdf.addPage(format, pdfOrientation);
    }

    const usableW = pageW - margin * 2;
    const usableH = pageH - margin * 2;

    // Fit image preserving aspect ratio
    const imgAspect = img.width / img.height;
    const pageAspect = usableW / usableH;

    let drawW, drawH, drawX, drawY;
    if (imgAspect > pageAspect) {
      drawW = usableW;
      drawH = usableW / imgAspect;
    } else {
      drawH = usableH;
      drawW = usableH * imgAspect;
    }
    drawX = margin + (usableW - drawW) / 2;
    drawY = margin + (usableH - drawH) / 2;

    // Add image
    const imgData = pages[i].dataUrl;
    pdf.addImage(imgData, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');

    // Progress
    const progress = ((i + 1) / pages.length) * 100;
    setProgress(progress);
    if (i % 3 === 0) spawnCreateParticle();

    await new Promise(r => setTimeout(r, 80));
  }

  // Save as blob
  createStatus.textContent = 'Finalizing PDF…';
  const blob = pdf.output('blob');
  currentPdfBlob = blob;

  // Load into PDF.js for preview
  let previewDocLib = null;
  try {
    const ab = await blob.arrayBuffer();
    previewDocLib = await pdfjsLib.getDocument({ data: ab.slice(0) }).promise;
  } catch (e) { console.warn('Preview doc load failed:', e); }

  const customName = outputNameInput.value.trim();
  const baseName = customName ? customName.replace(/\.pdf$/i, '') : 'Camera_Scan';

  currentPdfResult = {
    name: baseName + '.pdf',
    size: blob.size,
    pdfDoc: previewDocLib,
    totalPages: pages.length,
    createdAt: new Date()
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function showResult() {
  if (!currentPdfResult) return;
  resultTotalPages.textContent = currentPdfResult.totalPages;
  resultSize.textContent = formatBytes(currentPdfResult.size);
  resultName.textContent = currentPdfResult.name;
  resultTime.textContent = currentPdfResult.createdAt.toLocaleTimeString();

  previewBtn.disabled = !currentPdfResult.pdfDoc;
  previewBtn.style.opacity = currentPdfResult.pdfDoc ? '1' : '0.5';

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function launchConfetti() {
  confettiLayer.classList.remove('hidden');
  confettiLayer.innerHTML = '';
  const colors = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0', '#10B981', '#F59E0B'];
  for (let i = 0; i < 70; i++) {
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

// ============================================================
// DOWNLOAD
// ============================================================
downloadBtn.addEventListener('click', () => {
  if (!currentPdfBlob || !currentPdfResult) return;
  const url = URL.createObjectURL(currentPdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = currentPdfResult.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ============================================================
// PREVIEW MODAL
// ============================================================
previewBtn.addEventListener('click', () => {
  if (!currentPdfResult || !currentPdfResult.pdfDoc) return;
  openPreview(currentPdfResult.pdfDoc, currentPdfResult.name);
});

async function openPreview(pdfDocToPreview, title) {
  previewDoc = pdfDocToPreview;
  previewPage = 1;
  previewZoom = 1;
  previewRotation = 0;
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
    const baseViewport = page.getViewport({ scale: 1, rotation: previewRotation });

    const containerWidth = previewModalBody.clientWidth - 60;
    const fitScale = Math.min(1.5, containerWidth / baseViewport.width);
    const scale = fitScale * previewZoom;

    const viewport = page.getViewport({ scale, rotation: previewRotation });
    previewModalCanvas.width = Math.floor(viewport.width);
    previewModalCanvas.height = Math.floor(viewport.height);

    const ctx = previewModalCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, previewModalCanvas.width, previewModalCanvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    currentPageNum.textContent = previewPage;
    prevPageBtnModal.disabled = previewPage <= 1;
    nextPageBtnModal.disabled = previewPage >= previewDoc.numPages;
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
  previewRotation = 0;
}

closePreviewBtn.addEventListener('click', closePreview);
previewModal.querySelector('.preview-modal-backdrop').addEventListener('click', closePreview);

prevPageBtnModal.addEventListener('click', async () => {
  if (previewPage <= 1) return;
  previewPage--;
  await renderPreviewPage();
});

nextPageBtnModal.addEventListener('click', async () => {
  if (previewPage >= previewDoc.numPages) return;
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

rotateViewBtn.addEventListener('click', async () => {
  previewRotation = (previewRotation + 90) % 360;
  await renderPreviewPage();
});

fullscreenBtn.addEventListener('click', () => {
  const el = previewModal.querySelector('.preview-modal-content');
  if (!document.fullscreenElement) {
    el.requestFullscreen && el.requestFullscreen().catch(err => {});
  } else {
    document.exitFullscreen && document.exitFullscreen();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !previewModal.classList.contains('hidden')) closePreview();
  if (!previewModal.classList.contains('hidden')) {
    if (e.key === 'ArrowLeft') prevPageBtnModal.click();
    if (e.key === 'ArrowRight') nextPageBtnModal.click();
  }
});

// ============================================================
// SCAN ANOTHER
// ============================================================
scanAnotherBtn.addEventListener('click', () => {
  // Reset everything
  pages = [];
  currentPageIdx = 0;
  currentPdfBlob = null;
  currentPdfResult = null;
  resultPanel.classList.add('hidden');
  pagesWorkspace.classList.add('hidden');
  cameraWorkspace.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  startCamera();
});

// ============================================================
// FAQ + MOBILE MENU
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
  updateEstimate();
}

init();