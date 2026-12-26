/* ============================================================
   script.js — CrafterTools · QR Code Customizer
   Uses qrcode-generator for the matrix, HTML5 Canvas/SVG for
   rendering, and jsPDF for PDF export. Everything runs in the browser.
   ============================================================ */

// ---------- DOM refs ----------
const contentTypeSel     = document.getElementById('contentType');
const contentFieldsEl    = document.getElementById('contentFields');

const colorModeSeg       = document.getElementById('colorModeSeg');
const fgColorInput       = document.getElementById('fgColor');
const fgColorLabel       = document.getElementById('fgColorLabel');
const bgColorInput       = document.getElementById('bgColor');
const bgColorLabel       = document.getElementById('bgColorLabel');
const gradientWrap       = document.getElementById('gradientWrap');
const gradColor1Input    = document.getElementById('gradColor1');
const gradColor1Label    = document.getElementById('gradColor1Label');
const gradColor2Input    = document.getElementById('gradColor2');
const gradColor2Label    = document.getElementById('gradColor2Label');
const transparentBg      = document.getElementById('transparentBg');

const shapeGrid          = document.getElementById('shapeGrid');
const moduleSizeSlider   = document.getElementById('moduleSize');
const moduleSizeValue    = document.getElementById('moduleSizeValue');
const moduleSizeFill     = document.getElementById('moduleSizeFill');

const eyeShapeSel        = document.getElementById('eyeShape');
const eyeColorInput      = document.getElementById('eyeColor');
const eyeColorLabel      = document.getElementById('eyeColorLabel');
const eyeBorderColorInput = document.getElementById('eyeBorderColor');
const eyeBorderColorLabel = document.getElementById('eyeBorderColorLabel');
const customEyeColor     = document.getElementById('customEyeColor');

const logoInput          = document.getElementById('logoInput');
const logoPreview        = document.getElementById('logoPreview');
const logoPreviewImg     = document.getElementById('logoPreviewImg');
const removeLogoBtn      = document.getElementById('removeLogoBtn');
const logoSizeSlider     = document.getElementById('logoSize');
const logoSizeValue      = document.getElementById('logoSizeValue');
const logoSizeFill       = document.getElementById('logoSizeFill');
const logoRounded        = document.getElementById('logoRounded');
const logoShadow         = document.getElementById('logoShadow');
const logoBorder         = document.getElementById('logoBorder');

const frameGrid          = document.getElementById('frameGrid');
const frameTextInput     = document.getElementById('frameText');
const frameColorInput    = document.getElementById('frameColor');
const frameColorLabel    = document.getElementById('frameColorLabel');
const frameBgColorInput  = document.getElementById('frameBgColor');
const frameBgColorLabel  = document.getElementById('frameBgColorLabel');

const captionTextInput   = document.getElementById('captionText');
const captionColorInput  = document.getElementById('captionColor');
const captionColorLabel  = document.getElementById('captionColorLabel');
const captionSizeSlider  = document.getElementById('captionSize');
const captionSizeValue   = document.getElementById('captionSizeValue');
const captionSizeFill    = document.getElementById('captionSizeFill');
const captionBold        = document.getElementById('captionBold');
const captionItalic      = document.getElementById('captionItalic');

const bgModeGrid         = document.getElementById('bgModeGrid');
const bgGradientControls = document.getElementById('bgGradientControls');
const bgGrad1Input       = document.getElementById('bgGrad1');
const bgGrad1Label       = document.getElementById('bgGrad1Label');
const bgGrad2Input       = document.getElementById('bgGrad2');
const bgGrad2Label       = document.getElementById('bgGrad2Label');

const errorLevelSel      = document.getElementById('errorLevel');
const qrSizeSlider       = document.getElementById('qrSizeSlider');
const qrSizeValue        = document.getElementById('qrSizeValue');
const qrSizeFill         = document.getElementById('qrSizeFill');
const marginSlider       = document.getElementById('marginSlider');
const marginValue        = document.getElementById('marginValue');
const marginFill         = document.getElementById('marginFill');

const scanScore          = document.getElementById('scanScore');
const mainQrCanvas       = document.getElementById('mainQrCanvas');
const statModules        = document.getElementById('statModules');
const statError          = document.getElementById('statError');
const statSize           = document.getElementById('statSize');
const statScan           = document.getElementById('statScan');

const scanStatus         = document.getElementById('scanStatus');
const scanStatusIcon     = document.getElementById('scanStatusIcon');
const scanStatusTitle    = document.getElementById('scanStatusTitle');
const scanStatusDesc     = document.getElementById('scanStatusDesc');
const scanTips           = document.getElementById('scanTips');

const exportResGrid      = document.getElementById('exportResGrid');
const generateBtn        = document.getElementById('generateBtn');
const downloadGroup      = document.getElementById('downloadGroup');
const downloadPngBtn     = document.getElementById('downloadPngBtn');
const downloadSvgBtn     = document.getElementById('downloadSvgBtn');
const downloadJpgBtn     = document.getElementById('downloadJpgBtn');
const downloadWebpBtn    = document.getElementById('downloadWebpBtn');
const downloadPdfBtn     = document.getElementById('downloadPdfBtn');

const savePresetBtn      = document.getElementById('savePresetBtn');
const exportPresetsBtn   = document.getElementById('exportPresetsBtn');
const importPresetsBtn   = document.getElementById('importPresetsBtn');
const importPresetsInput = document.getElementById('importPresetsInput');
const presetList         = document.getElementById('presetList');

const templatesGrid      = document.getElementById('templatesGrid');
const heroQrCanvas       = document.getElementById('heroQrCanvas');

const generateOverlay    = document.getElementById('generateOverlay');
const generateParticles  = document.getElementById('generateParticles');
const generateCanvas     = document.getElementById('generateCanvas');
const ringFill           = document.getElementById('ringFill');
const progressPercent    = document.getElementById('progressPercent');
const generateStatus     = document.getElementById('generateStatus');
const successCheck       = document.getElementById('successCheck');
const confettiLayer      = document.getElementById('confettiLayer');

const navLinks           = document.getElementById('navLinks');
const menuToggle         = document.getElementById('menuToggle');

// ---------- State ----------
let state = {
  contentType: 'url',
  fields: { url: 'https://craftertools.com' },
  colorMode: 'solid',
  fgColor: '#0f0f1a',
  bgColor: '#ffffff',
  gradColor1: '#6c5ce7',
  gradColor2: '#4f46e5',
  transparentBg: false,
  shape: 'square',
  moduleSize: 100,
  eyeShape: 'square',
  eyeColor: '#6c5ce7',
  eyeBorderColor: '#0f0f1a',
  customEyeColor: false,
  logo: null,       // data URL
  logoSize: 22,
  logoRounded: true,
  logoShadow: true,
  logoBorder: false,
  frame: 'none',
  frameText: '',
  frameColor: '#6c5ce7',
  frameBgColor: '#ffffff',
  captionText: '',
  captionColor: '#0f0f1a',
  captionSize: 18,
  captionBold: false,
  captionItalic: false,
  bgMode: 'white',
  bgGrad1: '#f5f3ff',
  bgGrad2: '#ede9fe',
  errorLevel: 'M',
  size: 512,
  margin: 4,
  exportRes: 2
};

