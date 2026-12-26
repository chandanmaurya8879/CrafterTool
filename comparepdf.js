/* ============================================================
   script.js — CrafterTools · Compare PDF
   Uses PDF.js for rendering, canvas pixel diffing for detection,
   and pdf-lib for report export. Everything runs in the browser.
   ============================================================ */

// ---------- Configure PDF.js worker ----------
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ---------- DOM refs ----------
const dropA           = document.getElementById('dropA');
const dropB           = document.getElementById('dropB');
const browseA         = document.getElementById('browseA');
const browseB         = document.getElementById('browseB');
const fileA           = document.getElementById('fileA');
const fileB           = document.getElementById('fileB');
const infoA           = document.getElementById('infoA');
const infoB           = document.getElementById('infoB');
const nameA           = document.getElementById('nameA');
const nameB           = document.getElementById('nameB');
const sizeA           = document.getElementById('sizeA');
const sizeB           = document.getElementById('sizeB');
const pagesA          = document.getElementById('pagesA');
const pagesB          = document.getElementById('pagesB');
const removeA         = document.getElementById('removeA');
const removeB         = document.getElementById('removeB');

const scoreCard       = document.getElementById('scoreCard');
const scoreRingFill   = document.getElementById('scoreRingFill');
const scorePercent    = document.getElementById('scorePercent');
const scoreDescription = document.getElementById('scoreDescription');
const compareBtn      = document.getElementById('compareBtn');

const compareOverlay  = document.getElementById('compareOverlay');
const compareParticles = document.getElementById('compareParticles');
const ringFill        = document.getElementById('ringFill');
const progressPercent = document.getElementById('progressPercent');
const compareStatus   = document.getElementById('compareStatus');
const successCheck    = document.getElementById('successCheck');
const confettiLayer   = document.getElementById('confettiLayer');

const workspace       = document.getElementById('workspace');
const sumPagesChanged = document.getElementById('sumPagesChanged');
const sumTextChanges  = document.getElementById('sumTextChanges');
const sumImageChanges = document.getElementById('sumImageChanges');
const sumAddedPages   = document.getElementById('sumAddedPages');
const sumRemovedPages = document.getElementById('sumRemovedPages');
const sumSimilarity   = document.getElementById('sumSimilarity');

const filterSelect    = document.getElementById('filterSelect');
const modeTabs        = document.getElementById('modeTabs');

const timelineList    = document.getElementById('timelineList');
const timelineCount   = document.getElementById('timelineCount');
const viewerPageBadge = document.getElementById('viewerPageBadge');
const viewerPageStatus = document.getElementById('viewerPageStatus');
const viewerDiffCount = document.getElementById('viewerDiffCount');
const viewerFootStatus = document.getElementById('viewerFootStatus');
const prevPageBtn     = document.getElementById('prevPageBtn');
const nextPageBtn     = document.getElementById('nextPageBtn');

const sliderView      = document.getElementById('sliderView');
const sliderCanvasA   = document.getElementById('sliderCanvasA');
const sliderCanvasB   = document.getElementById('sliderCanvasB');
const sliderWrapB     = document.getElementById('sliderWrapB');
const sliderHandle    = document.getElementById('sliderHandle');

const heatmapView     = document.getElementById('heatmapView');
const heatmapCanvas   = document.getElementById('heatmapCanvas');

const focusView       = document.getElementById('focusView');
const focusCanvas     = document.getElementById('focusCanvas');
const focusCanvasWrap = document.getElementById('focusCanvasWrap');
const focusDiffList   = document.getElementById('focusDiffList');

const reportName      = document.getElementById('reportName');
const exportPdfBtn    = document.getElementById('exportPdfBtn');
const exportTextBtn   = document.getElementById('exportTextBtn');
const compareAnotherBtn = document.getElementById('compareAnotherBtn');

const navLinks        = document.getElementById('navLinks');
const menuToggle      = document.getElementById('menuToggle');

// ---------- State ----------
let fileObjA = null;  // File object for PDF A
let fileObjB = null;  // File object for PDF B
let pdfA = null;      // PDF.js document A
let pdfB = null;      // PDF.js document B
let pagesCountA = 0;
let pagesCountB = 0;

let analysis = null;  // Result of comparison
let currentPageIdx = 0;  // Index into comparison.pages array
let currentMode = 'slider';  // slider | heatmap | focus
let currentFilter = 'all';   // all | text | image | added | removed
let sliderPct = 50;          // 0-100 for slider position

