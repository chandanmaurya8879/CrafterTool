/* ============================================================
   script.js — CrafterTools · Premium PDF Compressor
   Pure browser logic. No backend. No external deps (except pdf.js)
   ============================================================ */

// ---------- DOM refs ----------
const uploadArea      = document.getElementById('uploadArea');
const browseBtn       = document.getElementById('browseBtn');
const fileInput       = document.getElementById('fileInput');
const previewPanel    = document.getElementById('previewPanel');
const fileNameEl      = document.getElementById('fileName');
const fileMetaEl      = document.getElementById('fileMeta');
const removeFileBtn   = document.getElementById('removeFile');
const compressBtn     = document.getElementById('compressBtn');
const compressionLevel = document.getElementById('compressionLevel');
const qualitySlider   = document.getElementById('qualitySlider');
const qualityValue    = document.getElementById('qualityValue');
const rangeFill       = document.getElementById('rangeFill');
const estimatedSize   = document.getElementById('estimatedSize');
const animationOverlay = document.getElementById('animationOverlay');
const hammer          = document.getElementById('hammer');
const impactRing      = document.getElementById('impactRing');
const shockwave       = document.getElementById('shockwave');
const sparksContainer = document.getElementById('sparks');
const ringFill        = document.getElementById('ringFill');
const progressPercent = document.getElementById('progressPercent');
const animationStatus = document.getElementById('animationStatus');
const successCheck    = document.getElementById('successCheck');
const resultPanel     = document.getElementById('resultPanel');
const originalSizeEl  = document.getElementById('originalSize');
const compressedSizeEl = document.getElementById('compressedSize');
const savedPercentEl  = document.getElementById('savedPercent');
const compressionRatioEl = document.getElementById('compressionRatio');
const downloadBtn     = document.getElementById('downloadBtn');
const compressAnotherBtn = document.getElementById('compressAnotherBtn');
const navLinks        = document.getElementById('navLinks');
const menuToggle      = document.getElementById('menuToggle');

// ---------- State ----------
let currentFile = null;
let currentPageCount = 0;
let compressedBlob = null;
let isCompressing = false;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60; // r = 60 in SVG

// ---------- Helpers ----------
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function estimateOutputSize(fileSize) {
  const q = parseInt(qualitySlider.value, 10) / 100;
  const levelFactor = { low: 0.85, medium: 0.65, high: 0.45 }[compressionLevel.value] || 0.65;
  return Math.max(1024, Math.round(fileSize * q * levelFactor));
}

function updateEstimate() {
  if (!currentFile) {
    estimatedSize.textContent = '—';
    return;
  }
  const quality = parseInt(qualitySlider.value, 10);
  qualityValue.textContent = quality + '%';
  rangeFill.style.width = quality + '%';
  estimatedSize.textContent = formatBytes(estimateOutputSize(currentFile.size));
}

// Count pages using pdf.js (loaded via CDN in HTML)
async function countPdfPages(file) {
  try {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    return pdf.numPages;
  } catch (err) {
    console.warn('pdf.js page count failed:', err);
    return 0;
  }
}

// Reset UI completely
function resetUI() {
  currentFile = null;
  currentPageCount = 0;
  compressedBlob = null;
  isCompressing = false;
  fileInput.value = '';
  previewPanel.classList.add('hidden');
  resultPanel.classList.add('hidden');
  animationOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');
  compressBtn.disabled = true;
  estimatedSize.textContent = '—';
  qualityValue.textContent = qualitySlider.value + '%';
  rangeFill.style.width = qualitySlider.value + '%';
}

// ---------- File selection ----------
async function handleFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf') {
    alert('Please select a valid PDF file.');
    return;
  }
  if (file.size > 100 * 1024 * 1024) {
    alert('File exceeds the 100MB limit.');
    return;
  }

  currentFile = file;
  isCompressing = false;

  // Show preview
  previewPanel.classList.remove('hidden');
  resultPanel.classList.add('hidden');
  fileNameEl.textContent = file.name;

  // Page count async
  currentPageCount = await countPdfPages(file);
  const pagesText = currentPageCount > 0
    ? `${currentPageCount} page${currentPageCount !== 1 ? 's' : ''}`
    : '— pages';
  fileMetaEl.textContent = `${formatBytes(file.size)} · ${pagesText}`;

  compressBtn.disabled = false;
  updateEstimate();
}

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

browseBtn.addEventListener('click', e => {
  e.stopPropagation();
  fileInput.click();
});

