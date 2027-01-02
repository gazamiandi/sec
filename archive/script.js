const API_URL = "https://script.google.com/macros/s/AKfycbxx5IGdArHZ20cLEupAStcE2IEoqYIMZnfTKemh7grXSq8u9OAD3c3z4-vIUZb5r2KICQ/exec";

const listPane = document.getElementById("listPane");
const paneResizer = document.getElementById("paneResizer");
const homeArchiveBtn = document.getElementById("homeArchiveBtn");
const openGuestbookBtn = document.getElementById("openGuestbookBtn");
const itemList = document.getElementById("itemList");
const tagBar = document.getElementById("tagBar");
const viewerBody = document.getElementById("viewerBody");
const mobileBackBtn = document.getElementById("mobileBackBtn");

let isGuestbookOpen = false;
let allItems = [];
let guestbookEntries = [];
let selectedTag = "ALL";
let selectedItemId = null;
let slideUrls = [];
let slideIndex = 0;
let isResizing = false;

if (paneResizer && listPane) {
  paneResizer.addEventListener("mousedown", (e) => {
    if (isMobileViewport()) return;
    isResizing = true;
    document.body.classList.add("resizing");
    e.preventDefault();
  });

  document.addEventListener("mousemove", (e) => {
    if (!isResizing) return;
    const minWidth = 240;
    const maxWidth = Math.max(minWidth, window.innerWidth - 260);
    const nextWidth = Math.min(Math.max(e.clientX, minWidth), maxWidth);
    listPane.style.width = `${nextWidth}px`;
  });

  document.addEventListener("mouseup", () => {
    if (!isResizing) return;
    isResizing = false;
    document.body.classList.remove("resizing");
  });
}

function isMobileViewport() {
  return window.innerWidth <= 768;
}

function enterMobileViewer() {
  if (!isMobileViewport()) return;
  document.body.classList.add("mobile-view-viewer");
  mobileBackBtn.classList.remove("hidden");
}

function exitMobileViewer() {
  document.body.classList.remove("mobile-view-viewer");
  mobileBackBtn.classList.add("hidden");
}

mobileBackBtn.onclick = () => exitMobileViewer();

window.addEventListener("resize", () => {
  if (!isMobileViewport()) {
    exitMobileViewer();
  }
});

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

function formatGuestbookDate(raw) {
  if (!raw) return "";
  const s = String(raw).trim();
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      month: "long",
      day: "2-digit",
      year: "numeric"
    }).format(d);
  }
  return s;
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function parseTags(rawCategory) {
  return String(rawCategory || "")
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);
}

function getItemKey(item, idx) {
  return String(item.id ?? `${item.title || ""}__${item.date || ""}__${idx}`);
}

