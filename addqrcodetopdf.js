/* ============================================================
   script.js — CrafterTools · Add QR Code to PDF
   Uses qrcode-generator (browser UMD), PDF.js (rendering),
   and pdf-lib (embedding). Everything runs in the browser.
   ============================================================ */

// ---------- Configure PDF.js worker ----------
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

// ---------- DOM refs ----------
const uploadArea      = document.getElementById('uploadArea');
const browseBtn       = document.getElementById('browseBtn');
const fileInput       = document.getElementById('fileInput');
const workspace       = document.getElementById('workspace');
const removeFileBtn   = document.getElementById('removeFile');
const fileNameEl      = document.getElementById('fileName');
const fileSizeEl      = document.getElementById('fileSize');
const filePagesEl     = document.getElementById('filePages');
const pdfThumbCanvas  = document.getElementById('pdfThumb');

const contentTypeSel  = document.getElementById('contentType');
const qrFieldsEl      = document.getElementById('qrFields');
const sizeGrid        = document.getElementById('sizeGrid');
const sizeSlider      = document.getElementById('sizeSlider');
const sizeValue       = document.getElementById('sizeValue');
const sizeFill        = document.getElementById('sizeFill');
const qrColorInput    = document.getElementById('qrColor');
const qrColorLabel    = document.getElementById('qrColorLabel');
const bgGrid          = document.getElementById('bgGrid');
const bgColorWrap     = document.getElementById('bgColorWrap');
const bgColorInput    = document.getElementById('bgColor');
const bgColorLabel    = document.getElementById('bgColorLabel');
const borderGrid      = document.getElementById('borderGrid');
const errorLevelSel   = document.getElementById('errorLevel');
const qrLabelInput    = document.getElementById('qrLabelInput');
const labelColorInput = document.getElementById('labelColor');
const labelColorLabel = document.getElementById('labelColorLabel');
const labelStyleSeg   = document.getElementById('labelStyleSeg');
const labelSizeSlider = document.getElementById('labelSizeSlider');
const labelSizeValue  = document.getElementById('labelSizeValue');
const labelSizeFill   = document.getElementById('labelSizeFill');

const previewPageBadge = document.getElementById('previewPageBadge');
const prevPageBtn      = document.getElementById('prevPageBtn');
const nextPageBtn      = document.getElementById('nextPageBtn');
const pageStage        = document.getElementById('pageStage');
const pageCanvas       = document.getElementById('pageCanvas');
const qrOverlay        = document.getElementById('qrOverlay');
const qrBounding       = document.getElementById('qrBounding');
const qrPreviewCanvas  = document.getElementById('qrPreviewCanvas');
const qrResizeHandle   = document.getElementById('qrResizeHandle');
const qrRotateHandle   = document.getElementById('qrRotateHandle');
const placementGrid    = document.getElementById('placementGrid');

const applyGrid        = document.getElementById('applyGrid');
const customRangeWrap  = document.getElementById('customRangeWrap');
const rangeFrom        = document.getElementById('rangeFrom');
const rangeTo          = document.getElementById('rangeTo');
const posXSlider       = document.getElementById('posX');
const posXVal          = document.getElementById('posXVal');
const posXFill         = document.getElementById('posXFill');
const posYSlider       = document.getElementById('posY');
const posYVal          = document.getElementById('posYVal');
const posYFill         = document.getElementById('posYFill');
const rotationSlider   = document.getElementById('rotationSlider');
const rotationVal      = document.getElementById('rotationVal');
const rotationFill     = document.getElementById('rotationFill');

const outputNameInput  = document.getElementById('outputName');
const createBtn        = document.getElementById('createBtn');

const createOverlay    = document.getElementById('createOverlay');
const createParticles  = document.getElementById('createParticles');
const createQrCanvas   = document.getElementById('createQrCanvas');
const ringFill         = document.getElementById('ringFill');
const progressPercent  = document.getElementById('progressPercent');
const createStatus     = document.getElementById('createStatus');
const successCheck     = document.getElementById('successCheck');
const confettiLayer    = document.getElementById('confettiLayer');

const resultPanel      = document.getElementById('resultPanel');
const resultPages      = document.getElementById('resultPages');
const resultSize       = document.getElementById('resultSize');
const resultType       = document.getElementById('resultType');
const resultName       = document.getElementById('resultName');
const resultFileSize   = document.getElementById('resultFileSize');
const previewBtn       = document.getElementById('previewBtn');
const downloadBtn      = document.getElementById('downloadBtn');
const addAnotherBtn    = document.getElementById('addAnotherBtn');

const previewModal     = document.getElementById('previewModal');
const previewModalTitle = document.getElementById('previewModalTitle');
const previewModalCanvas = document.getElementById('previewModalCanvas');
const previewModalBody = document.getElementById('previewModalBody');
const zoomLevel        = document.getElementById('zoomLevel');
const zoomInBtn        = document.getElementById('zoomInBtn');
const zoomOutBtn       = document.getElementById('zoomOutBtn');
const rotateViewBtn    = document.getElementById('rotateViewBtn');
const fullscreenBtn    = document.getElementById('fullscreenBtn');
const closePreviewBtn  = document.getElementById('closePreviewBtn');
const prevPageModalBtn = document.getElementById('prevPageModalBtn');
const nextPageModalBtn = document.getElementById('nextPageModalBtn');
const currentPageNum   = document.getElementById('currentPageNum');
const totalPageNum     = document.getElementById('totalPageNum');

const navLinks         = document.getElementById('navLinks');
const menuToggle       = document.getElementById('menuToggle');