// Cached render of current page A and B (as canvases) for comparison views
let renderA = null;
let renderB = null;
let renderHeatmap = null;  // Annotated heatmap canvas

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// ---------- Helpers ----------
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ---------- Upload handling ----------
function setupDropZone(dropEl, inputEl, browseEl, which) {
  // Browse button
  browseEl.addEventListener('click', e => {
    e.stopPropagation();
    inputEl.click();
  });

  // Click anywhere on drop zone
  dropEl.addEventListener('click', e => {
    if (e.target === browseEl) return;
    inputEl.click();
  });

  // File input change
  inputEl.addEventListener('change', e => {
    if (e.target.files.length) {
      handleFile(e.target.files[0], which);
      inputEl.value = '';
    }
  });

  // Drag & drop
  ['dragenter', 'dragover'].forEach(evt =>
    dropEl.addEventListener(evt, e => {
      e.preventDefault();
      e.stopPropagation();
      dropEl.classList.add('drag-over');
    })
  );

  ['dragleave', 'drop'].forEach(evt =>
    dropEl.addEventListener(evt, e => {
      e.preventDefault();
      e.stopPropagation();
      dropEl.classList.remove('drag-over');
    })
  );

  dropEl.addEventListener('drop', e => {
    const files = e.dataTransfer.files;
    if (files.length) handleFile(files[0], which);
  });
}

setupDropZone(dropA, fileA, browseA, 'A');
setupDropZone(dropB, fileB, browseB, 'B');

async function handleFile(file, which) {
  if (!file) return;
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    alert('Please select a valid PDF file.');
    return;
  }

  try {
    const buf = await file.arrayBuffer();
    const pdfDoc = await pdfjsLib.getDocument({ data: buf.slice(0) }).promise;

    if (which === 'A') {
      fileObjA = file;
      pdfA = pdfDoc;
      pagesCountA = pdfDoc.numPages;
      nameA.textContent = file.name;
      sizeA.textContent = formatBytes(file.size);
      pagesA.textContent = pagesCountA + ' page' + (pagesCountA !== 1 ? 's' : '');
      dropA.classList.add('hidden');
      infoA.classList.remove('hidden');
    } else {
      fileObjB = file;
      pdfB = pdfDoc;
      pagesCountB = pdfDoc.numPages;
      nameB.textContent = file.name;
      sizeB.textContent = formatBytes(file.size);
      pagesB.textContent = pagesCountB + ' page' + (pagesCountB !== 1 ? 's' : '');
      dropB.classList.add('hidden');
      infoB.classList.remove('hidden');
    }

    // Show score card if both files are ready
    if (fileObjA && fileObjB) {
      scoreCard.classList.remove('hidden');
      compareBtn.disabled = false;
      scoreDescription.textContent = 'Both PDFs loaded — click "Compare PDFs" to start the smart comparison.';
    } else if (fileObjA) {
      scoreDescription.textContent = 'PDF A loaded. Now upload PDF B.';
    } else if (fileObjB) {
      scoreDescription.textContent = 'PDF B loaded. Now upload PDF A.';
    }
  } catch (err) {
    console.error('Failed to load PDF:', err);
    alert('Could not read that PDF. It may be corrupted or password-protected.');
  }
}

removeA.addEventListener('click', e => {
  e.stopPropagation();
  if (pdfA) { try { pdfA.destroy(); } catch (err) {} }
  pdfA = null; fileObjA = null; pagesCountA = 0;
  infoA.classList.add('hidden');
  dropA.classList.remove('hidden');
  resetScore();
});

removeB.addEventListener('click', e => {
  e.stopPropagation();
  if (pdfB) { try { pdfB.destroy(); } catch (err) {} }
  pdfB = null; fileObjB = null; pagesCountB = 0;
  infoB.classList.add('hidden');
  dropB.classList.remove('hidden');
  resetScore();
});

function resetScore() {
  if (!fileObjA || !fileObjB) {
    compareBtn.disabled = true;
    scorePercent.textContent = '0%';
    scoreRingFill.style.strokeDashoffset = 377;
  }
}

// ============================================================
// RENDER A PAGE TO A CANVAS
// ============================================================
async function renderPageToCanvas(pdfDoc, pageNum, targetWidth = 900) {
  const page = await pdfDoc.getPage(pageNum);
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = targetWidth / baseViewport.width;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}