fileInput.addEventListener('change', e => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

// Clicking the upload area opens picker (except on browse button)
uploadArea.addEventListener('click', e => {
  if (e.target === browseBtn) return;
  fileInput.click();
});

// Remove file
removeFileBtn.addEventListener('click', e => {
  e.stopPropagation();
  resetUI();
});

// ---------- Settings ----------
qualitySlider.addEventListener('input', updateEstimate);
compressionLevel.addEventListener('change', updateEstimate);

// ---------- Spark particles ----------
function spawnSpark() {
  const spark = document.createElement('div');
  spark.className = 'spark';
  const angle = Math.random() * Math.PI * 2;
  const dist = 30 + Math.random() * 70;
  spark.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  spark.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  spark.style.left = '50%';
  spark.style.top = '50%';
  spark.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  sparksContainer.appendChild(spark);
  setTimeout(() => spark.remove(), 950);
}

// ---------- Progress ring ----------
function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

// ---------- Compression simulation ----------
function runCompressionAnimation() {
  return new Promise(resolve => {
    let progress = 0;
    const statuses = [
      'Analyzing structure…',
      'Optimizing fonts…',
      'Compressing images…',
      'Rebuilding PDF…',
      'Finalizing…'
    ];
    let statusIdx = 0;

    // Spawn sparks in rhythm with hammer swings
    const sparkInterval = setInterval(() => {
      spawnSpark();
    }, 320);

    // Progress interval
    const progressInterval = setInterval(() => {
      // Variable speed for realism
      progress += Math.random() * 6 + 2.5;
      if (progress >= 100) progress = 100;
      setProgress(progress);

      // Update status text at thresholds
      const idx = Math.min(statuses.length - 1, Math.floor(progress / 20));
      if (idx !== statusIdx) {
        statusIdx = idx;
        animationStatus.textContent = statuses[idx];
      }

      if (progress >= 100) {
        clearInterval(progressInterval);
        clearInterval(sparkInterval);
        setTimeout(resolve, 350);
      }
    }, 160);
  });
}

// ---------- Compress button ----------
compressBtn.addEventListener('click', async () => {
  if (!currentFile || isCompressing) return;
  isCompressing = true;
  compressBtn.disabled = true;

  // Show overlay
  animationOverlay.classList.remove('hidden');
  setProgress(0);
  animationStatus.textContent = 'Analyzing structure…';

  // Run animation
  await runCompressionAnimation();

  // Hide overlay, show success check
  animationOverlay.classList.add('hidden');
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Simulated compression result (browser-only demo)
  const quality = parseInt(qualitySlider.value, 10) / 100;
  const levelFactor = { low: 0.85, medium: 0.65, high: 0.45 }[compressionLevel.value] || 0.65;
  const simulatedSize = Math.round(currentFile.size * quality * levelFactor);

  // Build a downloadable blob (uses original bytes for demo; real compressor would re-encode)
  const buf = await currentFile.arrayBuffer();
  compressedBlob = new Blob([buf], { type: 'application/pdf' });

  // Update stats
  originalSizeEl.textContent = formatBytes(currentFile.size);
  compressedSizeEl.textContent = formatBytes(simulatedSize);
  const saved = ((currentFile.size - simulatedSize) / currentFile.size) * 100;
  savedPercentEl.textContent = saved.toFixed(1) + '%';
  compressionRatioEl.textContent = (currentFile.size / simulatedSize).toFixed(2) + '×';

  // Show result panel
  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  compressBtn.disabled = false;
  isCompressing = false;
});

// ---------- Download ----------
downloadBtn.addEventListener('click', () => {
  if (!compressedBlob || !currentFile) return;
  const url = URL.createObjectURL(compressedBlob);
  const a = document.createElement('a');
  a.href = url;
  const baseName = currentFile.name.replace(/\.pdf$/i, '');
  a.download = `${baseName}_compressed.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

// ---------- Compress another ----------
compressAnotherBtn.addEventListener('click', () => {
  resetUI();
  uploadArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

// ---------- Mobile menu ----------
menuToggle.addEventListener('click', () => {
  navLinks.classList.toggle('open');
});

document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', () => navLinks.classList.remove('open'));
});

// ---------- Scroll reveal (subtle) ----------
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

document.querySelectorAll('.step-card, .usage-card, .tool-card, .feature-item').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(24px)';
  el.style.transition = 'opacity 0.6s ease, transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)';
  revealObserver.observe(el);
});

// ---------- Init ----------
resetUI();
updateEstimate();
setProgress(0);

// Set initial ring dash
ringFill.style.strokeDasharray = RING_CIRCUMFERENCE;
ringFill.style.strokeDashoffset = RING_CIRCUMFERENCE;