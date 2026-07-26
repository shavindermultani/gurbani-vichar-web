// Vichar tab UI. Full re-render on state change; during streaming the growing
// assistant text renders as plain (pre-wrap) with a cursor for speed, then as
// Markdown once complete.
import { chatState, send, stop, newConversation, clearContext, contextDisplayTitle, renderMarkdown } from "./chat.js";
import { settings } from "./settings.js";
import { esc, icon } from "./ui.js";

const SUGGESTED = [
  "What is the message of Japji Sahib?",
  "Explain the concept of Hukam",
  "What does Guru Granth Sahib say about equality?",
];

let container = null;
let goToSettings = () => {};

export function renderChatTab(mount, opts) {
  container = mount;
  goToSettings = opts.goToSettings;
  chatState.onChange = draw;
  draw();
}

function nearBottom(el) { return el.scrollHeight - el.scrollTop - el.clientHeight < 120; }

function draw() {
  if (!container) return;
  const page = document.createElement("div");
  page.className = "page chatpage";

  if (!settings.hasApiKey()) {
    page.appendChild(apiKeyRequiredView());
    replace(page);
    return;
  }

  // Context badge
  if (chatState.attachedContext) page.appendChild(contextBadge());

  // Body
  const body = document.createElement("div");
  body.className = "chat-body";
  if (chatState.messages.length === 0) {
    body.appendChild(emptyView());
  } else {
    for (const m of chatState.messages) body.appendChild(bubble(m));
    if (chatState.error) body.appendChild(el("div", "chat-error", esc(chatState.error)));
  }
  page.appendChild(body);

  // Input
  page.appendChild(inputBar());

  const wasNear = container.firstChild ? nearBottom(container.querySelector(".chat-body") || container) : true;
  replace(page);
  const nb = container.querySelector(".chat-body");
  if (nb && (wasNear || chatState.streaming)) nb.scrollTop = nb.scrollHeight;
}

function replace(node) { container.innerHTML = ""; container.appendChild(node); }
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

function apiKeyRequiredView() {
  const v = el("div", "empty-state");
  v.innerHTML = `<div class="big" style="color:var(--gold)">${icon("key")}</div>
    <h3>Claude API Key Required</h3>
    <p>To use Vichar, please enter your Claude API key in Settings.</p>`;
  const btn = el("button", "btn filled");
  btn.style.marginTop = "16px"; btn.textContent = "Open Settings";
  btn.onclick = () => goToSettings();
  v.appendChild(btn);
  return v;
}

function emptyView() {
  const v = el("div", "empty-state");
  v.innerHTML = `<div class="big" style="color:var(--gold)">${icon("wreath")}</div>
    <div class="ik" style="font-size:40px;color:var(--primary)">ੴ</div>
    <h3>Begin Your Vichar</h3>
    <p>Ask about any aspect of Sri Guru Granth Sahib Ji.<br/>Browse an Ang first, or ask a general question.</p>`;
  const chips = el("div", "suggested");
  chips.style.marginTop = "16px";
  for (const q of SUGGESTED) {
    const c = el("button", "chip"); c.textContent = q;
    c.onclick = () => { const ta = container.querySelector(".chat-input textarea"); if (ta) { ta.value = q; ta.focus(); autoGrow(ta); syncSend(); } };
    chips.appendChild(c);
  }
  v.appendChild(chips);
  return v;
}

function contextBadge() {
  const ctx = chatState.attachedContext;
  const sub = [ctx.raag && ctx.raag.id > 0 ? ctx.raag.nameEnglish : null, ctx.writer && ctx.writer.id > 0 ? ctx.writer.nameEnglish : null].filter(Boolean).join(" · ");
  const b = el("div", "context-badge");
  b.innerHTML = `${icon("book")}<div><div class="title">${esc(contextDisplayTitle(ctx))}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>
    <button class="rm" title="Remove">${icon("close")}</button>`;
  b.querySelector(".rm").onclick = () => clearContext();
  return b;
}

function bubble(m) {
  const isUser = m.role === "user";
  const row = el("div", "bubble-row " + (isUser ? "user" : "assistant"));
  const bub = el("div", "bubble " + (isUser ? "user" : "assistant"));
  const isStreamingLast = chatState.streaming && !isUser && m === chatState.messages[chatState.messages.length - 1];

  let inner = "";
  if (m.context) inner += `<div class="ctx-chip">${icon("book")}${esc(contextDisplayTitle(m.context))}</div>`;
  if (isUser) {
    inner += `<div class="content" style="white-space:pre-wrap">${esc(m.content)}</div>`;
  } else if (isStreamingLast) {
    inner += `<div class="content" style="white-space:pre-wrap">${esc(m.content)}<span class="cursor"></span></div>`;
  } else {
    inner += `<div class="content">${renderMarkdown(m.content)}</div>`;
  }
  bub.innerHTML = inner;
  row.appendChild(bub);
  return row;
}

function inputBar() {
  const wrap = el("div", "chat-input");
  const ta = document.createElement("textarea");
  ta.rows = 1; ta.placeholder = "Ask about Gurbani..."; ta.enterKeyHint = "send";
  ta.addEventListener("input", () => { autoGrow(ta); syncSend(); });
  ta.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); doSend(); }
  });
  const btn = document.createElement("button");
  btn.className = "sendbtn";
  if (chatState.streaming) { btn.innerHTML = icon("stop"); btn.onclick = () => stop(); btn.disabled = false; }
  else { btn.innerHTML = icon("send"); btn.onclick = doSend; btn.disabled = true; }
  wrap.appendChild(ta);
  wrap.appendChild(btn);
  return wrap;

  function doSend() {
    const text = ta.value.trim();
    if (!text || chatState.streaming) return;
    ta.value = ""; autoGrow(ta);
    send(text);
  }
}

function autoGrow(ta) { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; }
function syncSend() {
  const ta = container.querySelector(".chat-input textarea");
  const btn = container.querySelector(".chat-input .sendbtn");
  if (ta && btn && !chatState.streaming) btn.disabled = ta.value.trim().length === 0;
}
