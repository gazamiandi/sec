const API_URL = "https://script.google.com/macros/s/AKfycbzqNRrLeYmvlvI0vQp3P6ww3WJX3MPE8eSb4jhXqg-ck2Ryph3EYUt9Jqm12e4-01VZkw/exec";

const itemList = document.getElementById("itemList");
const itemCount = document.getElementById("itemCount");
const vCategory = document.getElementById("vCategory");
const vDate = document.getElementById("vDate");
const vTitle = document.getElementById("vTitle");
const vDesc = document.getElementById("vDesc");
const vOpenLink = document.getElementById("vOpenLink");
const viewerBody = document.getElementById("viewerBody");

let slideUrls = [];
let slideIndex = 0;

function formatDate(raw) {
  if (!raw) return "";
  const s = String(raw).trim();
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(d);
    const y = parts.find(p => p.type === "year")?.value;
    const m = parts.find(p => p.type === "month")?.value;
    const day = parts.find(p => p.type === "day")?.value;
    if (y && m && day) return `${y}-${m}-${day}`;
  }
  return s;
}

function extractDriveId(rawUrl) {
  if (!rawUrl) return "";
  const url = String(rawUrl).trim();
  const fileMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) return fileMatch[1];
  const docsMatch = url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/);
  if (docsMatch) return { type: docsMatch[1], id: docsMatch[2] };
  const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  return null;
}

function toEmbedUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  const parsed = extractDriveId(url);
  if (parsed && typeof parsed === "object") {
    return `https://docs.google.com/${parsed.type}/d/${parsed.id}/preview`;
  }
  if (parsed) {
    return `https://drive.google.com/file/d/${parsed}/preview`;
  }
  return url;
}

function toImageUrl(rawUrl) {
  const url = String(rawUrl || "").trim();
  const parsed = extractDriveId(url);
  if (parsed && typeof parsed === "string") {
    return `https://drive.google.com/thumbnail?id=${parsed}&sz=w1600`;
  }
  return toEmbedUrl(url);
}

function renderSlide() {
  if (slideUrls.length === 0) return;
  const currentRaw = slideUrls[slideIndex];
  const imgSrc = toImageUrl(currentRaw);
  vOpenLink.href = currentRaw;

  const arrowStyle = `
    position:absolute;top:50%;transform:translateY(-50%);
    background:rgba(255,255,255,0.75);border:1px solid #d4d4d4;
    color:#222;width:36px;height:36px;font-size:20px;line-height:1;
    display:flex;align-items:center;justify-content:center;
    cursor:pointer;z-index:2;
  `;

  viewerBody.innerHTML = `
    <div style="position:relative;width:100%;height:100%;background:#ffffff;overflow:hidden;">
      <img src="${imgSrc}" alt="slide" style="width:100%;height:100%;object-fit:contain;display:block;background:#ffffff;">
      <button id="prevSlideBtn" aria-label="이전" style="left:14px;${arrowStyle}">‹</button>
      <button id="nextSlideBtn" aria-label="다음" style="right:14px;${arrowStyle}">›</button>
      <div style="position:absolute;bottom:12px;right:14px;background:rgba(255,255,255,0.82);border:1px solid #d4d4d4;padding:3px 8px;font-size:11px;color:#444;">
        ${slideIndex + 1} / ${slideUrls.length}
      </div>
    </div>
  `;

  document.getElementById("prevSlideBtn").onclick = (e) => {
    e.stopPropagation();
    slideIndex = (slideIndex - 1 + slideUrls.length) % slideUrls.length;
    renderSlide();
  };
  document.getElementById("nextSlideBtn").onclick = (e) => {
    e.stopPropagation();
    slideIndex = (slideIndex + 1) % slideUrls.length;
    renderSlide();
  };
}

// 키보드 좌우 방향키로도 슬라이드 이동
document.addEventListener("keydown", (e) => {
  if (slideUrls.length <= 1) return;
  if (e.key === "ArrowLeft") {
    slideIndex = (slideIndex - 1 + slideUrls.length) % slideUrls.length;
    renderSlide();
  } else if (e.key === "ArrowRight") {
    slideIndex = (slideIndex + 1) % slideUrls.length;
    renderSlide();
  }
});

async function loadArchive() {
  try {
    const res = await fetch(API_URL);
    const items = await res.json();
    itemCount.textContent = items.length;

    if (items.length ===
