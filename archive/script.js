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
