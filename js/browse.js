// Browse tab: Ang pager, Raag list, Bani list + reader, Author list, Search.
import { store, shabadGroupsForAng, shabadGroupsForBani, search } from "./data.js";
import { BANIS } from "./banis.js";
import { esc, icon, shabadCardHTML } from "./ui.js";
import { attachAng, attachShabad, attachBani } from "./chat.js";

const MODES = [
  { key: "ang", label: "Ang", icon: "pages" },
  { key: "raag", label: "Raag", icon: "music" },
  { key: "bani", label: "Bani", icon: "bookClosed" },
  { key: "writer", label: "Author", icon: "person" },
  { key: "search", label: "Search", icon: "search" },
];

const bs = { mode: "ang", ang: 1, view: "list", bani: null, query: "", results: null, searched: false };
let root = null;
let goToChat = () => {};
let onModeChange = null;
let mqBound = false;
const DESKTOP_MQ = "(min-width: 900px)";

export function goToAng(n) {
  bs.mode = "ang"; bs.ang = Math.min(1430, Math.max(1, n)); bs.view = "list";
  render();
}

// Called from the desktop sidebar sub-tabs.
export function setMode(mode) { bs.mode = mode; bs.view = "list"; render(); }
export function currentMode() { return bs.mode; }

export function renderBrowse(container, opts) {
  root = container;
  goToChat = opts.goToChat;
  onModeChange = opts.onModeChange || null;
  if (!mqBound) {
    mqBound = true;
    // Re-render the Ang view when crossing the desktop breakpoint (single <-> book spread).
    window.matchMedia(DESKTOP_MQ).addEventListener("change", () => { if (root && bs.mode === "ang") render(); });
  }
  render();
}

function render() {
  root.innerHTML = "";
  const seg = document.createElement("div");
  seg.className = "segmented";
  seg.innerHTML = MODES.map((m) => `<button data-mode="${m.key}" class="${bs.mode === m.key ? "active" : ""}">${icon(m.icon)}${m.label}</button>`).join("");
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b) return;
    bs.mode = b.dataset.mode; bs.view = "list"; render();
  });
  root.appendChild(seg);

  const body = document.createElement("div");
  body.id = "browse-body";
  root.appendChild(body);

  if (bs.mode === "ang") renderAng(body);
  else if (bs.mode === "raag") renderRaag(body);
  else if (bs.mode === "bani") bs.view === "bani" ? renderBaniReader(body) : renderBaniList(body);
  else if (bs.mode === "writer") renderWriter(body);
  else if (bs.mode === "search") renderSearch(body);

  body.addEventListener("click", onBodyClick);
  if (onModeChange) onModeChange(bs.mode);
}

function onBodyClick(e) {
  const t = e.target;
  const dsh = t.closest("[data-discuss-shabad]");
  if (dsh) { attachShabad(dsh.dataset.discussShabad); goToChat(); return; }
  const dab = t.closest("[data-discuss-ang]");
  if (dab) { attachAng(parseInt(dab.dataset.discussAng, 10)); goToChat(); return; }
  const ga = t.closest("[data-goto-ang]");
  if (ga) { goToAng(parseInt(ga.dataset.gotoAng, 10)); return; }
  const ob = t.closest("[data-open-bani]");
  if (ob) { bs.bani = BANIS.find((b) => b.id === parseInt(ob.dataset.openBani, 10)); bs.view = "bani"; render(); return; }
  const dbn = t.closest("[data-discuss-bani]");
  if (dbn) { attachBani(BANIS.find((b) => b.id === parseInt(dbn.dataset.discussBani, 10))); goToChat(); return; }
  const back = t.closest("[data-bani-back]");
  if (back) { bs.view = "list"; render(); return; }
}

