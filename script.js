const API_URL = "https://script.google.com/macros/s/AKfycbzqNRrLeYmvlvI0vQp3P6ww3WJX3MPE8eSb4jhXqg-ck2Ryph3EYUt9Jqm12e4-01VZkw/exec";

const itemList = document.getElementById("itemList");
const itemCount = document.getElementById("itemCount");
const vCategory = document.getElementById("vCategory");
const vDate = document.getElementById("vDate");
const vTitle = document.getElementById("vTitle");
const vDesc = document.getElementById("vDesc");
const vOpenLink = document.getElementById("vOpenLink");
const viewerBody = document.getElementById("viewerBody");

// 구글 드라이브/문서 공유 링크를 미리보기(embed) 주소로 자동 변환
function toEmbedUrl(rawUrl) {
  if (!rawUrl) return "";
  const url = String(rawUrl).trim();

  // 일반 파일 (PDF, Word, 이미지, 영상 등): /file/d/ID/...
  const fileMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch) {
    return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
  }

  // 구글 문서 (Docs, Sheets, Slides)
  const docsMatch = url.match(/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/);
  if (docsMatch) {
    return `https://docs.google.com/${docsMatch[1]}/d/${docsMatch[2]}/preview`;
  }

  // ?id=ID 형식
  const idMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) {
    return `https://drive.google.com/file/d/${idMatch[1]}/preview`;
  }

  return url;
}

async function loadArchive() {
  try {
    const res = await fetch(API_URL);
    const items = await res.json();
    itemCount.textContent = items.length;

    if (items.length === 0) {
      itemList.innerHTML = `<div class="loading">아직 등록된 자료가 없습니다.</div>`;
      return;
    }

    itemList.innerHTML = "";
    items.forEach((item, idx) => {
      const el = document.createElement("div");
      el.className = "list-item";
      el.innerHTML = `
        <div class="item-meta">
          <span>${item.category || "ARCHIVE"}</span>
          <span>${item.date || ""}</span>
        </div>
        <div class="item-title">${item.title || "제목 없음"}</div>
        <div class="item-desc">${item.description || ""}</div>
      `;
      el.onclick = () => selectItem(item, el);
      itemList.appendChild(el);

      // 첫 번째 항목은 기본으로 열어둠
      if (idx === 0) selectItem(item, el);
    });
  } catch (err) {
    itemList.innerHTML = `<div class="loading">불러오지 못했어요. API_URL을 확인해주세요.</div>`;
  }
}

function selectItem(item, el) {
  document.querySelectorAll(".list-item").forEach(n => n.classList.remove("active"));
  el.classList.add("active");

  vCategory.textContent = item.category || "ARCHIVE";
  vDate.textContent = item.date || "";
  vTitle.textContent = item.title || "제목 없음";
  vDesc.textContent = item.description || "";

  const embedUrl = toEmbedUrl(item.driveUrl);
  if (embedUrl) {
    vOpenLink.href = item.driveUrl;
    vOpenLink.classList.remove("hidden");
    viewerBody.innerHTML = `<iframe src="${embedUrl}" allow="autoplay"></iframe>`;
  } else {
    vOpenLink.classList.add("hidden");
    viewerBody.innerHTML = `<div class="empty-state">연결된 드라이브 파일이 없습니다.</div>`;
  }
}

loadArchive();
