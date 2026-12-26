/* ============================================================
   script.js — CrafterTools · Add Page Numbers to PDF
   Uses PDF.js (page count + preview rendering) and
   pdf-lib (drawing page numbers). Everything runs in the browser.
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
const fileWillNumberEl = document.getElementById('fileWillNumber');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

// Format
const formatGrid       = document.getElementById('formatGrid');
const customFormatWrap = document.getElementById('customFormatWrap');
const customFormatInput = document.getElementById('customFormat');

// Numbers / range
const startNumberInput = document.getElementById('startNumber');
const pageRangeSelect  = document.getElementById('pageRange');
const customRangeWrap  = document.getElementById('customRangeWrap');
const rangeFromInput   = document.getElementById('rangeFrom');
const rangeToInput     = document.getElementById('rangeTo');

// Position
const positionGrid     = document.getElementById('positionGrid');
const positionPreviewSample = document.getElementById('positionPreviewSample');

// Font
const fontFamilySelect = document.getElementById('fontFamily');
const fontSizeSlider   = document.getElementById('fontSize');
const fontSizeValue    = document.getElementById('fontSizeValue');
const fontSizeFill     = document.getElementById('fontSizeFill');
const fontColorInput   = document.getElementById('fontColor');
const fontColorLabel   = document.getElementById('fontColorLabel');
const opacitySlider    = document.getElementById('opacity');
const opacityValue     = document.getElementById('opacityValue');
const opacityFill      = document.getElementById('opacityFill');
const styleBold        = document.getElementById('styleBold');
const styleItalic      = document.getElementById('styleItalic');
const styleUnderline   = document.getElementById('styleUnderline');

// Style
const bgColorInput     = document.getElementById('bgColor');
const bgColorLabel     = document.getElementById('bgColorLabel');
const borderColorInput = document.getElementById('borderColor');
const borderColorLabel = document.getElementById('borderColorLabel');
const styleBadge       = document.getElementById('styleBadge');
const styleBorder      = document.getElementById('styleBorder');
const styleShadow      = document.getElementById('styleShadow');

// Margins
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

// Live preview card
const livePageNumberSlot = document.getElementById('livePageNumberSlot');
const liveNumberSample   = document.getElementById('liveNumberSample');
const liveInfoFormat     = document.getElementById('liveInfoFormat');
const liveInfoPosition   = document.getElementById('liveInfoPosition');
const liveInfoStart      = document.getElementById('liveInfoStart');
const liveInfoPages      = document.getElementById('liveInfoPages');

// Output
const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveNumbering    = document.getElementById('liveNumbering');
const liveFormatShort  = document.getElementById('liveFormatShort');
const saveBtn          = document.getElementById('saveBtn');

// Save overlay
const saveOverlay      = document.getElementById('saveOverlay');
const saveParticles    = document.getElementById('saveParticles');
const savePagesRow     = document.getElementById('savePagesRow');
const saveCounterNum   = document.getElementById('saveCounterNum');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const saveStatus       = document.getElementById('saveStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

// Result
const resultPanel      = document.getElementById('resultPanel');
const resultTotal      = document.getElementById('resultTotal');
const resultNumbered   = document.getElementById('resultNumbered');
const resultFormat     = document.getElementById('resultFormat');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewBtn       = document.getElementById('previewBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const numberAnotherBtn = document.getElementById('numberAnotherBtn');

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
let outputBlob = null;       // The generated numbered PDF blob
let outputFile = null;       // { name, size, pdfDoc, numberedCount, format }
let isSaving = false;

let settings = {
  format: '1',               // '1' | '01' | 'Page 1' | 'Page 1 of 20' | 'custom'
  customFormat: '— {n} / {total} —',
  startNumber: 1,
  pageRange: 'all',          // 'all' | 'first' | 'last' | 'custom'
  rangeFrom: 1,
  rangeTo: 1,
  position: 'bottom-left',   // top-left | top-center | top-right | middle-* | bottom-*
  fontFamily: 'Helvetica',
  fontSize: 14,
  fontColor: '#0f0f1a',
  opacity: 1,
  bold: false,
  italic: false,
  underline: false,
  bgColor: '#ffffff',
  borderColor: '#6c5ce7',
  badge: false,
  border: false,
  shadow: false,
  marginTop: 24,
  marginBottom: 24,
  marginLeft: 24,
  marginRight: 24
};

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

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean, 16);
  return {
    r: ((bigint >> 16) & 255) / 255,
    g: ((bigint >> 8) & 255) / 255,
    b: (bigint & 255) / 255
  };
}

// Format a page number string given page index (0-based) and total
function formatPageNumber(pageIdx, total) {
  const displayNum = settings.startNumber + pageIdx;
  switch (settings.format) {
    case '1':     return String(displayNum);
    case '01':    return String(displayNum).padStart(2, '0');
    case 'Page 1': return `Page ${displayNum}`;
    case 'Page 1 of 20': return `Page ${displayNum} of ${total}`;
    case 'custom': {
      const tpl = settings.customFormat || '{n}';
      return tpl.replace(/\{n\}/g, String(displayNum)).replace(/\{total\}/g, String(total));
    }
    default: return String(displayNum);
  }
}

// Format label for display
function formatLabelForDisplay() {
  switch (settings.format) {
    case '1':     return '1';
    case '01':    return '01';
    case 'Page 1': return 'Page 1';
    case 'Page 1 of 20': return 'Page 1 of 20';
    case 'custom': return settings.customFormat || '{n}';
    default: return '1';
  }
}

// Determine which pages will be numbered (1-based page numbers)
function getPagesToNumber() {
  if (pdfPageCount === 0) return [];
  switch (settings.pageRange) {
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

// ---------- Live preview rendering ----------
function updateLivePreview() {
  // Update live number sample
  const pages = getPagesToNumber();
  const sampleIdx = 0;
  const sampleNum = formatPageNumber(sampleIdx, pdfPageCount || 20);
  liveNumberSample.textContent = sampleNum;

  // Apply style
  liveNumberSample.style.fontFamily = "'" + settings.fontFamily.replace('-Bold', '').replace('-Roman', '').replace('Courier', 'Courier New') + "', Poppins, sans-serif";
  liveNumberSample.style.fontSize = Math.max(8, Math.min(24, settings.fontSize * 0.8)) + 'px';
  liveNumberSample.style.color = settings.fontColor;
  liveNumberSample.style.fontWeight = (settings.bold || settings.fontFamily.includes('Bold')) ? 800 : 500;
  liveNumberSample.style.fontStyle = settings.italic ? 'italic' : 'normal';
  liveNumberSample.style.textDecoration = settings.underline ? 'underline' : 'none';
  liveNumberSample.style.opacity = settings.opacity;
  liveNumberSample.style.backgroundColor = settings.badge ? settings.bgColor : 'transparent';
  liveNumberSample.style.borderRadius = settings.badge ? '8px' : '0';
  liveNumberSample.style.border = settings.border ? '1.5px solid ' + settings.borderColor : 'none';
  liveNumberSample.style.boxShadow = settings.shadow ? '0 4px 12px rgba(0,0,0,0.15)' : 'none';
  liveNumberSample.style.padding = settings.badge ? '4px 10px' : '2px 4px';

  // Position the live number sample
  const slot = livePageNumberSlot;
  const [vPos, hPos] = settings.position.split('-');
  slot.style.top = '';
  slot.style.bottom = '';
  slot.style.left = '';
  slot.style.right = '';
  slot.style.transform = '';

  switch (vPos) {
    case 'top':    slot.style.top = '0'; break;
    case 'middle': slot.style.top = '50%'; break;
    case 'bottom': slot.style.bottom = '0'; break;
  }
  switch (hPos) {
    case 'left':   slot.style.left = '0'; break;
    case 'center': slot.style.left = '50%'; break;
    case 'right':  slot.style.right = '0'; break;
  }

  // Apply translate for centering
  let transformX = '';
  let transformY = '';
  if (hPos === 'center') transformX = '-50%';
  if (vPos === 'middle') transformY = '-50%';
  if (transformX || transformY) {
    slot.style.transform = `translate(${transformX || '0'}, ${transformY || '0'})`;
  }

  // Update position preview sample
  positionPreviewSample.dataset.pos = settings.position;

  // Update live info panel
  liveInfoFormat.textContent = formatLabelForDisplay();
  liveInfoPosition.textContent = positionLabelForDisplay();
  liveInfoStart.textContent = settings.startNumber;
  liveInfoPages.textContent = pages.length + ' of ' + pdfPageCount;

  // Update stats
  liveTotal.textContent = pdfPageCount;
  liveNumbering.textContent = pages.length;
  liveFormatShort.textContent = formatLabelForDisplay();
  fileWillNumberEl.textContent = pages.length + ' to number';

  saveBtn.disabled = !pdfFile || pages.length === 0;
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

// ---------- Range slider fill helper ----------
function updateRangeFill(slider, fill, value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  if (fill) fill.style.width = pct + '%';
}

// ---------- Format selection ----------
formatGrid.addEventListener('click', e => {
  const btn = e.target.closest('.format-btn');
  if (!btn) return;
  formatGrid.querySelectorAll('.format-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  settings.format = btn.dataset.format;

  if (settings.format === 'custom') {
    customFormatWrap.classList.remove('hidden');
  } else {
    customFormatWrap.classList.add('hidden');
  }
  updateLivePreview();
});

customFormatInput.addEventListener('input', () => {
  settings.customFormat = customFormatInput.value || '{n}';
  updateLivePreview();
});

// ---------- Start number ----------
startNumberInput.addEventListener('input', () => {
  const v = parseInt(startNumberInput.value, 10);
  settings.startNumber = isNaN(v) || v < 1 ? 1 : Math.min(v, 9999);
  updateLivePreview();
});

// ---------- Page range ----------
pageRangeSelect.addEventListener('change', () => {
  settings.pageRange = pageRangeSelect.value;
  if (settings.pageRange === 'custom') {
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

// ---------- Font settings ----------
fontFamilySelect.addEventListener('change', () => {
  settings.fontFamily = fontFamilySelect.value;
  updateLivePreview();
});

fontSizeSlider.addEventListener('input', () => {
  const v = parseInt(fontSizeSlider.value, 10);
  settings.fontSize = v;
  fontSizeValue.textContent = v + ' pt';
  updateRangeFill(fontSizeSlider, fontSizeFill, v, 6, 48);
  updateLivePreview();
});

fontColorInput.addEventListener('input', () => {
  settings.fontColor = fontColorInput.value;
  fontColorLabel.textContent = fontColorInput.value.toUpperCase();
  updateLivePreview();
});

opacitySlider.addEventListener('input', () => {
  const v = parseInt(opacitySlider.value, 10);
  settings.opacity = v / 100;
  opacityValue.textContent = v + '%';
  updateRangeFill(opacitySlider, opacityFill, v, 10, 100);
  updateLivePreview();
});

styleBold.addEventListener('change', () => {
  settings.bold = styleBold.checked;
  updateLivePreview();
});
styleItalic.addEventListener('change', () => {
  settings.italic = styleItalic.checked;
  updateLivePreview();
});
styleUnderline.addEventListener('change', () => {
  settings.underline = styleUnderline.checked;
  updateLivePreview();
});

// ---------- Style options ----------
bgColorInput.addEventListener('input', () => {
  settings.bgColor = bgColorInput.value;
  bgColorLabel.textContent = bgColorInput.value.toUpperCase();
  updateLivePreview();
});

borderColorInput.addEventListener('input', () => {
  settings.borderColor = borderColorInput.value;
  borderColorLabel.textContent = borderColorInput.value.toUpperCase();
  updateLivePreview();
});

styleBadge.addEventListener('change', () => {
  settings.badge = styleBadge.checked;
  updateLivePreview();
});
styleBorder.addEventListener('change', () => {
  settings.border = styleBorder.checked;
  updateLivePreview();
});
styleShadow.addEventListener('change', () => {
  settings.shadow = styleShadow.checked;
  updateLivePreview();
});

// ---------- Margin controls ----------
function setupMarginSlider(slider, valEl, fillEl, key) {
  slider.addEventListener('input', () => {
    const v = parseInt(slider.value, 10);
    settings[key] = v;
    valEl.textContent = v + ' pt';
    updateRangeFill(slider, fillEl, v, 0, 100);
    updateLivePreview();
  });
}

setupMarginSlider(marginTopSlider, marginTopVal, marginTopFill, 'marginTop');
setupMarginSlider(marginBottomSlider, marginBottomVal, marginBottomFill, 'marginBottom');
setupMarginSlider(marginLeftSlider, marginLeftVal, marginLeftFill, 'marginLeft');
setupMarginSlider(marginRightSlider, marginRightVal, marginRightFill, 'marginRight');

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

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  saveOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pdfThumbCanvas.width = 0;
  pdfThumbCanvas.height = 0;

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

// Build the row of flying cards (one per numbered page, capped at 8)
function buildFlyingCards(pages) {
  savePagesRow.innerHTML = '';
  const list = pages.slice(0, 8);

  list.forEach((pageNum, i) => {
    const card = document.createElement('div');
    card.className = 'save-flying-card';
    card.style.animationDelay = (i * 0.08) + 's';
    const idxInList = pages.indexOf(pageNum);
    const numStr = formatPageNumber(idxInList, pdfPageCount);
    const numEl = document.createElement('span');
    numEl.className = 'flying-num';
    numEl.textContent = numStr;
    card.appendChild(numEl);
    savePagesRow.appendChild(card);
  });
}

// ---------- Compute positions & draw numbers ----------
async function runSave() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument, rgb, StandardFonts, degrees } = window.PDFLib;

  const pagesToNumber = getPagesToNumber();
  if (pagesToNumber.length === 0) {
    throw new Error('No pages selected for numbering.');
  }

  // Build flying cards UI
  buildFlyingCards(pagesToNumber);

  saveStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Resolve font
  let fontName = 'Helvetica';
  if (settings.fontFamily === 'Helvetica-Bold') fontName = 'Helvetica-Bold';
  else if (settings.fontFamily === 'Times-Roman') fontName = 'Times-Roman';
  else if (settings.fontFamily === 'Times-Bold') fontName = 'Times-Bold';
  else if (settings.fontFamily === 'Courier') fontName = 'Courier';
  else if (settings.fontFamily === 'Courier-Bold') fontName = 'Courier-Bold';

  // Apply bold via font selection
  if (settings.bold && fontName === 'Helvetica') fontName = 'Helvetica-Bold';
  if (settings.bold && fontName === 'Times-Roman') fontName = 'Times-Bold';
  if (settings.bold && fontName === 'Courier') fontName = 'Courier-Bold';

  let font;
  try {
    font = await pdfDocLib.embedFont(StandardFonts[fontName] || StandardFonts.Helvetica);
  } catch (err) {
    console.warn('Font embed failed, using Helvetica:', err);
    font = await pdfDocLib.embedFont(StandardFonts.Helvetica);
  }

  const fontColorRgb = hexToRgb(settings.fontColor);
  const bgColorRgb = hexToRgb(settings.bgColor);
  const borderColorRgb = hexToRgb(settings.borderColor);
  const fontSize = settings.fontSize;
  const fontColor = rgb(fontColorRgb.r, fontColorRgb.g, fontColorRgb.b);
  const bgColor = rgb(bgColorRgb.r, bgColorRgb.g, bgColorRgb.b);
  const borderColor = rgb(borderColorRgb.r, borderColorRgb.g, borderColorRgb.b);

  const pages = pdfDocLib.getPages();

  saveStatus.textContent = 'Adding page numbers…';

  for (let i = 0; i < pagesToNumber.length; i++) {
    const pageNum = pagesToNumber[i];
    const page = pages[pageNum - 1];
    if (!page) continue;

    const { width, height } = page.getSize();

    // Get the actual rotation of the page so we draw in the correct orientation
    // pdf-lib's drawText works in the page's unrotated coordinate system.
    // To keep things simple and predictable, we draw at (x, y) in the page's
    // own media box coordinates — for rotated pages this means the text may
    // appear rotated relative to the viewer, which is typically acceptable.
    const idxInList = i;  // Which numbered page index this is (0-based)
    const numStr = formatPageNumber(idxInList, pdfDocLib.getPageCount());

    // Measure the text
    const textWidth = font.widthOfTextAtSize(numStr, fontSize);
    const textHeight = font.heightAtSize(fontSize);

    // Compute padding for badge/border
    const padX = settings.badge || settings.border ? 8 : 0;
    const padY = settings.badge || settings.border ? 5 : 0;
    const boxW = textWidth + padX * 2;
    const boxH = textHeight + padY * 2;

    // Determine anchor point based on position & margins
    let textX, textY;   // Bottom-left of text (pdf-lib uses bottom-left origin)
    let boxX, boxY;     // Bottom-left of background box

    const [vPos, hPos] = settings.position.split('-');

    // Horizontal anchor
    if (hPos === 'left') {
      boxX = settings.marginLeft;
    } else if (hPos === 'center') {
      boxX = (width - boxW) / 2;
    } else {
      boxX = width - settings.marginRight - boxW;
    }

    // Vertical anchor (pdf-lib origin is bottom-left, so "top" means near height)
    if (vPos === 'top') {
      boxY = height - settings.marginTop - boxH;
    } else if (vPos === 'middle') {
      boxY = (height - boxH) / 2;
    } else {
      boxY = settings.marginBottom;
    }

    // Text position inside box
    textX = boxX + padX;
    textY = boxY + padY;

    // Draw background box
    if (settings.badge || settings.border) {
      try {
        page.drawRectangle({
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          color: settings.badge ? bgColor : undefined,
          borderColor: settings.border ? borderColor : undefined,
          borderWidth: settings.border ? 1 : 0,
          opacity: settings.badge ? settings.opacity : undefined,
          borderOpacity: settings.border ? settings.opacity : undefined,
          // Note: pdf-lib rectangle doesn't support rounded corners natively
        });
      } catch (err) {
        console.warn('Badge draw failed:', err);
      }
    }

    // Draw the text
    try {
      page.drawText(numStr, {
        x: textX,
        y: textY,
        size: fontSize,
        font: font,
        color: fontColor,
        opacity: settings.opacity
      });

      // Underline
      if (settings.underline) {
        page.drawLine({
          start: { x: textX, y: textY - 1.5 },
          end: { x: textX + textWidth, y: textY - 1.5 },
          thickness: 0.8,
          color: fontColor,
          opacity: settings.opacity
        });
      }
    } catch (err) {
      console.warn('Text draw failed on page', pageNum, err);
    }

    // Update counter & progress
    saveCounterNum.textContent = i + 1;
    saveCounterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { saveCounterNum.style.transform = 'scale(1)'; }, 150);

    const progress = ((i + 1) / pagesToNumber.length) * 100;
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
    : 'Page_Numbered_PDF';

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
    numberedCount: pagesToNumber.length,
    format: formatLabelForDisplay()
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isSaving) return;
  if (getPagesToNumber().length === 0) {
    alert('Please select at least one page to number.');
    return;
  }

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
  resultNumbered.textContent = outputFile.numberedCount;
  resultFormat.textContent = outputFile.format;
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

// ---------- Number another ----------
numberAnotherBtn.addEventListener('click', () => {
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

  // Set initial slider fills
  updateRangeFill(fontSizeSlider, fontSizeFill, settings.fontSize, 6, 48);
  updateRangeFill(opacitySlider, opacityFill, settings.opacity * 100, 10, 100);
  updateRangeFill(marginTopSlider, marginTopFill, settings.marginTop, 0, 100);
  updateRangeFill(marginBottomSlider, marginBottomFill, settings.marginBottom, 0, 100);
  updateRangeFill(marginLeftSlider, marginLeftFill, settings.marginLeft, 0, 100);
  updateRangeFill(marginRightSlider, marginRightFill, settings.marginRight, 0, 100);

  // Set initial color labels
  fontColorLabel.textContent = settings.fontColor.toUpperCase();
  bgColorLabel.textContent = settings.bgColor.toUpperCase();
  borderColorLabel.textContent = settings.borderColor.toUpperCase();

  updateLivePreview();
}

init();