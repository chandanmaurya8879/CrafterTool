/* ============================================================
   script.js — CrafterTools · Image to PDF
   Pure browser logic. Uses jsPDF (CDN) for PDF generation.
   ============================================================ */

// ---------- DOM refs ----------
const uploadArea       = document.getElementById('uploadArea');
const browseBtn        = document.getElementById('browseBtn');
const fileInput        = document.getElementById('fileInput');
const workspace        = document.getElementById('workspace');
const imageGrid        = document.getElementById('imageGrid');
const addMoreBtn       = document.getElementById('addMoreBtn');
const createPdfBtn     = document.getElementById('createPdfBtn');

const pageSizeSelect   = document.getElementById('pageSize');
const orientationSeg   = document.getElementById('orientationSegmented');
const marginSlider     = document.getElementById('margin');
const marginFill       = document.getElementById('marginFill');
const marginValue      = document.getElementById('marginValue');
const imageFitSelect   = document.getElementById('imageFit');
const qualitySlider    = document.getElementById('quality');
const qualityValue     = document.getElementById('qualityValue');
const qualityFill      = document.getElementById('qualityFill');
const compressionSelect = document.getElementById('compression');

const liveImages       = document.getElementById('liveImages');
const livePages        = document.getElementById('livePages');
const livePageSize     = document.getElementById('livePageSize');
const liveEstimate     = document.getElementById('liveEstimate');

const conversionOverlay = document.getElementById('conversionOverlay');
const flyingImages      = document.getElementById('flyingImages');
const pageCountNum      = document.getElementById('pageCountNum');
const ringFill          = document.getElementById('ringFill');
const progressPercent   = document.getElementById('progressPercent');
const conversionStatus  = document.getElementById('conversionStatus');
const successCheck      = document.getElementById('successCheck');

const resultPanel       = document.getElementById('resultPanel');
const resultImages      = document.getElementById('resultImages');
const resultPages       = document.getElementById('resultPages');
const resultSize        = document.getElementById('resultSize');
const downloadBtn       = document.getElementById('downloadBtn');
const convertAnotherBtn = document.getElementById('convertAnotherBtn');

const navLinks          = document.getElementById('navLinks');
const menuToggle        = document.getElementById('menuToggle');

// ---------- State ----------
let images = [];           // Array of { id, file, url, name, size, width, height }
let pdfBlob = null;        // Generated PDF blob
let isConverting = false;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60; // r = 60

