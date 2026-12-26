/* ============================================================
   script.js — CrafterTools · Remove PDF Metadata
   Uses PDF.js (page count + thumbnail/preview rendering) and
   pdf-lib (reading + clearing metadata). Everything runs in the browser.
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
const fileMetaCountEl  = document.getElementById('fileMetaCount');
const pdfThumbCanvas   = document.getElementById('pdfThumb');

const metaCountBadge   = document.getElementById('metaCountBadge');
const metadataTable    = document.getElementById('metadataTable');
const toggleAllBtn     = document.getElementById('toggleAllBtn');
const optionsGrid      = document.getElementById('optionsGrid');
const optAllCheckbox   = document.getElementById('optAll');

const outputNameInput  = document.getElementById('outputName');
const liveTotal        = document.getElementById('liveTotal');
const liveRemoving     = document.getElementById('liveRemoving');
const liveRemaining    = document.getElementById('liveRemaining');
const saveBtn          = document.getElementById('saveBtn');

const cleanOverlay     = document.getElementById('cleanOverlay');
const cleanParticles   = document.getElementById('cleanParticles');
const floatingLabels   = document.getElementById('floatingLabels');
const scanBeam         = document.getElementById('scanBeam');
const shieldPath       = document.getElementById('shieldPath');
const cleanShieldSvg   = document.querySelector('.clean-shield-svg');
const cleanShieldGlow  = document.querySelector('.clean-shield-glow');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const progressRingWrap = document.querySelector('.progress-ring-wrap');
const cleanStatus      = document.getElementById('cleanStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultOriginal   = document.getElementById('resultOriginal');
const resultRemoved    = document.getElementById('resultRemoved');
const resultRemaining  = document.getElementById('resultRemaining');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewCleanBtn  = document.getElementById('previewCleanBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const cleanAnotherBtn  = document.getElementById('cleanAnotherBtn');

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

// ---------- Metadata field definitions ----------
// Each entry maps a display key to the pdf-lib getter/setter.
// The "keys" array is what we show in the UI.
const META_FIELDS = [
  { key: 'title',        label: 'Title',             icon: 'title',   pdfLibKey: 'Title' },
  { key: 'author',       label: 'Author',            icon: 'author',  pdfLibKey: 'Author' },
  { key: 'subject',      label: 'Subject',           icon: 'subject', pdfLibKey: 'Subject' },
  { key: 'keywords',     label: 'Keywords',          icon: 'tag',     pdfLibKey: 'Keywords' },
  { key: 'creator',      label: 'Creator',           icon: 'creator', pdfLibKey: 'Creator' },
  { key: 'producer',     label: 'Producer',          icon: 'producer',pdfLibKey: 'Producer' },
  { key: 'creationDate', label: 'Creation Date',     icon: 'clock',   pdfLibKey: 'CreationDate' },
  { key: 'modDate',      label: 'Modification Date', icon: 'clock',   pdfLibKey: 'ModDate' }
];

// ---------- State ----------
let pdfFile = null;          // The selected File object
let pdfDoc = null;           // The PDF.js document
let pdfPageCount = 0;
let metadata = {};           // { title: '...', author: '...', ... } — original values
let presentFields = [];      // Array of keys that actually have a value
let outputBlob = null;       // The generated clean PDF blob
let outputFile = null;       // { name, size, pdfDoc, removedCount, remainingCount, originalCount }
let isCleaning = false;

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
  // Extract YYYYMMDDHHmmSS if present
  const m = s.match(/^D?:?(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/);
  if (!m) return s;
  const [, Y, Mo, D, H, Mi, S] = m;
  if (!Y) return s;
  const pad = n => (n || '').padStart(2, '0');
  const datePart = `${Y}-${pad(Mo || '01')}-${pad(D || '01')}`;
  const timePart = H ? ` ${pad(H)}:${pad(Mi || '00')}` : '';
  return datePart + timePart;
}

// Read metadata from a pdf-lib document
function readMetadataFromPdfLib(pdfDocLib) {
  const result = {};
  META_FIELDS.forEach(field => {
    try {
      let value = pdfDocLib.getTitle && field.key === 'title' ? pdfDocLib.getTitle() :
                  pdfDocLib.getAuthor && field.key === 'author' ? pdfDocLib.getAuthor() :
                  pdfDocLib.getSubject && field.key === 'subject' ? pdfDocLib.getSubject() :
                  pdfDocLib.getKeywords && field.key === 'keywords' ? pdfDocLib.getKeywords() :
                  pdfDocLib.getCreator && field.key === 'creator' ? pdfDocLib.getCreator() :
                  pdfDocLib.getProducer && field.key === 'producer' ? pdfDocLib.getProducer() :
                  pdfDocLib.getCreationDate && field.key === 'creationDate' ? pdfDocLib.getCreationDate() :
                  pdfDocLib.getModificationDate && field.key === 'modDate' ? pdfDocLib.getModificationDate() : undefined;

      if (field.key === 'creationDate' && value) value = formatPdfDate(value);
      if (field.key === 'modDate' && value) value = formatPdfDate(value);

      result[field.key] = (value === undefined || value === null) ? '' : String(value);
    } catch (e) {
      result[field.key] = '';
    }
  });
  return result;
}

// Check if a metadata value is meaningfully present
function hasValue(v) {
  return v !== undefined && v !== null && String(v).trim() !== '';
}

// Count how many fields are present
function countPresentFields() {
  return META_FIELDS.filter(f => hasValue(metadata[f.key])).length;
}

// ---------- Options: checkbox logic ----------
// Get all individual option checkboxes (excluding "all")
function getOptionCheckboxes() {
  return META_FIELDS.map(f => document.querySelector(`.option-item input[data-key="${f.key}"]`)).filter(Boolean);
}

// Check if an individual field is marked for removal
function isFieldSelectedForRemoval(key) {
  const cb = document.querySelector(`.option-item input[data-key="${key}"]`);
  return cb ? cb.checked : false;
}

// Sync "all" checkbox with individual ones
function syncAllCheckbox() {
  const all = getOptionCheckboxes();
  const allChecked = all.length > 0 && all.every(cb => cb.checked);
  optAllCheckbox.checked = allChecked;
}

// Apply "all" checkbox state to individuals
function setAllOptions(checked) {
  getOptionCheckboxes().forEach(cb => { cb.checked = checked; });
  optAllCheckbox.checked = checked;
  updateMetadataTableStates();
  updateLivePreview();
}

// Update the metadata table to show which fields will be removed
function updateMetadataTableStates() {
  const rows = metadataTable.querySelectorAll('.meta-row');
  rows.forEach(row => {
    const key = row.dataset.key;
    const valueEl = row.querySelector('.meta-value');
    const statusEl = row.querySelector('.meta-status');
    if (!valueEl || !statusEl) return;

    const present = hasValue(metadata[key]);
    const willRemove = present && isFieldSelectedForRemoval(key);

    row.classList.toggle('removed', willRemove);
    valueEl.classList.toggle('removed', willRemove);
    valueEl.classList.toggle('empty', !present);

    statusEl.className = 'meta-status ' + (willRemove ? 'will-remove' : present ? 'present' : 'absent');
    statusEl.textContent = willRemove ? 'Will remove' : present ? 'Present' : 'Not available';
  });
}

// ---------- Live preview ----------
function updateLivePreview() {
  const total = countPresentFields();
  const willRemove = META_FIELDS.filter(f => hasValue(metadata[f.key]) && isFieldSelectedForRemoval(f.key)).length;
  const willRemain = total - willRemove;

  liveTotal.textContent = total;
  liveRemoving.textContent = willRemove;
  liveRemaining.textContent = willRemain;

  fileMetaCountEl.textContent = total + ' field' + (total !== 1 ? 's' : '');

  saveBtn.disabled = !pdfFile || willRemove === 0;
}

// ---------- Metadata table rendering ----------
function renderMetadataTable() {
  metadataTable.innerHTML = '';

  const presentCount = countPresentFields();
  metaCountBadge.textContent = presentCount + ' field' + (presentCount !== 1 ? 's' : '');

  if (META_FIELDS.every(f => !hasValue(metadata[f.key]))) {
    metadataTable.innerHTML = `
      <div class="meta-empty-state">
        No metadata fields were detected in this PDF. It may already be clean!
      </div>
    `;
    return;
  }

  META_FIELDS.forEach(field => {
    const rawValue = metadata[field.key];
    const present = hasValue(rawValue);
    const willRemove = present && isFieldSelectedForRemoval(field.key);

    const row = document.createElement('div');
    row.className = 'meta-row' + (willRemove ? ' removed' : '');
    row.dataset.key = field.key;

    const displayValue = present ? rawValue : 'Not Available';

    row.innerHTML = `
      <div class="meta-key">
        <span class="meta-key-icon">${metaIconSvg(field.icon)}</span>
        ${escapeHtml(field.label)}
      </div>
      <div class="meta-value ${present ? '' : 'empty'} ${willRemove ? 'removed' : ''}">
        ${escapeHtml(displayValue)}
        <span class="meta-status ${willRemove ? 'will-remove' : present ? 'present' : 'absent'}">
          ${willRemove ? 'Will remove' : present ? 'Present' : 'Not available'}
        </span>
      </div>
    `;
    metadataTable.appendChild(row);
  });
}

// Small inline SVG icons for the metadata table
function metaIconSvg(kind) {
  const icons = {
    title:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5h16v2M9 19h6M12 5v14"/></svg>',
    author:   '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>',
    subject:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    tag:      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12l-8 8-9-9V4h7l10 8z"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/></svg>',
    creator:  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 20h8"/><path d="M12 18v2"/></svg>',
    producer: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    clock:    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'
  };
  return icons[kind] || icons.title;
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
  metadata = {};
  presentFields = [];
  outputBlob = null;
  outputFile = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';
  fileMetaCountEl.textContent = '0 fields';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();

    // Load with pdf-lib for metadata
    if (!window.PDFLib) throw new Error('pdf-lib library is not loaded.');
    const { PDFDocument } = window.PDFLib;
    const pdfDocLib = await PDFDocument.load(buf.slice(0), { ignoreEncryption: true });
    metadata = readMetadataFromPdfLib(pdfDocLib);
    presentFields = META_FIELDS.filter(f => hasValue(metadata[f.key])).map(f => f.key);

    // Load with PDF.js for page count + thumbnails
    pdfDoc = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Reset options to "remove all" by default
    setAllOptions(true);

    // Render metadata table
    renderMetadataTable();
    updateMetadataTableStates();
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
  metadata = {};
  presentFields = [];
  outputBlob = null;
  outputFile = null;
  isCleaning = false;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  cleanOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pdfThumbCanvas.width = 0;
  pdfThumbCanvas.height = 0;
  metadataTable.innerHTML = '';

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

// ---------- Options checkbox handling ----------
optAllCheckbox.addEventListener('change', () => {
  setAllOptions(optAllCheckbox.checked);
});

optionsGrid.addEventListener('change', e => {
  const cb = e.target;
  if (!cb.matches('input[type="checkbox"]')) return;
  if (cb.dataset.key === 'all') return; // handled above

  syncAllCheckbox();
  updateMetadataTableStates();
  updateLivePreview();
});

toggleAllBtn.addEventListener('click', () => {
  const anyUnchecked = getOptionCheckboxes().some(cb => !cb.checked);
  setAllOptions(anyUnchecked);
  toggleAllBtn.textContent = anyUnchecked ? 'Uncheck All' : 'Check All';
});

// ---------- Cleaning Animation ----------
function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnCleanParticle() {
  const p = document.createElement('div');
  p.className = 'clean-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 140;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  cleanParticles.appendChild(p);
  setTimeout(() => p.remove(), 1250);
}

// Build floating metadata labels that drift out of the shield
function buildFloatingLabels(removedKeys) {
  floatingLabels.innerHTML = '';
  const labels = META_FIELDS
    .filter(f => removedKeys.includes(f.key))
    .slice(0, 8)
    .map(f => f.label);

  labels.forEach((label, i) => {
    const el = document.createElement('div');
    el.className = 'floating-label';
    el.textContent = label;
    // Random starting position within the shield
    const startX = 10 + Math.random() * 60;
    const startY = 10 + Math.random() * 60;
    el.style.left = startX + '%';
    el.style.top = startY + '%';
    // Direction to drift outward
    const fx = (Math.random() - 0.5) * 180;
    const fy = -40 - Math.random() * 80;
    const frot = (Math.random() * 40 - 20) + 'deg';
    el.style.setProperty('--fx', fx + 'px');
    el.style.setProperty('--fy', fy + 'px');
    el.style.setProperty('--frot', frot);
    el.style.animationDelay = (i * 0.15) + 's';
    floatingLabels.appendChild(el);
    setTimeout(() => el.remove(), 2200 + i * 150);
  });
}

// ---------- Clean pipeline ----------
async function runClean() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument } = window.PDFLib;

  // Which fields will be removed?
  const fieldsToRemove = META_FIELDS
    .filter(f => hasValue(metadata[f.key]) && isFieldSelectedForRemoval(f.key))
    .map(f => f.key);

  // Activate scan beam
  scanBeam.classList.add('active');

  // Build floating labels
  buildFloatingLabels(fieldsToRemove);

  cleanStatus.textContent = 'Scanning metadata…';

  // Load the source PDF
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  // Actually remove the selected fields
  cleanStatus.textContent = 'Removing metadata…';

  fieldsToRemove.forEach((key, i) => {
    try {
      if (key === 'title') pdfDocLib.setTitle('');
      else if (key === 'author') pdfDocLib.setAuthor('');
      else if (key === 'subject') pdfDocLib.setSubject('');
      else if (key === 'keywords') pdfDocLib.setKeywords([]);
      else if (key === 'creator') pdfDocLib.setCreator('');
      else if (key === 'producer') pdfDocLib.setProducer('');
      else if (key === 'creationDate') pdfDocLib.setCreationDate(new Date(0));
      else if (key === 'modDate') pdfDocLib.setModificationDate(new Date(0));
    } catch (err) {
      console.warn('Failed to clear field', key, err);
    }

    // Animate progress per field
    const progress = ((i + 1) / fieldsToRemove.length) * 100;
    setProgress(progress);

    for (let k = 0; k < 2; k++) setTimeout(spawnCleanParticle, k * 60);
  });

  // If dates were cleared, also clear the raw Info dictionary date entries
  // so viewers don't see a leftover "1970-01-01" date.
  if (fieldsToRemove.includes('creationDate') || fieldsToRemove.includes('modDate')) {
    try {
      const infoDict = pdfDocLib.context ? pdfDocLib.context.trailerInfo : null;
      const infoRef = infoDict && infoDict.Info;
      if (infoRef) {
        const info = pdfDocLib.context.lookup(infoRef);
        if (info && info.delete) {
          if (fieldsToRemove.includes('creationDate')) info.delete(window.PDFLib.PDFName.of('CreationDate'));
          if (fieldsToRemove.includes('modDate')) info.delete(window.PDFLib.PDFName.of('ModDate'));
        }
      }
    } catch (e) {
      // ignore — some PDFs may not expose the info dict
    }
  }

  cleanStatus.textContent = 'Saving clean PDF…';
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

  const originalCount = countPresentFields();
  const removedCount = fieldsToRemove.length;
  const remainingCount = Math.max(0, originalCount - removedCount);

  outputFile = {
    name: baseName + '.pdf',
    size: outputBlob.size,
    pdfDoc: previewDocLib,
    originalCount,
    removedCount,
    remainingCount,
    fieldsRemoved: fieldsToRemove.slice()
  };
}

// ---------- Save button ----------
saveBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isCleaning) return;
  if (liveRemoving.textContent === '0') {
    alert('Select at least one metadata field to remove.');
    return;
  }

  isCleaning = true;
  saveBtn.disabled = true;

  // Show overlay
  cleanOverlay.classList.remove('hidden');
  setProgress(0);
  cleanStatus.textContent = 'Preparing…';
  progressRingWrap.classList.remove('success');
  cleanShieldGlow.classList.remove('success');
  cleanShieldSvg.classList.remove('success');

  await new Promise(r => setTimeout(r, 150));

  try {
    await runClean();
  } catch (err) {
    console.error('Clean failed:', err);
    scanBeam.classList.remove('active');
    cleanOverlay.classList.add('hidden');
    saveBtn.disabled = false;
    isCleaning = false;
    alert('Cleaning failed: ' + err.message);
    return;
  }

  // Success transition inside overlay
  scanBeam.classList.remove('active');
  progressRingWrap.classList.add('success');
  cleanShieldGlow.classList.add('success');
  cleanShieldSvg.classList.add('success');
  cleanStatus.textContent = 'Done!';
  setProgress(100);

  // Change the shield stroke to green
  try {
    const paths = cleanShieldSvg.querySelectorAll('path[stroke]');
    paths.forEach(p => p.setAttribute('stroke', 'url(#shieldSuccessGrad)'));
  } catch (e) {}

  await new Promise(r => setTimeout(r, 500));

  // Hide overlay
  cleanOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 900);

  // Confetti
  launchConfetti();

  // Populate result panel
  resultOriginal.textContent = outputFile.originalCount;
  resultRemoved.textContent = outputFile.removedCount;
  resultRemaining.textContent = outputFile.remainingCount;
  resultName.textContent = outputFile.name;
  resultSize.textContent = formatBytes(outputFile.size);

  previewCleanBtn.disabled = !outputFile.pdfDoc;
  previewCleanBtn.style.opacity = outputFile.pdfDoc ? '1' : '0.5';

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  saveBtn.disabled = false;
  isCleaning = false;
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

// ---------- Preview clean PDF ----------
previewCleanBtn.addEventListener('click', () => {
  if (!outputFile || !outputFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(outputFile.pdfDoc, outputFile.name);
});

// ---------- Clean another ----------
cleanAnotherBtn.addEventListener('click', () => {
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