// Small DOM helpers + inline SVG icons + shared scripture rendering.
import { settings } from "./settings.js";

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

// Create an element: h("div", {class:"x", onclick:fn, ...attrs}, children)
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k in el && k !== "list") { try { el[k] = v; } catch { el.setAttribute(k, v); } }
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
  return el;
}

const ICONS = {
  book: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 0-3 3z"/><path d="M18 4h2v16"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  pages: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 5v14M8 9h1M8 13h1M15 9h1M15 13h1"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  bookClosed: '<rect x="6" y="3" width="13" height="18" rx="2"/><path d="M6 7h13"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  chevronLeft: '<path d="M15 5l-7 7 7 7"/>',
  chevronRight: '<path d="M9 5l7 7-7 7"/>',
  send: '<circle cx="12" cy="12" r="10"/><path d="M12 16V8M8 12l4-4 4 4"/>',
  close: '<circle cx="12" cy="12" r="10"/><path d="M9 9l6 6M15 9l-6 6"/>',
  stop: '<circle cx="12" cy="12" r="10"/><rect x="9" y="9" width="6" height="6"/>',
  plus: '<circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v4M15 12v3"/>',
  wreath: '<path d="M12 3v10M9 6c-3 1-4 5-3 8M15 6c3 1 4 5 3 8"/><circle cx="12" cy="16" r="2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
};
export function icon(name, cls = "") {
  const p = ICONS[name] || "";
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// A single scripture line (Gurmukhi + optional translation + transliteration),
// styled per the user's font-size / toggle settings.
export function lineHTML(line) {
  const fs = settings.fontSize;
  let s = `<div class="line">`;
  s += `<div class="gurmukhi" style="font-size:${fs}px">${esc(line.gurmukhi)}</div>`;
  if (settings.showTranslation)
    s += `<div class="translation" style="font-size:${Math.round(fs * 0.7)}px">${esc(line.englishTranslation)}</div>`;
  if (settings.showTransliteration && line.transliteration)
    s += `<div class="translit" style="font-size:${Math.round(fs * 0.6)}px">${esc(line.transliteration)}</div>`;
  s += `</div>`;
  return s;
}

// A shabad card with metadata header + lines + a "Vichar" (discuss) button.
export function shabadCardHTML(group) {
  const meta = [];
  if (group.raag && group.raag.id > 0) meta.push(`<span class="meta raag">${icon("music")}${esc(group.raag.nameEnglish)}</span>`);
  if (group.writer && group.writer.id > 0) meta.push(`<span class="meta writer">${icon("person")}${esc(group.writer.nameEnglish)}</span>`);
  return `<div class="card shabad">
    <div class="shabad-head">
      <div class="metas">${meta.join("")}</div>
      <button class="btn discuss" data-discuss-shabad="${esc(group.id)}">${icon("message")}Vichar</button>
    </div>
    <div class="lines">${group.lines.map(lineHTML).join("")}</div>
  </div>`;
}