// ---- Ang ----
// On desktop (>=900px) show a two-page "book" spread: Ang n (left) + n+1 (right),
// and page by 2. On phone, a single Ang paged by 1.
function renderAng(body) {
  const book = window.matchMedia(DESKTOP_MQ).matches && bs.ang + 1 <= 1430;
  const step = book ? 2 : 1;
  const maxNext = book ? 1429 : 1430;
  const n = bs.ang;

  const pager = document.createElement("div");
  pager.className = "pager";
  pager.innerHTML =
    `<button class="navbtn" ${n <= 1 ? "disabled" : ""} data-ang-prev>${icon("chevronLeft")}</button>` +
    `<div class="center"><span>Ang</span><input type="number" min="1" max="1430" value="${n}" inputmode="numeric" /><span class="total">/ 1430</span></div>` +
    `<button class="navbtn" ${n >= maxNext ? "disabled" : ""} data-ang-next>${icon("chevronRight")}</button>`;
  pager.querySelector("[data-ang-prev]").onclick = () => goToAng(Math.max(1, n - step));
  pager.querySelector("[data-ang-next]").onclick = () => goToAng(n + step);
  const input = pager.querySelector("input");
  input.addEventListener("change", () => { const v = parseInt(input.value, 10); if (v >= 1 && v <= 1430) goToAng(v); });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
  body.appendChild(pager);

  const page = document.createElement("div");
  page.className = "page" + (book ? " ang-wide" : "");
  page.innerHTML = book
    ? `<div class="ang-spread"><div class="ang-page">${angPageHTML(n)}</div><div class="ang-page">${angPageHTML(n + 1)}</div></div>`
    : angPageHTML(n);
  body.appendChild(page);
}

function angPageHTML(n) {
  const groups = shabadGroupsForAng(n);
  return `<div class="ang-head"><span class="g">ਅੰਗ ${gurNum(n)}</span><span class="e">Ang ${n}</span></div>` +
    `<div style="margin-bottom:10px"><button class="btn filled" data-discuss-ang="${n}">${icon("message")}Discuss Ang ${n}</button></div>` +
    groups.map(shabadCardHTML).join("");
}

// ---- Raag ----
function renderRaag(body) {
  const page = document.createElement("div");
  page.className = "page wide";
  page.innerHTML = `<div class="cardgrid">` + store.sortedRaags.map((r) =>
    `<div class="card tappable" data-goto-ang="${r.startAng}">
      <div class="row-head"><span class="row-g">${esc(r.nameGurmukhi)}</span><span class="row-range">Ang ${r.startAng}-${r.endAng}</span></div>
      <div class="row-e">${esc(r.nameEnglish)}</div>
      <div class="row-foot">${icon("pages")} Go to Ang ${r.startAng} <span class="chev">${icon("chevronRight")}</span></div>
    </div>`).join("") + `</div>`;
  body.appendChild(page);
}

// ---- Bani ----
function renderBaniList(body) {
  const page = document.createElement("div");
  page.className = "page wide";
  page.innerHTML = `<div class="cardgrid">` + BANIS.map((b) =>
    `<div class="card tappable" data-open-bani="${b.id}">
      <div class="row-head"><span class="row-g">${esc(b.nameGurmukhi)}</span><span class="row-range">${b.startAng === b.endAng ? `Ang ${b.startAng}` : `Ang ${b.startAng}-${b.endAng}`}</span></div>
      <div class="row-e">${esc(b.nameEnglish)}</div>
      <div class="row-desc">${esc(b.description)}</div>
      <div class="row-foot">${icon("book")} Read <span class="chev">${icon("chevronRight")}</span></div>
    </div>`).join("") + `</div>`;
  body.appendChild(page);
}

function renderBaniReader(body) {
  const b = bs.bani;
  const pager = document.createElement("div");
  pager.className = "pager";
  pager.style.justifyContent = "space-between";
  pager.innerHTML =
    `<button class="navbtn" data-bani-back>${icon("chevronLeft")}</button>` +
    `<div class="center"><strong style="color:var(--primary)">${esc(b.nameEnglish)}</strong></div>` +
    `<button class="btn" data-discuss-bani="${b.id}">${icon("message")}Vichar</button>`;
  body.appendChild(pager);

  const page = document.createElement("div");
  page.className = "page";
  const groups = shabadGroupsForBani(b);
  page.innerHTML =
    `<div style="text-align:center;margin-bottom:12px">
       <div class="g" style="font-family:var(--gur);font-size:28px;font-weight:700;color:var(--primary)">${esc(b.nameGurmukhi)}</div>
       <div style="font-size:17px;font-weight:600;color:var(--secondary)">${esc(b.nameEnglish)}</div>
       <div class="row-range">${b.startAng === b.endAng ? `Ang ${b.startAng}` : `Ang ${b.startAng}-${b.endAng}`}</div>
     </div>` +
    groups.map(shabadCardHTML).join("");
  body.appendChild(page);
}