// ---------- State ----------
let pdfFile = null;
let pdfDoc = null;
let pdfPageCount = 0;
let currentPreviewPage = 1;
let pdfPageWidth = 612;   // current page width in pt
let pdfPageHeight = 792;  // current page height in pt
let pageRenderScale = 1;
let pageRenderWidth = 0;
let pageRenderHeight = 0;

// QR code state
let qrContent = '';
let qrDataUrl = null;
let qrMatrix = null;

// Placement state (in PDF points — origin bottom-left for pdf-lib)
let qrState = {
  x: 0,              // offset in pt from the chosen corner (negative = inward)
  y: 0,
  size: 90,          // size in pt
  rotation: 0,       // degrees, clockwise
  position: 'bottom-right',  // preset corner
  pageRange: 'first', // first | last | all | custom
  rangeFrom: 1,
  rangeTo: 1
};

// Drag state
let dragState = null;
let isDraggingQR = false;
let isResizingQR = false;
let isRotatingQR = false;
let qrStartState = null;

// Generated result
let outputPdfBlob = null;
let outputPdfResult = null;

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// ============================================================
// CONTENT TYPES
// ============================================================
const CONTENT_TYPES = {
  url:      { label: 'URL',           icon: '🔗' },
  text:     { label: 'Plain Text',    icon: '📝' },
  email:    { label: 'Email',         icon: '✉️' },
  phone:    { label: 'Phone',         icon: '📞' },
  sms:      { label: 'SMS',           icon: '💬' },
  wifi:     { label: 'Wi-Fi',         icon: '📶' },
  vcard:    { label: 'vCard',         icon: '👤' },
  location: { label: 'Location',      icon: '📍' },
  social:   { label: 'Social Link',   icon: '🌐' }
};

function renderQRFields() {
  const type = contentTypeSel.value;
  qrFieldsEl.innerHTML = '';

  const field = (label, id, placeholder, type = 'text') => {
    const row = document.createElement('div');
    row.className = 'qr-field-row';
    row.innerHTML = `<label for="${id}">${label}</label><input type="${type}" id="${id}" placeholder="${placeholder}">`;
    qrFieldsEl.appendChild(row);
    return row.querySelector('input');
  };

  if (type === 'url') {
    const input = field('Website URL', 'qrUrl', 'https://example.com');
    input.addEventListener('input', updateQR);
    input.dataset.qrField = 'url';
  } else if (type === 'text') {
    const row = document.createElement('div');
    row.className = 'qr-field-row';
    row.innerHTML = `<label for="qrText">Plain Text</label><textarea id="qrText" rows="3" placeholder="Any text you want"></textarea>`;
    qrFieldsEl.appendChild(row);
    row.querySelector('textarea').addEventListener('input', updateQR);
    row.querySelector('textarea').dataset.qrField = 'text';
  } else if (type === 'email') {
    const to = field('Recipient Email', 'qrEmailTo', 'someone@example.com', 'email');
    const subj = field('Subject (optional)', 'qrEmailSubj', 'Hello');
    const body = field('Body (optional)', 'qrEmailBody', 'Message');
    [to, subj, body].forEach(el => el.addEventListener('input', updateQR));
    to.dataset.qrField = 'emailTo';
    subj.dataset.qrField = 'emailSubj';
    body.dataset.qrField = 'emailBody';
  } else if (type === 'phone') {
    const num = field('Phone Number', 'qrPhone', '+1 234 567 890', 'tel');
    num.addEventListener('input', updateQR);
    num.dataset.qrField = 'phone';
  } else if (type === 'sms') {
    const num = field('Phone Number', 'qrSmsNum', '+1 234 567 890', 'tel');
    const msg = field('Message (optional)', 'qrSmsMsg', 'Hello!');
    [num, msg].forEach(el => el.addEventListener('input', updateQR));
    num.dataset.qrField = 'smsNum';
    msg.dataset.qrField = 'smsMsg';
  } else if (type === 'wifi') {
    const ssid = field('Network Name (SSID)', 'qrWifiSsid', 'MyWiFi');
    const pass = field('Password', 'qrWifiPass', 'password', 'text');
    const sec = document.createElement('div');
    sec.className = 'qr-field-row';
    sec.innerHTML = `<label for="qrWifiSec">Security</label>
      <select id="qrWifiSec" class="text-input">
        <option value="WPA">WPA/WPA2</option>
        <option value="WEP">WEP</option>
        <option value="nopass">None (open)</option>
      </select>`;
    qrFieldsEl.appendChild(sec);
    [ssid, pass].forEach(el => el.addEventListener('input', updateQR));
    sec.querySelector('select').addEventListener('change', updateQR);
    ssid.dataset.qrField = 'wifiSsid';
    pass.dataset.qrField = 'wifiPass';
    sec.querySelector('select').dataset.qrField = 'wifiSec';
  } else if (type === 'vcard') {
    const name = field('Full Name', 'qrVName', 'Jane Doe');
    const phone = field('Phone', 'qrVPhone', '+1 234 567 890', 'tel');
    const email = field('Email', 'qrVEmail', 'jane@example.com', 'email');
    const company = field('Company (optional)', 'qrVCompany', 'Acme Inc.');
    [name, phone, email, company].forEach(el => el.addEventListener('input', updateQR));
    name.dataset.qrField = 'vName';
    phone.dataset.qrField = 'vPhone';
    email.dataset.qrField = 'vEmail';
    company.dataset.qrField = 'vCompany';
  } else if (type === 'location') {
    const query = field('Address or coordinates', 'qrLocQuery', '1600 Amphitheatre Pkwy');
    query.addEventListener('input', updateQR);
    query.dataset.qrField = 'locQuery';
  } else if (type === 'social') {
    const platform = document.createElement('div');
    platform.className = 'qr-field-row';
    platform.innerHTML = `<label for="qrSocialPlatform">Platform</label>
      <select id="qrSocialPlatform" class="text-input">
        <option value="twitter">Twitter / X</option>
        <option value="instagram">Instagram</option>
        <option value="facebook">Facebook</option>
        <option value="linkedin">LinkedIn</option>
        <option value="youtube">YouTube</option>
        <option value="tiktok">TikTok</option>
        <option value="custom">Custom URL</option>
      </select>`;
    qrFieldsEl.appendChild(platform);
    const handle = field('Username (without @)', 'qrSocialHandle', 'yourhandle');
    [platform.querySelector('select'), handle].forEach(el => el.addEventListener('change', updateQR));
    platform.querySelector('select').addEventListener('change', () => {
      const sel = platform.querySelector('select');
      if (sel.value === 'custom') {
        handle.placeholder = 'https://example.com/yourhandle';
      } else {
        handle.placeholder = 'yourhandle';
      }
    });
    platform.querySelector('select').dataset.qrField = 'socialPlatform';
    handle.dataset.qrField = 'socialHandle';
    handle.addEventListener('input', updateQR);
  }

  // Trigger initial QR update
  updateQR();
}

