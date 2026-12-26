/* ============================================================
   script.js — CrafterTools · Merge PDF
   Uses PDF.js (page count + preview rendering) and
   pdf-lib (merging). Everything runs in the browser.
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
const pdfGrid          = document.getElementById('pdfGrid');
const addMoreBtn       = document.getElementById('addMoreBtn');
const pdfCountBadge    = document.getElementById('pdfCount');

const outputNameInput  = document.getElementById('outputName');
const liveCount        = document.getElementById('liveCount');
const livePages        = document.getElementById('livePages');
const liveEstimate     = document.getElementById('liveEstimate');
const mergeBtn         = document.getElementById('mergeBtn');

const mergeOverlay     = document.getElementById('mergeOverlay');
const mergeParticles   = document.getElementById('mergeParticles');
const mergeCardsRow    = document.getElementById('mergeCardsRow');
const mergeCounterNum  = document.getElementById('mergeCounterNum');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const mergeStatus      = document.getElementById('mergeStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultPdfs       = document.getElementById('resultPdfs');
const resultPages      = document.getElementById('resultPages');
const resultName       = document.getElementById('resultName');
const resultSize       = document.getElementById('resultSize');
const previewMergedBtn = document.getElementById('previewMergedBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const mergeMoreBtn     = document.getElementById('mergeMoreBtn');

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
let pdfs = [];               // Array of { id, file, name, size, pages, thumbDataUrl, pdfDoc (pdf.js doc) }
let mergedBlob = null;       // Merged PDF blob
let mergedFile = null;       // { name, size, pdfDoc (pdf.js doc) } for preview
let isMerging = false;

// Preview state
let previewDoc = null;       // The PDF.js doc currently being previewed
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

function uid() {
  return 'pdf_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// ---------- Live preview ----------
function updateLivePreview() {
  liveCount.textContent = pdfs.length;
  const totalPages = pdfs.reduce((sum, p) => sum + (p.pages || 0), 0);
  livePages.textContent = totalPages;
  pdfCountBadge.textContent = pdfs.length;

  if (pdfs.length === 0) {
    liveEstimate.textContent = '—';
  } else {
    // Rough estimate: sum of original sizes + 5% overhead
    const totalSize = pdfs.reduce((sum, p) => sum + p.size, 0);
    liveEstimate.textContent = '≈ ' + formatBytes(Math.round(totalSize * 1.05));
  }

  mergeBtn.disabled = pdfs.length < 2;
}

// ---------- Add PDFs ----------
async function handleFiles(fileList) {
  const files = Array.from(fileList).filter(f =>
    f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
  );
  if (files.length === 0) {
    alert('Please select valid PDF files.');
    return;
  }

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  for (const file of files) {
    try {
      const buf = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;
      const pages = pdfDoc.numPages;

      // Render thumbnail of page 1
      let thumbDataUrl = '';
      try {
        const page = await pdfDoc.getPage(1);
        const vp = page.getViewport({ scale: 1 });
        const scale = Math.min(180 / vp.width, 240 / vp.height);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        thumbDataUrl = canvas.toDataURL('image/jpeg', 0.75);
      } catch (e) {
        console.warn('Thumbnail render failed:', e);
      }

      pdfs.push({
        id: uid(),
        file,
        name: file.name,
        size: file.size,
        pages,
        thumbDataUrl,
        pdfDoc
      });
    } catch (err) {
      console.error('Failed to load PDF:', file.name, err);
      alert(`Could not read "${file.name}". It may be corrupted or password-protected.`);
    }
  }

  renderPdfGrid();
  updateLivePreview();
  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- Render PDF cards ----------
function renderPdfGrid() {
  pdfGrid.innerHTML = '';
  pdfs.forEach((pdf, index) => {
    const card = document.createElement('div');
    card.className = 'pdf-card';
    card.draggable = true;
    card.dataset.id = pdf.id;

    card.innerHTML = `
      <div class="pdf-card-thumb">
        <span class="pdf-card-order">${index + 1}</span>
        ${pdf.thumbDataUrl
          ? `<img src="${pdf.thumbDataUrl}" alt="${escapeHtml(pdf.name)}" style="max-width:100%;max-height:100%;display:block;">`
          : `<span class="thumb-placeholder">📄</span>`}
      </div>
      <div class="pdf-card-info">
        <div class="pdf-card-name" title="${escapeHtml(pdf.name)}">${escapeHtml(pdf.name)}</div>
        <div class="pdf-card-meta">
          <span>${formatBytes(pdf.size)}</span>
          <span>${pdf.pages} page${pdf.pages !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div class="pdf-card-actions">
        <button class="card-action-btn preview" data-action="preview" data-id="${pdf.id}" type="button">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          Preview
        </button>
        <button class="card-action-btn remove" data-action="remove" data-id="${pdf.id}" type="button">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          Remove
        </button>
      </div>
    `;

    pdfGrid.appendChild(card);
  });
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

// Allow drop on the pdf grid to add more
pdfGrid.addEventListener('dragover', e => {
  // Only prevent if files are being dragged (not internal card reorder)
  if (e.dataTransfer && e.dataTransfer.types && e.dataTransfer.types.includes('Files')) {
    e.preventDefault();
    e.stopPropagation();
  }
});

pdfGrid.addEventListener('drop', e => {
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
    e.preventDefault();
    e.stopPropagation();
    handleFiles(e.dataTransfer.files);
  }
});

// ---------- Card actions (preview / remove) ----------
pdfGrid.addEventListener('click', e => {
  const btn = e.target.closest('.card-action-btn');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const idx = pdfs.findIndex(p => p.id === id);
  if (idx === -1) return;

  if (action === 'remove') {
    pdfs.splice(idx, 1);
    renderPdfGrid();
    updateLivePreview();
    if (pdfs.length === 0) {
      workspace.classList.add('hidden');
    }
  } else if (action === 'preview') {
    openPreview(pdfs[idx].pdfDoc, pdfs[idx].name);
  }
});

// ---------- Drag & drop reorder ----------
let dragSrcId = null;

pdfGrid.addEventListener('dragstart', e => {
  const card = e.target.closest('.pdf-card');
  if (!card) return;
  dragSrcId = card.dataset.id;
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  // Set a custom type so we can distinguish from file drops
  try { e.dataTransfer.setData('text/plain', dragSrcId); } catch (err) {}
});

pdfGrid.addEventListener('dragend', e => {
  const card = e.target.closest('.pdf-card');
  if (card) card.classList.remove('dragging');
  document.querySelectorAll('.pdf-card.drag-over').forEach(c => c.classList.remove('drag-over'));
});

pdfGrid.addEventListener('dragover', e => {
  const card = e.target.closest('.pdf-card');
  if (!card || card.dataset.id === dragSrcId) return;
  e.preventDefault();
  card.classList.add('drag-over');
  e.dataTransfer.dropEffect = 'move';
});

pdfGrid.addEventListener('dragleave', e => {
  const card = e.target.closest('.pdf-card');
  if (card) card.classList.remove('drag-over');
});

pdfGrid.addEventListener('drop', e => {
  const card = e.target.closest('.pdf-card');
  if (!card || !dragSrcId) return;
  e.preventDefault();
  e.stopPropagation();
  card.classList.remove('drag-over');

  const targetId = card.dataset.id;
  if (targetId === dragSrcId) return;

  const srcIdx = pdfs.findIndex(p => p.id === dragSrcId);
  const tgtIdx = pdfs.findIndex(p => p.id === targetId);
  if (srcIdx === -1 || tgtIdx === -1) return;

  const [moved] = pdfs.splice(srcIdx, 1);
  pdfs.splice(tgtIdx, 0, moved);

  dragSrcId = null;
  renderPdfGrid();
});

// ============================================================
// MERGE ANIMATION + PIPELINE
// ============================================================

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

// Spawn a particle burst at the center of the merge cards row
function spawnMergeParticle() {
  const p = document.createElement('div');
  p.className = 'merge-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 120;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  mergeParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

// Build the row of flying cards (one per PDF) at the top of the stage
function buildFlyingCards() {
  mergeCardsRow.innerHTML = '';
  pdfs.forEach((pdf, i) => {
    const card = document.createElement('div');
    card.className = 'merge-flying-card';
    card.style.animationDelay = (i * 0.08) + 's';
    mergeCardsRow.appendChild(card);
  });
}

// Animate one flying card merging into the target
function animateMergeCard(index) {
  const card = mergeCardsRow.children[index];
  if (!card) return;
  // The target is below the cards row — approximate translate
  card.style.setProperty('--tx', '0px');
  card.style.setProperty('--ty', '90px');
  card.classList.add('merging');
}

// ---------- Merge pipeline ----------
async function runMerge() {
  if (!window.PDFLib) {
    throw new Error('pdf-lib library is not loaded.');
  }
  const { PDFDocument } = window.PDFLib;

  const totalPdfs = pdfs.length;
  const totalPages = pdfs.reduce((sum, p) => sum + (p.pages || 0), 0);

  // Build flying cards UI
  buildFlyingCards();

  // 1. Create a new PDF document
  mergeStatus.textContent = 'Creating output document…';
  const mergedPdf = await PDFDocument.create();

  // 2. Copy pages from each PDF in order
  let processedPages = 0;
  for (let i = 0; i < totalPdfs; i++) {
    const pdf = pdfs[i];
    mergeStatus.textContent = `Merging "${pdf.name}"…`;
    animateMergeCard(i);

    try {
      const bytes = await pdf.file.arrayBuffer();
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const copied = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
      copied.forEach(page => mergedPdf.addPage(page));
    } catch (err) {
      console.error('Failed to merge PDF:', pdf.name, err);
      throw new Error(`Could not merge "${pdf.name}" — it may be corrupted or password-protected.`);
    }

    processedPages += pdf.pages || 0;

    // Update counter & progress
    mergeCounterNum.textContent = i + 1;
    mergeCounterNum.style.transform = 'scale(1.3)';
    setTimeout(() => { mergeCounterNum.style.transform = 'scale(1)'; }, 150);

    const progress = ((i + 1) / totalPdfs) * 100;
    setProgress(progress);

    // Spawn a few particles
    for (let k = 0; k < 5; k++) {
      setTimeout(spawnMergeParticle, k * 60);
    }

    // Small pause for UI feedback
    await new Promise(r => setTimeout(r, 320));
  }

  // 3. Save merged PDF
  mergeStatus.textContent = 'Finalizing…';
  const mergedBytes = await mergedPdf.save();
  mergedBlob = new Blob([mergedBytes], { type: 'application/pdf' });

  // 4. Determine output filename
  const customName = outputNameInput.value.trim();
  let finalName;
  if (customName) {
    finalName = customName.replace(/\.pdf$/i, '') + '.pdf';
  } else {
    finalName = 'Merged_PDF.pdf';
  }

  // 5. Load the merged PDF into pdf.js for preview
  const mergedArrayBuffer = mergedBytes.buffer.slice(
    mergedBytes.byteOffset,
    mergedBytes.byteOffset + mergedBytes.byteLength
  );
  let mergedDoc = null;
  try {
    mergedDoc = await pdfjsLib.getDocument({ data: mergedArrayBuffer }).promise;
  } catch (e) {
    console.warn('Could not load merged PDF for preview:', e);
  }

  mergedFile = {
    name: finalName,
    size: mergedBlob.size,
    pages: mergedDoc ? mergedDoc.numPages : totalPages,
    pdfDoc: mergedDoc
  };
}

// ---------- Merge button ----------
mergeBtn.addEventListener('click', async () => {
  if (pdfs.length < 2 || isMerging) return;
  isMerging = true;
  mergeBtn.disabled = true;

  // Show overlay
  mergeOverlay.classList.remove('hidden');
  setProgress(0);
  mergeCounterNum.textContent = '0';
  mergeStatus.textContent = 'Preparing files…';

  // Small delay so the overlay can paint first
  await new Promise(r => setTimeout(r, 150));

  try {
    await runMerge();
  } catch (err) {
    console.error('Merge failed:', err);
    mergeOverlay.classList.add('hidden');
    mergeBtn.disabled = false;
    isMerging = false;
    alert('Merge failed: ' + err.message);
    return;
  }

  // Hide overlay
  mergeOverlay.classList.add('hidden');

  // Success check
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);

  // Confetti
  launchConfetti();

  // Populate result panel
  resultPdfs.textContent = pdfs.length;
  resultPages.textContent = mergedFile.pages;
  resultName.textContent = mergedFile.name;
  resultSize.textContent = formatBytes(mergedFile.size);

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });

  mergeBtn.disabled = false;
  isMerging = false;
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

// ---------- Download merged PDF ----------
downloadBtn.addEventListener('click', () => {
  if (!mergedBlob || !mergedFile) return;
  const url = URL.createObjectURL(mergedBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = mergedFile.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ---------- Preview merged PDF ----------
previewMergedBtn.addEventListener('click', () => {
  if (!mergedFile || !mergedFile.pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  openPreview(mergedFile.pdfDoc, mergedFile.name);
});

// ---------- Merge more ----------
mergeMoreBtn.addEventListener('click', () => {
  // Clear the merged state but keep the uploaded PDFs so users can add more
  mergedBlob = null;
  if (mergedFile) {
    try { if (mergedFile.pdfDoc) mergedFile.pdfDoc.destroy(); } catch (e) {}
    mergedFile = null;
  }
  resultPanel.classList.add('hidden');
  uploadArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

// ============================================================
// PREVIEW MODAL
// ============================================================

async function openPreview(pdfDoc, title) {
  if (!pdfDoc) {
    alert('Preview is not available for this file.');
    return;
  }
  previewDoc = pdfDoc;
  previewPage = 1;
  previewZoom = 1;
  previewModalTitle.textContent = title || 'PDF Preview';
  zoomLevel.textContent = '100%';

  previewModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';

  totalPageNum.textContent = pdfDoc.numPages;
  currentPageNum.textContent = '1';

  await renderPreviewPage();
}

async function renderPreviewPage() {
  if (!previewDoc) return;

  try {
    const page = await previewDoc.getPage(previewPage);
    const baseViewport = page.getViewport({ scale: 1 });

    // Fit to container width at 1× zoom, then apply user zoom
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

// ESC closes preview modal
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