// ---------- Helpers ----------
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function uid() {
  return 'img_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

function getOrientation() {
  const active = orientationSeg.querySelector('.seg-btn.active');
  return active ? active.dataset.value : 'portrait';
}

// Page dimensions in mm (jsPDF uses mm by default if we set unit: 'mm')
const PAGE_SIZES = {
  a4:     { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
  legal:  { width: 215.9, height: 355.6 }
};

function getPageDimensions() {
  const size = PAGE_SIZES[pageSizeSelect.value] || PAGE_SIZES.a4;
  const orientation = getOrientation();
  if (orientation === 'landscape') {
    return { width: size.height, height: size.width };
  }
  return { width: size.width, height: size.height };
}

// Estimate PDF size (rough heuristic)
function estimatePdfSize() {
  if (images.length === 0) return 0;
  const quality = parseInt(qualitySlider.value, 10) / 100;
  const compFactor = { low: 0.75, medium: 0.55, high: 0.35 }[compressionSelect.value] || 0.55;
  let totalImageBytes = 0;
  images.forEach(img => { totalImageBytes += img.file.size; });
  return Math.round(totalImageBytes * quality * compFactor + images.length * 50 * 1024);
}

// ---------- Live preview ----------
function updateLivePreview() {
  const count = images.length;
  liveImages.textContent = count;
  livePages.textContent = count;

  const orientation = getOrientation();
  const sizeLabel = pageSizeSelect.options[pageSizeSelect.selectedIndex].text.split(' ')[0];
  livePageSize.textContent = `${sizeLabel} ${orientation === 'portrait' ? 'Portrait' : 'Landscape'}`;

  const est = estimatePdfSize();
  liveEstimate.textContent = est > 0 ? formatBytes(est) : '—';

  createPdfBtn.disabled = count === 0;
}

// ---------- Image rendering ----------
function renderImages() {
  imageGrid.innerHTML = '';
  images.forEach((img, index) => {
    const card = document.createElement('div');
    card.className = 'image-card';
    card.draggable = true;
    card.dataset.id = img.id;
    card.dataset.index = index;

    card.innerHTML = `
      <img class="image-thumb" src="${img.url}" alt="${img.name}" loading="lazy">
      <div class="image-info">
        <div class="image-name" title="${img.name}">${img.name}</div>
        <div class="image-meta">${formatBytes(img.size)}${img.width ? ' · ' + img.width + '×' + img.height : ''}</div>
      </div>
      <button class="image-remove" aria-label="Remove image" data-id="${img.id}">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;

    imageGrid.appendChild(card);
  });

  updateLivePreview();
}

// ---------- Image loading ----------
function loadImageDimensions(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight, url });
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0, url });
    };
    img.src = url;
  });
}

const ALLOWED_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png',
  'image/webp', 'image/bmp', 'image/x-ms-bmp', 'image/gif'
];
const ALLOWED_EXT = /\.(jpe?g|png|webp|bmp|gif)$/i;

function isAllowedImage(file) {
  return ALLOWED_TYPES.includes(file.type) || ALLOWED_EXT.test(file.name);
}

async function handleFiles(fileList) {
  const files = Array.from(fileList).filter(isAllowedImage);
  if (files.length === 0) {
    alert('Please select valid image files (JPG, PNG, WEBP, BMP, GIF).');
    return;
  }

  for (const file of files) {
    const dims = await loadImageDimensions(file);
    images.push({
      id: uid(),
      file,
      url: dims.url,
      name: file.name,
      size: file.size,
      width: dims.width,
      height: dims.height
    });
  }

  workspace.classList.remove('hidden');
  renderImages();
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- File input & browse ----------
browseBtn.addEventListener('click', e => {
  e.stopPropagation();
  fileInput.click();
});

addMoreBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', e => {
  if (e.target.files.length) {
    handleFiles(e.target.files);
    fileInput.value = '';
  }
});

// Clicking upload area opens picker (except browse button)
uploadArea.addEventListener('click', e => {
  if (e.target === browseBtn) return;
  fileInput.click();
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
  if (files.length) handleFiles(files);
});

// Allow file drop on the image grid to add more
imageGrid.addEventListener('dragover', e => {
  e.preventDefault();
  e.stopPropagation();
});

imageGrid.addEventListener('drop', e => {
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
});

// ---------- Remove image ----------
imageGrid.addEventListener('click', e => {
  const btn = e.target.closest('.image-remove');
  if (!btn) return;
  const id = btn.dataset.id;
  const idx = images.findIndex(img => img.id === id);
  if (idx !== -1) {
    URL.revokeObjectURL(images[idx].url);
    images.splice(idx, 1);
    renderImages();
    if (images.length === 0) {
      workspace.classList.add('hidden');
    }
  }
});

// ---------- Drag & drop reorder ----------
let dragSrcId = null;

imageGrid.addEventListener('dragstart', e => {
  const card = e.target.closest('.image-card');
  if (!card) return;
  dragSrcId = card.dataset.id;
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
});

imageGrid.addEventListener('dragend', e => {
  const card = e.target.closest('.image-card');
  if (card) card.classList.remove('dragging');
  document.querySelectorAll('.image-card.drag-over').forEach(c => c.classList.remove('drag-over'));
});

imageGrid.addEventListener('dragover', e => {
  const card = e.target.closest('.image-card');
  if (!card || card.dataset.id === dragSrcId) return;
  e.preventDefault();
  card.classList.add('drag-over');
  e.dataTransfer.dropEffect = 'move';
});

imageGrid.addEventListener('dragleave', e => {
  const card = e.target.closest('.image-card');
  if (card) card.classList.remove('drag-over');
});

imageGrid.addEventListener('drop', e => {
  const card = e.target.closest('.image-card');
  if (!card || !dragSrcId) return;
  e.preventDefault();
  e.stopPropagation();
  card.classList.remove('drag-over');

  const targetId = card.dataset.id;
  if (targetId === dragSrcId) return;

  const srcIdx = images.findIndex(img => img.id === dragSrcId);
  const tgtIdx = images.findIndex(img => img.id === targetId);
  if (srcIdx === -1 || tgtIdx === -1) return;

  const [moved] = images.splice(srcIdx, 1);
  images.splice(tgtIdx, 0, moved);

  dragSrcId = null;
  renderImages();
});

// ---------- Settings listeners ----------
orientationSeg.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  orientationSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateLivePreview();
});

function updateMargin() {
  const val = parseInt(marginSlider.value, 10);
  marginValue.textContent = val + ' mm';
  marginFill.style.width = (val / 50) * 100 + '%';
}

marginSlider.addEventListener('input', () => {
  updateMargin();
  updateLivePreview();
});

function updateQuality() {
  const val = parseInt(qualitySlider.value, 10);
  qualityValue.textContent = val + '%';
  qualityFill.style.width = ((val - 40) / 60) * 100 + '%';
}

qualitySlider.addEventListener('input', () => {
  updateQuality();
  updateLivePreview();
});

pageSizeSelect.addEventListener('change', updateLivePreview);
imageFitSelect.addEventListener('change', updateLivePreview);
compressionSelect.addEventListener('change', updateLivePreview);

// ---------- Progress ring ----------
function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

// ---------- Flying images animation ----------
function launchFlyingImages() {
  images.forEach((img, i) => {
    const el = document.createElement('img');
    el.src = img.url;
    el.className = 'flying-image';
    const angle = (i / Math.max(1, images.length)) * Math.PI * 2 + Math.random() * 0.6;
    const radius = 180 + Math.random() * 120;
    const sx = Math.cos(angle) * radius;
    const sy = Math.sin(angle) * radius;
    const rot = (Math.random() * 60 - 30) + 'deg';
    el.style.setProperty('--sx', sx + 'px');
    el.style.setProperty('--sy', sy + 'px');
    el.style.setProperty('--rot', rot);
    el.style.left = '50%';
    el.style.top = '50%';
    el.style.marginLeft = '-22px';
    el.style.marginTop = '-22px';
    el.style.animationDelay = (i * 0.12) + 's';
    flyingImages.appendChild(el);
    setTimeout(() => el.remove(), 1400 + i * 120);
  });
}

// ---------- Conversion animation ----------
function runConversionAnimation() {
  return new Promise(resolve => {
    let progress = 0;
    const statuses = [
      'Preparing images…',
      'Building pages…',
      'Optimizing layout…',
      'Embedding images…',
      'Finalizing PDF…'
    ];
    let statusIdx = 0;
    const totalPages = images.length;
    let pagesShown = 0;

    launchFlyingImages();

    const interval = setInterval(() => {
      progress += Math.random() * 5 + 3;
      if (progress >= 100) progress = 100;
      setProgress(progress);

      const targetPages = Math.min(totalPages, Math.floor((progress / 100) * totalPages) + 1);
      if (targetPages > pagesShown) {
        pagesShown = targetPages;
        pageCountNum.textContent = pagesShown;
        pageCountNum.style.transform = 'scale(1.3)';
        setTimeout(() => { pageCountNum.style.transform = 'scale(1)'; }, 150);
      }

      const idx = Math.min(statuses.length - 1, Math.floor(progress / 20));
      if (idx !== statusIdx) {
        statusIdx = idx;
        conversionStatus.textContent = statuses[idx];
      }

      if (progress >= 100) {
        clearInterval(interval);
        pageCountNum.textContent = totalPages;
        setTimeout(resolve, 400);
      }
    }, 140);
  });
}

// ---------- Convert any image file to a jsPDF-safe JPEG data URL ----------
function fileToJpegDataUrl(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1;
      canvas.height = img.naturalHeight || 1;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.92),
        width: img.naturalWidth,
        height: img.naturalHeight
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image: ' + file.name));
    };
    img.src = url;
  });
}

// ---------- PDF generation using jsPDF ----------
async function generatePdf() {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    throw new Error('jsPDF library is not loaded.');
  }
  const { jsPDF } = window.jspdf;

  const dims = getPageDimensions();
  const orientation = getOrientation();
  const margin = parseInt(marginSlider.value, 10);
  const fit = imageFitSelect.value;

  const pdf = new jsPDF({
    orientation: orientation,
    unit: 'mm',
    format: [dims.width, dims.height]
  });

  const usableW = dims.width - margin * 2;
  const usableH = dims.height - margin * 2;

  for (let i = 0; i < images.length; i++) {
    const img = images[i];

    if (i > 0) {
      pdf.addPage([dims.width, dims.height], orientation);
    }

    const { dataUrl, width: imgW, height: imgH } = await fileToJpegDataUrl(img.file);

    const imgAspect = imgW / imgH || 1;
    const pageAspect = usableW / usableH;

    let drawW, drawH, drawX, drawY;

    if (fit === 'stretch') {
      drawW = usableW;
      drawH = usableH;
      drawX = margin;
      drawY = margin;
    } else if (fit === 'cover') {
      if (imgAspect > pageAspect) {
        drawH = usableH;
        drawW = usableH * imgAspect;
      } else {
        drawW = usableW;
        drawH = usableW / imgAspect;
      }
      drawX = margin + (usableW - drawW) / 2;
      drawY = margin + (usableH - drawH) / 2;
    } else {
      // contain
      if (imgAspect > pageAspect) {
        drawW = usableW;
        drawH = usableW / imgAspect;
      } else {
        drawH = usableH;
        drawW = usableH * imgAspect;
      }
      drawX = margin + (usableW - drawW) / 2;
      drawY = margin + (usableH - drawH) / 2;
    }

    pdf.addImage(dataUrl, 'JPEG', drawX, drawY, drawW, drawH, undefined, 'FAST');
  }

  return pdf.output('blob');
}

// ---------- Create PDF button ----------
createPdfBtn.addEventListener('click', async () => {
  if (images.length === 0 || isConverting) return;
  isConverting = true;
  createPdfBtn.disabled = true;

  conversionOverlay.classList.remove('hidden');
  setProgress(0);
  pageCountNum.textContent = '0';
  conversionStatus.textContent = 'Preparing images…';

  const animationPromise = runConversionAnimation();

  let generatedBlob = null;
  try {
    generatedBlob = await generatePdf();
  } catch (err) {
    console.error('PDF generation failed:', err);
    conversionOverlay.classList.add('hidden');
    createPdfBtn.disabled = false;
    isConverting = false;
    alert('Sorry, PDF generation failed: ' + err.message);
    return;
  }

  await animationPromise;

  conversionOverlay.classList.add('hidden');

  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  pdfBlob = generatedBlob;

  resultImages.textContent = images.length;
  resultPages.textContent = images.length;
  resultSize.textContent = formatBytes(generatedBlob.size);

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  createPdfBtn.disabled = false;
  isConverting = false;
});

// ---------- Download PDF ----------
downloadBtn.addEventListener('click', () => {
  if (!pdfBlob) return;
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  const timestamp = new Date().toISOString().slice(0, 10);
  a.download = `craftertools-${timestamp}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// ---------- Convert another ----------
convertAnotherBtn.addEventListener('click', () => {
  images.forEach(img => URL.revokeObjectURL(img.url));
  images = [];
  pdfBlob = null;

  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  successCheck.classList.add('hidden');

  imageGrid.innerHTML = '';
  pageCountNum.textContent = '0';
  setProgress(0);

  updateLivePreview();

  uploadArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

document.querySelectorAll('.feature-card, .step-card, .tool-card').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(24px)';
  el.style.transition = 'opacity 0.6s ease, transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)';
  revealObserver.observe(el);
});

// ---------- Init ----------
function init() {
  ringFill.style.strokeDasharray = RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = RING_CIRCUMFERENCE;
  updateMargin();
  updateQuality();
  updateLivePreview();
}

init();