let qrMatrix = null;    // cached QR matrix (module count + isDark fn)
let qrDataUrl = null;   // cached PNG
let qrSvgString = null; // cached SVG

const RING_CIRCUMFERENCE = 2 * Math.PI * 60;

// ---------- Content type definitions ----------
const CONTENT_TYPES = {
  url:       { label: 'Website URL' },
  text:      { label: 'Plain Text' },
  email:     { label: 'Email' },
  phone:     { label: 'Phone Number' },
  sms:       { label: 'SMS' },
  wifi:      { label: 'Wi-Fi' },
  vcard:     { label: 'Contact (vCard)' },
  location:  { label: 'Google Maps Location' },
  whatsapp:  { label: 'WhatsApp' },
  telegram:  { label: 'Telegram' },
  facebook:  { label: 'Facebook' },
  instagram: { label: 'Instagram' },
  youtube:   { label: 'YouTube' },
  twitter:   { label: 'X (Twitter)' },
  linkedin:  { label: 'LinkedIn' },
  pdflink:   { label: 'PDF Link' },
  appstore:  { label: 'App Store Link' },
  playstore: { label: 'Play Store Link' }
};

// ---------- Helpers ----------
function updateRangeFill(slider, fill, value, min, max) {
  const pct = ((value - min) / (max - min)) * 100;
  if (fill) fill.style.width = pct + '%';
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

function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}

// ============================================================
// CONTENT FIELDS
// ============================================================
function renderContentFields() {
  const type = state.contentType;
  contentFieldsEl.innerHTML = '';

  const addField = (label, key, placeholder, inputType = 'text', value = '') => {
    const row = document.createElement('div');
    row.className = 'content-field-row';
    row.innerHTML = `<label for="cf_${key}">${label}</label>
      <input type="${inputType}" id="cf_${key}" placeholder="${placeholder}" value="${escapeAttr(value)}">`;
    contentFieldsEl.appendChild(row);
    const input = row.querySelector('input');
    input.addEventListener('input', () => {
      state.fields[key] = input.value;
      updateQR();
    });
    return input;
  };

  if (type === 'url') {
    addField('Website URL', 'url', 'https://example.com', 'url', state.fields.url || '');
  } else if (type === 'text') {
    const row = document.createElement('div');
    row.className = 'content-field-row';
    row.innerHTML = `<label for="cf_text">Plain Text</label>
      <textarea id="cf_text" rows="3" placeholder="Any text you want">${escapeHtml(state.fields.text || '')}</textarea>`;
    contentFieldsEl.appendChild(row);
    const ta = row.querySelector('textarea');
    ta.addEventListener('input', () => {
      state.fields.text = ta.value;
      updateQR();
    });
  } else if (type === 'email') {
    addField('Recipient Email', 'emailTo', 'someone@example.com', 'email', state.fields.emailTo || '');
    addField('Subject (optional)', 'emailSubj', 'Hello', 'text', state.fields.emailSubj || '');
    addField('Body (optional)', 'emailBody', 'Message', 'text', state.fields.emailBody || '');
  } else if (type === 'phone') {
    addField('Phone Number', 'phone', '+1 234 567 890', 'tel', state.fields.phone || '');
  } else if (type === 'sms') {
    addField('Phone Number', 'smsNum', '+1 234 567 890', 'tel', state.fields.smsNum || '');
    addField('Message (optional)', 'smsMsg', 'Hello!', 'text', state.fields.smsMsg || '');
  } else if (type === 'wifi') {
    addField('Network Name (SSID)', 'wifiSsid', 'MyWiFi', 'text', state.fields.wifiSsid || '');
    addField('Password', 'wifiPass', 'password', 'text', state.fields.wifiPass || '');
    const row = document.createElement('div');
    row.className = 'content-field-row';
    row.innerHTML = `<label for="cf_wifiSec">Security</label>
      <select id="cf_wifiSec" class="text-input">
        <option value="WPA">WPA/WPA2</option>
        <option value="WEP">WEP</option>
        <option value="nopass">None (open)</option>
      </select>`;
    contentFieldsEl.appendChild(row);
    const sel = row.querySelector('select');
    sel.value = state.fields.wifiSec || 'WPA';
    sel.addEventListener('change', () => {
      state.fields.wifiSec = sel.value;
      updateQR();
    });
  } else if (type === 'vcard') {
    addField('Full Name', 'vName', 'Jane Doe', 'text', state.fields.vName || '');
    addField('Phone', 'vPhone', '+1 234 567 890', 'tel', state.fields.vPhone || '');
    addField('Email', 'vEmail', 'jane@example.com', 'email', state.fields.vEmail || '');
    addField('Company (optional)', 'vCompany', 'Acme Inc.', 'text', state.fields.vCompany || '');
  } else if (type === 'location') {
    addField('Address or coordinates', 'locQuery', '1600 Amphitheatre Pkwy', 'text', state.fields.locQuery || '');
  } else if (type === 'whatsapp' || type === 'telegram' || type === 'facebook' || type === 'instagram' || type === 'youtube' || type === 'twitter' || type === 'linkedin') {
    addField('Username (without @)', 'socialHandle', 'yourhandle', 'text', state.fields.socialHandle || '');
  } else if (type === 'pdflink') {
    addField('PDF URL', 'pdfUrl', 'https://example.com/file.pdf', 'url', state.fields.pdfUrl || '');
  } else if (type === 'appstore' || type === 'playstore') {
    addField('App ID or URL', 'appId', 'com.example.app', 'text', state.fields.appId || '');
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}

// ============================================================
// BUILD QR CONTENT STRING
// ============================================================
function buildQRContent() {
  const type = state.contentType;
  const f = state.fields;
  let content = '';

  if (type === 'url') {
    content = (f.url || '').trim();
    if (content && !/^https?:\/\//i.test(content)) content = 'https://' + content;
  } else if (type === 'text') {
    content = (f.text || '').trim();
  } else if (type === 'email') {
    const to = (f.emailTo || '').trim();
    if (to) {
      content = 'mailto:' + to;
      const params = [];
      if (f.emailSubj) params.push('subject=' + encodeURIComponent(f.emailSubj));
      if (f.emailBody) params.push('body=' + encodeURIComponent(f.emailBody));
      if (params.length) content += '?' + params.join('&');
    }
  } else if (type === 'phone') {
    const num = (f.phone || '').trim();
    if (num) content = 'tel:' + num.replace(/\s/g, '');
  } else if (type === 'sms') {
    const num = (f.smsNum || '').trim();
    const msg = (f.smsMsg || '').trim();
    if (num) {
      content = 'SMSTO:' + num.replace(/\s/g, '');
      if (msg) content += ':' + msg;
    }
  } else if (type === 'wifi') {
    const ssid = (f.wifiSsid || '').trim();
    const pass = (f.wifiPass || '').trim();
    const sec = f.wifiSec || 'WPA';
    if (ssid) {
      content = `WIFI:T:${sec};S:${ssid};`;
      if (sec !== 'nopass') content += `P:${pass};`;
      content += ';';
    }
  } else if (type === 'vcard') {
    const name = (f.vName || '').trim();
    if (name) {
      content = 'BEGIN:VCARD\nVERSION:3.0\n';
      content += `FN:${name}\n`;
      if (f.vCompany) content += `ORG:${f.vCompany}\n`;
      if (f.vPhone) content += `TEL:${f.vPhone}\n`;
      if (f.vEmail) content += `EMAIL:${f.vEmail}\n`;
      content += 'END:VCARD';
    }
  } else if (type === 'location') {
    const q = (f.locQuery || '').trim();
    if (q) content = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  } else if (type === 'whatsapp') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = 'https://wa.me/' + h.replace(/\D/g, '');
  } else if (type === 'telegram') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = 'https://t.me/' + h;
  } else if (type === 'facebook') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = /^https?:\/\//i.test(h) ? h : 'https://facebook.com/' + h;
  } else if (type === 'instagram') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = /^https?:\/\//i.test(h) ? h : 'https://instagram.com/' + h;
  } else if (type === 'youtube') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = /^https?:\/\//i.test(h) ? h : 'https://youtube.com/@' + h;
  } else if (type === 'twitter') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = /^https?:\/\//i.test(h) ? h : 'https://twitter.com/' + h;
  } else if (type === 'linkedin') {
    const h = (f.socialHandle || '').trim().replace(/^@/, '');
    if (h) content = /^https?:\/\//i.test(h) ? h : 'https://linkedin.com/in/' + h;
  } else if (type === 'pdflink') {
    content = (f.pdfUrl || '').trim();
  } else if (type === 'appstore') {
    const id = (f.appId || '').trim();
    if (id) content = /^https?:\/\//i.test(id) ? id : 'https://apps.apple.com/app/id' + id;
  } else if (type === 'playstore') {
    const id = (f.appId || '').trim();
    if (id) content = /^https?:\/\//i.test(id) ? id : 'https://play.google.com/store/apps/details?id=' + id;
  }

  return content;
}