// ---- Author ----
function renderWriter(body) {
  const page = document.createElement("div");
  page.className = "page wide";
  page.innerHTML = `<div class="cardgrid">` + store.sortedWriters.map((w) =>
    `<div class="card">
      <div class="row-head"><span class="row-g">${esc(w.nameGurmukhi)}</span></div>
      <div class="row-e">${esc(w.nameEnglish)}</div>
    </div>`).join("") + `</div>`;
  body.appendChild(page);
}

// ---- Search ----
function renderSearch(body) {
  const bar = document.createElement("div");
  bar.className = "searchbar";
  bar.innerHTML = `${icon("search")}<input type="search" placeholder="Search Gurbani..." value="${esc(bs.query)}" enterkeyhint="search" />` +
    (bs.query ? `<button class="clear" aria-label="Clear">${icon("close")}</button>` : "");
  const input = bar.querySelector("input");
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") runSearch(input.value); });
  input.addEventListener("search", () => runSearch(input.value));
  const clr = bar.querySelector(".clear");
  if (clr) clr.onclick = () => { bs.query = ""; bs.results = null; bs.searched = false; render(); setTimeout(() => root.querySelector(".searchbar input")?.focus(), 0); };
  body.appendChild(bar);
  input.focus();

  const page = document.createElement("div");
  page.className = "page wide";
  if (!bs.searched) {
    page.innerHTML = emptyState("search", "Search Gurbani", "Search by English keywords or Gurmukhi text.");
  } else if (!bs.results || !bs.results.length) {
    page.innerHTML = emptyState("search", "No Results", "Try different keywords in English or Gurmukhi.");
  } else {
    page.innerHTML = `<div class="results-count">${bs.results.length} result${bs.results.length === 1 ? "" : "s"}</div>` +
      `<div class="cardgrid">` + bs.results.map(searchResultHTML).join("") + `</div>`;
  }
  body.appendChild(page);
}

function runSearch(q) {
  bs.query = q; bs.searched = q.trim().length > 0;
  bs.results = bs.searched ? search(q, 50) : null;
  render();
}

function searchResultHTML(r) {
  const meta = [];
  if (r.raag && r.raag.id > 0) meta.push(`<span class="meta raag">${icon("music")}${esc(r.raag.nameEnglish)}</span>`);
  if (r.writer && r.writer.id > 0) meta.push(`<span class="meta writer">${icon("person")}${esc(r.writer.nameEnglish)}</span>`);
  meta.push(`<span class="meta" style="color:var(--tertiary);margin-left:auto">Ang ${r.line.angNumber}</span>`);
  return `<div class="card">
    <div class="shabad-head"><div class="metas">${meta.join("")}</div></div>
    <div class="gurmukhi" style="font-size:20px">${esc(r.line.gurmukhi)}</div>
    <div class="translation" style="font-size:15px">${esc(r.line.englishTranslation)}</div>
    <div style="display:flex;gap:10px;margin-top:10px">
      <button class="btn neutral" data-goto-ang="${r.line.angNumber}">${icon("pages")}Go to Ang</button>
      <button class="btn" data-discuss-shabad="${esc(r.line.shabadId)}">${icon("message")}Vichar</button>
    </div>
  </div>`;
}

function emptyState(ic, title, sub) {
  return `<div class="empty-state"><div class="big">${icon(ic)}</div><h3>${esc(title)}</h3><p>${esc(sub)}</p></div>`;
}

// Ang number in Gurmukhi digits
const GUR_DIGITS = ["੦","੧","੨","੩","੪","੫","੬","੭","੮","੯"];
function gurNum(n) { return String(n).split("").map((d) => GUR_DIGITS[+d] ?? d).join(""); }