contentTypeSel.addEventListener('change', renderQRFields);

// ============================================================
// BUILD QR CONTENT STRING
// ============================================================
function getFieldValue(name) {
  const el = document.querySelector(`[data-qr-field="${name}"]`);
  return el ? el.value.trim() : '';
}

function buildQRContent() {
  const type = contentTypeSel.value;
  let content = '';

  if (type === 'url') {
    content = getFieldValue('url');
    if (content && !/^https?:\/\//i.test(content)) {
      content = 'https://' + content;
    }
  } else if (type === 'text') {
    content = getFieldValue('text');
  } else if (type === 'email') {
    const to = getFieldValue('emailTo');
    const subj = getFieldValue('emailSubj');
    const body = getFieldValue('emailBody');
    if (to) {
      content = 'mailto:' + to;
      const params = [];
      if (subj) params.push('subject=' + encodeURIComponent(subj));
      if (body) params.push('body=' + encodeURIComponent(body));
      if (params.length) content += '?' + params.join('&');
    }
  } else if (type === 'phone') {
    const num = getFieldValue('phone');
    if (num) content = 'tel:' + num.replace(/\s/g, '');
  } else if (type === 'sms') {
    const num = getFieldValue('smsNum');
    const msg = getFieldValue('smsMsg');
    if (num) {
      content = 'SMSTO:' + num.replace(/\s/g, '');
      if (msg) content += ':' + msg;
    }
  } else if (type === 'wifi') {
    const ssid = getFieldValue('wifiSsid');
    const pass = getFieldValue('wifiPass');
    const sec = getFieldValue('wifiSec') || 'WPA';
    if (ssid) {
      content = `WIFI:T:${sec};S:${ssid};`;
      if (sec !== 'nopass') content += `P:${pass};`;
      content += ';';
    }
  } else if (type === 'vcard') {
    const name = getFieldValue('vName');
    const phone = getFieldValue('vPhone');
    const email = getFieldValue('vEmail');
    const company = getFieldValue('vCompany');
    if (name) {
      content = 'BEGIN:VCARD\nVERSION:3.0\n';
      content += `FN:${name}\n`;
      if (company) content += `ORG:${company}\n`;
      if (phone) content += `TEL:${phone}\n`;
      if (email) content += `EMAIL:${email}\n`;
      content += 'END:VCARD';
    }
  } else if (type === 'location') {
    const query = getFieldValue('locQuery');
    if (query) content = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
  } else if (type === 'social') {
    const platform = getFieldValue('socialPlatform') || 'twitter';
    const handle = getFieldValue('socialHandle');
    if (handle) {
      if (/^https?:\/\//i.test(handle)) {
        content = handle;
      } else {
        const clean = handle.replace(/^@/, '');
        const bases = {
          twitter: 'https://twitter.com/',
          instagram: 'https://instagram.com/',
          facebook: 'https://facebook.com/',
          linkedin: 'https://linkedin.com/in/',
          youtube: 'https://youtube.com/@',
          tiktok: 'https://tiktok.com/@'
        };
        content = (bases[platform] || bases.twitter) + clean;
      }
    }
  }

  return content;
}

// ============================================================
// GENERATE QR CODE
// ============================================================
function generateQRCode(content) {
  if (!content || !window.qrcode) return null;

  try {
    // qrcode-generator API: qrcode(typeNumber, errorCorrectionLevel)
    // typeNumber 0 = auto-detect
    const qr = qrcode(0, errorLevelSel.value || 'M');
    qr.addData(content);
    qr.make();

    // Get module count and data URL
    const moduleCount = qr.getModuleCount();
    const cellSize = 8;
    const margin = 4 * cellSize;
    const size = moduleCount * cellSize + margin * 2;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Fill background if not transparent
    const bgChoice = getSelectedBg();
    if (bgChoice === 'white') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
    } else if (bgChoice === 'custom') {
      ctx.fillStyle = bgColorInput.value;
      ctx.fillRect(0, 0, size, size);
    }

    // Draw modules
    ctx.fillStyle = qrColorInput.value;
    for (let row = 0; row < moduleCount; row++) {
      for (let col = 0; col < moduleCount; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(margin + col * cellSize, margin + row * cellSize, cellSize, cellSize);
        }
      }
    }

    return {
      canvas,
      dataUrl: canvas.toDataURL('image/png'),
      size: size
    };
  } catch (err) {
    console.error('QR generation failed:', err);
    return null;
  }
}