// ============================================================
// GENERATE QR MATRIX
// ============================================================
function buildQRMatrix(content) {
  if (!content || !window.qrcode) return null;
  try {
    const qr = qrcode(0, state.errorLevel);
    qr.addData(content);
    qr.make();
    return {
      count: qr.getModuleCount(),
      isDark: (r, c) => qr.isDark(r, c)
    };
  } catch (err) {
    console.error('QR matrix generation failed:', err);
    return null;
  }
}

// ============================================================
// DRAW QR TO CANVAS
// ============================================================
async function drawQRToCanvas(canvas, size, matrix) {
  if (!matrix) return;

  const count = matrix.count;
  const margin = state.margin;
  const totalModules = count + margin * 2;

  // canvas size should be size (final display size)
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  const moduleSize = size / totalModules;

  // Background
  if (state.bgMode !== 'transparent' && !state.transparentBg) {
    if (state.bgMode === 'white') {
      ctx.fillStyle = '#ffffff';
    } else if (state.bgMode === 'solid') {
      ctx.fillStyle = state.bgColor;
    } else if (state.bgMode === 'gradient') {
      const bgGrad = ctx.createLinearGradient(0, 0, size, size);
      bgGrad.addColorStop(0, state.bgGrad1);
      bgGrad.addColorStop(1, state.bgGrad2);
      ctx.fillStyle = bgGrad;
    }
    ctx.fillRect(0, 0, size, size);
  }

  // Build a foreground fill (solid or gradient)
  let fgStyle;
  if (state.colorMode === 'solid') {
    fgStyle = state.fgColor;
  } else if (state.colorMode === 'linear') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, state.gradColor1);
    g.addColorStop(1, state.gradColor2);
    fgStyle = g;
  } else {
    // radial
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, state.gradColor1);
    g.addColorStop(1, state.gradColor2);
    fgStyle = g;
  }

  // Draw modules
  const startX = margin * moduleSize;
  const startY = margin * moduleSize;
  const modSize = moduleSize * (state.moduleSize / 100);

  // Detect eye regions (top-left, top-right, bottom-left)
  const eyeSize = 7;
  const inEye = (r, c) => {
    if (r < eyeSize && c < eyeSize) return true;                          // top-left
    if (r < eyeSize && c >= count - eyeSize) return true;                 // top-right
    if (r >= count - eyeSize && c < eyeSize) return true;                 // bottom-left
    return false;
  };

  const eyeStyle = state.customEyeColor ? state.eyeColor : fgStyle;

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!matrix.isDark(r, c)) continue;

      const x = startX + c * moduleSize;
      const y = startY + r * moduleSize;

      ctx.fillStyle = inEye(r, c) ? eyeStyle : fgStyle;
      drawModule(ctx, x, y, moduleSize, modSize, state.shape, inEye(r, c));
    }
  }

  // Draw logo if present
  if (state.logo) {
    try {
      const logoImg = await loadImage(state.logo);
      const logoScale = state.logoSize / 100;
      const logoSide = size * logoScale;
      const logoX = (size - logoSide) / 2;
      const logoY = (size - logoSide) / 2;

      // White background behind logo for scannability
      const pad = size * 0.008;
      ctx.fillStyle = '#ffffff';
      if (state.logoRounded) {
        roundRect(ctx, logoX - pad, logoY - pad, logoSide + pad * 2, logoSide + pad * 2, logoSide * 0.12);
        ctx.fill();
      } else {
        ctx.fillRect(logoX - pad, logoY - pad, logoSide + pad * 2, logoSide + pad * 2);
      }

      // Draw logo with optional shadow and border
      ctx.save();
      if (state.logoShadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
        ctx.shadowBlur = size * 0.015;
        ctx.shadowOffsetY = size * 0.005;
      }

      if (state.logoRounded) {
        ctx.beginPath();
        roundRectPath(ctx, logoX, logoY, logoSide, logoSide, logoSide * 0.1);
        ctx.clip();
      }

      ctx.drawImage(logoImg, logoX, logoY, logoSide, logoSide);
      ctx.restore();

      if (state.logoBorder) {
        ctx.strokeStyle = state.fgColor;
        ctx.lineWidth = Math.max(2, size * 0.004);
        if (state.logoRounded) {
          roundRect(ctx, logoX, logoY, logoSide, logoSide, logoSide * 0.1);
          ctx.stroke();
        } else {
          ctx.strokeRect(logoX, logoY, logoSide, logoSide);
        }
      }
    } catch (err) {
      console.warn('Logo draw failed:', err);
    }
  }
}

