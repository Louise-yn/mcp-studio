// 學測英文作文想法包 - front-end logic (no build step, no framework)

let DATA = null;

const el = {
  disclaimer: document.getElementById("disclaimer"),
  subtitle: document.getElementById("site-subtitle"),
  yearGrid: document.getElementById("year-grid"),
  emptyState: document.getElementById("empty-state"),
  search: document.getElementById("search-input"),
  viewList: document.getElementById("view-list"),
  viewDetail: document.getElementById("view-detail"),
  detailContent: document.getElementById("detail-content"),
  backBtn: document.getElementById("back-btn"),
};

init();

async function init() {
  try {
    const res = await fetch("content/topics.json");
    DATA = await res.json();
  } catch (err) {
    el.yearGrid.innerHTML = `<p class="empty-state">資料載入失敗：${escapeHtml(String(err))}</p>`;
    return;
  }

  el.subtitle.textContent = DATA.meta.subtitle || el.subtitle.textContent;
  el.disclaimer.innerHTML = `<strong>資料來源說明：</strong>${escapeHtml(DATA.meta.disclaimer)}`;

  renderYearGrid(DATA.topics);
  el.search.addEventListener("input", () => {
    const q = el.search.value.trim();
    renderYearGrid(filterTopics(DATA.topics, q));
  });
  el.backBtn.addEventListener("click", () => {
    location.hash = "";
  });

  window.addEventListener("hashchange", route);
  route();
}

function filterTopics(topics, query) {
  if (!query) return topics;
  const q = query.toLowerCase();
  return topics.filter((t) => {
    const haystack = [
      t.year,
      t.themeZh,
      t.themeEn,
      t.prompt?.context,
      ...(t.ideaGroups || []).flatMap((g) => (g.angles || []).flatMap((a) => [a.name, a.nameEn, a.coreArgument])),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function renderYearGrid(topics) {
  el.yearGrid.innerHTML = "";
  el.emptyState.hidden = topics.length !== 0;
  for (const t of topics) {
    const card = document.createElement("button");
    card.className = "year-card";
    card.type = "button";
    card.innerHTML = `
      <span class="badge">${escapeHtml(t.examLabel)}</span>
      <h2>${escapeHtml(t.themeZh)}</h2>
      <div class="en">${escapeHtml(t.themeEn)}</div>
      <div class="brief">${escapeHtml(t.prompt?.context || "")}</div>
    `;
    card.addEventListener("click", () => {
      location.hash = `#/topic/${t.id}`;
    });
    el.yearGrid.appendChild(card);
  }
}

function route() {
  const hash = location.hash;
  const match = hash.match(/^#\/topic\/(.+)$/);
  if (match && DATA) {
    const topic = DATA.topics.find((t) => t.id === match[1]);
    if (topic) {
      showDetail(topic);
      return;
    }
  }
  showList();
}

function showList() {
  el.viewDetail.hidden = true;
  el.viewList.hidden = false;
}

function showDetail(topic) {
  el.viewList.hidden = true;
  el.viewDetail.hidden = false;
  el.detailContent.innerHTML = renderTopic(topic);
  attachCopyButtons(el.detailContent);
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

function renderTopic(t) {
  const scoring = DATA.meta.scoringCriteria
    .map((s) => `<li><b>${escapeHtml(s.name)}</b> — ${escapeHtml(s.note)}</li>`)
    .join("");

  const paragraphs = (t.prompt.paragraphs || [])
    .map(
      (p) => `
      <div class="p">
        <div class="label">${escapeHtml(p.title)}</div>
        <div>${escapeHtml(p.requirement)}</div>
      </div>`
    )
    .join("");

  const ideaGroups = (t.ideaGroups || [])
    .map(
      (g) => `
      <div class="idea-group-label">${escapeHtml(g.label)}</div>
      ${(g.angles || []).map(renderAngle).join("")}
    `
    )
    .join("");

  const tips = (t.tips || []).map((tip) => `<li>${escapeHtml(tip)}</li>`).join("");

  const sources = (t.sources || [])
    .map((s) => `<a href="${escapeAttr(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a>`)
    .join("　·　");

  return `
    <div class="topic-header">
      <span class="badge">${escapeHtml(t.examLabel)}</span>
      <h2>${escapeHtml(t.themeZh)}</h2>
      <div class="en">${escapeHtml(t.themeEn)}</div>
    </div>

    <div class="card">
      <h3><span class="icon">📋</span> 題目情境與寫作任務</h3>
      <p>${escapeHtml(t.prompt.context)}</p>
      <div class="paragraph-req">${paragraphs}</div>
      ${t.prompt.note ? `<p class="note">${escapeHtml(t.prompt.note)}</p>` : ""}
    </div>

    ${ideaGroups}

    <div class="card">
      <h3><span class="icon">✅</span> 這一題的寫作小提醒</h3>
      <ul class="tips-list">${tips}</ul>
    </div>

    <div class="card">
      <h3><span class="icon">🧮</span> 評分項目（全題型通用）</h3>
      <ul class="scoring-list">${scoring}</ul>
    </div>

    <div class="card">
      <h3><span class="icon">🔗</span> 參考來源</h3>
      <p class="sources">${sources}</p>
    </div>
  `;
}

function renderAngle(a) {
  const points = (a.supportingPoints || []).map((p) => `<li>${escapeHtml(p)}</li>`).join("");
  const vocab = (a.usefulVocab || []).map((v) => `<li>${escapeHtml(v)}</li>`).join("");
  const sentences = (a.usefulSentences || []).map((s) => `<li>${escapeHtml(s)}</li>`).join("");
  const copyText = [
    `【${a.name} / ${a.nameEn}】`,
    a.coreArgument,
    "",
    "想法／細節：",
    ...(a.supportingPoints || []).map((p) => `- ${p}`),
    "",
    "好用字彙：",
    (a.usefulVocab || []).join("、"),
    "",
    "好用句型：",
    ...(a.usefulSentences || []),
  ].join("\n");

  return `
    <div class="angle-card">
      <h4>${escapeHtml(a.name)}</h4>
      <div class="en">${escapeHtml(a.nameEn)}</div>
      <div class="core">${escapeHtml(a.coreArgument)}</div>
      <details open>
        <summary>想法與細節發想</summary>
        <ul>${points}</ul>
      </details>
      <details>
        <summary>好用字彙</summary>
        <ul class="vocab">${vocab}</ul>
      </details>
      <details>
        <summary>好用句型</summary>
        <ul class="sentences">${sentences}</ul>
      </details>
      <button class="copy-btn" type="button" data-copy="${escapeAttr(copyText)}">複製這個想法包</button>
    </div>
  `;
}

function attachCopyButtons(root) {
  root.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const text = btn.getAttribute("data-copy") || "";
      try {
        await navigator.clipboard.writeText(text);
        const original = btn.textContent;
        btn.textContent = "已複製 ✓";
        setTimeout(() => (btn.textContent = original), 1500);
      } catch {
        // Clipboard API unavailable (e.g. non-HTTPS/local file) — silently ignore.
      }
    });
  });
}

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}