function getSelectedBg() {
  const active = bgGrid.querySelector('.bg-btn.active');
  return active ? active.dataset.bg : 'transparent';
}

function getSelectedBorder() {
  const active = borderGrid.querySelector('.border-btn.active');
  return active ? active.dataset.border : 'none';
}

function getLabelStyle() {
  const active = labelStyleSeg.querySelector('.seg-btn.active');
  return active ? active.dataset.style : 'normal';
}

// ============================================================
// UPDATE QR PREVIEW
// ============================================================
function updateQR() {
  qrContent = buildQRContent();
  const result = generateQRCode(qrContent);

  if (result) {
    qrDataUrl = result.dataUrl;
    qrMatrix = result;

    // Update preview canvas
    const ctx = qrPreviewCanvas.getContext('2d');
    const targetSize = qrState.size * (pageRenderScale || 1);

    qrPreviewCanvas.width = Math.max(40, Math.round(targetSize));
    qrPreviewCanvas.height = Math.max(40, Math.round(targetSize));
    ctx.clearRect(0, 0, qrPreviewCanvas.width, qrPreviewCanvas.height);

    // Apply border
    drawQROnCanvas(ctx, qrPreviewCanvas.width, qrPreviewCanvas.height);

    // Size the bounding box
    qrBounding.style.width = qrPreviewCanvas.width + 'px';
    qrBounding.style.height = qrPreviewCanvas.height + 'px';

    // Enable Create button
    createBtn.disabled = !pdfFile || !qrContent;
  } else {
    qrDataUrl = null;
    qrMatrix = null;
    // Clear preview
    const ctx = qrPreviewCanvas.getContext('2d');
    ctx.clearRect(0, 0, qrPreviewCanvas.width, qrPreviewCanvas.height);
  }

  // Position the QR overlay
  positionQROverlay();

  // Update create button
  if (pdfFile) {
    createBtn.disabled = !qrContent;
  }
}

function drawQROnCanvas(ctx, w, h) {
  const border = getSelectedBorder();
  const label = qrLabelInput.value.trim();

  // Draw the QR image
  const img = new Image();
  img.onload = () => {
    ctx.clearRect(0, 0, w, h);

    // Padding for border / label
    let pad = 0;
    if (border !== 'none') pad = 6;
    if (label) pad += 4;

    // Draw QR
    ctx.drawImage(img, pad, pad, w - pad * 2, h - pad * 2);

    // Draw border
    if (border === 'rounded') {
      ctx.strokeStyle = '#6C5CE7';
      ctx.lineWidth = 2;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    } else if (border === 'shadow') {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.fillRect(4, 4, w - 8, h - 8);
      ctx.shadowColor = 'transparent';
    } else if (border === 'glow') {
      ctx.shadowColor = 'rgba(108, 92, 231, 0.85)';
      ctx.shadowBlur = 20;
      ctx.strokeStyle = '#6C5CE7';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.shadowColor = 'transparent';
    }

    // Draw label
    if (label) {
      const labelStyle = getLabelStyle();
      const labelSize = parseInt(labelSizeSlider.value, 10);
      const labelColor = labelColorInput.value;

      ctx.font = `${labelStyle === 'italic' ? 'italic ' : ''}${labelStyle === 'bold' ? 'bold ' : ''}${labelSize * (pageRenderScale || 1)}px Poppins, sans-serif`;
      ctx.fillStyle = labelColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, w / 2, h - 3);
    }
  };
  img.src = qrDataUrl;
}

// ============================================================
// POSITION QR OVERLAY ON PAGE
// ============================================================
function positionQROverlay() {
  if (!pageRenderWidth || !pageRenderHeight) return;

  // Convert QR state (PDF pt) to CSS pixels
  const scale = pageRenderScale;
  const qrW = qrState.size * scale;
  const qrH = qrState.size * scale;

  // Position preset anchor
  const [vPos, hPos] = qrState.position.split('-');
  let x, y; // in CSS pixels from top-left of page

  if (hPos === 'left') {
    x = 0 + qrState.x * scale;
  } else if (hPos === 'center') {
    x = (pageRenderWidth - qrW) / 2 + qrState.x * scale;
  } else {
    x = pageRenderWidth - qrW - qrState.x * scale;
  }

  if (vPos === 'top') {
    y = 0 - qrState.y * scale;
  } else if (vPos === 'middle') {
    y = (pageRenderHeight - qrH) / 2 - qrState.y * scale;
  } else {
    y = pageRenderHeight - qrH + qrState.y * scale;
  }

  // Clamp
  x = Math.max(-qrW / 2, Math.min(pageRenderWidth - qrW / 2, x));
  y = Math.max(-qrH / 2, Math.min(pageRenderHeight - qrH / 2, y));

  qrBounding.style.left = x + 'px';
  qrBounding.style.top = y + 'px';
  qrBounding.style.width = qrW + 'px';
  qrBounding.style.height = qrH + 'px';
  qrBounding.style.transform = `rotate(${qrState.rotation}deg)`;
}