function drawModule(ctx, x, y, size, modSize, shape, isEye) {
  const offset = (size - modSize) / 2;
  const px = x + offset;
  const py = y + offset;

  // For eyes, force square-ish rendering to keep scannable
  if (isEye) {
    if (state.eyeShape === 'rounded') {
      roundRect(ctx, px, py, modSize, modSize, modSize * 0.25);
      ctx.fill();
    } else if (state.eyeShape === 'circle') {
      ctx.beginPath();
      ctx.arc(px + modSize / 2, py + modSize / 2, modSize / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.eyeShape === 'leaf') {
      roundRect(ctx, px, py, modSize, modSize, modSize * 0.35);
      ctx.fill();
    } else {
      ctx.fillRect(px, py, modSize, modSize);
    }
    return;
  }

  if (shape === 'square') {
    ctx.fillRect(px, py, modSize, modSize);
  } else if (shape === 'rounded') {
    roundRect(ctx, px, py, modSize, modSize, modSize * 0.25);
    ctx.fill();
  } else if (shape === 'circle') {
    ctx.beginPath();
    ctx.arc(px + modSize / 2, py + modSize / 2, modSize / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(px + modSize / 2, py);
    ctx.lineTo(px + modSize, py + modSize / 2);
    ctx.lineTo(px + modSize / 2, py + modSize);
    ctx.lineTo(px, py + modSize / 2);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'hexagon') {
    ctx.beginPath();
    const r = modSize / 2;
    const cx = px + r, cy = py + r;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const hx = cx + r * Math.cos(a);
      const hy = cy + r * Math.sin(a);
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'dot') {
    ctx.beginPath();
    ctx.arc(px + modSize / 2, py + modSize / 2, modSize * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'bubble') {
    ctx.beginPath();
    ctx.arc(px + modSize * 0.55, py + modSize * 0.55, modSize * 0.45, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'pixel') {
    ctx.fillRect(px, py, modSize * 0.9, modSize * 0.9);
  } else {
    ctx.fillRect(px, py, modSize, modSize);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, r);
}

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// ============================================================
// SCAN QUALITY SCORING (heuristic)
// ============================================================
function scoreScannability() {
  let score = 100;
  const tips = [];

  // Contrast check (fg vs bg) — only for solid mode
  if (state.colorMode === 'solid' && state.bgMode !== 'transparent' && !state.transparentBg) {
    const fg = hexToRgb(state.fgColor);
    const bg = hexToRgb(state.bgColor);
    const fgLum = 0.2126 * fg.r + 0.7152 * fg.g + 0.0722 * fg.b;
    const bgLum = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
    const contrast = Math.abs(fgLum - bgLum);
    if (contrast < 0.3) {
      score -= 30;
      tips.push('Increase contrast between foreground and background colors.');
    } else if (contrast < 0.5) {
      score -= 10;
    }
  }

  // Logo coverage
  if (state.logo && state.logoSize > 25) {
    score -= 15;
    tips.push('Reduce logo size to 25% or less for reliable scanning.');
  }

  // Error correction
  if (state.errorLevel === 'L' && state.logo) {
    score -= 20;
    tips.push('Use Medium or High error correction when a logo is present.');
  } else if (state.errorLevel === 'L') {
    score -= 5;
  }

  // Module size
  if (state.moduleSize < 80) {
    score -= 10;
    tips.push('Increase module size for better readability.');
  }

  // Margin
  if (state.margin < 2) {
    score -= 10;
    tips.push('Add a 4-module quiet zone for reliable scanning.');
  }

  // Shape / eye circle (less dense)
  if (state.shape === 'dot' || state.shape === 'circle') {
    score -= 5;
  }

  // Size
  if (state.size < 200) {
    score -= 10;
    tips.push('Increase QR size — small QR codes are harder to scan.');
  }

  // Transparent bg
  if (state.transparentBg && state.colorMode === 'solid') {
    // Transparent background is fine, but if fg is light, might be hard
    const fg = hexToRgb(state.fgColor);
    const fgLum = 0.2126 * fg.r + 0.7152 * fg.g + 0.0722 * fg.b;
    if (fgLum > 0.5) {
      score -= 25;
      tips.push('Transparent background with a light foreground can be hard to scan. Use a solid background or a darker foreground.');
    }
  }

  score = Math.max(0, Math.min(100, score));
  return { score, tips };
}

function updateScanStatus() {
  const { score, tips } = scoreScannability();

  // Determine rating
  let rating, icon, title, desc, cls;
  if (score >= 85) {
    rating = 'Excellent';
    icon = '✅';
    title = 'Excellent';
    desc = 'This QR code will scan reliably on most devices.';
    cls = '';
  } else if (score >= 60) {
    rating = 'Medium';
    icon = '⚠️';
    title = 'Medium';
    desc = 'Scannable, but some improvements could help reliability.';
    cls = 'medium';
  } else {
    rating = 'Poor';
    icon = '❌';
    title = 'Poor';
    desc = 'This QR code may not scan reliably. Try the suggestions below.';
    cls = 'poor';
  }

  scanScore.classList.remove('medium', 'poor');
  if (cls) scanScore.classList.add(cls);
  scanScore.innerHTML = `<span class="scan-dot"></span>${rating}`;

  scanStatus.classList.remove('medium', 'poor');
  if (cls) scanStatus.classList.add(cls);
  scanStatusIcon.textContent = icon;
  scanStatusTitle.textContent = title;
  scanStatusDesc.textContent = desc;

  scanTips.innerHTML = '';
  if (tips.length === 0) {
    scanTips.innerHTML = '<li>Everything looks great! Your QR code is well-optimized.</li>';
  } else {
    tips.forEach(tip => {
      const li = document.createElement('li');
      li.textContent = tip;
      scanTips.appendChild(li);
    });
  }

  statScan.textContent = rating;
}

// ============================================================
// UPDATE QR PREVIEW
// ============================================================
async function updateQR() {
  const content = buildQRContent();
  const matrix = buildQRMatrix(content);

  qrMatrix = matrix;

  if (!matrix) {
    statModules.textContent = '—';
    statError.textContent = state.errorLevel;
    statSize.textContent = state.size + 'px';
    updateScanStatus();
    return;
  }

  const displaySize = Math.min(512, state.size);
  await drawQRToCanvas(mainQrCanvas, displaySize, matrix);

  // Also update hero preview (small, simple)
  if (heroQrCanvas) {
    await drawQRToCanvas(heroQrCanvas, 260, matrix);
  }

  statModules.textContent = matrix.count + '×' + matrix.count;
  statError.textContent = state.errorLevel;
  statSize.textContent = state.size + 'px';

  updateScanStatus();
}

// ============================================================
// CONTENT TYPE
// ============================================================
contentTypeSel.addEventListener('change', () => {
  state.contentType = contentTypeSel.value;
  renderContentFields();
  updateQR();
});

// ============================================================
// COLORS
// ============================================================
colorModeSeg.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  colorModeSeg.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.colorMode = btn.dataset.mode;

  gradientWrap.classList.toggle('hidden', state.colorMode === 'solid');
  updateQR();
});

fgColorInput.addEventListener('input', () => {
  state.fgColor = fgColorInput.value;
  fgColorLabel.textContent = fgColorInput.value.toUpperCase();
  updateQR();
});

bgColorInput.addEventListener('input', () => {
  state.bgColor = bgColorInput.value;
  bgColorLabel.textContent = bgColorInput.value.toUpperCase();
  if (state.bgMode === 'solid') updateQR();
});

gradColor1Input.addEventListener('input', () => {
  state.gradColor1 = gradColor1Input.value;
  gradColor1Label.textContent = gradColor1Input.value.toUpperCase();
  updateQR();
});

gradColor2Input.addEventListener('input', () => {
  state.gradColor2 = gradColor2Input.value;
  gradColor2Label.textContent = gradColor2Input.value.toUpperCase();
  updateQR();
});

transparentBg.addEventListener('change', () => {
  state.transparentBg = transparentBg.checked;
  updateQR();
});

// ============================================================
// SHAPES
// ============================================================
shapeGrid.addEventListener('click', e => {
  const btn = e.target.closest('.shape-btn');
  if (!btn) return;
  shapeGrid.querySelectorAll('.shape-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.shape = btn.dataset.shape;
  updateQR();
});

moduleSizeSlider.addEventListener('input', () => {
  state.moduleSize = parseInt(moduleSizeSlider.value, 10);
  moduleSizeValue.textContent = state.moduleSize + '%';
  updateRangeFill(moduleSizeSlider, moduleSizeFill, state.moduleSize, 60, 100);
  updateQR();
});

// ============================================================
// EYE STYLES
// ============================================================
eyeShapeSel.addEventListener('change', () => {
  state.eyeShape = eyeShapeSel.value;
  updateQR();
});

eyeColorInput.addEventListener('input', () => {
  state.eyeColor = eyeColorInput.value;
  eyeColorLabel.textContent = eyeColorInput.value.toUpperCase();
  updateQR();
});

eyeBorderColorInput.addEventListener('input', () => {
  state.eyeBorderColor = eyeBorderColorInput.value;
  eyeBorderColorLabel.textContent = eyeBorderColorInput.value.toUpperCase();
  updateQR();
});

customEyeColor.addEventListener('change', () => {
  state.customEyeColor = customEyeColor.checked;
  updateQR();
});

// ============================================================
// LOGO
// ============================================================
logoInput.addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    state.logo = reader.result;
    logoPreviewImg.src = reader.result;
    logoPreview.classList.remove('hidden');
    updateQR();
  };
  reader.readAsDataURL(file);
});

