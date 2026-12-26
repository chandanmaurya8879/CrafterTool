const I = {
  compress:'<path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5"/>',
  merge:'<path d="M8 7h13M8 12h13M8 17h13M3 7h.01M3 12h.01M3 17h.01"/>',
  split:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.5 15.5M14.5 14.5L20 20M8.5 8.5L12 12"/>',
  rotate:'<path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  hash:'<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  ban:'<circle cx="12" cy="12" r="9"/><path d="m5.5 5.5 13 13"/>',
    pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
type:'<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>',
    qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M21 14v.01"/><path d="M14 21v.01"/><path d="M18 18h3v3h-3z"/>',
camera:'<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
scaling:'<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>',
columns:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/>',
shuffle:'<path d="M2 18h4l10-12h4"/><path d="m18 4 2 2-2 2"/><path d="M2 6h4l2.5 3"/><path d="M13.5 15 16 18h4"/><path d="m18 16 2 2-2 2"/>',
eraser:'<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  resize:'<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    blur:'<path d="M12 3v18"/><path d="M7 6v12"/><path d="M17 6v12"/><path d="M3 9v6"/><path d="M21 9v6"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>',
flip:'<path d="m3 7 5-5 5 5"/><path d="M8 2v20"/><path d="m21 17-5 5-5-5"/><path d="M16 22V2"/>',
filter:'<path d="M22 3H2l8 9.5V19l4 2v-8.5Z"/>',
ascii:'<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
swap:'<path d="m17 3 4 4-4 4"/><path d="M3 7h18"/><path d="m7 21-4-4 4-4"/><path d="M21 17H3"/>',
  crop:'<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
  convert:'<path d="m17 3 4 4-4 4M21 7H8M7 21l-4-4 4-4M3 17h13"/>',
  picker:'<path d="m14 5 5 5L8 21H3v-5z"/><path d="m12 7 5 5"/>',
  droplet:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  sparkles:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v.01M14 21v.01M18 18h3v3h-3z"/>',
  scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
  palette:'<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1" fill="#fff"/><circle cx="12" cy="7" r="1" fill="#fff"/><circle cx="16" cy="10" r="1" fill="#fff"/><path d="M12 21a2.5 2.5 0 0 1 0-5h2a5 5 0 1 0-2 5z"/>',
  wifi:'<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 20h.01"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>',
  link:'<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7L12.5 18.5"/>',
  text:'<path d="M5 5h14M12 5v14M9 19h6"/>',
  lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  type:'<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
  scale:'<path d="M12 3v18M5 7l7-4 7 4M3 13l2-6 2 6a3.5 3.5 0 0 1-4 0zM17 13l2-6 2 6a3.5 3.5 0 0 1-4 0zM8 21h8"/>',
  code:'<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13 4l-2 16"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 4l3 3M14 7l3 3"/>',
  ruler:'<path d="M3 17L17 3l4 4L7 21zM8 16l2 2M11 13l2 2M14 10l2 2"/>',
  calc:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/>'
};
const svg = n => `<svg viewBox="0 0 24 24">${I[n]}</svg>`;

const tools = {
  pdf:[
["compress","Compress PDF","Reduce PDF file size without losing quality."],
["merge","Merge PDF","Combine multiple PDFs into one file."],
["split","Split PDF","Extract pages from your PDF."],
["rotate","Rotate PDF","Rotate PDF pages in any direction."],
["image","PDF to Image","Convert PDF pages to JPG or PNG."],
["file","Image to PDF","Turn images into a PDF document."],
["hash","Add Page Number in pdf","Add page numbers to your PDF."],
["ban","Remove Page Number from pdf","Remove page numbers easily."],
["info","Change PDF Document Information","Edit title, author and other PDF details."],
["scaling","Change PDF Page Size","Resize PDF pages to A4, Letter and more."],
["columns","Compare PDF","Compare two PDF files side by side."],
["shuffle","Rearrange PDF Page","Drag and reorder pages in your PDF."],
["eraser","Remove PDF Metadata","Remove hidden data from your PDF."],
["trash","Remove PDF Page","Delete unwanted pages from your PDF."],["trash","Remove PDF Page","Delete unwanted pages from your PDF."],
["qr","Add QR Code in PDF","Add QR code to your PDF pages."],
["camera","Create Camera to PDF","Scan photos with camera and make PDF."],
["pen","Handwriting Change PDF","Change PDF text into handwriting style."],
["type","Text to PDF","Convert your text into a PDF file.","https://textcraftconvert.netlify.app/"]
],
  image:[["compress","Image Compressor","Compress images with best quality."],["resize","Resize Image","Change image width and height."],["crop","Crop Image","Crop images to any size."],["picker","Image Color Picker","Pick colors from any image."],["droplet","Watermark Image","Add text or logo watermark."],["sparkles","Remove Background","Remove image background instantly."],

["type","Add Text to Image","Write text on your image easily."],
["blur","Blur Image","Blur your image or background."],
["sun","Brightness and Contrast in Image","Adjust brightness and contrast of image."],
["flip","Flip Image","Flip image horizontally or vertically."],
["info","Image Metadata","View EXIF and hidden image details."],
["filter","Image Filter","Apply beautiful filters to your image."],
["ascii","Image to ASCII Art","Convert image into ASCII art text."],
["swap","JPG to PNG","Convert JPG image to PNG format."],
["swap","JPG to WEBP","Convert JPG image to WEBP format."],
["swap","PNG to JPG","Convert PNG image to JPG format."],
["swap","PNG to WEBP","Convert PNG image to WEBP format."],
["swap","WEBP to JPG","Convert WEBP image to JPG format."],
["swap","WEBP to PNG","Convert WEBP image to PNG format."]
],
  qr:[["qr","QR Code Generator","Create QR codes for free."],["scan","QR Code Scanner","Scan QR codes using camera."],["palette","QR Code Customizer","Customize color, logo and style."],["wifi","WiFi QR","Share WiFi with a QR code."],["user","vCard QR","Share contact details instantly."],["file","PDF QR","Link a PDF to a QR code."],["link","URL QR","Create QR for any website."],["text","Text QR","Convert text into QR code."]],
  utility:[["lock","Password Generator","Generate strong secure passwords."],["type","Word Counter","Count words and characters."],["scale","Text Compare","Compare two texts side by side."],["code","JSON Formatter","Format and validate JSON."],["key","Base64 Tool","Encode and decode Base64."],["palette","Color Picker","Pick and convert colors."],["ruler","Unit Converter","Convert length, weight and more.","https://all-calc-pro.netlify.app/"],["calc","Calculator","Fast online calculator.","https://all-calc-pro.netlify.app/"]]
};

document.querySelectorAll("[data-tools]").forEach(grid=>{
  grid.innerHTML = tools[grid.dataset.tools].map(([icon,title,desc,link])=>`
    <a class="card tool-card" href="${link || title.toLowerCase().replaceAll(' ','')+'.html'}" ${link ? 'target="_blank"' : ''} data-name="${title.toLowerCase()}">
      <div class="card-icon">${svg(icon)}</div>
      <h3>${title}</h3><p>${desc}</p>
    </a>`).join("");
});

document.getElementById("menuBtn").onclick=()=>document.getElementById("nav").classList.toggle("open");
document.getElementById("searchInput").addEventListener("input",e=>{
  const q=e.target.value.toLowerCase();
  document.querySelectorAll(".tool-card").forEach(c=>c.style.display=c.dataset.name.includes(q)?"":"none");
});
document.querySelectorAll(".faq-item button").forEach(b=>b.onclick=()=>b.parentElement.classList.toggle("open"));