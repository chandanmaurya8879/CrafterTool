/* ============================================================
   script.js — CrafterTools · Edit PDF Document Information
   Uses PDF.js (page count + preview rendering) and
   pdf-lib (reading + writing metadata). Everything runs in the browser.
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
const fileChangedEl    = document.getElementById('fileChanged');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

const editCountBadge   = document.getElementById('editCountBadge');
const editTitle        = document.getElementById('editTitle');
const editAuthor       = document.getElementById('editAuthor');
const editSubject      = document.getElementById('editSubject');
const editKeywords     = document.getElementById('editKeywords');
const editCreator      = document.getElementById('editCreator');
const editLanguage     = document.getElementById('editLanguage');
const displayCreationDate = document.getElementById('displayCreationDate');
const displayModDate   = document.getElementById('displayModDate');

const counterTitle     = document.getElementById('counterTitle');
const counterAuthor    = document.getElementById('counterAuthor');
const counterSubject   = document.getElementById('counterSubject');
const counterKeywords  = document.getElementById('counterKeywords');
const counterCreator   = document.getElementById('counterCreator');

const clearAllBtn      = document.getElementById('clearAllBtn');
const restoreBtn       = document.getElementById('restoreBtn');
const sampleBtn        = document.getElementById('sampleBtn');

const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveChanged      = document.getElementById('liveChanged');
const liveUnchanged    = document.getElementById('liveUnchanged');
const saveBtn          = document.getElementById('saveBtn');

const saveOverlay      = document.getElementById('saveOverlay');
const saveParticles    = document.getElementById('saveParticles');
const saveMetadataPills = document.getElementById('saveMetadataPills');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const saveStatus       = document.getElementById('saveStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultOriginal   = document.getElementById('resultOriginal');
const resultUpdated    = document.getElementById('resultUpdated');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewUpdatedBtn = document.getElementById('previewUpdatedBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const editAnotherBtn   = document.getElementById('editAnotherBtn');

const previewModal     = document.getElementById('previewModal');
const previewModalTitle = document.getElementById('previewModalTitle');
const previewCanvas    = document.getElementById('previewCanvas');
const previewModalBody = document.getElementById('previewModalBody');
const previewInfoList  = document.getElementById('previewInfoList');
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

// ---------- Editable field definitions ----------
const EDITABLE_FIELDS = [
  { key: 'title',    input: editTitle,    counter: counterTitle,    max: 200 },
  { key: 'author',   input: editAuthor,   counter: counterAuthor,   max: 120 },
  { key: 'subject',  input: editSubject,  counter: counterSubject,  max: 200 },
  { key: 'keywords', input: editKeywords, counter: counterKeywords, max: 300 },
  { key: 'creator',  input: editCreator,  counter: counterCreator,  max: 120 },
  { key: 'language', input: editLanguage, counter: null,            max: null }
];

// ---------- State ----------
let pdfFile = null;          // The selected File object
let pdfDoc = null;           // The PDF.js document
let pdfPageCount = 0;
let originalMetadata = {};   // { title, author, subject, keywords, creator, producer, language, creationDate, modDate }
let currentMetadata = {};    // What's currently in the editable inputs
let outputBlob = null;       // The generated updated PDF blob
let outputFile = null;       // { name, size, pdfDoc, updatedCount, originalCount, metadata }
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
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Convert a PDF date like "D:20240115123045+00'00'" into a friendly string
function formatPdfDate(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  const m = s.match(/^D?:?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  if (!m) return s;
  const [, Y, Mo, D, H, Mi] = m;
  if (!Y) return s;
  const pad = n => (n || '').padStart(2, '0');
  const datePart = `${Y}-${pad(Mo || '01')}-${pad(D || '01')}`;
  const timePart = H ? ` ${pad(H)}:${pad(Mi || '00')}` : '';
  return datePart + timePart;
}

// Read metadata from a pdf-lib document
function readMetadataFromPdfLib(pdfDocLib) {
  const result = {
    title: '', author: '', subject: '', keywords: '',
    creator: '', producer: '', language: '',
    creationDate: '', modDate: ''
  };

  try {
    result.title = pdfDocLib.getTitle() || '';
    result.author = pdfDocLib.getAuthor() || '';
    result.subject = pdfDocLib.getSubject() || '';
    const kw = pdfDocLib.getKeywords();
    if (Array.isArray(kw)) result.keywords = kw.join(', ');
    else result.keywords = kw || '';
    result.creator = pdfDocLib.getCreator() || '';
    result.producer = pdfDocLib.getProducer() || '';
    result.creationDate = formatPdfDate(pdfDocLib.getCreationDate());
    result.modDate = formatPdfDate(pdfDocLib.getModificationDate());
  } catch (e) {
    console.warn('Metadata read error:', e);
  }

  // Language: pdf-lib doesn't have a first-class API for /Lang.
  // Read it directly from the catalog dictionary.
  try {
    const { PDFName } = window.PDFLib;
    const catalog = pdfDocLib.catalog;
    if (catalog && catalog.get) {
      const lang = catalog.get(PDFName.of('Lang'));
      if (lang && lang.decodeText) result.language = lang.decodeText();
      else if (lang && lang.toString) {
        // fallback — decode as hex/plain
        const raw = lang.toString();
        result.language = raw.replace(/^\(|\)$/g, '');
      }
    }
  } catch (e) {
    console.warn('Language read error:', e);
  }

  return result;
}

// Count how many editable fields differ from the original
function countChangedFields() {
  let count = 0;
  EDITABLE_FIELDS.forEach(f => {
    const orig = (originalMetadata[f.key] || '').trim();
    const curr = (f.input.value || '').trim();
    if (orig !== curr) count++;
  });
  return count;
}

// Count how many fields were present in the original document (non-empty)
function countOriginalFields() {
  return EDITABLE_FIELDS.filter(f => (originalMetadata[f.key] || '').trim() !== '').length;
}

// ---------- Live preview ----------
function updateLivePreview() {
  const total = EDITABLE_FIELDS.length;
  const changed = countChangedFields();
  const unchanged = total - changed;

  liveTotal.textContent = total;
  liveChanged.textContent = changed;
  liveUnchanged.textContent = unchanged;

  fileChangedEl.textContent = changed + ' changed';
  editCountBadge.textContent = changed + ' changed';

  saveBtn.disabled = !pdfFile || changed === 0;
}

// ---------- Character counters ----------
function updateCounter(field) {
  if (!field.counter || !field.max) return;
  const len = field.input.value.length;
  field.counter.textContent = `${len} / ${field.max}`;
  field.counter.classList.remove('warn', 'danger');
  if (len > field.max * 0.9) field.counter.classList.add('danger');
  else if (len > field.max * 0.75) field.counter.classList.add('warn');
}

// ---------- Fill inputs from currentMetadata ----------
function fillInputsFromMetadata(meta) {
  EDITABLE_FIELDS.forEach(f => {
    if (f.key === 'language') {
      // Find matching option, else add a custom one
      const val = meta.language || '';
      const options = Array.from(f.input.options).map(o => o.value);
      if (val && !options.includes(val)) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val + ' (from PDF)';
        f.input.appendChild(opt);
      }
      f.input.value = val;
    } else {
      f.input.value = meta[f.key] || '';
    }
    updateCounter(f);
  });

  displayCreationDate.textContent = meta.creationDate || 'Not available';
  displayModDate.textContent = 'Will be set to current time on save';
}

// ---------- Pull current inputs into an object ----------
function readInputsIntoMetadata() {
  const meta = {};
  EDITABLE_FIELDS.forEach(f => {
    meta[f.key] = (f.input.value || '').trim();
  });
  return meta;
}

// ---------- Input listeners ----------
EDITABLE_FIELDS.forEach(field => {
  field.input.addEventListener('input', () => {
    updateCounter(field);
    updateLivePreview();
  });
  field.input.addEventListener('change', () => {
    updateCounter(field);
    updateLivePreview();
  });
});

// ---------- Quick actions ----------
clearAllBtn.addEventListener('click', () => {
  EDITABLE_FIELDS.forEach(f => {
    f.input.value = '';
    updateCounter(f);
  });
  updateLivePreview();
});

restoreBtn.addEventListener('click', () => {
  fillInputsFromMetadata(originalMetadata);
  updateLivePreview();
});

sampleBtn.addEventListener('click', () => {
  const samples = {
    title: 'Quarterly Business Report — Q4 2026',
    author: 'CrafterTools Demo',
    subject: 'Sample PDF metadata demonstration',
    keywords: 'report, quarterly, business, sample, demo',
    creator: 'CrafterTools',
    language: 'en-US'
  };
  EDITABLE_FIELDS.forEach(f => {
    if (f.key === 'language') {
      const val = samples.language || '';
      const options = Array.from(f.input.options).map(o => o.value);
      if (val && !options.includes(val)) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = val;
        f.input.appendChild(opt);
      }
      f.input.value = val;
    } else {
      f.input.value = samples[f.key] || '';
    }
    updateCounter(f);
  });
  updateLivePreview();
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
  originalMetadata = {};
  currentMetadata = {};
  outputBlob = null;
  outputFile = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';
  fileChangedEl.textContent = '0 changed';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();

    // Read metadata with pdf-lib
    if (!window.PDFLib) throw new Error('pdf-lib library is not loaded.');
    const { PDFDocument } = window.PDFLib;
    const pdfDocLib = await PDFDocument.load(buf.slice(0), { ignoreEncryption: true });
    originalMetadata = readMetadataFromPdfLib(pdfDocLib);
    currentMetadata = Object.assign({}, originalMetadata);

    // Load with PDF.js for page count + thumbnails
    pdfDoc = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Fill inputs
    fillInputsFromMetadata(originalMetadata);
    updateLivePreview();

    // Render thumbnail
    await renderThumbnail();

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
  originalMetadata = {};
  currentMetadata = {};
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

  EDITABLE_FIELDS.forEach(f => {
    if (f.input.tagName === 'SELECT') f.input.value = '';
    else f.input.value = '';
    updateCounter(f);
  });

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

// Build the floating metadata pills that slide into the PDF
function buildMetadataPills(changedKeys) {
  saveMetadataPills.innerHTML = '';
  const labels = {
    title: 'Title', author: 'Author', subject: 'Subject',
    keywords: 'Keywords', creator: 'Creator', language: 'Language'
  };
  changedKeys.slice(0, 6).forEach((key, i) => {
    const el = document.createElement('div');
    el.className = 'save-pill';
    el.textContent = labels[key] || key;
    // Random starting position around the PDF
    const angle = (i / changedKeys.length) * Math.PI * 2 + Math.random() * 0.5;
    const radius = 110 + Math.random() * 40;
    const sx = Math.cos(angle) * radius;
    const sy = Math.sin(angle) * radius;
    el.style.setProperty('--sx', sx + 'px');
    el.style.setProperty('--sy', sy + 'px');
    el.style.left = '50%';
    el.style.top = '50%';
    el.style.animationDelay = (i * 0.12) + 's';
    saveMetadataPills.appendChild(el);
    setTimeout(() => el.remove(), 1600 + i * 120);
  });
}

// ---------- Save pipeline ----------
async function runSave() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument, PDFName } = window.PDFLib;

  const newMeta = readInputsIntoMetadata();

  // Determine which keys actually changed
  const changedKeys = EDITABLE_FIELDS
    .filter(f => (originalMetadata[f.key] || '').trim() !== (newMeta[f.key] || '').trim())
    .map(f => f.key);

  // Build floating pills UI
  buildMetadataPills(changedKeys);

  saveStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Apply the new metadata
  saveStatus.textContent = 'Writing new information…';

  for (let i = 0; i < changedKeys.length; i++) {
    const key = changedKeys[i];
    const value = newMeta[key] || '';

    try {
      if (key === 'title') pdfDocLib.setTitle(value);
      else if (key === 'author') pdfDocLib.setAuthor(value);
      else if (key === 'subject') pdfDocLib.setSubject(value);
      else if (key === 'keywords') {
        // Split on commas for a clean array
        const arr = value ? value.split(',').map(s => s.trim()).filter(Boolean) : [];
        pdfDocLib.setKeywords(arr);
      }
      else if (key === 'creator') pdfDocLib.setCreator(value);
      else if (key === 'language') {
        // Language is stored in the catalog dictionary under /Lang
        const catalog = pdfDocLib.catalog;
        if (catalog && catalog.set) {
          if (value) catalog.set(PDFName.of('Lang'), window.PDFLib.PDFString.of(value));
          else {
            try { catalog.delete(PDFName.of('Lang')); } catch (e) {}
          }
        }
      }
    } catch (err) {
      console.warn('Failed to set field', key, err);
    }

    const progress = ((i + 1) / changedKeys.length) * 100;
    setProgress(progress);
    for (let k = 0; k < 2; k++) setTimeout(spawnSaveParticle, k * 60);
    await new Promise(r => setTimeout(r, 140));
  }

  // Update the modification date to "now"
  saveStatus.textContent = 'Updating modification date…';
  try {
    pdfDocLib.setModificationDate(new Date());
  } catch (e) {
    console.warn('Could not set mod date:', e);
  }

  saveStatus.textContent = 'Saving PDF…';
  const outBytes = await pdfDocLib.save();
  outputBlob = new Blob([outBytes], { type: 'application/pdf' });

  // Custom output name
  const customName = outputNameInput.value.trim();
  const baseName = customName
    ? customName.replace(/\.pdf$/i, '')
    : 'Updated_PDF';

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
    updatedCount: changedKeys.length,
    originalCount: countOriginalFields(),
    metadata: newMeta,
    changedKeys: changedKeys.slice()
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isSaving) return;
  if (countChangedFields() === 0) {
    alert('Make at least one change before saving.');
    return;
  }

  isSaving = true;
  saveBtn.disabled = true;

  // Show overlay
  saveOverlay.classList.remove('hidden');
  setProgress(0);
  saveStatus.textContent = 'Preparing changes…';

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
  resultOriginal.textContent = outputFile.originalCount;
  resultUpdated.textContent = outputFile.updatedCount;
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  previewUpdatedBtn.disabled = !outputFile.pdfDoc;
  previewUpdatedBtn.style.opacity = outputFile.pdfDoc ? '1' : '0.5';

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

// ---------- Preview updated PDF ----------
previewUpdatedBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name, outputFile.metadata);
});

// ---------- Edit another ----------
editAnotherBtn.addEventListener('click', () => {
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

// Render the document information panel inside the preview modal
function renderPreviewInfoPanel(meta) {
  previewInfoList.innerHTML = '';

  const rows = [
    { label: 'Title',          value: meta.title },
    { label: 'Author',         value: meta.author },
    { label: 'Subject',        value: meta.subject },
    { label: 'Keywords',       value: meta.keywords },
    { label: 'Creator',        value: meta.creator },
    { label: 'Language',       value: meta.language },
    { label: 'Modification',   value: 'Updated on save' }
  ];

  rows.forEach(row => {
    const item = document.createElement('div');
    item.className = 'info-item';
    const hasVal = row.value && String(row.value).trim() !== '';
    item.innerHTML = `
      <div class="info-key">${escapeHtml(row.label)}</div>
      <div class="info-value ${hasVal ? '' : 'empty'}">${escapeHtml(hasVal ? row.value : 'Not available')}</div>
    `;
    previewInfoList.appendChild(item);
  });
}

async function openPreview(pdfDocToPreview, title, meta) {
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

  renderPreviewInfoPanel(meta || {});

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