removeLogoBtn.addEventListener('click', () => {
  state.logo = null;
  logoPreview.classList.add('hidden');
  logoInput.value = '';
  updateQR();
});

logoSizeSlider.addEventListener('input', () => {
  state.logoSize = parseInt(logoSizeSlider.value, 10);
  logoSizeValue.textContent = state.logoSize + '%';
  updateRangeFill(logoSizeSlider, logoSizeFill, state.logoSize, 12, 32);
  updateQR();
});

logoRounded.addEventListener('change', () => {
  state.logoRounded = logoRounded.checked;
  updateQR();
});

logoShadow.addEventListener('change', () => {
  state.logoShadow = logoShadow.checked;
  updateQR();
});

logoBorder.addEventListener('change', () => {
  state.logoBorder = logoBorder.checked;
  updateQR();
});

// ============================================================
// FRAMES
// ============================================================
const FRAME_TEXTS = {
  none: '',
  scanme: 'Scan me',
  scanhere: 'Scan here',
  discount: '10% OFF',
  website: 'Visit our website',
  contact: 'Contact us',
  social: 'Follow us',
  minimal: '',
  business: 'Get in touch',
  luxury: 'Discover more'
};

frameGrid.addEventListener('click', e => {
  const btn = e.target.closest('.frame-btn');
  if (!btn) return;
  frameGrid.querySelectorAll('.frame-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.frame = btn.dataset.frame;
  const defaultText = FRAME_TEXTS[state.frame] || '';
  state.frameText = defaultText;
  frameTextInput.value = defaultText;
  updateQR();
});

frameTextInput.addEventListener('input', () => {
  state.frameText = frameTextInput.value;
  updateQR();
});

frameColorInput.addEventListener('input', () => {
  state.frameColor = frameColorInput.value;
  frameColorLabel.textContent = frameColorInput.value.toUpperCase();
  updateQR();
});

frameBgColorInput.addEventListener('input', () => {
  state.frameBgColor = frameBgColorInput.value;
  frameBgColorLabel.textContent = frameBgColorInput.value.toUpperCase();
  updateQR();
});

// ============================================================
// CAPTION
// ============================================================
captionTextInput.addEventListener('input', () => {
  state.captionText = captionTextInput.value;
  updateQR();
});

captionColorInput.addEventListener('input', () => {
  state.captionColor = captionColorInput.value;
  captionColorLabel.textContent = captionColorInput.value.toUpperCase();
  updateQR();
});

captionSizeSlider.addEventListener('input', () => {
  state.captionSize = parseInt(captionSizeSlider.value, 10);
  captionSizeValue.textContent = state.captionSize + 'px';
  updateRangeFill(captionSizeSlider, captionSizeFill, state.captionSize, 10, 40);
  updateQR();
});

captionBold.addEventListener('change', () => {
  state.captionBold = captionBold.checked;
  updateQR();
});

captionItalic.addEventListener('change', () => {
  state.captionItalic = captionItalic.checked;
  updateQR();
});

// ============================================================
// BACKGROUND MODES
// ============================================================
bgModeGrid.addEventListener('click', e => {
  const btn = e.target.closest('.bg-mode-btn');
  if (!btn) return;
  bgModeGrid.querySelectorAll('.bg-mode-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.bgMode = btn.dataset.mode;

  if (state.bgMode === 'gradient') {
    bgGradientControls.classList.remove('hidden');
  } else {
    bgGradientControls.classList.add('hidden');
  }
  updateQR();
});

bgGrad1Input.addEventListener('input', () => {
  state.bgGrad1 = bgGrad1Input.value;
  bgGrad1Label.textContent = bgGrad1Input.value.toUpperCase();
  updateQR();
});

bgGrad2Input.addEventListener('input', () => {
  state.bgGrad2 = bgGrad2Input.value;
  bgGrad2Label.textContent = bgGrad2Input.value.toUpperCase();
  updateQR();
});

// ============================================================
// ADVANCED
// ============================================================
errorLevelSel.addEventListener('change', () => {
  state.errorLevel = errorLevelSel.value;
  updateQR();
});

qrSizeSlider.addEventListener('input', () => {
  state.size = parseInt(qrSizeSlider.value, 10);
  qrSizeValue.textContent = state.size + 'px';
  updateRangeFill(qrSizeSlider, qrSizeFill, state.size, 100, 2000);
  updateQR();
});

marginSlider.addEventListener('input', () => {
  state.margin = parseInt(marginSlider.value, 10);
  marginValue.textContent = state.margin + ' modules';
  updateRangeFill(marginSlider, marginFill, state.margin, 0, 10);
  updateQR();
});

// ============================================================
// EXPORT RESOLUTION
// ============================================================
exportResGrid.addEventListener('click', e => {
  const btn = e.target.closest('.res-btn');
  if (!btn) return;
  exportResGrid.querySelectorAll('.res-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.exportRes = parseInt(btn.dataset.res, 10);
});

// ============================================================
// GENERATE ANIMATION + EXPORT
// ============================================================
let isGenerating = false;

generateBtn.addEventListener('click', async () => {
  if (isGenerating || !qrMatrix) return;
  isGenerating = true;
  generateBtn.disabled = true;

  generateOverlay.classList.remove('hidden');
  setProgress(0);
  generateStatus.textContent = 'Generating QR code…';

  // Draw the QR into the generate canvas
  await drawQRToCanvas(generateCanvas, 260, qrMatrix);

  // Animate progress
  const particleInterval = setInterval(spawnParticle, 180);

  for (let p = 0; p <= 100; p += 5) {
    setProgress(p);
    if (p === 30) generateStatus.textContent = 'Applying styles…';
    if (p === 60) generateStatus.textContent = 'Rendering logo…';
    if (p === 90) generateStatus.textContent = 'Finalizing…';
    await new Promise(r => setTimeout(r, 25));
  }

  clearInterval(particleInterval);

  generateOverlay.classList.add('hidden');
  successCheck.classList.remove('hidden');
  setTimeout(() => successCheck.classList.add('hidden'), 800);
  launchConfetti();

  downloadGroup.classList.remove('hidden');

  generateBtn.disabled = false;
  isGenerating = false;
});

function setProgress(percent) {
  const p = Math.max(0, Math.min(100, percent));
  const offset = RING_CIRCUMFERENCE - (p / 100) * RING_CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
  progressPercent.textContent = Math.round(p) + '%';
}

function spawnParticle() {
  const p = document.createElement('div');
  p.className = 'generate-particle';
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 140;
  p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
  p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
  p.style.left = '50%';
  p.style.top = '50%';
  p.style.background = ['#6C5CE7', '#4F46E5', '#a29bfe', '#8b7cf0'][Math.floor(Math.random() * 4)];
  generateParticles.appendChild(p);
  setTimeout(() => p.remove(), 1050);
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

// ---------- Export helpers ----------
async function renderFinalCanvas() {
  const finalSize = state.size * state.exportRes;
  const c = document.createElement('canvas');
  await drawQRToCanvas(c, finalSize, qrMatrix);
  return c;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

downloadPngBtn.addEventListener('click', async () => {
  const c = await renderFinalCanvas();
  c.toBlob(blob => triggerDownload(blob, 'qr-code.png'), 'image/png');
});

downloadJpgBtn.addEventListener('click', async () => {
  const c = await renderFinalCanvas();
  // JPG needs white background — draw a white rect underneath
  const jpgCanvas = document.createElement('canvas');
  jpgCanvas.width = c.width;
  jpgCanvas.height = c.height;
  const jctx = jpgCanvas.getContext('2d');
  jctx.fillStyle = '#ffffff';
  jctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height);
  jctx.drawImage(c, 0, 0);
  jpgCanvas.toBlob(blob => triggerDownload(blob, 'qr-code.jpg'), 'image/jpeg', 0.95);
});

downloadWebpBtn.addEventListener('click', async () => {
  const c = await renderFinalCanvas();
  c.toBlob(blob => triggerDownload(blob, 'qr-code.webp'), 'image/webp', 0.95);
});

downloadSvgBtn.addEventListener('click', async () => {
  const svg = await buildSvgString();
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  triggerDownload(blob, 'qr-code.svg');
});

downloadPdfBtn.addEventListener('click', async () => {
  if (!window.jspdf) { alert('PDF library not loaded'); return; }
  const { jsPDF } = window.jspdf;
  const c = await renderFinalCanvas();
  const dataUrl = c.toDataURL('image/png');

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const qrSize = Math.min(pageWidth, pageHeight) * 0.7;
  const x = (pageWidth - qrSize) / 2;
  const y = (pageHeight - qrSize) / 2;

  pdf.addImage(dataUrl, 'PNG', x, y, qrSize, qrSize);
  pdf.save('qr-code.pdf');
});

async function buildSvgString() {
  const count = qrMatrix.count;
  const margin = state.margin;
  const totalModules = count + margin * 2;
  const size = state.size * state.exportRes;
  const moduleSize = size / totalModules;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;

  // Background
  if (state.bgMode !== 'transparent' && !state.transparentBg) {
    if (state.bgMode === 'white') svg += `<rect width="${size}" height="${size}" fill="#ffffff"/>`;
    else if (state.bgMode === 'solid') svg += `<rect width="${size}" height="${size}" fill="${state.bgColor}"/>`;
    else if (state.bgMode === 'gradient') {
      svg += `<defs><linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${state.bgGrad1}"/><stop offset="1" stop-color="${state.bgGrad2}"/></linearGradient></defs>`;
      svg += `<rect width="${size}" height="${size}" fill="url(#bgGrad)"/>`;
    }
  }

  // Foreground gradient
  if (state.colorMode !== 'solid') {
    if (state.colorMode === 'linear') {
      svg += `<defs><linearGradient id="fgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${state.gradColor1}"/><stop offset="1" stop-color="${state.gradColor2}"/></linearGradient></defs>`;
    } else {
      svg += `<defs><radialGradient id="fgGrad" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${state.gradColor1}"/><stop offset="1" stop-color="${state.gradColor2}"/></radialGradient></defs>`;
    }
  }
  const fgFill = state.colorMode === 'solid' ? state.fgColor : 'url(#fgGrad)';

  const modSize = moduleSize * (state.moduleSize / 100);
  const offset = (moduleSize - modSize) / 2;
  const start = margin * moduleSize;

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!qrMatrix.isDark(r, c)) continue;
      const x = start + c * moduleSize + offset;
      const y = start + r * moduleSize + offset;

      if (state.shape === 'circle' || state.shape === 'dot') {
        svg += `<circle cx="${x + modSize / 2}" cy="${y + modSize / 2}" r="${modSize / 2}" fill="${fgFill}"/>`;
      } else {
        svg += `<rect x="${x}" y="${y}" width="${modSize}" height="${modSize}" fill="${fgFill}"/>`;
      }
    }
  }

  // Logo
  if (state.logo) {
    const logoSide = size * (state.logoSize / 100);
    const logoX = (size - logoSide) / 2;
    const logoY = (size - logoSide) / 2;
    svg += `<image href="${state.logo}" x="${logoX}" y="${logoY}" width="${logoSide}" height="${logoSide}"/>`;
  }

  svg += '</svg>';
  return svg;
}

// ============================================================
// PRESETS
// ============================================================
const PRESETS_KEY = 'craftertools_qr_presets';

function getPresets() {
  try {
    return JSON.parse(localStorage.getItem(PRESETS_KEY) || '[]');
  } catch {
    return [];
  }
}

function setPresets(list) {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(list));
}

