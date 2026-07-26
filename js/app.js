// App shell: loading screen, tab navigation, service-worker registration.
import { loadData } from "./data.js";
import { icon } from "./ui.js";
import { renderBrowse, setMode as setBrowseMode, currentMode } from "./browse.js";
import { renderChatTab } from "./chatui.js";
import { renderSettings } from "./settingsui.js";
import { newConversation } from "./chat.js";

const TABS = [
  { key: "browse", label: "Browse", icon: "book", title: "Sri Guru Granth Sahib Ji" },
  { key: "vichar", label: "Vichar", icon: "message", title: "Vichar" },
  { key: "settings", label: "Settings", icon: "gear", title: "Settings" },
];

// Browse sub-tabs (shown in the desktop sidebar under "Browse").
const BROWSE_MODES = [
  { key: "ang", label: "Ang", icon: "pages" },
  { key: "raag", label: "Raag", icon: "music" },
  { key: "bani", label: "Bani", icon: "bookClosed" },
  { key: "writer", label: "Author", icon: "person" },
  { key: "search", label: "Search", icon: "search" },
];

let appEl, appbar, view, tabbar;
let active = "browse";

function buildShell() {
  document.body.innerHTML = "";
  appbar = document.createElement("header");
  appbar.className = "appbar";
  view = document.createElement("main");
  view.id = "view";

  const main = document.createElement("div");
  main.className = "main";
  main.appendChild(appbar);
  main.appendChild(view);

  tabbar = document.createElement("nav");
  tabbar.className = "tabbar";
  let html = `<div class="brand"><span class="ik">ੴ</span><span class="brand-name">Gurbani Vichar</span></div>`;
  for (const t of TABS) {
    html += `<button data-tab="${t.key}">${icon(t.icon)}<span>${t.label}</span></button>`;
    if (t.key === "browse") {
      html += `<div class="subnav">` +
        BROWSE_MODES.map((m) => `<button class="subitem" data-submode="${m.key}">${icon(m.icon)}<span>${m.label}</span></button>`).join("") +
        `</div>`;
    }
  }
  tabbar.innerHTML = html;
  tabbar.addEventListener("click", (e) => {
    const sm = e.target.closest("[data-submode]");
    if (sm) { setBrowseMode(sm.dataset.submode); return; }
    const b = e.target.closest("[data-tab]");
    if (b) switchTab(b.dataset.tab);
  });

  document.body.appendChild(main);
  document.body.appendChild(tabbar);
}

function updateSubnav(mode) {
  if (!tabbar) return;
  for (const b of tabbar.querySelectorAll("[data-submode]")) b.classList.toggle("active", b.dataset.submode === mode);
}

function switchTab(key) {
  active = key;
  const t = TABS.find((x) => x.key === key);

  // App bar: title + optional right action
  appbar.innerHTML = `<h1>${t.title}</h1><span class="spacer"></span>`;
  if (key === "vichar") {
    const nb = document.createElement("button");
    nb.className = "iconbtn"; nb.title = "New conversation"; nb.innerHTML = icon("plus");
    nb.onclick = () => { newConversation(); };
    appbar.appendChild(nb);
  }

  // Tab bar active state + sidebar sub-nav visibility
  for (const b of tabbar.querySelectorAll("[data-tab]")) b.classList.toggle("active", b.dataset.tab === key);
  document.body.classList.toggle("browse-active", key === "browse");

  // Chat manages its own internal scroll; other tabs let #view scroll.
  view.classList.toggle("view-chat", key === "vichar");
  view.scrollTop = 0;

  if (key === "browse") { renderBrowse(view, { goToChat: () => switchTab("vichar"), onModeChange: updateSubnav }); updateSubnav(currentMode()); }
  else if (key === "vichar") renderChatTab(view, { goToSettings: () => switchTab("settings") });
  else if (key === "settings") renderSettings(view);
}

function showLoader(msg) {
  document.body.innerHTML = "";
  const l = document.createElement("div");
  l.className = "loader";
  l.innerHTML = `<div class="ik">ੴ</div>
    <div class="t1">ਗੁਰਬਾਣੀ ਵਿਚਾਰ</div>
    <div class="t2">GurbaniVichar</div>
    <div class="spinner"></div>
    <div class="msg">${msg || "Loading Sri Guru Granth Sahib Ji…"}</div>`;
  document.body.appendChild(l);
  return (m) => { const el = l.querySelector(".msg"); if (el) el.textContent = m; };
}

async function boot() {
  const setMsg = showLoader();
  try {
    await loadData(setMsg);
  } catch (e) {
    setMsg("Couldn't load scripture data. Check your connection and reload.");
    console.error(e);
    return;
  }
  buildShell();
  switchTab("browse");
}

// Service worker (offline / PWA)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

boot();