// ============================================================
// PDF LOADING
// ============================================================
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
  currentPreviewPage = 1;
  outputPdfBlob = null;
  outputPdfResult = null;

  fileNameEl.textContent = file.name;
  fileSizeEl.textContent = 'Loading…';
  filePagesEl.textContent = '—';

  workspace.classList.remove('hidden');
  resultPanel.classList.add('hidden');

  try {
    const buf = await file.arrayBuffer();
    pdfDoc = await pdfjsLib.getDocument({ data: buf }).promise;
    pdfPageCount = pdfDoc.numPages;
    filePagesEl.textContent = pdfPageCount + ' page' + (pdfPageCount !== 1 ? 's' : '');

    // Set range inputs
    rangeFrom.max = pdfPageCount;
    rangeTo.max = pdfPageCount;
    rangeFrom.value = 1;
    rangeTo.value = pdfPageCount;
    qrState.rangeTo = pdfPageCount;

    // Render thumbnail
    await renderThumbnail();

    // Load first page
    await loadPreviewPage(1);

    // Render QR fields
    renderQRFields();

    workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error('Failed to load PDF:', err);
    alert('Could not read that PDF. It may be corrupted or password-protected.');
    resetUI();
  }
}

async function renderThumbnail() {
  if (!pdfDoc) return;
  try {
    const page = await pdfDoc.getPage(1);
    const vp = page.getViewport({ scale: 1 });
    const scale = Math.min(160 / vp.width, 220 / vp.height);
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

async function loadPreviewPage(pageNum) {
  if (!pdfDoc) return;
  currentPreviewPage = pageNum;
  previewPageBadge.textContent = 'Page ' + pageNum;

  try {
    const page = await pdfDoc.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    pdfPageWidth = baseViewport.width;
    pdfPageHeight = baseViewport.height;

    // Fit to preview area
    const maxWidth = Math.min(560, (document.querySelector('.live-preview-area').clientWidth || 560) - 40);
    pageRenderScale = maxWidth / baseViewport.width;
    pageRenderWidth = baseViewport.width * pageRenderScale;
    pageRenderHeight = baseViewport.height * pageRenderScale;

    const viewport = page.getViewport({ scale: pageRenderScale });

    pageCanvas.width = Math.floor(pageRenderWidth);
    pageCanvas.height = Math.floor(pageRenderHeight);
    const ctx = pageCanvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;

    // Show QR overlay
    qrOverlay.classList.remove('hidden');

    // Update position & size
    positionQROverlay();
    updateQR();
  } catch (err) {
    console.warn('Preview page load failed:', err);
  }
}

// ============================================================
// PLACEMENT / POSITION CONTROLS
// ============================================================
placementGrid.addEventListener('click', e => {
  const btn = e.target.closest('.pos-btn');
  if (!btn) return;
  placementGrid.querySelectorAll('.pos-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  qrState.position = btn.dataset.pos;
  positionQROverlay();
});

// Manual X/Y offset
posXSlider.addEventListener('input', () => {
  qrState.x = parseInt(posXSlider.value, 10);
  posXVal.textContent = qrState.x + ' pt';
  updateRangeFill(posXSlider, posXFill, qrState.x, -100, 100);
  positionQROverlay();
});

posYSlider.addEventListener('input', () => {
  qrState.y = parseInt(posYSlider.value, 10);
  posYVal.textContent = qrState.y + ' pt';
  updateRangeFill(posYSlider, posYFill, qrState.y, -100, 100);
  positionQROverlay();
});

rotationSlider.addEventListener('input', () => {
  qrState.rotation = parseInt(rotationSlider.value, 10);
  rotationVal.textContent = qrState.rotation + '°';
  updateRangeFill(rotationSlider, rotationFill, qrState.rotation, 0, 360);
  positionQROverlay();
});

// Apply To
applyGrid.addEventListener('click', e => {
  const btn = e.target.closest('.apply-btn');
  if (!btn) return;
  applyGrid.querySelectorAll('.apply-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  qrState.pageRange = btn.dataset.apply;

  if (qrState.pageRange === 'custom') {
    customRangeWrap.classList.remove('hidden');
  } else {
    customRangeWrap.classList.add('hidden');
  }
});

rangeFrom.addEventListener('input', () => {
  qrState.rangeFrom = Math.max(1, Math.min(pdfPageCount, parseInt(rangeFrom.value, 10) || 1));
});

rangeTo.addEventListener('input', () => {
  qrState.rangeTo = Math.max(1, Math.min(pdfPageCount, parseInt(rangeTo.value, 10) || 1));
});

// Preview navigation
prevPageBtn.addEventListener('click', () => {
  if (currentPreviewPage <= 1) return;
  loadPreviewPage(currentPreviewPage - 1);
  prevPageBtn.disabled = currentPreviewPage <= 1;
  nextPageBtn.disabled = currentPreviewPage >= pdfPageCount;
});

nextPageBtn.addEventListener('click', () => {
  if (currentPreviewPage >= pdfPageCount) return;
  loadPreviewPage(currentPreviewPage + 1);
  prevPageBtn.disabled = currentPreviewPage <= 1;
  nextPageBtn.disabled = currentPreviewPage >= pdfPageCount;
});

// ============================================================
// DRAG / RESIZE / ROTATE THE QR ON THE PREVIEW
// ============================================================
qrBounding.addEventListener('pointerdown', e => {
  if (e.target === qrResizeHandle || e.target === qrRotateHandle) return;
  e.preventDefault();
  isDraggingQR = true;
  qrStartState = {
    x: qrState.x,
    y: qrState.y,
    mouseX: e.clientX,
    mouseY: e.clientY
  };
  qrBounding.setPointerCapture && qrBounding.setPointerCapture(e.pointerId);
});

qrResizeHandle.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  isResizingQR = true;
  qrStartState = {
    size: qrState.size,
    mouseX: e.clientX,
    mouseY: e.clientY
  };
  qrResizeHandle.setPointerCapture && qrResizeHandle.setPointerCapture(e.pointerId);
});

qrRotateHandle.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  isRotatingQR = true;
  const rect = qrBounding.getBoundingClientRect();
  qrStartState = {
    rotation: qrState.rotation,
    centerX: rect.left + rect.width / 2,
    centerY: rect.top + rect.height / 2
  };
  qrRotateHandle.setPointerCapture && qrRotateHandle.setPointerCapture(e.pointerId);
});