function renderPresets() {
  const presets = getPresets();
  presetList.innerHTML = '';

  if (presets.length === 0) {
    presetList.innerHTML = '<div class="preset-empty">No presets saved yet</div>';
    return;
  }

  presets.forEach((p, idx) => {
    const item = document.createElement('div');
    item.className = 'preset-item';
    item.innerHTML = `
      <span class="preset-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</span>
      <div class="preset-actions-item">
        <button class="preset-action-btn rename" title="Rename" data-idx="${idx}">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
          </svg>
        </button>
        <button class="preset-action-btn duplicate" title="Duplicate" data-idx="${idx}">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
        </button>
        <button class="preset-action-btn delete" title="Delete" data-idx="${idx}">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
          </svg>
        </button>
      </div>
    `;

    item.querySelector('.preset-name').addEventListener('click', () => applyPreset(p));
    item.querySelector('.rename').addEventListener('click', () => {
      const newName = prompt('Rename preset:', p.name);
      if (newName && newName.trim()) {
        const list = getPresets();
        list[idx].name = newName.trim();
        setPresets(list);
        renderPresets();
      }
    });
    item.querySelector('.duplicate').addEventListener('click', () => {
      const list = getPresets();
      const copy = { ...list[idx], name: list[idx].name + ' (copy)' };
      list.push(copy);
      setPresets(list);
      renderPresets();
    });
    item.querySelector('.delete').addEventListener('click', () => {
      if (!confirm('Delete preset "' + p.name + '"?')) return;
      const list = getPresets();
      list.splice(idx, 1);
      setPresets(list);
      renderPresets();
    });

    presetList.appendChild(item);
  });
}

