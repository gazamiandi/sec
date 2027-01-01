const API_URL = "https://script.google.com/macros/s/AKfycbxx5IGdArHZ20cLEupAStcE2IEoqYIMZnfTKemh7grXSq8u9OAD3c3z4-vIUZb5r2KICQ/exec";

const listPane = document.getElementById("listPane");
const paneResizer = document.getElementById("paneResizer");
const tabArchive = document.getElementById("tabArchive");
const tabGuestbook = document.getElementById("tabGuestbook");
const itemList = document.getElementById("itemList");
const itemCount = document.getElementById("itemCount");
const tagBar = document.getElementById("tagBar");
const vCategory = document.getElementById("vCategory");
const vDate = document.getElementById("vDate");
const vTitle = document.getElementById("vTitle");
const vDesc = document.getElementById("vDesc");
const viewerBody = document.getElementById("viewerBody");
const mobileBackBtn = document.getElementById("mobileBackBtn");

let currentMode = "archive";
let allItems = [];
let guestbookEntries = [];
let selectedTag = "ALL";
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
    const minWidth = 220;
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

function renderFilteredList() {
  const filtered = selectedTag === "ALL"
    ? allItems
    : allItems.filter(item => parseTags(item.category).includes(selectedTag));

  itemCount.textContent = filtered.length;

  if (filtered.length === 0) {
    itemList.innerHTML = `<div class="loading">해당 태그의 글이 없습니다.</div>`;
    return;
  }

  itemList.innerHTML = "";
  filtered.forEach((item, idx) => {
    const displayDate = formatDate(item.date);
    const el = document.createElement("div");
    el.className = "list-item";
    el.innerHTML = `
      <div class="item-meta">
        <span>${escapeHtml(item.category || "archive")}</span>
        <span>${escapeHtml(displayDate)}</span>
      </div>
      <div class="item-title">${escapeHtml(item.title || "제목 없음")}</div>
      <div class="item-desc">${escapeHtml(item.description || "")}</div>
    `;
    el.onclick = () => selectItem(item, displayDate, el, true);
    itemList.appendChild(el);

    if (idx === 0) selectItem(item, displayDate, el, false);
  });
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
  if (currentMode !== "archive" || slideUrls.length <= 1) return;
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

    if (currentMode === "archive") {
      itemCount.textContent = allItems.length;
      if (allItems.length === 0) {
        itemList.innerHTML = `<div class="loading">아직 등록된 자료가 없습니다.</div>`;
        return;
      }
      renderTagBar();
      renderFilteredList();
    }
  } catch (err) {
    if (currentMode === "archive") {
      itemList.innerHTML = `<div class="loading">불러오지 못했어요. API_URL을 확인해주세요.</div>`;
    }
  }
}

function selectItem(item, displayDate, el, shouldOpenMobileViewer = false) {
  document.querySelectorAll(".list-item").forEach(n => n.classList.remove("active"));
  if (el) el.classList.add("active");

  vCategory.textContent = item.category || "ARCHIVE";
  vDate.textContent = displayDate || "";
  vTitle.textContent = item.title || "제목 없음";
  vDesc.textContent = item.description || "";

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
    viewerBody.innerHTML = "";
  }

  if (shouldOpenMobileViewer) {
    enterMobileViewer();
  }
}

function renderGuestbookListPane() {
  tagBar.innerHTML = "";
  itemCount.textContent = guestbookEntries.length;

  if (guestbookEntries.length === 0) {
    itemList.innerHTML = `<div class="loading">아직 방명록 글이 없습니다.</div>`;
    return;
  }

  itemList.innerHTML = "";
  guestbookEntries.forEach((entry) => {
    const el = document.createElement("div");
    el.className = "list-item";
    el.innerHTML = `
      <div class="item-meta">
        <span>${escapeHtml(entry.name || "익명")}</span>
        <span>${escapeHtml(entry.date || "")}</span>
      </div>
      <div class="item-desc">${escapeHtml(entry.message || "")}</div>
    `;
    el.onclick = () => {
      document.querySelectorAll(".list-item").forEach(n => n.classList.remove("active"));
      el.classList.add("active");
      enterMobileViewer();
    };
    itemList.appendChild(el);
  });
}

function renderGuestbookViewer() {
  slideUrls = [];
  vCategory.textContent = "guestbook";
  vDate.textContent = "";
  vTitle.textContent = "방명록";
  vDesc.textContent = ""; // 이전 게시글 설명이 남아 있지 않도록 초기화
  
  const listHtml = guestbookEntries.length === 0
    ? `<div class="empty-state" style="padding:16px 0;">첫 번째 글을 남겨보세요.</div>`
    : guestbookEntries.map((entry) => `
        <div class="guestbook-item">
          <div class="guestbook-meta">
            <span class="guestbook-author">${escapeHtml(entry.name || "unknown")}</span>
            <span>${escapeHtml(entry.date || "")}</span>
          </div>
          <div class="guestbook-text">${escapeHtml(entry.message || "")}</div>
        </div>
      `).join("");

  viewerBody.innerHTML = `
    <div class="guestbook-wrap">
      <form class="guestbook-form" id="guestbookForm">
        <input type="text" class="guestbook-input" id="gbName" placeholder="name(option)" maxlength="30">
        <textarea class="guestbook-textarea" id="gbMessage" placeholder=" " required maxlength="500"></textarea>
        <button type="submit" class="guestbook-submit" id="gbSubmit">보내기</button>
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
      renderGuestbookListPane();
      renderGuestbookViewer();
    } catch (err) {
      alert("방명록을 저장하지 못했어요. Apps Script의 doPost 배포를 확인해주세요.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "등록하기";
    }
  });
}

async function switchMode(mode) {
  currentMode = mode;
  tabArchive.classList.toggle("active", mode === "archive");
  tabGuestbook.classList.toggle("active", mode === "guestbook");

  if (mode === "archive") {
    renderTagBar();
    renderFilteredList();
    return;
  }

  itemList.innerHTML = `<div class="loading">방명록 불러오는 중...</div>`;
  renderGuestbookViewer();

  try {
    const res = await fetch(`${API_URL}?type=guestbook`);
    guestbookEntries = await res.json();
    renderGuestbookListPane();
    renderGuestbookViewer();
  } catch (err) {
    itemList.innerHTML = `<div class="loading">방명록을 불러오지 못했어요.</div>`;
  }
}

tabArchive.addEventListener("click", () => switchMode("archive"));
tabGuestbook.addEventListener("click", () => switchMode("guestbook"));

loadArchive();
