// Settings tab: API key, model, display options, factory reset, about.
import { settings, MODELS, FONT_SIZES, factoryReset } from "./settings.js";
import { esc, icon } from "./ui.js";

let container = null;

export function renderSettings(mount) {
  container = mount;
  draw();
}

function draw() {
  const page = document.createElement("div");
  page.className = "page";
  page.appendChild(apiKeySection());
  page.appendChild(modelSection());
  page.appendChild(displaySection());
  page.appendChild(dataSection());
  page.appendChild(aboutSection());
  container.innerHTML = "";
  container.appendChild(page);
}

function section(title, cardEl, foot) {
  const s = document.createElement("div");
  s.className = "section";
  s.innerHTML = `<h2>${esc(title)}</h2>`;
  s.appendChild(cardEl);
  if (foot) { const f = document.createElement("div"); f.className = "foot"; f.textContent = foot; s.appendChild(f); }
  return s;
}
function card(inner) { const c = document.createElement("div"); c.className = "card"; c.appendChild(inner); return c; }
function row() { const r = document.createElement("div"); r.className = "setrow"; return r; }

function apiKeySection() {
  const c = document.createElement("div");
  if (settings.hasApiKey()) {
    const r = row();
    r.innerHTML = `<span class="ok">${icon("key")}</span><div class="label">API Key Saved</div>`;
    const rm = document.createElement("button");
    rm.className = "link-danger"; rm.textContent = "Remove";
    rm.onclick = () => { settings.apiKey = ""; draw(); };
    r.appendChild(rm);
    c.appendChild(r);
  } else {
    const r = row();
    const input = document.createElement("input");
    input.type = "password"; input.placeholder = "sk-ant-..."; input.autocomplete = "off"; input.spellcheck = false;
    input.style.flex = "1";
    r.innerHTML = `<span style="color:var(--gold)">${icon("key")}</span>`;
    r.appendChild(input);
    const save = document.createElement("button");
    save.className = "btn filled"; save.textContent = "Save";
    save.onclick = () => { const v = input.value.trim(); if (v) { settings.apiKey = v; draw(); } };
    r.appendChild(save);
    c.appendChild(r);
    const link = row();
    link.innerHTML = `<a href="https://console.anthropic.com/" target="_blank" rel="noopener">Get an API key →</a>`;
    c.appendChild(link);
  }
  return section("Claude API Key", card(c),
    "Your API key is stored only in this browser (localStorage) and is sent directly to Anthropic to authenticate — it never touches any other server.");
}

function modelSection() {
  const r = row();
  r.innerHTML = `<div class="label">AI Model</div>`;
  const sel = document.createElement("select");
  for (const m of MODELS) { const o = document.createElement("option"); o.value = m.id; o.textContent = m.label; if (m.id === settings.model) o.selected = true; sel.appendChild(o); }
  sel.onchange = () => { settings.model = sel.value; };
  r.appendChild(sel);
  return section("AI Model", card(r), "Billed to your own API key. Sonnet 5 is a good balance of quality, speed, and cost.");
}

function displaySection() {
  const c = document.createElement("div");

  const fr = row();
  fr.innerHTML = `<div class="label">Gurmukhi Font Size</div>`;
  const sel = document.createElement("select");
  for (const f of FONT_SIZES) { const o = document.createElement("option"); o.value = f.value; o.textContent = f.label; if (f.value === settings.fontSize) o.selected = true; sel.appendChild(o); }
  sel.onchange = () => { settings.fontSize = parseInt(sel.value, 10); };
  fr.appendChild(sel);
  c.appendChild(fr);

  c.appendChild(toggleRow("Show English Translation", settings.showTranslation, (v) => settings.showTranslation = v));
  c.appendChild(toggleRow("Show Transliteration", settings.showTransliteration, (v) => settings.showTransliteration = v));

  return section("Display", card(c), "Changes apply the next time you open a Browse view.");
}

function toggleRow(label, checked, onChange) {
  const r = row();
  r.innerHTML = `<div class="label">${esc(label)}</div>`;
  const sw = document.createElement("label");
  sw.className = "switch";
  const input = document.createElement("input");
  input.type = "checkbox"; input.checked = checked;
  input.onchange = () => onChange(input.checked);
  const track = document.createElement("span"); track.className = "track";
  sw.appendChild(input); sw.appendChild(track);
  r.appendChild(sw);
  return r;
}

function dataSection() {
  const r = row();
  r.innerHTML = `<div><div class="label" style="color:#c0392b">Reset to Factory Settings</div><div class="sub">Clears the API key, all settings, cached scripture, and offline data.</div></div>`;
  const btn = document.createElement("button");
  btn.className = "link-danger"; btn.innerHTML = `${icon("trash")} Reset`;
  btn.onclick = async () => {
    if (!confirm("Reset the app to a fresh install?\n\nThis clears your saved API key, all settings, and cached scripture data. The next launch will download and set up everything again.")) return;
    btn.disabled = true; btn.textContent = "Resetting…";
    await factoryReset();
    location.reload();
  };
  r.appendChild(btn);
  return section("Data & Storage", card(r));
}

function aboutSection() {
  const c = document.createElement("div");
  c.style.padding = "16px";
  c.innerHTML = `<div style="font-weight:650;color:var(--primary)">GurbaniVichar</div>
    <div style="font-size:13px;color:var(--secondary);margin-top:4px;line-height:1.45">A contemplative study companion for Sri Guru Granth Sahib Ji, powered by Claude AI.</div>
    <div style="font-size:12px;color:var(--tertiary);margin-top:10px">Scripture: GurbaniNow data · AI: Anthropic Claude</div>`;
  return section("About", card(c));
}