document.addEventListener('pointermove', e => {
  if (isDraggingQR && qrStartState) {
    const dx = e.clientX - qrStartState.mouseX;
    const dy = e.clientY - qrStartState.mouseY;
    const scale = pageRenderScale || 1;

    // Convert to PDF points
    // Note: because Y is anchored from a corner, we need direction-aware math
    const [vPos, hPos] = qrState.position.split('-');
    const dirX = hPos === 'right' ? 1 : hPos === 'left' ? 1 : 0.5;
    const dirY = vPos === 'bottom' ? 1 : vPos === 'top' ? 1 : 0.5;

    qrState.x = Math.max(-100, Math.min(100, qrStartState.x + dx / scale));
    qrState.y = Math.max(-100, Math.min(100, qrStartState.y + dy / scale * (vPos === 'bottom' ? -1 : 1)));

    // Update sliders
    posXSlider.value = qrState.x;
    posXVal.textContent = qrState.x.toFixed(0) + ' pt';
    updateRangeFill(posXSlider, posXFill, qrState.x, -100, 100);

    posYSlider.value = qrState.y;
    posYVal.textContent = qrState.y.toFixed(0) + ' pt';
    updateRangeFill(posYSlider, posYFill, qrState.y, -100, 100);

    positionQROverlay();
  } else if (isResizingQR && qrStartState) {
    const dx = e.clientX - qrStartState.mouseX;
    const dy = e.clientY - qrStartState.mouseY;
    const scale = pageRenderScale || 1;
    const delta = Math.max(dx, dy) / scale;

    qrState.size = Math.max(30, Math.min(200, qrStartState.size + delta));

    // Update sliders
    sizeSlider.value = qrState.size;
    sizeValue.textContent = qrState.size.toFixed(0) + ' pt';
    updateRangeFill(sizeSlider, sizeFill, qrState.size, 30, 200);

    positionQROverlay();
    updateQR();
  } else if (isRotatingQR && qrStartState) {
    const angle = Math.atan2(e.clientY - qrStartState.centerY, e.clientX - qrStartState.centerX) * 180 / Math.PI;
    const rotation = ((angle + 90 + 360) % 360);

    qrState.rotation = Math.round(rotation);

    rotationSlider.value = qrState.rotation;
    rotationVal.textContent = qrState.rotation + '°';
    updateRangeFill(rotationSlider, rotationFill, qrState.rotation, 0, 360);

    positionQROverlay();
  }
});

document.addEventListener('pointerup', () => {
  isDraggingQR = false;
  isResizingQR = false;
  isRotatingQR = false;
  qrStartState = null;
});

// ============================================================
// QR CUSTOMIZATION CONTROLS
// ============================================================
sizeGrid.addEventListener('click', e => {
  const btn = e.target.closest('.size-btn');
  if (!btn) return;
  sizeGrid.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  qrState.size = parseInt(btn.dataset.size, 10);
  sizeSlider.value = qrState.size;
  sizeValue.textContent = qrState.size + ' pt';
  updateRangeFill(sizeSlider, sizeFill, qrState.size, 30, 200);
  positionQROverlay();
  updateQR();
});

sizeSlider.addEventListener('input', () => {
  qrState.size = parseInt(sizeSlider.value, 10);
  sizeValue.textContent = qrState.size + ' pt';
  updateRangeFill(sizeSlider, sizeFill, qrState.size, 30, 200);
  sizeGrid.querySelectorAll('.size-btn').forEach(b => b.classList.remove('active'));
  positionQROverlay();
  updateQR();
});

qrColorInput.addEventListener('input', () => {
  qrColorLabel.textContent = qrColorInput.value.toUpperCase();
  updateQR();
});

bgGrid.addEventListener('click', e => {
  const btn = e.target.closest('.bg-btn');
  if (!btn) return;
  bgGrid.querySelectorAll('.bg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  if (btn.dataset.bg === 'custom') {
    bgColorWrap.classList.remove('hidden');
  } else {
    bgColorWrap.classList.add('hidden');
  }
  updateQR();
});

bgColorInput.addEventListener('input', () => {
  bgColorLabel.textContent = bgColorInput.value.toUpperCase();
  updateQR();
});

borderGrid.addEventListener('click', e => {
  const btn = e.target.closest('.border-btn');
  if (!btn) return;
  borderGrid.querySelectorAll('.border-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateQR();
});

errorLevelSel.addEventListener('change', updateQR);

qrLabelInput.addEventListener('input', updateQR);

labelColorInput.addEventListener('input', () => {
  labelColorLabel.textContent = labelColorInput.value.toUpperCase();
  updateQR();
});

labelStyleSeg.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  labelStyleSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateQR();
});

labelSizeSlider.addEventListener('input', () => {
  const v = parseInt(labelSizeSlider.value, 10);
  labelSizeValue.textContent = v + ' pt';
  updateRangeFill(labelSizeSlider, labelSizeFill, v, 6, 24);
  updateQR();
});

// ============================================================
// FILE INPUT
// ============================================================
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
  currentPreviewPage = 1;
  outputPdfBlob = null;
  outputPdfResult = null;

  fileInput.value = '';
  workspace.classList.add('hidden');
  resultPanel.classList.add('hidden');
  createOverlay.classList.add('hidden');
  successCheck.classList.add('hidden');

  pdfThumbCanvas.width = 0;
  pdfThumbCanvas.height = 0;
  pageCanvas.width = 0;
  pageCanvas.height = 0;
  qrPreviewCanvas.width = 0;
  qrPreviewCanvas.height = 0;
}

