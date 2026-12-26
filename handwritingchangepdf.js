/* ============================================================
   script.js — CrafterTools · Handwriting PDF Editor
   Uses PDF.js for rendering, a layered canvas editor for
   handwriting/drawing, and pdf-lib for merging annotations.
   Everything runs in the browser.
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
const fileNameEl       = document.getElementById('fileName');
const fileMetaEl       = document.getElementById('fileMeta');
const removeFileBtn    = document.getElementById('removeFileBtn');

const pagesList        = document.getElementById('pagesList');
const pageCountEl      = document.getElementById('pageCount');

const toolbar          = document.getElementById('toolbar');
const undoBtn          = document.getElementById('undoBtn');
const redoBtn          = document.getElementById('redoBtn');

const canvasArea       = document.getElementById('canvasArea');
const canvasWrap       = document.getElementById('canvasWrap');
const pdfCanvas        = document.getElementById('pdfCanvas');
const drawCanvas       = document.getElementById('drawCanvas');
const canvasHint       = document.getElementById('canvasHint');

const prevPageBtn      = document.getElementById('prevPageBtn');
const nextPageBtn      = document.getElementById('nextPageBtn');
const pageIndicator    = document.getElementById('pageIndicator');
const clearPageBtn     = document.getElementById('clearPageBtn');

const inkGrid          = document.getElementById('inkGrid');
const strokeWidthSlider = document.getElementById('strokeWidth');
const strokeWidthValue = document.getElementById('strokeWidthValue');
const strokeWidthFill  = document.getElementById('strokeWidthFill');
const opacitySlider    = document.getElementById('opacity');
const opacityValue     = document.getElementById('opacityValue');
const opacityFill      = document.getElementById('opacityFill');

const textOptions      = document.getElementById('textOptions');
const styleGrid        = document.getElementById('styleGrid');
const textSizeSlider   = document.getElementById('textSize');
const textSizeValue    = document.getElementById('textSizeValue');
const textSizeFill     = document.getElementById('textSizeFill');
const rotationSlider   = document.getElementById('rotation');
const rotationValue    = document.getElementById('rotationValue');
const rotationFill     = document.getElementById('rotationFill');
const letterSpacingSlider = document.getElementById('letterSpacing');
const letterSpacingValue = document.getElementById('letterSpacingValue');
const letterSpacingFill = document.getElementById('letterSpacingFill');
const addHandwritingBtn = document.getElementById('addHandwritingBtn');

const objectControls   = document.getElementById('objectControls');
const duplicateObjBtn  = document.getElementById('duplicateObjBtn');
const deleteObjBtn     = document.getElementById('deleteObjBtn');

const outputNameInput  = document.getElementById('outputName');
const saveBtn          = document.getElementById('saveBtn');

const saveOverlay      = document.getElementById('saveOverlay');
const saveParticles    = document.getElementById('saveParticles');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const saveStatus       = document.getElementById('saveStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultTotalPages = document.getElementById('resultTotalPages');
const resultEditedPages = document.getElementById('resultEditedPages');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewBtn       = document.getElementById('previewBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const editAnotherBtn   = document.getElementById('editAnotherBtn');

const previewModal     = document.getElementById('previewModal');
const previewModalTitle = document.getElementById('previewModalTitle');
const previewCanvas    = document.getElementById('previewCanvas');
const previewModalBody = document.getElementById('previewModalBody');
const zoomLevel        = document.getElementById('zoomLevel');
const zoomInBtn        = document.getElementById('zoomInBtn');
const zoomOutBtn       = document.getElementById('zoomOutBtn');
const fullscreenBtn    = document.getElementById('fullscreenBtn');
const closePreviewBtn  = document.getElementById('closePreviewBtn');
const prevPageBtnModal = document.getElementById('prevPageBtn');
const nextPageBtnModal = document.getElementById('nextPageBtn');
const currentPageNum   = document.getElementById('currentPageNum');
const totalPageNum     = document.getElementById('totalPageNum');

const navLinks         = document.getElementById('navLinks');
const menuToggle       = document.getElementById('menuToggle');

// ---------- Handwriting style → font family mapping ----------
const HANDWRITING_FONTS = {
  notebook: "'Patrick Hand', cursive",
  ballpen:  "'Kalam', cursive",
  fountain: "'Dancing Script', cursive",
  elegant:  "'Homemade Apple', cursive",
  casual:   "'Caveat', cursive",
  cursive:  "'Shadows Into Light', cursive",
  marker:   "'Rock Salt', cursive"
};

// ---------- State ----------
let pdfFile = null;
let pdfDoc = null;
let pdfPageCount = 0;

// Per-page annotation storage
// pageData[i] = { strokes: [...], texts: [...], pdfRender: canvas }
let pageData = [];
let currentPageIdx = 0;

// Tool state
let currentTool = 'pen';
let currentInk = '#0f0f1a';
let currentStrokeWidth = 3;
let currentOpacity = 1;
let currentStyle = 'notebook';
let currentTextSize = 32;
let currentRotation = 0;
let currentLetterSpacing = 0;

// Drawing state
let isDrawing = false;
let currentStroke = null;

// Text placement state
let pendingTextMode = false;
let textInputEl = null;

// Selection state (for hand/move tool)
let selectedObj = null;
let isDraggingObj = false;
let dragStart = null;
let objOriginalPos = null;

// Undo / redo stacks (per-page history of annotation snapshots)
let undoStack = [];
let redoStack = [];

// Preview state
let previewDoc = null;
let previewPage = 1;
let previewZoom = 1;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// Rendered page dimensions in CSS px (for coordinate mapping)
let pageRenderScale = 1;
let pageRenderWidth = 0;
let pageRenderHeight = 0;
let pageOriginalWidth = 0;
let pageOriginalHeight = 0;

// ---------- Helpers ----------
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getCurrentPage() {
  return pageData[currentPageIdx];
}

function hasAnyEdits(page) {
  if (!page) return false;
  return (page.strokes.length > 0) || (page.texts.length > 0);
}

function hasAnyEditsInDoc() {
  return pageData.some(p => hasAnyEdits(p));
}

// Snapshot current page for undo
function pushUndoSnapshot() {
  const page = getCurrentPage();
  if (!page) return;
  const snapshot = {
    pageIdx: currentPageIdx,
    strokes: JSON.parse(JSON.stringify(page.strokes)),
    texts: JSON.parse(JSON.stringify(page.texts))
  };
  undoStack.push(snapshot);
  if (undoStack.length > 50) undoStack.shift();
  redoStack = [];
  updateUndoRedoButtons();
}

function undo() {
  if (undoStack.length === 0) return;
  const page = getCurrentPage();
  // Save current state to redo
  redoStack.push({
    pageIdx: currentPageIdx,
    strokes: JSON.parse(JSON.stringify(page.strokes)),
    texts: JSON.parse(JSON.stringify(page.texts))
  });

  const snapshot = undoStack.pop();
  page.strokes = snapshot.strokes;
  page.texts = snapshot.texts;
  redrawAll();
  updateUndoRedoButtons();
  updatePageThumbEditedState(currentPageIdx);
}

function redo() {
  if (redoStack.length === 0) return;
  const page = getCurrentPage();
  undoStack.push({
    pageIdx: currentPageIdx,
    strokes: JSON.parse(JSON.stringify(page.strokes)),
    texts: JSON.parse(JSON.stringify(page.texts))
  });

  const snapshot = redoStack.pop();
  page.strokes = snapshot.strokes;
  page.texts = snapshot.texts;
  redrawAll();
  updateUndoRedoButtons();
  updatePageThumbEditedState(currentPageIdx);
}

function updateUndoRedoButtons() {
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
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
  pageData = [];
  currentPageIdx = 0;
  undoStack = [];
  redoStack = [];
  updateUndoRedoButtons();

  fileNameEl.textContent = file.name;
  fileMetaEl.textContent = 'Loading…';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    fileMetaEl.textContent = formatBytes(file.size) + ' · ' + pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');
    pageCountEl.textContent = pdfPageCount;

    // Initialize page data
    for (let i = 0; i < pdfPageCount; i++) {
      pageData.push({
        strokes: [],
        texts: [],
        pdfRender: null
      });
    }

    // Build page thumbnails
    await buildPageThumbnails();

    // Load first page
    await loadPage(0);

    workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error('Failed to load PDF:', err);
    alert('Could not read that PDF. It may be corrupted or password-protected.');
    resetUI();
  }
}

async function buildPageThumbnails() {
  pagesList.innerHTML = '';
  const targetWidth = 130;

  for (let i = 1; i <= pdfPageCount; i++) {
    try {
      const page = await pdfDoc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      const scale = targetWidth / vp.width;
      const viewport = page.getViewport({ scale });

      const thumb = document.createElement('div');
      thumb.className = 'page-thumb';
      thumb.dataset.idx = i - 1;
      if (i - 1 === currentPageIdx) thumb.classList.add('active');

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

      // Store the rendered canvas for later merging
      pageData[i - 1].pdfRender = canvas;

      thumb.appendChild(canvas);

      const numBadge = document.createElement('div');
      numBadge.className = 'page-thumb-num';
      numBadge.textContent = i;
      thumb.appendChild(numBadge);

      const editedBadge = document.createElement('div');
      editedBadge.className = 'page-thumb-edited';
      editedBadge.textContent = '✓';
      thumb.appendChild(editedBadge);

      thumb.addEventListener('click', () => {
        currentPageIdx = i - 1;
        document.querySelectorAll('.page-thumb').forEach(t => t.classList.remove('active'));
        thumb.classList.add('active');
        loadPage(i - 1);
      });

      pagesList.appendChild(thumb);
    } catch (err) {
      console.warn('Failed to render thumbnail for page', i, err);
    }
  }
}

// ---------- Load a page into the main canvas ----------
async function loadPage(pageIdx) {
  if (!pdfDoc) return;

  try {
    const page = await pdfDoc.getPage(pageIdx + 1);
    const baseViewport = page.getViewport({ scale: 1 });

    pageOriginalWidth = baseViewport.width;
    pageOriginalHeight = baseViewport.height;

    // Determine render scale to fit the canvas area nicely
    const areaWidth = Math.min(760, canvasArea.clientWidth - 60);
    pageRenderScale = areaWidth / baseViewport.width;
    pageRenderWidth = baseViewport.width * pageRenderScale;
    pageRenderHeight = baseViewport.height * pageRenderScale;

    const viewport = page.getViewport({ scale: pageRenderScale });

    // Size the wrapper
    canvasWrap.style.width = Math.floor(pageRenderWidth) + 'px';
    canvasWrap.style.height = Math.floor(pageRenderHeight) + 'px';

    // Render PDF page
    pdfCanvas.width = Math.floor(pageRenderWidth);
    pdfCanvas.height = Math.floor(pageRenderHeight);
    const pdfCtx = pdfCanvas.getContext('2d');
    pdfCtx.fillStyle = '#ffffff';
    pdfCtx.fillRect(0, 0, pdfCanvas.width, pdfCanvas.height);
    await page.render({ canvasContext: pdfCtx, viewport }).promise;

    // Size the draw canvas (same dimensions)
    drawCanvas.width = Math.floor(pageRenderWidth);
    drawCanvas.height = Math.floor(pageRenderHeight);

    // Update page indicator
    pageIndicator.textContent = 'Page ' + (pageIdx + 1) + ' of ' + pdfPageCount;
    prevPageBtn.disabled = pageIdx <= 0;
    nextPageBtn.disabled = pageIdx >= pdfPageCount - 1;

    // Clear undo/redo when switching pages
    undoStack = [];
    redoStack = [];
    updateUndoRedoButtons();

    // Clear any selection
    selectedObj = null;
    updateObjectControls();

    // Redraw annotations
    redrawAll();
  } catch (err) {
    console.error('Failed to load page:', err);
  }
}

// ---------- Redraw all annotations on current page ----------
function redrawAll() {
  const ctx = drawCanvas.getContext('2d');
  ctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);

  const page = getCurrentPage();
  if (!page) return;

  // Draw strokes
  page.strokes.forEach(stroke => drawStroke(ctx, stroke));

  // Draw text objects
  page.texts.forEach(txt => drawTextObject(ctx, txt));

  // Draw selection box if applicable
  if (selectedObj) drawSelectionBox(ctx, selectedObj);

  canvasHint.classList.toggle('hidden', hasAnyEdits(page));
}

function drawStroke(ctx, stroke) {
  if (!stroke.points || stroke.points.length === 0) return;

  ctx.save();
  ctx.globalAlpha = stroke.opacity;
  ctx.strokeStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = stroke.opacity * 0.5;
  }

  ctx.beginPath();
  const pts = stroke.points;

  if (pts.length === 1) {
    ctx.arc(pts[0].x, pts[0].y, stroke.width / 2, 0, Math.PI * 2);
    ctx.fillStyle = stroke.color;
    ctx.fill();
  } else {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTextObject(ctx, obj) {
  ctx.save();
  ctx.globalAlpha = obj.opacity;

  const family = HANDWRITING_FONTS[obj.style] || HANDWRITING_FONTS.notebook;
  ctx.font = `${obj.fontSize}px ${family}`;
  ctx.fillStyle = obj.color;
  ctx.textBaseline = 'top';

  ctx.translate(obj.x, obj.y);
  ctx.rotate((obj.rotation * Math.PI) / 180);

  // Draw each line
  const lines = obj.text.split('\n');
  const lineHeight = obj.fontSize * 1.2;

  lines.forEach((line, i) => {
    if (obj.letterSpacing !== 0) {
      // Manual letter spacing
      let cursorX = 0;
      for (const ch of line) {
        ctx.fillText(ch, cursorX, i * lineHeight);
        cursorX += ctx.measureText(ch).width + obj.letterSpacing;
      }
    } else {
      ctx.fillText(line, 0, i * lineHeight);
    }
  });

  ctx.restore();
}

function drawSelectionBox(ctx, obj) {
  if (obj.type === 'text') {
    const family = HANDWRITING_FONTS[obj.style] || HANDWRITING_FONTS.notebook;
    ctx.save();
    ctx.font = `${obj.fontSize}px ${family}`;
    const lines = obj.text.split('\n');
    const maxWidth = Math.max(...lines.map(l => ctx.measureText(l).width)) + 10;
    const height = obj.fontSize * 1.2 * lines.length + 10;

    ctx.translate(obj.x, obj.y);
    ctx.rotate((obj.rotation * Math.PI) / 180);

    ctx.strokeStyle = '#6C5CE7';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(-5, -5, maxWidth, height);
    ctx.restore();
  }
}

// ---------- Canvas pointer events ----------
function getCanvasCoords(e) {
  const rect = drawCanvas.getBoundingClientRect();
  const scaleX = drawCanvas.width / rect.width;
  const scaleY = drawCanvas.height / rect.height;

  let clientX, clientY;
  if (e.touches && e.touches.length > 0) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }

  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

drawCanvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  const pt = getCanvasCoords(e);

  if (pendingTextMode) {
    // Place a text box at click position
    showTextInput(pt.x, pt.y);
    return;
  }

  if (currentTool === 'hand' || currentTool === 'eraser') {
    // Try to select an object
    const hit = hitTestObject(pt);
    if (hit) {
      selectedObj = hit;
      isDraggingObj = true;
      dragStart = pt;
      objOriginalPos = hit.type === 'stroke'
        ? JSON.parse(JSON.stringify(hit.points))
        : { x: hit.x, y: hit.y };
      updateObjectControls();
      redrawAll();
    } else {
      selectedObj = null;
      updateObjectControls();
      redrawAll();
    }
    return;
  }

  if (currentTool === 'eraser') return;

  // Start drawing
  pushUndoSnapshot();
  isDrawing = true;
  currentStroke = {
    tool: currentTool,
    color: currentInk,
    width: currentTool === 'marker' ? currentStrokeWidth * 2.5 : currentStrokeWidth,
    opacity: currentTool === 'highlighter' ? currentOpacity * 0.45 : currentOpacity,
    points: [pt]
  };
  getCurrentPage().strokes.push(currentStroke);
  redrawAll();
});

drawCanvas.addEventListener('pointermove', e => {
  if (!drawCanvas.hasPointerCapture && e.pointerId !== undefined) {
    try { drawCanvas.setPointerCapture(e.pointerId); } catch (err) {}
  }

  const pt = getCanvasCoords(e);

  if (isDraggingObj && selectedObj) {
    const dx = pt.x - dragStart.x;
    const dy = pt.y - dragStart.y;

    if (selectedObj.type === 'text') {
      selectedObj.x = objOriginalPos.x + dx;
      selectedObj.y = objOriginalPos.y + dy;
    } else if (selectedObj.type === 'stroke') {
      selectedObj.points.forEach((p, i) => {
        p.x = objOriginalPos[i].x + dx;
        p.y = objOriginalPos[i].y + dy;
      });
    }
    redrawAll();
    return;
  }

  if (!isDrawing || !currentStroke) return;

  // Add point
  const lastPt = currentStroke.points[currentStroke.points.length - 1];
  const dist = Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y);
  if (dist < 1.5) return;

  currentStroke.points.push(pt);
  redrawAll();
});

drawCanvas.addEventListener('pointerup', e => {
  if (isDraggingObj) {
    isDraggingObj = false;
    return;
  }
  if (isDrawing) {
    isDrawing = false;
    currentStroke = null;
    updatePageThumbEditedState(currentPageIdx);
  }
});

drawCanvas.addEventListener('pointerleave', e => {
  if (isDrawing) {
    isDrawing = false;
    currentStroke = null;
    updatePageThumbEditedState(currentPageIdx);
  }
  if (isDraggingObj) {
    isDraggingObj = false;
  }
});

drawCanvas.addEventListener('pointercancel', e => {
  if (isDrawing) {
    isDrawing = false;
    currentStroke = null;
  }
  if (isDraggingObj) {
    isDraggingObj = false;
  }
});

// ---------- Hit testing ----------
function hitTestObject(pt) {
  const page = getCurrentPage();
  if (!page) return null;

  // Check text objects first (on top)
  for (let i = page.texts.length - 1; i >= 0; i--) {
    const t = page.texts[i];
    const ctx = drawCanvas.getContext('2d');
    ctx.save();
    const family = HANDWRITING_FONTS[t.style] || HANDWRITING_FONTS.notebook;
    ctx.font = `${t.fontSize}px ${family}`;
    const lines = t.text.split('\n');
    const w = Math.max(...lines.map(l => ctx.measureText(l).width));
    const h = t.fontSize * 1.2 * lines.length;
    ctx.restore();

    if (pt.x >= t.x && pt.x <= t.x + w && pt.y >= t.y && pt.y <= t.y + h) {
      return { type: 'text', ref: t };
    }
  }

  // Check strokes
  for (let i = page.strokes.length - 1; i >= 0; i--) {
    const s = page.strokes[i];
    for (const p of s.points) {
      if (Math.hypot(p.x - pt.x, p.y - pt.y) < Math.max(10, s.width)) {
        return { type: 'stroke', ref: s };
      }
    }
  }

  return null;
}

// Fix selection: make hitTestObject return the actual object with type attached
// We'll wrap selectedObj with a type marker.
const originalHitTest = hitTestObject;
hitTestObject = function(pt) {
  const page = getCurrentPage();
  if (!page) return null;

  const ctx = drawCanvas.getContext('2d');

  for (let i = page.texts.length - 1; i >= 0; i--) {
    const t = page.texts[i];
    ctx.save();
    const family = HANDWRITING_FONTS[t.style] || HANDWRITING_FONTS.notebook;
    ctx.font = `${t.fontSize}px ${family}`;
    const lines = t.text.split('\n');
    const w = Math.max(...lines.map(l => ctx.measureText(l).width));
    const h = t.fontSize * 1.2 * lines.length;
    ctx.restore();

    if (pt.x >= t.x - 5 && pt.x <= t.x + w + 5 && pt.y >= t.y - 5 && pt.y <= t.y + h + 5) {
      return { type: 'text', ref: t };
    }
  }

  for (let i = page.strokes.length - 1; i >= 0; i--) {
    const s = page.strokes[i];
    for (const p of s.points) {
      if (Math.hypot(p.x - pt.x, p.y - pt.y) < Math.max(10, s.width)) {
        return { type: 'stroke', ref: s };
      }
    }
  }

  return null;
};

// Update updateObjectControls to use selectedObj
function updateObjectControls() {
  if (selectedObj) {
    objectControls.classList.remove('hidden');
  } else {
    objectControls.classList.add('hidden');
  }
}

// Duplicate / Delete
duplicateObjBtn.addEventListener('click', () => {
  if (!selectedObj) return;
  pushUndoSnapshot();
  const page = getCurrentPage();

  if (selectedObj.type === 'text') {
    const orig = selectedObj.ref;
    const copy = JSON.parse(JSON.stringify(orig));
    copy.x += 20;
    copy.y += 20;
    page.texts.push(copy);
    selectedObj = { type: 'text', ref: copy };
  } else if (selectedObj.type === 'stroke') {
    const orig = selectedObj.ref;
    const copy = JSON.parse(JSON.stringify(orig));
    copy.points = copy.points.map(p => ({ x: p.x + 20, y: p.y + 20 }));
    page.strokes.push(copy);
    selectedObj = { type: 'stroke', ref: copy };
  }

  redrawAll();
  updatePageThumbEditedState(currentPageIdx);
});

deleteObjBtn.addEventListener('click', () => {
  if (!selectedObj) return;
  pushUndoSnapshot();
  const page = getCurrentPage();

  if (selectedObj.type === 'text') {
    const idx = page.texts.indexOf(selectedObj.ref);
    if (idx !== -1) page.texts.splice(idx, 1);
  } else if (selectedObj.type === 'stroke') {
    const idx = page.strokes.indexOf(selectedObj.ref);
    if (idx !== -1) page.strokes.splice(idx, 1);
  }

  selectedObj = null;
  updateObjectControls();
  redrawAll();
  updatePageThumbEditedState(currentPageIdx);
});

// ---------- Handwriting text input ----------
function showTextInput(x, y) {
  // Remove existing input if any
  if (textInputEl) textInputEl.remove();

  // Create inline input
  const input = document.createElement('textarea');
  input.placeholder = 'Type your handwriting here…';
  input.style.position = 'absolute';
  input.style.left = (x / pageRenderScale) + 'px';
  input.style.top = (y / pageRenderScale) + 'px';
  input.style.padding = '6px 10px';
  input.style.border = '2px solid #6C5CE7';
  input.style.borderRadius = '8px';
  input.style.background = 'rgba(255, 255, 255, 0.95)';
  input.style.fontFamily = HANDWRITING_FONTS[currentStyle];
  input.style.fontSize = Math.max(16, currentTextSize * 0.5) + 'px';
  input.style.color = currentInk;
  input.style.zIndex = '100';
  input.style.minWidth = '200px';
  input.style.outline = 'none';
  input.style.boxShadow = '0 8px 24px rgba(108, 92, 231, 0.3)';
  input.rows = 2;

  textInputEl = input;
  canvasWrap.appendChild(input);
  input.focus();

  // Handle commit
  const commit = () => {
    if (!textInputEl) return;
    const text = textInputEl.value.trim();
    textInputEl.remove();
    textInputEl = null;

    if (text) {
      pushUndoSnapshot();
      const page = getCurrentPage();
      page.texts.push({
        type: 'text',
        text: text,
        x: x,
        y: y,
        color: currentInk,
        opacity: currentOpacity,
        fontSize: currentTextSize,
        style: currentStyle,
        rotation: currentRotation,
        letterSpacing: currentLetterSpacing
      });
      redrawAll();
      updatePageThumbEditedState(currentPageIdx);
    }

    // Exit pending text mode
    pendingTextMode = false;
    addHandwritingBtn.textContent = 'Place Handwriting';
    addHandwritingBtn.classList.remove('active');
  };

  input.addEventListener('blur', commit);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commit();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      input.value = '';
      commit();
    }
  });
}

// ---------- Toolbar ----------
toolbar.addEventListener('click', e => {
  const btn = e.target.closest('.tool-btn');
  if (!btn) return;

  if (btn.id === 'undoBtn') { undo(); return; }
  if (btn.id === 'redoBtn') { redo(); return; }

  const tool = btn.dataset.tool;
  if (!tool) return;

  toolbar.querySelectorAll('.tool-btn').forEach(b => {
    if (b.dataset.tool) b.classList.remove('active');
  });
  btn.classList.add('active');

  currentTool = tool;
  pendingTextMode = false;
  selectedObj = null;
  updateObjectControls();

  // Update cursor
  if (tool === 'pen' || tool === 'pencil' || tool === 'marker') {
    drawCanvas.style.cursor = 'crosshair';
  } else if (tool === 'highlighter') {
    drawCanvas.style.cursor = 'cell';
  } else if (tool === 'eraser') {
    drawCanvas.style.cursor = 'pointer';
  } else if (tool === 'hand') {
    drawCanvas.style.cursor = 'grab';
  } else if (tool === 'text') {
    drawCanvas.style.cursor = 'text';
  }

  // Show/hide text options
  textOptions.classList.toggle('hidden', tool !== 'text');
});

// ---------- Ink color ----------
inkGrid.addEventListener('click', e => {
  const swatch = e.target.closest('.ink-swatch');
  if (!swatch) return;
  inkGrid.querySelectorAll('.ink-swatch').forEach(s => s.classList.remove('active'));
  swatch.classList.add('active');
  currentInk = swatch.dataset.ink;
});

// ---------- Sliders ----------
function updateRangeFill(slider, fill, value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  if (fill) fill.style.width = pct + '%';
}

strokeWidthSlider.addEventListener('input', () => {
  const v = parseInt(strokeWidthSlider.value, 10);
  currentStrokeWidth = v;
  strokeWidthValue.textContent = v + ' px';
  updateRangeFill(strokeWidthSlider, strokeWidthFill, v, 1, 30);
});

opacitySlider.addEventListener('input', () => {
  const v = parseInt(opacitySlider.value, 10);
  currentOpacity = v / 100;
  opacityValue.textContent = v + '%';
  updateRangeFill(opacitySlider, opacityFill, v, 10, 100);
});

textSizeSlider.addEventListener('input', () => {
  const v = parseInt(textSizeSlider.value, 10);
  currentTextSize = v;
  textSizeValue.textContent = v + ' px';
  updateRangeFill(textSizeSlider, textSizeFill, v, 12, 120);
});

rotationSlider.addEventListener('input', () => {
  const v = parseInt(rotationSlider.value, 10);
  currentRotation = v;
  rotationValue.textContent = v + '°';
  updateRangeFill(rotationSlider, rotationFill, v, -45, 45);
});

letterSpacingSlider.addEventListener('input', () => {
  const v = parseFloat(letterSpacingSlider.value);
  currentLetterSpacing = v;
  letterSpacingValue.textContent = v + ' px';
  updateRangeFill(letterSpacingSlider, letterSpacingFill, v, -2, 10);
});

// ---------- Style buttons ----------
styleGrid.addEventListener('click', e => {
  const btn = e.target.closest('.style-btn');
  if (!btn) return;
  styleGrid.querySelectorAll('.style-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentStyle = btn.dataset.style;
});

// ---------- Add handwriting button ----------
addHandwritingBtn.addEventListener('click', () => {
  pendingTextMode = !pendingTextMode;
  if (pendingTextMode) {
    addHandwritingBtn.textContent = 'Click on canvas to place…';
    addHandwritingBtn.classList.add('active');
    drawCanvas.style.cursor = 'text';
  } else {
    addHandwritingBtn.textContent = 'Place Handwriting';
    addHandwritingBtn.classList.remove('active');
    drawCanvas.style.cursor = 'crosshair';
  }
});

// ---------- Page navigation ----------
prevPageBtn.addEventListener('click', () => {
  if (currentPageIdx <= 0) return;
  currentPageIdx--;
  document.querySelectorAll('.page-thumb').forEach((t, i) => {
    t.classList.toggle('active', i === currentPageIdx);
  });
  loadPage(currentPageIdx);
});

nextPageBtn.addEventListener('click', () => {
  if (currentPageIdx >= pdfPageCount - 1) return;
  currentPageIdx++;
  document.querySelectorAll('.page-thumb').forEach((t, i) => {
    t.classList.toggle('active', i === currentPageIdx);
  });
  loadPage(currentPageIdx);
});

clearPageBtn.addEventListener('click', () => {
  if (!getCurrentPage()) return;
  if (!hasAnyEdits(getCurrentPage())) return;
  if (!confirm('Clear all handwriting on this page?')) return;
  pushUndoSnapshot();
  getCurrentPage().strokes = [];
  getCurrentPage().texts = [];
  redrawAll();
  updatePageThumbEditedState(currentPageIdx);
});

function updatePageThumbEditedState(idx) {
  const thumb = document.querySelector(`.page-thumb[data-idx="${idx}"]`);
  if (!thumb) return;
  thumb.classList.toggle('has-edits', hasAnyEdits(pageData[idx]));
}

// ---------- File upload events ----------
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

function resetUI() {
  pdfFile = null;
  if (pdfDoc) { try { pdfDoc.destroy(); } catch (e) {} }
  pdfDoc = null;
  pdfPageCount = 0;
  pageData = [];
  currentPageIdx = 0;
  undoStack = [];
  redoStack = [];

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  saveOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pagesList.innerHTML = '';
  drawCanvas.width = 0;
  drawCanvas.height = 0;
  pdfCanvas.width = 0;
  pdfCanvas.height = 0;
}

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

// ---------- Merge handwriting into the PDF via pdf-lib ----------
async function runSave() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument } = window.PDFLib;

  saveStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  const pages = pdfDocLib.getPages();
  const editedPageIndices = [];

  saveStatus.textContent = 'Merging handwriting…';

  // For each page that has edits, render the handwriting layer to an image
  // and draw it onto the corresponding PDF page.
  for (let i = 0; i < pageData.length; i++) {
    const page = pageData[i];
    if (!hasAnyEdits(page)) continue;

    const pdfPage = pages[i];
    if (!pdfPage) continue;

    // Create an offscreen canvas at the page's original point size * 2 for crispness
    const scale = 2;
    const offCanvas = document.createElement('canvas');
    offCanvas.width = Math.floor(pageOriginalWidth * scale);
    offCanvas.height = Math.floor(pageOriginalHeight * scale);
    const offCtx = offCanvas.getContext('2d');

    offCtx.clearRect(0, 0, offCanvas.width, offCanvas.height);
    offCtx.scale(scale / pageRenderScale, scale / pageRenderScale);

    // Draw strokes
    page.strokes.forEach(stroke => drawStroke(offCtx, stroke));

    // Draw texts
    page.texts.forEach(txt => drawTextObject(offCtx, txt));

    // Convert to PNG data URL
    const dataUrl = offCanvas.toDataURL('image/png');
    const pngBytes = await fetch(dataUrl).then(r => r.arrayBuffer());
    const pngImage = await pdfDocLib.embedPng(pngBytes);

    // Get the page size in points and draw the image over the full page
    const { width, height } = pdfPage.getSize();
    pdfPage.drawImage(pngImage, {
      x: 0,
      y: 0,
      width: width,
      height: height,
      opacity: 1
    });

    editedPageIndices.push(i);
    saveStatus.textContent = `Merging page ${i + 1}…`;
    setProgress(((i + 1) / pageData.length) * 100);
    spawnSaveParticle();
  }

  saveStatus.textContent = 'Saving final PDF…';
  const outBytes = await pdfDocLib.save();
  const blob = new Blob([outBytes], { type: 'application/pdf' });

  // Custom output name
  const customName = outputNameInput.value.trim();
  const baseName = customName ? customName.replace(/\.pdf$/i, '') : 'Edited_PDF';

  // Load into PDF.js for preview
  let previewDocLib = null;
  try {
    const ab = outBytes.buffer.slice(outBytes.byteOffset, outBytes.byteOffset + outBytes.byteLength);
    previewDocLib = await pdfjsLib.getDocument({ data: ab }).promise;
  } catch (e) { console.warn('Preview doc load failed:', e); }

  return {
    blob: blob,
    name: baseName + '.pdf',
    size: blob.size,
    pdfDoc: previewDocLib,
    editedCount: editedPageIndices.length,
    totalPages: pdfDocLib.getPageCount()
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc) return;
  if (!hasAnyEditsInDoc()) {
    alert('Add some handwriting first before saving.');
    return;
  }

  saveBtn.disabled = true;
  saveOverlay.classList.remove('hidden');
  setProgress(0);
  saveStatus.textContent = 'Preparing handwriting…';

  await new Promise(r => setTimeout(r, 200));

  try {
    const result = await runSave();

    setProgress(100);
    await new Promise(r => setTimeout(r, 500));

    saveOverlay.classList.add('hidden');

    // Success check
    successCheck.classList.remove('hidden');
    setTimeout(() => successCheck.classList.add('hidden'), 800);

    launchConfetti();

    // Store result
    window.__lastResult = result;

    resultTotalPages.textContent = result.totalPages;
    resultEditedPages.textContent = result.editedCount;
    resultName.textContent = result.name;
    resultSize.textContent = formatBytes(result.size);

    previewBtn.disabled = !result.pdfDoc;
    previewBtn.style.opacity = result.pdfDoc ? '1' : '0.5';

    resultPanel.classList.remove('hidden');
    resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (err) {
    console.error('Save failed:', err);
    saveOverlay.classList.add('hidden');
    alert('Save failed: ' + err.message);
  }

  saveBtn.disabled = false;
});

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

// ---------- Download ----------
downloadBtn.addEventListener('click', () => {
  const result = window.__lastResult;
  if (!result || !result.blob) return;
  const url = URL.createObjectURL(result.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ---------- Preview modal ----------
previewBtn.addEventListener('click', () => {
  const result = window.__lastResult;
  if (!result || !result.pdfDoc) {
    alert('Preview is not available.');
    return;
  }
  openPreview(result.pdfDoc, result.name);
});

async function openPreview(pdfDocToPreview, title) {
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

fullscreenBtn.addEventListener('click', () => {
  const el = previewModal.querySelector('.preview-modal-content');
  if (!document.fullscreenElement) {
    el.requestFullscreen && el.requestFullscreen().catch(err => {});
  } else {
    document.exitFullscreen && document.exitFullscreen();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !previewModal.classList.contains('hidden')) {
    closePreview();
  }
  if (!previewModal.classList.contains('hidden')) {
    if (e.key === 'ArrowLeft') prevPageBtnModal.click();
    if (e.key === 'ArrowRight') nextPageBtnModal.click();
  }
});

// ---------- Edit another ----------
editAnotherBtn.addEventListener('click', () => {
  window.__lastResult = null;
  resultPanel.classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ---------- FAQ + mobile menu ----------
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

// ---------- Scroll reveal ----------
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

// ---------- Init ----------
function init() {
  ringFill.style.strokeDasharray = RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = RING_CIRCUMFERENCE;

  updateRangeFill(strokeWidthSlider, strokeWidthFill, currentStrokeWidth, 1, 30);
  updateRangeFill(opacitySlider, opacityFill, currentOpacity * 100, 10, 100);
  updateRangeFill(textSizeSlider, textSizeFill, currentTextSize, 12, 120);
  updateRangeFill(rotationSlider, rotationFill, currentRotation, -45, 45);
  updateRangeFill(letterSpacingSlider, letterSpacingFill, currentLetterSpacing, -2, 10);
}

init();