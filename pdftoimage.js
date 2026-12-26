/* ============================================================
   script.js — CrafterTools · PDF to Image
   Uses PDF.js (renders pages to canvas) + JSZip (bundles ZIP).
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

const formatSeg        = document.getElementById('formatSegmented');
const qualitySlider    = document.getElementById('quality');
const qualityValue     = document.getElementById('qualityValue');
const qualityFill      = document.getElementById('qualityFill');
const resolutionSelect = document.getElementById('resolution');
const extractModeSelect = document.getElementById('extractMode');
const pageRangeSetting = document.getElementById('pageRangeSetting');
const pageRangeInput   = document.getElementById('pageRange');
const bgColorInput     = document.getElementById('bgColor');
const bgColorLabel     = document.getElementById('bgColorLabel');

const livePages        = document.getElementById('livePages');
const liveFormat       = document.getElementById('liveFormat');
const liveResolution   = document.getElementById('liveResolution');
const liveEstimate     = document.getElementById('liveEstimate');
const convertBtn       = document.getElementById('convertBtn');

const conversionOverlay = document.getElementById('conversionOverlay');
const flyingPages       = document.getElementById('flyingPages');
const imageFrameInner   = document.getElementById('imageFrameInner');
const counterNum        = document.getElementById('counterNum');
const ringFill          = document.getElementById('ringFill');
const progressPercent   = document.getElementById('progressPercent');
const conversionStatus  = document.getElementById('conversionStatus');
const successCheck      = document.getElementById('successCheck');

const resultPanel       = document.getElementById('resultPanel');
const resultTotalPages  = document.getElementById('resultTotalPages');
const resultImages      = document.getElementById('resultImages');
const resultFormat      = document.getElementById('resultFormat');
const resultPreviews    = document.getElementById('resultPreviews');
const downloadZipBtn    = document.getElementById('downloadZipBtn');
const convertAnotherBtn = document.getElementById('convertAnotherBtn');

const navLinks          = document.getElementById('navLinks');
const menuToggle        = document.getElementById('menuToggle');

// ---------- State ----------
let pdfFile = null;         // The selected File object
let pdfDoc = null;          // The PDF.js document
let pdfPageCount = 0;
let generatedImages = [];   // Array of { blob, dataUrl, pageNum, filename }
let zipBlob = null;
let isConverting = false;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// ---------- Helpers ----------
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFormat() {
  const active = formatSeg.querySelector('.seg-btn.active');
  return active ? active.dataset.value : 'jpeg';
}

function getFormatLabel() {
  return getFormat() === 'png' ? 'PNG' : 'JPG';
}

// Parse "1-3, 5, 7-9" into sorted unique array of 1-based page numbers
function parsePageRange(str, maxPage) {
  const result = new Set();
  if (!str || !str.trim()) return [];
  const parts = str.split(',');
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    if (p.includes('-')) {
      const [a, b] = p.split('-').map(s => parseInt(s.trim(), 10));
      if (!isNaN(a) && !isNaN(b)) {
        const start = Math.max(1, Math.min(a, b));
        const end = Math.min(maxPage, Math.max(a, b));
        for (let i = start; i <= end; i++) result.add(i);
      }
    } else {
      const n = parseInt(p, 10);
      if (!isNaN(n) && n >= 1 && n <= maxPage) result.add(n);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

function getSelectedPages() {
  if (!pdfPageCount) return [];
  if (extractModeSelect.value === 'all') {
    return Array.from({ length: pdfPageCount }, (_, i) => i + 1);
  }
  const pages = parsePageRange(pageRangeInput.value, pdfPageCount);
  if (pages.length === 0) {
    // fall back to all if range empty/invalid
    return Array.from({ length: pdfPageCount }, (_, i) => i + 1);
  }
  return pages;
}

// Rough size estimate per page in bytes based on resolution + format + quality
function estimatePerPageBytes() {
  const scale = parseFloat(resolutionSelect.value) || 2;
  const quality = parseInt(qualitySlider.value, 10) / 100;
  const format = getFormat();
  // Base at 2× ~ 600KB for JPEG, 1.5MB for PNG
  const baseJpg = 600 * 1024;
  const basePng = 1500 * 1024;
  const base = format === 'png' ? basePng : baseJpg;
  const qualityFactor = format === 'png' ? 1 : (0.4 + quality * 0.6);
  return Math.round(base * Math.pow(scale / 2, 2) * qualityFactor);
}

// ---------- Live preview ----------
function updateLivePreview() {
  const pages = getSelectedPages();
  livePages.textContent = pages.length || '—';
  liveFormat.textContent = getFormatLabel();
  const scale = parseFloat(resolutionSelect.value) || 2;
  liveResolution.textContent = scale + '×';

  if (pages.length === 0) {
    liveEstimate.textContent = '—';
  } else {
    const total = estimatePerPageBytes() * pages.length;
    liveEstimate.textContent = '≈ ' + formatBytes(total);
  }

  convertBtn.disabled = !pdfFile || pages.length === 0;
}

// ---------- File handling ----------
async function handleFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    alert('Please select a valid PDF file.');
    return;
  }

  // Reset previous state
  if (pdfDoc) {
    try { await pdfDoc.destroy(); } catch (e) {}
    pdfDoc = null;
  }
  pdfFile = file;
  pdfPageCount = 0;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = formatBytes(file.size);
  filePagesEl.textContent = 'Loading…';
  filePagesEl.textContent = '0 pages';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Render thumbnail of page 1
    await renderThumbnail();
  } catch (err) {
    console.error('Failed to parse PDF:', err);
    alert('Could not read that PDF. It may be corrupted or password-protected.');
    resetUI();
    return;
  }

  updateLivePreview();
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function renderThumbnail() {
  if (!pdfDoc) return;
  try {
    const page = await pdfDoc.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const maxW = 220, maxH = 300;
    const scale = Math.min(maxW / viewport.width, maxH / viewport.height);
    const vp = page.getViewport({ scale });

    pdfThumbCanvas.width = Math.floor(vp.width);
    pdfThumbCanvas.height = Math.floor(vp.height);
    const ctx = pdfThumbCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pdfThumbCanvas.width, pdfThumbCanvas.height);

    await page.render({ canvasContext: ctx, viewport: vp }).promise;
  } catch (err) {
    console.warn('Thumbnail render failed:', err);
  }
}

function resetUI() {
  pdfFile = null;
  if (pdfDoc) { try { pdfDoc.destroy(); } catch (e) {} }
  pdfDoc = null;
  pdfPageCount = 0;
  generatedImages = [];
  zipBlob = null;
  isConverting = false;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  conversionOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pdfThumbCanvas.width = 0;
  pdfThumbCanvas.height = 0;
  resultPreviews.innerHTML = '';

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

// ---------- Settings listeners ----------
formatSeg.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  formatSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateLivePreview();
});

qualitySlider.addEventListener('input', () => {
  const val = parseInt(qualitySlider.value, 10);
  qualityValue.textContent = val + '%';
  qualityFill.style.width = ((val - 40) / 60) * 100 + '%';
  updateLivePreview();
});

resolutionSelect.addEventListener('change', updateLivePreview);

extractModeSelect.addEventListener('change', () => {
  if (extractModeSelect.value === 'selected') {
    pageRangeSetting.classList.remove('hidden');
  } else {
    pageRangeSetting.classList.add('hidden');
  }
  updateLivePreview();
});

pageRangeInput.addEventListener('input', updateLivePreview);

bgColorInput.addEventListener('input', () => {
  bgColorLabel.textContent = bgColorInput.value.toUpperCase();
});

// ---------- Progress ring ----------
function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

// ---------- Flying pages animation ----------
function launchFlyingPage(index, total) {
  const el = document.createElement('div');
  el.className = 'flying-page';
  const angle = (index / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.6;
  const radius = 160 + Math.random() * 80;
  const sx = Math.cos(angle) * radius;
  const sy = Math.sin(angle) * radius;
  const rot = (Math.random() * 50 - 25) + 'deg';
  el.style.setProperty('--sx', sx + 'px');
  el.style.setProperty('--sy', sy + 'px');
  el.style.setProperty('--rot', rot);
  el.style.left = '50%';
  el.style.top = '50%';
  el.style.marginLeft = '-20px';
  el.style.marginTop = '-26px';
  flyingPages.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

// ---------- Render a single PDF page to a canvas and return blob + data URL ----------
async function renderPageToCanvas(pageNum, scale) {
  const page = await pdfDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d');

  // Fill background (important for JPEG which has no alpha)
  ctx.fillStyle = bgColorInput.value || '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;

  const format = getFormat();
  const quality = parseInt(qualitySlider.value, 10) / 100;
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';

  const blob = await new Promise(resolve => {
    canvas.toBlob(b => resolve(b), mime, quality);
  });

  const dataUrl = canvas.toDataURL(mime, quality);
  return { blob, dataUrl };
}

// ---------- Full conversion pipeline ----------
async function runConversion() {
  const pages = getSelectedPages();
  const total = pages.length;
  const scale = parseFloat(resolutionSelect.value) || 2;
  const format = getFormat();
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';

  generatedImages = [];

  for (let i = 0; i < total; i++) {
    const pageNum = pages[i];

    // Fly a page into the image target
    launchFlyingPage(i, total);

    // Flash the image frame
    imageFrameInner.classList.add('flash');
    setTimeout(() => imageFrameInner.classList.remove('flash'), 200);

    // Update status
    conversionStatus.textContent = `Rendering page ${pageNum} of ${pdfDoc.numPages}…`;

    // Render the page
    let result;
    try {
      result = await renderPageToCanvas(pageNum, scale);
    } catch (err) {
      console.warn(`Failed to render page ${pageNum}:`, err);
      continue;
    }

    // Store
    generatedImages.push({
      blob: result.blob,
      dataUrl: result.dataUrl,
      pageNum,
      filename: `page-${String(pageNum).padStart(3, '0')}.${format === 'png' ? 'png' : 'jpg'}`
    });

    // Update counter with pop
    counterNum.textContent = generatedImages.length;
    counterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { counterNum.style.transform = 'scale(1)'; }, 150);

    // Update progress ring proportionally
    setProgress(((i + 1) / total) * 100);

    // Tiny pause so the UI can breathe
    await new Promise(r => setTimeout(r, 60));
  }

  // Build ZIP
  conversionStatus.textContent = 'Packing ZIP…';
  const zip = new JSZip();
  generatedImages.forEach(img => zip.file(img.filename, img.blob));
  zipBlob = await zip.generateAsync({ type: 'blob' });
}

// ---------- Convert button ----------
convertBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || isConverting) return;
  const pages = getSelectedPages();
  if (pages.length === 0) {
    alert('Please enter a valid page range.');
    return;
  }

  isConverting = true;
  convertBtn.disabled = true;

  // Prepare overlay
  conversionOverlay.classList.remove('hidden');
  setProgress(0);
  counterNum.textContent = '0';
  conversionStatus.textContent = 'Loading PDF…';

  // Small delay so the overlay can paint before heavy work
  await new Promise(r => setTimeout(r, 120));

  try {
    await runConversion();
  } catch (err) {
    console.error('Conversion failed:', err);
    conversionOverlay.classList.add('hidden');
    convertBtn.disabled = false;
    isConverting = false;
    alert('Conversion failed: ' + err.message);
    return;
  }

  // Hide overlay
  conversionOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Populate result panel
  resultTotalPages.textContent = pdfPageCount;
  resultImages.textContent = generatedImages.length;
  resultFormat.textContent = getFormatLabel();

  // Build preview grid
  resultPreviews.innerHTML = '';
  generatedImages.forEach((img, idx) => {
    const item = document.createElement('div');
    item.className = 'result-preview-item';
    item.style.animationDelay = (idx * 0.04) + 's';
    item.innerHTML = `
      <img src="${img.dataUrl}" alt="Page ${img.pageNum}" loading="lazy">
      <span class="preview-page-num">${img.pageNum}</span>
      <button class="preview-download" data-idx="${idx}" aria-label="Download page ${img.pageNum}">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
      </button>
    `;
    resultPreviews.appendChild(item);
  });

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  convertBtn.disabled = false;
  isConverting = false;
});

// ---------- Individual image download (event delegation) ----------
resultPreviews.addEventListener('click', e => {
  const btn = e.target.closest('.preview-download');
  if (!btn) return;
  const idx = parseInt(btn.dataset.idx, 10);
  const img = generatedImages[idx];
  if (!img) return;

  const url = URL.createObjectURL(img.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = img.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// ---------- Download ZIP ----------
downloadZipBtn.addEventListener('click', () => {
  if (!zipBlob) return;
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement('a');
  a.href = url;
  const baseName = (pdfFile && pdfFile.name ? pdfFile.name.replace(/\.pdf$/i, '') : 'pdf') + '-images';
  a.download = baseName + '.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ---------- Convert another ----------
convertAnotherBtn.addEventListener('click', () => {
  resetUI();
  uploadArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

// ---------- FAQ accordion ----------
document.querySelectorAll('.faq-item').forEach(item => {
  const q = item.querySelector('.faq-question');
  q.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');
    // Close all others
    document.querySelectorAll('.faq-item.open').forEach(other => {
      if (other !== item) other.classList.remove('open');
    });
    item.classList.toggle('open', !isOpen);
  });
});

// ---------- Mobile menu ----------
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
  bgColorLabel.textContent = bgColorInput.value.toUpperCase();
  updateLivePreview();
}

init();