// ============================================================
// CREATE PDF
// ============================================================
let isCreating = false;

createBtn.addEventListener('click', async () => {
  if (!pdfFile || !pdfDoc || !qrDataUrl || isCreating) return;
  isCreating = true;
  createBtn.disabled = true;

  createOverlay.classList.remove('hidden');
  setProgress(0);
  createStatus.textContent = 'Generating QR code…';

  // Draw the QR into the create overlay canvas for animation
  const ctx = createQrCanvas.getContext('2d');
  ctx.clearRect(0, 0, 200, 200);
  const img = new Image();
  img.src = qrDataUrl;
  await new Promise(resolve => { img.onload = resolve; });
  ctx.drawImage(img, 20, 20, 160, 160);

  // Launch particles
  const particleInterval = setInterval(spawnParticle, 180);

  await new Promise(r => setTimeout(r, 200));

  try {
    await buildOutputPdf();
  } catch (err) {
    clearInterval(particleInterval);
    console.error('PDF creation failed:', err);
    createOverlay.classList.add('hidden');
    createBtn.disabled = false;
    isCreating = false;
    alert('PDF creation failed: ' + err.message);
    return;
  }

  clearInterval(particleInterval);
  createOverlay.classList.add('hidden');
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);
  launchConfetti();

  showResult();
  createBtn.disabled = false;
  isCreating = false;
});

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnParticle() {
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

function getPagesToApply() {
  if (qrState.pageRange === 'first') return [1];
  if (qrState.pageRange === 'last') return [pdfPageCount];
  if (qrState.pageRange === 'all') {
    return Array.from({ length: pdfPageCount }, (_, i) => i + 1);
  }
  if (qrState.pageRange === 'custom') {
    const from = Math.max(1, Math.min(pdfPageCount, qrState.rangeFrom || 1));
    const to = Math.max(1, Math.min(pdfPageCount, qrState.rangeTo || 1));
    const start = Math.min(from, to);
    const end = Math.max(from, to);
    const pages = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }
  return [1];
}

async function buildOutputPdf() {
  if (!window.PDFLib) throw new Error('pdf-lib library is not loaded.');
  const { PDFDocument, degrees } = window.PDFLib;

  createStatus.textContent = 'Loading PDF…';
  const bytes = await pdfFile.arrayBuffer();
  const pdfDocLib = await PDFDocument.load(bytes, { ignoreEncryption: true });

  const pages = pdfDocLib.getPages();
  const pagesToApply = getPagesToApply();

  // Prepare QR image bytes
  const qrBytes = await fetch(qrDataUrl).then(r => r.arrayBuffer());
  const qrPng = await pdfDocLib.embedPng(qrBytes);

  // Also create a labeled version if a label is set
  let finalImageBytes = qrBytes;
  let finalImageWidth = qrMatrix.size;
  let finalImageHeight = qrMatrix.size;

  const label = qrLabelInput.value.trim();
  if (label) {
    // Composite QR + label into one canvas
    const comp = document.createElement('canvas');
    const qrImg = await loadImage(qrDataUrl);
    const labelSize = parseInt(labelSizeSlider.value, 10);
    const labelStyle = getLabelStyle();
    const labelColor = labelColorInput.value;

    const padding = 10;
    const labelHeight = labelSize + 8;
    comp.width = qrImg.width + padding * 2;
    comp.height = qrImg.height + labelHeight + padding;
    const cctx = comp.getContext('2d');
    cctx.clearRect(0, 0, comp.width, comp.height);
    cctx.drawImage(qrImg, padding, padding);

    // Label
    cctx.font = `${labelStyle === 'italic' ? 'italic ' : ''}${labelStyle === 'bold' ? 'bold ' : ''}${labelSize * 2}px Poppins, sans-serif`;
    cctx.fillStyle = labelColor;
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText(label, comp.width / 2, comp.height - labelHeight / 2);

    const compDataUrl = comp.toDataURL('image/png');
    const compBytes = await fetch(compDataUrl).then(r => r.arrayBuffer());
    const embeddedComp = await pdfDocLib.embedPng(compBytes);

    finalImageBytes = null; // we'll use embeddedComp directly
    for (let i = 0; i < pagesToApply.length; i++) {
      const pageNum = pagesToApply[i];
      const page = pages[pageNum - 1];
      if (!page) continue;

      drawQrOnPage(page, embeddedComp, comp.width, comp.height);

      const progress = ((i + 1) / pagesToApply.length) * 100;
      setProgress(progress);
      createStatus.textContent = `Adding QR to page ${pageNum}…`;
      await new Promise(r => setTimeout(r, 120));
    }
  } else {
    // No label — use the raw QR
    for (let i = 0; i < pagesToApply.length; i++) {
      const pageNum = pagesToApply[i];
      const page = pages[pageNum - 1];
      if (!page) continue;

      drawQrOnPage(page, qrPng, qrMatrix.size, qrMatrix.size);

      const progress = ((i + 1) / pagesToApply.length) * 100;
      setProgress(progress);
      createStatus.textContent = `Adding QR to page ${pageNum}…`;
      await new Promise(r => setTimeout(r, 120));
    }
  }

  createStatus.textContent = 'Saving PDF…';
  const outBytes = await pdfDocLib.save();
  outputPdfBlob = new Blob([outBytes], { type: 'application/pdf' });

  const customName = outputNameInput.value.trim();
  const baseName = customName ? customName.replace(/\.pdf$/i, '') : 'QR_PDF';

  // Load into PDF.js for preview
  let previewDocLib = null;
  try {
    const ab = outBytes.buffer.slice(outBytes.byteOffset, outBytes.byteOffset + outBytes.byteLength);
    previewDocLib = await pdfjsLib.getDocument({ data: ab }).promise;
  } catch (e) { console.warn('Preview doc load failed:', e); }

  outputPdfResult = {
    name: baseName + '.pdf',
    size: outputPdfBlob.size,
    pdfDoc: previewDocLib,
    pagesUpdated: pagesToApply.length,
    qrSize: qrState.size,
    contentType: CONTENT_TYPES[contentTypeSel.value].label
  };
}

function drawQrOnPage(page, image, imgW, imgH) {
  const { width, height } = page.getSize();
  const qrSize = qrState.size;

  // Aspect ratio preservation if image is not square (e.g. with label)
  const aspect = imgW / imgH;
  let drawW = qrSize;
  let drawH = qrSize;
  if (aspect !== 1) {
    drawW = qrSize;
    drawH = qrSize / aspect;
  }

  // Position (pdf-lib origin is bottom-left)
  const [vPos, hPos] = qrState.position.split('-');
  let x, y;

  if (hPos === 'left') x = qrState.x;
  else if (hPos === 'center') x = (width - drawW) / 2 + qrState.x;
  else x = width - drawW - qrState.x;

  if (vPos === 'top') y = height - drawH + qrState.y;
  else if (vPos === 'middle') y = (height - drawH) / 2 + qrState.y;
  else y = qrState.y;

  // Clamp within page (roughly)
  x = Math.max(0, Math.min(width - drawW, x));
  y = Math.max(0, Math.min(height - drawH, y));

  const rotationRad = (qrState.rotation * Math.PI) / 180;

  // Draw image with rotation
  page.drawImage(image, {
    x: x,
    y: y,
    width: drawW,
    height: drawH,
    rotate: window.PDFLib.degrees(qrState.rotation)
  });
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
  if (!outputPdfResult) return;
  resultPages.textContent = outputPdfResult.pagesUpdated;
  resultSize.textContent = outputPdfResult.qrSize + ' pt';
  resultType.textContent = outputPdfResult.contentType;
  resultName.textContent = outputPdfResult.name;
  resultFileSize.textContent = formatBytes(outputPdfResult.size);

  previewBtn.disabled = !outputPdfResult.pdfDoc;
  previewBtn.style.opacity = outputPdfResult.pdfDoc ? '1' : '0.5';

  resultPanel.classList.remove('hidden');
  resultPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function updateRangeFill(slider, fill, value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  if (fill) fill.style.width = pct + '%';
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
  if (!outputPdfBlob || !outputPdfResult) return;
  const url = URL.createObjectURL(outputPdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = outputPdfResult.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
});

// ============================================================
// PREVIEW MODAL
// ============================================================
let previewDoc = null;
let previewPage = 1;
let previewZoom = 1;
let previewRotation = 0;

previewBtn.addEventListener('click', () => {
  if (!outputPdfResult || !outputPdfResult.pdfDoc) return;
  openPreview(outputPdfResult.pdfDoc, outputPdfResult.name);
});

async function openPreview(doc, title) {
  previewDoc = doc;
  previewPage = 1;
  previewZoom = 1;
  previewRotation = 0;
  previewModalTitle.textContent = title || 'PDF Preview';
  zoomLevel.textContent = '100%';
  previewModal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  totalPageNum.textContent = previewDoc.numPages;
  currentPageNum.textContent = '1';
  await renderPreviewModal();
}

async function renderPreviewModal() {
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
    prevPageModalBtn.disabled = previewPage <= 1;
    nextPageModalBtn.disabled = previewPage >= previewDoc.numPages;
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

prevPageModalBtn.addEventListener('click', async () => {
  if (previewPage <= 1) return;
  previewPage--;
  await renderPreviewModal();
});

nextPageModalBtn.addEventListener('click', async () => {
  if (previewPage >= previewDoc.numPages) return;
  previewPage++;
  await renderPreviewModal();
});

zoomInBtn.addEventListener('click', async () => {
  previewZoom = Math.min(3, previewZoom + 0.25);
  zoomLevel.textContent = Math.round(previewZoom * 100) + '%';
  await renderPreviewModal();
});

zoomOutBtn.addEventListener('click', async () => {
  previewZoom = Math.max(0.5, previewZoom - 0.25);
  zoomLevel.textContent = Math.round(previewZoom * 100) + '%';
  await renderPreviewModal();
});

rotateViewBtn.addEventListener('click', async () => {
  previewRotation = (previewRotation + 90) % 360;
  await renderPreviewModal();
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
    if (e.key === 'ArrowLeft') prevPageModalBtn.click();
    if (e.key === 'ArrowRight') nextPageModalBtn.click();
  }
});

// ============================================================
// ADD ANOTHER QR CODE
// ============================================================
addAnotherBtn.addEventListener('click', () => {
  outputPdfBlob = null;
  outputPdfResult = null;
  resultPanel.classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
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

  qrColorLabel.textContent = qrColorInput.value.toUpperCase();
  bgColorLabel.textContent = bgColorInput.value.toUpperCase();
  labelColorLabel.textContent = labelColorInput.value.toUpperCase();
  updateRangeFill(sizeSlider, sizeFill, qrState.size, 30, 200);
  updateRangeFill(posXSlider, posXFill, qrState.x, -100, 100);
  updateRangeFill(posYSlider, posYFill, qrState.y, -100, 100);
  updateRangeFill(rotationSlider, rotationFill, qrState.rotation, 0, 360);
  updateRangeFill(labelSizeSlider, labelSizeFill, 10, 6, 24);

  renderQRFields();
}

init();