// ============================================================
// PIXEL DIFF BETWEEN TWO CANVASES
// Returns { diffRegions, similarityPercent, textPixels, imagePixels }
// ============================================================
function diffCanvases(canvasA, canvasB) {
  // Resize B to match A if different
  let width = canvasA.width;
  let height = canvasA.height;
  let bCanvas = canvasB;

  if (canvasB.width !== canvasA.width || canvasB.height !== canvasA.height) {
    // Compare at the smaller size
    width = Math.min(canvasA.width, canvasB.width);
    height = Math.min(canvasA.height, canvasB.height);

    // Resize both into offscreen canvases
    const newA = document.createElement('canvas');
    newA.width = width;
    newA.height = height;
    newA.getContext('2d').drawImage(canvasA, 0, 0, width, height);

    const newB = document.createElement('canvas');
    newB.width = width;
    newB.height = height;
    newB.getContext('2d').drawImage(canvasB, 0, 0, width, height);

    canvasA = newA;
    bCanvas = newB;
  }

  const ctxA = canvasA.getContext('2d');
  const ctxB = bCanvas.getContext('2d');
  const imgA = ctxA.getImageData(0, 0, width, height);
  const imgB = ctxB.getImageData(0, 0, width, height);
  const dataA = imgA.data;
  const dataB = imgB.data;

  // Diff buffer: mark changed pixels with a region color
  const diffData = new Uint8ClampedArray(width * height * 4);

  // Track diff bounding boxes by scanning rows/cols
  const blockSize = 12;  // 12x12 pixel blocks
  const blocksW = Math.ceil(width / blockSize);
  const blocksH = Math.ceil(height / blockSize);
  const blockDiff = new Array(blocksW * blocksH).fill(0);
  const blockCount = new Array(blocksW * blocksH).fill(0);

  let totalPixels = 0;
  let changedPixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const rA = dataA[idx], gA = dataA[idx + 1], bA = dataA[idx + 2];
      const rB = dataB[idx], gB = dataB[idx + 1], bB = dataB[idx + 2];

      // Sum of absolute differences per channel
      const dr = Math.abs(rA - rB);
      const dg = Math.abs(gA - gB);
      const db = Math.abs(bA - bB);
      const avgDiff = (dr + dg + db) / 3;

      totalPixels++;

      // Threshold: pixels that differ by more than ~30 are considered "changed"
      if (avgDiff > 30) {
        changedPixels++;

        // Mark in the diff buffer — we'll classify later
        diffData[idx] = 245;
        diffData[idx + 1] = 158;
        diffData[idx + 2] = 11;
        diffData[idx + 3] = 180;

        // Add to block diff
        const bx = Math.floor(x / blockSize);
        const by = Math.floor(y / blockSize);
        blockDiff[by * blocksW + bx] += avgDiff;
        blockCount[by * blocksW + bx] += 1;
      }
    }
  }

  // Build diff regions from blocks
  const diffRegions = [];
  const visited = new Set();

  for (let by = 0; by < blocksH; by++) {
    for (let bx = 0; bx < blocksW; bx++) {
      const key = by * blocksW + bx;
      if (visited.has(key)) continue;
      if (blockCount[key] < 4) continue;  // ignore tiny specks

      // BFS to collect connected blocks
      const queue = [{ x: bx, y: by }];
      const regionBlocks = [];
      visited.add(key);

      while (queue.length) {
        const { x, y } = queue.shift();
        regionBlocks.push({ x, y });

        // Check neighbors
        const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
        for (const [nx, ny] of neighbors) {
          if (nx < 0 || ny < 0 || nx >= blocksW || ny >= blocksH) continue;
          const nKey = ny * blocksW + nx;
          if (visited.has(nKey)) continue;
          if (blockCount[nKey] < 3) continue;
          visited.add(nKey);
          queue.push({ x: nx, y: ny });
        }
      }

      // Bounding box
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      let totalDiff = 0;
      regionBlocks.forEach(b => {
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x);
        maxY = Math.max(maxY, b.y);
        totalDiff += blockDiff[b.y * blocksW + b.x];
      });

      // Convert block coords back to pixel coords
      const x = minX * blockSize;
      const y = minY * blockSize;
      const w = (maxX - minX + 1) * blockSize;
      const h = (maxY - minY + 1) * blockSize;

      // Classify as text vs image based on size & variance
      const area = w * h;
      const isLikelyText = area < 40000 || h < 80;
      const type = isLikelyText ? 'text' : 'image';

      diffRegions.push({
        x, y, w, h, type,
        intensity: totalDiff,
        area
      });
    }
  }

  // Sort regions by area (largest first)
  diffRegions.sort((a, b) => b.area - a.area);

  // Compute similarity
  const similarity = totalPixels > 0 ? Math.round((1 - changedPixels / totalPixels) * 100) : 100;

  // Count text vs image regions
  const textRegions = diffRegions.filter(r => r.type === 'text').length;
  const imageRegions = diffRegions.filter(r => r.type === 'image').length;

  return {
    diffRegions,
    similarity,
    textRegions,
    imageRegions,
    width,
    height,
    diffData
  };
}