function applyPreset(preset) {
  Object.assign(state, preset.state);
  syncUIFromState();
  updateQR();
}

function syncUIFromState() {
  // Content type
  contentTypeSel.value = state.contentType;
  renderContentFields();

  // Colors
  fgColorInput.value = state.fgColor;
  fgColorLabel.textContent = state.fgColor.toUpperCase();
  bgColorInput.value = state.bgColor;
  bgColorLabel.textContent = state.bgColor.toUpperCase();
  gradColor1Input.value = state.gradColor1;
  gradColor1Label.textContent = state.gradColor1.toUpperCase();
  gradColor2Input.value = state.gradColor2;
  gradColor2Label.textContent = state.gradColor2.toUpperCase();
  transparentBg.checked = state.transparentBg;

  colorModeSeg.querySelectorAll('.seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.colorMode);
  });
  gradientWrap.classList.toggle('hidden', state.colorMode === 'solid');

  // Shape
  shapeGrid.querySelectorAll('.shape-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.shape === state.shape);
  });
  moduleSizeSlider.value = state.moduleSize;
  moduleSizeValue.textContent = state.moduleSize + '%';
  updateRangeFill(moduleSizeSlider, moduleSizeFill, state.moduleSize, 60, 100);

  // Eyes
  eyeShapeSel.value = state.eyeShape;
  eyeColorInput.value = state.eyeColor;
  eyeColorLabel.textContent = state.eyeColor.toUpperCase();
  eyeBorderColorInput.value = state.eyeBorderColor;
  eyeBorderColorLabel.textContent = state.eyeBorderColor.toUpperCase();
  customEyeColor.checked = state.customEyeColor;

  // Logo
  if (state.logo) {
    logoPreviewImg.src = state.logo;
    logoPreview.classList.remove('hidden');
  } else {
    logoPreview.classList.add('hidden');
  }
  logoSizeSlider.value = state.logoSize;
  logoSizeValue.textContent = state.logoSize + '%';
  updateRangeFill(logoSizeSlider, logoSizeFill, state.logoSize, 12, 32);
  logoRounded.checked = state.logoRounded;
  logoShadow.checked = state.logoShadow;
  logoBorder.checked = state.logoBorder;

  // Frame
  frameGrid.querySelectorAll('.frame-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.frame === state.frame);
  });
  frameTextInput.value = state.frameText;
  frameColorInput.value = state.frameColor;
  frameColorLabel.textContent = state.frameColor.toUpperCase();
  frameBgColorInput.value = state.frameBgColor;
  frameBgColorLabel.textContent = state.frameBgColor.toUpperCase();

  // Caption
  captionTextInput.value = state.captionText;
  captionColorInput.value = state.captionColor;
  captionColorLabel.textContent = state.captionColor.toUpperCase();
  captionSizeSlider.value = state.captionSize;
  captionSizeValue.textContent = state.captionSize + 'px';
  updateRangeFill(captionSizeSlider, captionSizeFill, state.captionSize, 10, 40);
  captionBold.checked = state.captionBold;
  captionItalic.checked = state.captionItalic;

  // Background
  bgModeGrid.querySelectorAll('.bg-mode-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.bgMode);
  });
  bgGradientControls.classList.toggle('hidden', state.bgMode !== 'gradient');
  bgGrad1Input.value = state.bgGrad1;
  bgGrad1Label.textContent = state.bgGrad1.toUpperCase();
  bgGrad2Input.value = state.bgGrad2;
  bgGrad2Label.textContent = state.bgGrad2.toUpperCase();

  // Advanced
  errorLevelSel.value = state.errorLevel;
  qrSizeSlider.value = state.size;
  qrSizeValue.textContent = state.size + 'px';
  updateRangeFill(qrSizeSlider, qrSizeFill, state.size, 100, 2000);
  marginSlider.value = state.margin;
  marginValue.textContent = state.margin + ' modules';
  updateRangeFill(marginSlider, marginFill, state.margin, 0, 10);
}

savePresetBtn.addEventListener('click', () => {
  const name = prompt('Preset name:', 'My QR Design');
  if (!name || !name.trim()) return;

  const presets = getPresets();
  presets.push({
    name: name.trim(),
    state: JSON.parse(JSON.stringify(state)),
    createdAt: Date.now()
  });
  setPresets(presets);
  renderPresets();
});

exportPresetsBtn.addEventListener('click', () => {
  const presets = getPresets();
  if (presets.length === 0) { alert('No presets to export'); return; }
  const blob = new Blob([JSON.stringify(presets, null, 2)], { type: 'application/json' });
  triggerDownload(blob, 'qr-presets.json');
});

importPresetsBtn.addEventListener('click', () => {
  importPresetsInput.click();
});

importPresetsInput.addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const incoming = JSON.parse(text);
    if (!Array.isArray(incoming)) throw new Error('Invalid format');
    const existing = getPresets();
    const merged = [...existing, ...incoming];
    setPresets(merged);
    renderPresets();
    alert('Imported ' + incoming.length + ' preset(s).');
  } catch (err) {
    alert('Failed to import presets: ' + err.message);
  }
  importPresetsInput.value = '';
});