function renderTagBar() {
  const tagSet = new Set();
  allItems.forEach(item => {
    parseTags(item.category).forEach(tag => tagSet.add(tag));
  });

  const tags = ["ALL", ...Array.from(tagSet)];
  tagBar.innerHTML = "";

  tags.forEach(tag => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tag-btn${selectedTag === tag ? " active" : ""}`;
    btn.textContent = tag;
    btn.onclick = () => {
      selectedTag = tag;
      renderTagBar();
      renderFilteredList();
    };
    tagBar.appendChild(btn);
  });
}

function renderFilteredList(selectFirst = false) {
  const filtered = selectedTag === "ALL"
    ? allItems
    : allItems.filter(item => parseTags(item.category).includes(selectedTag));

  if (filtered.length === 0) {
    itemList.innerHTML = `<div class="loading">해당 태그의 글이 없습니다.</div>`;
    return;
  }

  itemList.innerHTML = "";
  let firstEl = null;
  let firstItem = null;
  let firstKey = "";

  filtered.forEach((item, idx) => {
    const displayDate = formatDate(item.date);
    const itemKey = getItemKey(item, idx);
    const isSelected = !isGuestbookOpen && selectedItemId === itemKey;

    const el = document.createElement("div");
    el.className = `list-item${isSelected ? " active" : ""}`;
    el.innerHTML = `
      <div class="item-meta">
        <span>${escapeHtml(item.category || "archive")}</span>
        <span>${escapeHtml(displayDate)}</span>
      </div>
      <div class="item-title">${escapeHtml(item.title || "제목 없음")}</div>
      <div class="item-desc">${escapeHtml(item.description || "")}</div>
    `;
    el.onclick = () => selectItem(item, itemKey, el, true);
    itemList.appendChild(el);

    if (idx === 0) {
      firstEl = el;
      firstItem = item;
      firstKey = itemKey;
    }
  });

  if ((!isGuestbookOpen && !selectedItemId) || selectFirst) {
    if (firstItem) {
      selectItem(firstItem, firstKey, firstEl, false);
    }
  }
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

document.addEventListener("keydown", (e) => {
  if (isGuestbookOpen || slideUrls.length <= 1) return;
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
    allItems = await res.json();

    if (allItems.length === 0) {
      itemList.innerHTML = `<div class="loading">아직 등록된 자료가 없습니다.</div>`;
      return;
    }
    renderTagBar();
    renderFilteredList();
  } catch (err) {
    itemList.innerHTML = `<div class="loading">불러오지 못했어요. API_URL을 확인해주세요.</div>`;
  }
}

function selectItem(item, itemKey, el, shouldOpenMobileViewer = false) {
  isGuestbookOpen = false;
  selectedItemId = itemKey;
  if (openGuestbookBtn) openGuestbookBtn.classList.remove("active");

  document.querySelectorAll(".list-item").forEach(n => n.classList.remove("active"));
  if (el) el.classList.add("active");

  const rawField = String(item.driveUrl || "").trim();
  const urls = rawField.split(",").map(s => s.trim()).filter(Boolean);

  if (urls.length > 1) {
    slideUrls = urls;
    slideIndex = 0;
    renderSlide();
  } else if (urls.length === 1) {
    slideUrls = [];
    const embedUrl = toEmbedUrl(urls[0]);
    viewerBody.innerHTML = `<iframe src="${embedUrl}" allow="autoplay"></iframe>`;
  } else {
    slideUrls = [];
    const displayDate = formatDate(item.date);
    viewerBody.innerHTML = `
      <div style="max-width:680px;padding:24px 20px;">
        <div style="display:flex;justify-content:space-between;font-size:11px;color:#777;margin-bottom:8px;">
          <span>${escapeHtml(item.category || "archive")}</span>
          <span>${escapeHtml(displayDate)}</span>
        </div>
        <h2 style="font-size:18px;font-weight:600;color:#222;line-height:1.45;margin-bottom:16px;">
          ${escapeHtml(item.title || "제목 없음")}
        </h2>
        <div style="font-size:13px;color:#333;line-height:1.7;white-space:pre-wrap;">${escapeHtml(item.description || "")}</div>
      </div>
    `;
  }

  if (shouldOpenMobileViewer) {
    enterMobileViewer();
  }
}

function returnToArchive() {
  isGuestbookOpen = false;
  selectedItemId = null;
  if (openGuestbookBtn) openGuestbookBtn.classList.remove("active");
  selectedTag = "ALL";
  renderTagBar();
  renderFilteredList(true);
  exitMobileViewer();
}

function renderGuestbookViewer() {
  slideUrls = [];

  const listHtml = guestbookEntries.length === 0
    ? `<div class="empty-state" style="padding:16px 0;">첫 번째 글을 남겨보세요.</div>`
    : guestbookEntries.map((entry) => `
        <div class="guestbook-item">
          <div class="guestbook-meta">
            <span class="guestbook-author">${escapeHtml(entry.name || "unknown")}</span>
            <span>${escapeHtml(formatGuestbookDate(entry.date))}</span>
          </div>
          <div class="guestbook-text">${escapeHtml(entry.message || "")}</div>
        </div>
      `).join("");

  viewerBody.innerHTML = `
    <div class="guestbook-wrap">
      <div class="guestbook-header">
        <div class="guestbook-title">방명록</div>
        <p class="guestbook-greeting">안녕하세요? 인사를 남겨주세요</p>
      </div>
      <form class="guestbook-form" id="guestbookForm">
        <input type="text" class="guestbook-input" id="gbName" placeholder="name(option)" maxlength="30">
        <textarea class="guestbook-textarea" id="gbMessage" placeholder=" " required maxlength="500"></textarea>
        <button type="submit" class="guestbook-submit" id="gbSubmit">등록</button>
      </form>
      <div class="guestbook-list" id="guestbookList">${listHtml}</div>
    </div>
  `;

  const form = document.getElementById("guestbookForm");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameInput = document.getElementById("gbName");
    const msgInput = document.getElementById("gbMessage");
    const submitBtn = document.getElementById("gbSubmit");

    const name = nameInput.value.trim() || "unknown";
    const message = msgInput.value.trim();
    if (!message) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "등록 중...";

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ name, message })
      });
      const result = await res.json();
      if (!result.ok) throw new Error(result.error || "failed");

      guestbookEntries.unshift({
        name: result.name || name,
        message: result.message || message,
        date: result.date || ""
      });
      nameInput.value = "";
      msgInput.value = "";
      renderGuestbookViewer();
    } catch (err) {
      alert("방명록을 저장하지 못했어요. Apps Script의 doPost 배포를 확인해주세요.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "보내기";
    }
  });
}

async function openGuestbook() {
  isGuestbookOpen = true;
  if (openGuestbookBtn) openGuestbookBtn.classList.add("active");
  document.querySelectorAll(".list-item").forEach(n => n.classList.remove("active"));

  renderGuestbookViewer();
  enterMobileViewer();

  try {
    const res = await fetch(`${API_URL}?type=guestbook`);
    guestbookEntries = await res.json();
    if (isGuestbookOpen) {
      renderGuestbookViewer();
    }
  } catch (err) {
    if (isGuestbookOpen) {
      renderGuestbookViewer();
    }
  }
}

if (homeArchiveBtn) {
  homeArchiveBtn.addEventListener("click", returnToArchive);
}

if (openGuestbookBtn) {
  openGuestbookBtn.addEventListener("click", openGuestbook);
}

loadArchive();
if (!sessionStorage.getItem("gazami_visited")) {
  sessionStorage.setItem("gazami_visited", "1");
  fetch(`${API_URL}?type=visit`).catch(() => {});
}