// ============================================================
// FULL COMPARISON PIPELINE
// ============================================================
async function runComparison() {
  const maxPages = Math.max(pagesCountA, pagesCountB);
  const pages = [];

  for (let i = 1; i <= maxPages; i++) {
    const hasA = i <= pagesCountA;
    const hasB = i <= pagesCountB;

    if (hasA && hasB) {
      // Both pages exist
      const [canvasA, canvasB] = await Promise.all([
        renderPageToCanvas(pdfA, i, 700),
        renderPageToCanvas(pdfB, i, 700)
      ]);

      const diff = diffCanvases(canvasA, canvasB);

      let status = 'match';
      if (diff.similarity < 99) status = 'modified';
      if (diff.similarity < 60) status = 'modified';

      pages.push({
        pageNum: i,
        status,
        similarity: diff.similarity,
        diffRegions: diff.diffRegions,
        textRegions: diff.textRegions,
        imageRegions: diff.imageRegions,
        hasA: true,
        hasB: true,
        canvasA,
        canvasB,
        diffWidth: diff.width,
        diffHeight: diff.height,
        diffData: diff.diffData
      });
    } else if (hasA && !hasB) {
      // Page removed
      const canvasA = await renderPageToCanvas(pdfA, i, 700);
      pages.push({
        pageNum: i,
        status: 'removed',
        similarity: 0,
        diffRegions: [],
        textRegions: 0,
        imageRegions: 0,
        hasA: true,
        hasB: false,
        canvasA,
        canvasB: null,
        diffWidth: canvasA.width,
        diffHeight: canvasA.height,
        diffData: null
      });
    } else if (!hasA && hasB) {
      // Page added
      const canvasB = await renderPageToCanvas(pdfB, i, 700);
      pages.push({
        pageNum: i,
        status: 'added',
        similarity: 0,
        diffRegions: [],
        textRegions: 0,
        imageRegions: 0,
        hasA: false,
        hasB: true,
        canvasA: null,
        canvasB,
        diffWidth: canvasB.width,
        diffHeight: canvasB.height,
        diffData: null
      });
    }
  }

  // Compute overall similarity
  let totalSim = 0;
  let simCount = 0;
  pages.forEach(p => {
    if (p.hasA && p.hasB) {
      totalSim += p.similarity;
      simCount++;
    }
  });
  const overallSimilarity = simCount > 0 ? Math.round(totalSim / simCount) : 0;

  // Aggregate counts
  let pagesChanged = 0;
  let textChanges = 0;
  let imageChanges = 0;
  let addedPages = 0;
  let removedPages = 0;

  pages.forEach(p => {
    if (p.status === 'modified') pagesChanged++;
    if (p.status === 'added') addedPages++;
    if (p.status === 'removed') removedPages++;
    textChanges += p.textRegions;
    imageChanges += p.imageRegions;
  });

  return {
    pages,
    overallSimilarity,
    pagesChanged,
    textChanges,
    imageChanges,
    addedPages,
    removedPages
  };
}

// ============================================================
// COMPARE BUTTON
// ============================================================
compareBtn.addEventListener('click', async () => {
  if (!pdfA || !pdfB) return;

  // Show overlay
  compareOverlay.classList.remove('hidden');
  setProgress(0);
  compareStatus.textContent = 'Preparing documents…';

  // Animate progress while we run the analysis
  let progress = 0;
  const progressInterval = setInterval(() => {
    progress += Math.random() * 4 + 1;
    if (progress >= 95) progress = 95;
    setProgress(progress);
  }, 180);

  const particleInterval = setInterval(() => {
    spawnCompareParticle();
  }, 250);

  try {
    compareStatus.textContent = 'Rendering pages…';
    analysis = await runComparison();

    clearInterval(progressInterval);
    clearInterval(particleInterval);
    setProgress(100);
    compareStatus.textContent = 'Analysis complete!';

    await new Promise(r => setTimeout(r, 500));

    // Hide overlay
    compareOverlay.classList.add('hidden');

    // Success check
    successCheck.classList.remove('hidden');
    setTimeout(() => successCheck.classList.add('hidden'), 800);

    // Confetti
    launchConfetti();

    // Show workspace
    showWorkspace();

    // Update score ring
    updateScoreRing(analysis.overallSimilarity);
  } catch (err) {
    clearInterval(progressInterval);
    clearInterval(particleInterval);
    console.error('Comparison failed:', err);
    compareOverlay.classList.add('hidden');
    alert('Comparison failed: ' + err.message);
  }
});

function updateScoreRing(percent) {
  const offset = RING_CIRCUMFERENCE - (percent / 100) * RING_CIRCUMFERENCE;
  scoreRingFill.style.strokeDashoffset = offset;
  scorePercent.textContent = percent + '%';

  // Update description
  if (percent === 100) {
    scoreDescription.textContent = '🎉 The two PDFs are identical.';
  } else if (percent >= 95) {
    scoreDescription.textContent = 'The two PDFs are almost identical. Minor changes detected.';
  } else if (percent >= 70) {
    scoreDescription.textContent = 'Similar documents with several differences.';
  } else {
    scoreDescription.textContent = 'Significant differences found between the two documents.';
  }
}