// ============================================================
// TEMPLATES
// ============================================================
const TEMPLATES = [
  { name: 'Business', desc: 'Professional · Blue', state: { colorMode: 'solid', fgColor: '#1e3a8a', bgColor: '#ffffff', bgMode: 'white', shape: 'square', eyeShape: 'square', frame: 'business', frameText: 'Get in touch', frameColor: '#1e3a8a', frameBgColor: '#ffffff', logoSize: 22, errorLevel: 'M', margin: 4 } },
  { name: 'Restaurant', desc: 'Warm · Orange', state: { colorMode: 'linear', gradColor1: '#f97316', gradColor2: '#ea580c', bgColor: '#ffffff', bgMode: 'white', shape: 'rounded', eyeShape: 'rounded', frame: 'scanhere', frameText: 'Scan for menu', frameColor: '#ea580c', frameBgColor: '#fff7ed', errorLevel: 'M' } },
  { name: 'Event', desc: 'Vibrant · Pink', state: { colorMode: 'linear', gradColor1: '#ec4899', gradColor2: '#8b5cf6', bgColor: '#ffffff', bgMode: 'gradient', bgGrad1: '#fdf2f8', bgGrad2: '#faf5ff', shape: 'circle', eyeShape: 'circle', frame: 'scanme', frameText: 'Scan for event', frameColor: '#8b5cf6', frameBgColor: '#ffffff', errorLevel: 'M' } },
  { name: 'Product', desc: 'Clean · Teal', state: { colorMode: 'solid', fgColor: '#0d9488', bgColor: '#ffffff', bgMode: 'white', shape: 'rounded', eyeShape: 'leaf', frame: 'scanme', frameText: 'Scan to buy', frameColor: '#0d9488', frameBgColor: '#f0fdfa', errorLevel: 'M' } },
  { name: 'Portfolio', desc: 'Elegant · Purple', state: { colorMode: 'linear', gradColor1: '#6C5CE7', gradColor2: '#4F46E5', bgColor: '#ffffff', bgMode: 'gradient', bgGrad1: '#f5f3ff', bgGrad2: '#ede9fe', shape: 'diamond', eyeShape: 'rounded', frame: 'website', frameText: 'Portfolio', frameColor: '#6C5CE7', frameBgColor: '#ffffff', errorLevel: 'Q' } },
  { name: 'Resume', desc: 'Minimal · Dark', state: { colorMode: 'solid', fgColor: '#1f2937', bgColor: '#ffffff', bgMode: 'white', shape: 'square', eyeShape: 'square', frame: 'minimal', frameText: '', frameColor: '#1f2937', frameBgColor: '#ffffff', errorLevel: 'M' } },
  { name: 'Wedding', desc: 'Romantic · Rose', state: { colorMode: 'linear', gradColor1: '#be185d', gradColor2: '#ec4899', bgColor: '#ffffff', bgMode: 'gradient', bgGrad1: '#fff1f2', bgGrad2: '#fce7f3', shape: 'bubble', eyeShape: 'circle', frame: 'luxury', frameText: 'Our Story', frameColor: '#be185d', frameBgColor: '#fff1f2', errorLevel: 'Q' } },
  { name: 'School', desc: 'Friendly · Green', state: { colorMode: 'solid', fgColor: '#059669', bgColor: '#ffffff', bgMode: 'white', shape: 'rounded', eyeShape: 'rounded', frame: 'scanme', frameText: 'Scan for homework', frameColor: '#059669', frameBgColor: '#ecfdf5', errorLevel: 'M' } },
  { name: 'Social Media', desc: 'Bold · Gradient', state: { colorMode: 'radial', gradColor1: '#3b82f6', gradColor2: '#8b5cf6', bgColor: '#ffffff', bgMode: 'white', shape: 'dot', eyeShape: 'circle', frame: 'social', frameText: 'Follow us', frameColor: '#8b5cf6', frameBgColor: '#ffffff', errorLevel: 'M' } },
  { name: 'Marketing', desc: 'Eye-catching · Red', state: { colorMode: 'linear', gradColor1: '#dc2626', gradColor2: '#b91c1c', bgColor: '#ffffff', bgMode: 'white', shape: 'hexagon', eyeShape: 'rounded', frame: 'discount', frameText: '20% OFF', frameColor: '#dc2626', frameBgColor: '#fef2f2', errorLevel: 'M' } }
];

async function renderTemplates() {
  templatesGrid.innerHTML = '';
  for (const tpl of TEMPLATES) {
    const card = document.createElement('div');
    card.className = 'template-card glass';

    const preview = document.createElement('div');
    preview.className = 'template-preview';

    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 200;
    preview.appendChild(canvas);

    const name = document.createElement('div');
    name.className = 'template-name';
    name.textContent = tpl.name;

    const desc = document.createElement('div');
    desc.className = 'template-desc';
    desc.textContent = tpl.desc;

    card.appendChild(preview);
    card.appendChild(name);
    card.appendChild(desc);

    // Render preview
    const tempState = { ...state, ...tpl.state };
    const content = 'https://craftertools.com';
    const m = buildQRMatrixWith(tempState, content);
    if (m) {
      await drawQRPreview(canvas, m, tempState);
    }

    card.addEventListener('click', () => {
      Object.assign(state, tpl.state);
      syncUIFromState();
      updateQR();
      document.getElementById('studio').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    templatesGrid.appendChild(card);
  }
}

function buildQRMatrixWith(st, content) {
  if (!content || !window.qrcode) return null;
  try {
    const qr = qrcode(0, st.errorLevel || 'M');
    qr.addData(content);
    qr.make();
    return {
      count: qr.getModuleCount(),
      isDark: (r, c) => qr.isDark(r, c)
    };
  } catch {
    return null;
  }
}

async function drawQRPreview(canvas, matrix, st) {
  const size = canvas.width;
  const count = matrix.count;
  const margin = st.margin != null ? st.margin : 4;
  const totalModules = count + margin * 2;
  const moduleSize = size / totalModules;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  if (st.bgMode !== 'transparent' && !st.transparentBg) {
    ctx.fillStyle = st.bgMode === 'white' ? '#ffffff' : st.bgColor || '#ffffff';
    ctx.fillRect(0, 0, size, size);
  }

  let fgStyle = st.fgColor || '#0f0f1a';
  if (st.colorMode === 'linear') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, st.gradColor1 || '#6c5ce7');
    g.addColorStop(1, st.gradColor2 || '#4f46e5');
    fgStyle = g;
  } else if (st.colorMode === 'radial') {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, st.gradColor1 || '#6c5ce7');
    g.addColorStop(1, st.gradColor2 || '#4f46e5');
    fgStyle = g;
  }

  const start = margin * moduleSize;
  const modSize = moduleSize * ((st.moduleSize || 100) / 100);
  const offset = (moduleSize - modSize) / 2;

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!matrix.isDark(r, c)) continue;
      ctx.fillStyle = fgStyle;
      const x = start + c * moduleSize + offset;
      const y = start + r * moduleSize + offset;
      ctx.fillRect(x, y, modSize, modSize);
    }
  }
}

// ============================================================
// HERO QR
// ============================================================
async function renderHeroQR() {
  const m = buildQRMatrix('https://craftertools.com');
  if (m && heroQrCanvas) {
    await drawQRToCanvas(heroQrCanvas, 260, m);
  }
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

document.querySelectorAll('.feature-card, .step-card, .tool-card, .faq-item, .template-card').forEach(el => {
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

  // Initialize slider fills
  updateRangeFill(moduleSizeSlider, moduleSizeFill, state.moduleSize, 60, 100);
  updateRangeFill(logoSizeSlider, logoSizeFill, state.logoSize, 12, 32);
  updateRangeFill(captionSizeSlider, captionSizeFill, state.captionSize, 10, 40);
  updateRangeFill(qrSizeSlider, qrSizeFill, state.size, 100, 2000);
  updateRangeFill(marginSlider, marginFill, state.margin, 0, 10);

  // Color labels
  fgColorLabel.textContent = state.fgColor.toUpperCase();
  bgColorLabel.textContent = state.bgColor.toUpperCase();
  gradColor1Label.textContent = state.gradColor1.toUpperCase();
  gradColor2Label.textContent = state.gradColor2.toUpperCase();
  eyeColorLabel.textContent = state.eyeColor.toUpperCase();
  eyeBorderColorLabel.textContent = state.eyeBorderColor.toUpperCase();
  frameColorLabel.textContent = state.frameColor.toUpperCase();
  frameBgColorLabel.textContent = state.frameBgColor.toUpperCase();
  captionColorLabel.textContent = state.captionColor.toUpperCase();
  bgGrad1Label.textContent = state.bgGrad1.toUpperCase();
  bgGrad2Label.textContent = state.bgGrad2.toUpperCase();

  // Render initial content fields
  renderContentFields();

  // Initial QR
  updateQR();

  // Hero QR
  renderHeroQR();

  // Templates
  renderTemplates();

  // Presets
  renderPresets();
}

init();