function showWorkspace() {
  workspace.classList.remove('hidden');

  // Update summary
  sumPagesChanged.textContent = analysis.pagesChanged;
  sumTextChanges.textContent = analysis.textChanges;
  sumImageChanges.textContent = analysis.imageChanges;
  sumAddedPages.textContent = analysis.addedPages;
  sumRemovedPages.textContent = analysis.removedPages;
  sumSimilarity.textContent = analysis.overallSimilarity + '%';

  // Build timeline
  buildTimeline();

  // Set current page to first changed page (or 1)
  let firstChangedIdx = 0;
  for (let i = 0; i < analysis.pages.length; i++) {
    if (analysis.pages[i].status !== 'match') {
      firstChangedIdx = i;
      break;
    }
  }
  currentPageIdx = firstChangedIdx;
  renderCurrentPage();

  workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ============================================================
// TIMELINE
// ============================================================
function buildTimeline() {
  timelineList.innerHTML = '';
  timelineCount.textContent = analysis.pages.length;

  analysis.pages.forEach((page, idx) => {
    const item = document.createElement('div');
    item.className = 'timeline-item status-' + page.status;
    if (idx === currentPageIdx) item.classList.add('active');
    item.dataset.idx = idx;

    let icon = '';
    let label = '';
    if (page.status === 'match') {
      icon = '✓';
      label = 'No Changes';
    } else if (page.status === 'modified') {
      icon = '⚠';
      label = page.diffRegions.length + ' change' + (page.diffRegions.length !== 1 ? 's' : '');
    } else if (page.status === 'added') {
      icon = '➕';
      label = 'Added Page';
    } else if (page.status === 'removed') {
      icon = '➖';
      label = 'Removed Page';
    }

    item.innerHTML = `
      <span class="timeline-num">${page.pageNum}</span>
      <span class="timeline-icon">${icon}</span>
      <span class="timeline-label">${label}</span>
    `;

    item.addEventListener('click', () => {
      currentPageIdx = idx;
      document.querySelectorAll('.timeline-item').forEach(t => t.classList.remove('active'));
      item.classList.add('active');
      renderCurrentPage();
    });

    timelineList.appendChild(item);
  });
}

// ============================================================
// RENDER CURRENT PAGE IN THE ACTIVE MODE
// ============================================================
function renderCurrentPage() {
  if (!analysis || !analysis.pages[currentPageIdx]) return;

  const page = analysis.pages[currentPageIdx];
  viewerPageBadge.textContent = 'Page ' + page.pageNum;

  // Update status text
  if (page.status === 'match') {
    viewerPageStatus.textContent = 'No changes';
    viewerFootStatus.textContent = 'No changes';
  } else if (page.status === 'modified') {
    viewerPageStatus.textContent = page.diffRegions.length + ' difference' + (page.diffRegions.length !== 1 ? 's' : '');
    viewerFootStatus.textContent = 'Modified';
  } else if (page.status === 'added') {
    viewerPageStatus.textContent = 'Added page';
    viewerFootStatus.textContent = 'Added';
  } else if (page.status === 'removed') {
    viewerPageStatus.textContent = 'Removed page';
    viewerFootStatus.textContent = 'Removed';
  }

  viewerDiffCount.textContent = page.diffRegions.length;

  // Update nav buttons
  prevPageBtn.disabled = currentPageIdx <= 0;
  nextPageBtn.disabled = currentPageIdx >= analysis.pages.length - 1;

  // Render the current mode
  if (currentMode === 'slider') renderSliderView(page);
  else if (currentMode === 'heatmap') renderHeatmapView(page);
  else if (currentMode === 'focus') renderFocusView(page);
}

// ============================================================
// SLIDER VIEW
// ============================================================
function renderSliderView(page) {
  const canvasA = sliderCanvasA;
  const canvasB = sliderCanvasB;

  // Set canvas sizes
  const width = Math.min(640, page.diffWidth || 640);
  const height = (page.diffHeight / page.diffWidth) * width || (width * 1.3);

  canvasA.width = Math.floor(width);
  canvasA.height = Math.floor(height);
  canvasB.width = Math.floor(width);
  canvasB.height = Math.floor(height);

  const ctxA = canvasA.getContext('2d');
  const ctxB = canvasB.getContext('2d');

  ctxA.fillStyle = '#ffffff';
  ctxA.fillRect(0, 0, canvasA.width, canvasA.height);
  ctxB.fillStyle = '#ffffff';
  ctxB.fillRect(0, 0, canvasB.width, canvasB.height);

  if (page.canvasA) {
    ctxA.drawImage(page.canvasA, 0, 0, canvasA.width, canvasA.height);
  } else {
    ctxA.fillStyle = '#f8f8fa';
    ctxA.fillRect(0, 0, canvasA.width, canvasA.height);
    ctxA.fillStyle = '#8a8aa5';
    ctxA.font = 'bold 16px Poppins, sans-serif';
    ctxA.textAlign = 'center';
    ctxA.fillText('Page not in PDF A', canvasA.width / 2, canvasA.height / 2);
  }

  if (page.canvasB) {
    ctxB.drawImage(page.canvasB, 0, 0, canvasB.width, canvasB.height);
  } else {
    ctxB.fillStyle = '#f8f8fa';
    ctxB.fillRect(0, 0, canvasB.width, canvasB.height);
    ctxB.fillStyle = '#8a8aa5';
    ctxB.font = 'bold 16px Poppins, sans-serif';
    ctxB.textAlign = 'center';
    ctxB.fillText('Page not in PDF B', canvasB.width / 2, canvasB.height / 2);
  }

  // Set the slider handle position
  sliderHandle.style.left = sliderPct + '%';
  sliderWrapB.style.width = sliderPct + '%';
}

// Slider drag
let sliderDragging = false;

sliderHandle.addEventListener('mousedown', e => {
  sliderDragging = true;
  e.preventDefault();
});

document.addEventListener('mousemove', e => {
  if (!sliderDragging) return;

  const rect = sliderCanvasA.getBoundingClientRect();
  let pct = ((e.clientX - rect.left) / rect.width) * 100;
  pct = Math.max(0, Math.min(100, pct));
  sliderPct = pct;

  sliderHandle.style.left = pct + '%';
  sliderWrapB.style.width = pct + '%';
});

document.addEventListener('mouseup', () => {
  sliderDragging = false;
});

// Also handle touch
sliderHandle.addEventListener('touchstart', e => {
  sliderDragging = true;
  e.preventDefault();
});

document.addEventListener('touchmove', e => {
  if (!sliderDragging) return;
  const touch = e.touches[0];
  const rect = sliderCanvasA.getBoundingClientRect();
  let pct = ((touch.clientX - rect.left) / rect.width) * 100;
  pct = Math.max(0, Math.min(100, pct));
  sliderPct = pct;

  sliderHandle.style.left = pct + '%';
  sliderWrapB.style.width = pct + '%';
});

document.addEventListener('touchend', () => {
  sliderDragging = false;
});

// ============================================================
// HEATMAP VIEW
// ============================================================
function renderHeatmapView(page) {
  const canvas = heatmapCanvas;
  const width = Math.min(680, page.diffWidth || 680);
  const height = (page.diffHeight / page.diffWidth) * width || (width * 1.3);

  canvas.width = Math.floor(width);
  canvas.height = Math.floor(height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw PDF A as base (or B if A is missing)
  const baseCanvas = page.canvasA || page.canvasB;
  if (baseCanvas) {
    ctx.drawImage(baseCanvas, 0, 0, canvas.width, canvas.height);
  }

  // Draw diff overlays
  const scaleX = canvas.width / (page.diffWidth || canvas.width);
  const scaleY = canvas.height / (page.diffHeight || canvas.height);

  page.diffRegions.forEach(region => {
    // Filter by current filter
    if (currentFilter !== 'all' && currentFilter !== region.type) return;

    const x = region.x * scaleX;
    const y = region.y * scaleY;
    const w = region.w * scaleX;
    const h = region.h * scaleY;

    // Choose color
    let color;
    if (region.type === 'text') color = 'rgba(245, 158, 11, 0.55)';
    else if (region.type === 'image') color = 'rgba(139, 92, 246, 0.55)';
    else color = 'rgba(59, 130, 246, 0.55)';

    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);

    // Pulsing border
    ctx.strokeStyle = color.replace('0.55', '0.9');
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  });

  // If page is added, mark whole page blue
  if (page.status === 'added') {
    ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  }

  // If page is removed, mark whole page red
  if (page.status === 'removed') {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  }
}

// ============================================================
// FOCUS VIEW
// ============================================================
function renderFocusView(page) {
  const canvas = focusCanvas;
  const width = Math.min(560, page.diffWidth || 560);
  const height = (page.diffHeight / page.diffWidth) * width || (width * 1.3);

  canvas.width = Math.floor(width);
  canvas.height = Math.floor(height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw PDF A as base (or B if A is missing)
  const baseCanvas = page.canvasA || page.canvasB;
  if (baseCanvas) {
    ctx.drawImage(baseCanvas, 0, 0, canvas.width, canvas.height);
  }

  // Reset focus zoom
  canvas.style.transform = 'scale(1)';

  // Build the diff list
  focusDiffList.innerHTML = '';
  const scaleX = canvas.width / (page.diffWidth || canvas.width);
  const scaleY = canvas.height / (page.diffHeight || canvas.height);

  if (page.diffRegions.length === 0) {
    focusDiffList.innerHTML = '<p style="font-size:0.82rem;color:#8a8aa5;font-style:italic;">No differences found on this page.</p>';
    return;
  }

  page.diffRegions.forEach((region, idx) => {
    if (currentFilter !== 'all' && currentFilter !== region.type) return;

    // Draw the region on the canvas
    const x = region.x * scaleX;
    const y = region.y * scaleY;
    const w = region.w * scaleX;
    const h = region.h * scaleY;

    let color;
    if (region.type === 'text') color = 'rgba(245, 158, 11, 0.5)';
    else if (region.type === 'image') color = 'rgba(139, 92, 246, 0.5)';
    else color = 'rgba(59, 130, 246, 0.5)';

    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color.replace('0.5', '0.9');
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // Add to diff list
    const item = document.createElement('div');
    item.className = 'focus-diff-item';
    const dotColor = region.type === 'text' ? '#F59E0B' : region.type === 'image' ? '#8B5CF6' : '#3B82F6';
    item.innerHTML = `
      <span class="focus-diff-dot" style="background:${dotColor}"></span>
      <span class="focus-diff-text">${region.type === 'text' ? 'Text change' : 'Image change'}</span>
      <span class="focus-diff-meta">#${idx + 1}</span>
    `;

    item.addEventListener('click', () => {
      // Highlight item
      focusDiffList.querySelectorAll('.focus-diff-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      // Zoom canvas to region
      const centerX = (x + w / 2) / canvas.width * 100;
      const centerY = (y + h / 2) / canvas.height * 100;

      canvas.style.transformOrigin = `${centerX}% ${centerY}%`;
      canvas.style.transform = 'scale(2.5)';
    });

    focusDiffList.appendChild(item);
  });
}

// ============================================================
// MODE TABS
// ============================================================
modeTabs.addEventListener('click', e => {
  const tab = e.target.closest('.mode-tab');
  if (!tab) return;

  modeTabs.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  currentMode = tab.dataset.mode;

  // Show/hide views
  sliderView.classList.toggle('hidden', currentMode !== 'slider');
  heatmapView.classList.toggle('hidden', currentMode !== 'heatmap');
  focusView.classList.toggle('hidden', currentMode !== 'focus');

  renderCurrentPage();
});

// ============================================================
// FILTER
// ============================================================
filterSelect.addEventListener('change', () => {
  currentFilter = filterSelect.value;
  renderCurrentPage();
});

// ============================================================
// PAGE NAVIGATION
// ============================================================
prevPageBtn.addEventListener('click', () => {
  if (currentPageIdx <= 0) return;
  currentPageIdx--;
  document.querySelectorAll('.timeline-item').forEach((t, i) => {
    t.classList.toggle('active', i === currentPageIdx);
  });
  renderCurrentPage();
});

nextPageBtn.addEventListener('click', () => {
  if (currentPageIdx >= analysis.pages.length - 1) return;
  currentPageIdx++;
  document.querySelectorAll('.timeline-item').forEach((t, i) => {
    t.classList.toggle('active', i === currentPageIdx);
  });
  renderCurrentPage();
});

// ============================================================
// EXPORT REPORT
// ============================================================
exportPdfBtn.addEventListener('click', async () => {
  if (!analysis) return;

  if (!window.PDFLib) {
    alert('pdf-lib library is not loaded.');
    return;
  }

  try {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    let page = pdfDoc.addPage([595, 842]);  // A4
    let y = 800;
    const margin = 50;
    const lineHeight = 14;
    const pageWidth = 595;

    function newPageIfNeeded(space = 40) {
      if (y < margin + space) {
        page = pdfDoc.addPage([595, 842]);
        y = 800;
      }
    }

    function drawText(text, options = {}) {
      const size = options.size || 11;
      const fontToUse = options.bold ? fontBold : font;
      const color = options.color || rgb(0.06, 0.06, 0.1);

      // Wrap long text
      const words = String(text).split(' ');
      const lines = [];
      let currentLine = '';
      const maxWidth = pageWidth - margin * 2;

      for (const word of words) {
        const testLine = currentLine ? currentLine + ' ' + word : word;
        const width = fontToUse.widthOfTextAtSize(testLine, size);
        if (width > maxWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);

      lines.forEach(line => {
        newPageIfNeeded(lineHeight + 4);
        page.drawText(line, {
          x: margin,
          y: y - size,
          size,
          font: fontToUse,
          color
        });
        y -= size + 4;
      });
    }

    function drawDivider() {
      newPageIfNeeded(20);
      page.drawLine({
        start: { x: margin, y: y - 6 },
        end: { x: pageWidth - margin, y: y - 6 },
        thickness: 0.5,
        color: rgb(0.85, 0.85, 0.9)
      });
      y -= 16;
    }

    // Title
    drawText('PDF Comparison Report', { size: 20, bold: true });
    y -= 6;
    drawText('Generated by CrafterTools', { size: 10, color: rgb(0.55, 0.55, 0.65) });
    y -= 8;
    drawDivider();

    // File information
    drawText('File Information', { size: 14, bold: true });
    y -= 4;
    drawText(`PDF A: ${fileObjA ? fileObjA.name : 'Unknown'} (${pagesCountA} pages, ${fileObjA ? formatBytes(fileObjA.size) : '—'})`, { size: 10 });
    drawText(`PDF B: ${fileObjB ? fileObjB.name : 'Unknown'} (${pagesCountB} pages, ${fileObjB ? formatBytes(fileObjB.size) : '—'})`, { size: 10 });
    y -= 8;
    drawDivider();

    // Summary
    drawText('Summary', { size: 14, bold: true });
    y -= 4;
    drawText(`Similarity Score: ${analysis.overallSimilarity}%`, { size: 11, bold: true, color: rgb(0.42, 0.36, 0.9) });
    drawText(`Pages Changed: ${analysis.pagesChanged}`, { size: 10 });
    drawText(`Text Changes: ${analysis.textChanges}`, { size: 10 });
    drawText(`Image Changes: ${analysis.imageChanges}`, { size: 10 });
    drawText(`Pages Added: ${analysis.addedPages}`, { size: 10 });
    drawText(`Pages Removed: ${analysis.removedPages}`, { size: 10 });
    y -= 8;
    drawDivider();

    // Page-by-page breakdown
    drawText('Page-by-Page Breakdown', { size: 14, bold: true });
    y -= 4;

    analysis.pages.forEach(pageData => {
      const statusLabel =
        pageData.status === 'match' ? '✓ No changes' :
        pageData.status === 'modified' ? `⚠ Modified (${pageData.diffRegions.length} differences)` :
        pageData.status === 'added' ? '➕ Added page' :
        pageData.status === 'removed' ? '➖ Removed page' : 'Unknown';

      drawText(`Page ${pageData.pageNum}: ${statusLabel}`, { size: 10 });
    });

    // Save
    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });

    // Download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const customName = reportName.value.trim();
    a.download = (customName || 'PDF_Comparison_Report') + '.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch (err) {
    console.error('PDF report export failed:', err);
    alert('Could not export PDF report: ' + err.message);
  }
});

exportTextBtn.addEventListener('click', () => {
  if (!analysis) return;

  const lines = [];
  lines.push('PDF Comparison Report');
  lines.push('=====================');
  lines.push('');
  lines.push('File Information');
  lines.push('----------------');
  lines.push(`PDF A: ${fileObjA ? fileObjA.name : 'Unknown'} (${pagesCountA} pages)`);
  lines.push(`PDF B: ${fileObjB ? fileObjB.name : 'Unknown'} (${pagesCountB} pages)`);
  lines.push('');
  lines.push('Summary');
  lines.push('-------');
  lines.push(`Similarity Score: ${analysis.overallSimilarity}%`);
  lines.push(`Pages Changed: ${analysis.pagesChanged}`);
  lines.push(`Text Changes: ${analysis.textChanges}`);
  lines.push(`Image Changes: ${analysis.imageChanges}`);
  lines.push(`Pages Added: ${analysis.addedPages}`);
  lines.push(`Pages Removed: ${analysis.removedPages}`);
  lines.push('');
  lines.push('Page-by-Page Breakdown');
  lines.push('----------------------');
  analysis.pages.forEach(p => {
    const status =
      p.status === 'match' ? 'No changes' :
      p.status === 'modified' ? `Modified (${p.diffRegions.length} differences)` :
      p.status === 'added' ? 'Added page' :
      p.status === 'removed' ? 'Removed page' : 'Unknown';
    lines.push(`Page ${p.pageNum}: ${status}`);
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const customName = reportName.value.trim();
  a.download = (customName || 'PDF_Comparison_Report') + '.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ============================================================
// COMPARE ANOTHER
// ============================================================
compareAnotherBtn.addEventListener('click', () => {
  // Reset state
  if (pdfA) { try { pdfA.destroy(); } catch (e) {} }
  if (pdfB) { try { pdfB.destroy(); } catch (e) {} }
  pdfA = null;
  pdfB = null;
  fileObjA = null;
  fileObjB = null;
  pagesCountA = 0;
  pagesCountB = 0;
  analysis = null;

  // Reset UI
  workspace.classList.add('hidden');
  scoreCard.classList.add('hidden');
  infoA.classList.add('hidden');
  infoB.classList.add('hidden');
  dropA.classList.remove('hidden');
  dropB.classList.remove('hidden');
  compareBtn.disabled = true;
  scorePercent.textContent = '0%';
  scoreRingFill.style.strokeDashoffset = 377;

  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// ============================================================
// PROGRESS + PARTICLES + CONFETTI
// ============================================================
function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnCompareParticle() {
  const p = document.createElement('div');
  p.className = 'compare-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 140;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  compareParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
}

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
  scoreRingFill.style.strokeDasharray = RING_CIRCUMFERENCE;
  scoreRingFill.style.strokeDashoffset = RING_CIRCUMFERENCE;
}

init();