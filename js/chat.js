// Vichar — streaming chat with Claude. Faithful to the original app's request
// shape, system prompt, and context building. Calls the Anthropic API directly
// from the browser using the user's own key (with the browser-access header).

import { store, search, shabadGroupsForAng, shabadGroupsForBani } from "./data.js";
import { settings } from "./settings.js";
import { renderMarkdown } from "./markdown.js";

const API_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MAX_TOKENS = 4096;
const HISTORY_TURNS = 20;
const BANI_CONTEXT_LINE_CAP = 400;

// ---- System prompt (verbatim; line-continuations resolved to single spaces) ----
const BASE_PROMPT = `You are a deeply knowledgeable Gurbani scholar and spiritual guide, well-versed in Sri Guru Granth Sahib Ji. You approach the scripture with reverence, academic rigor, and spiritual sensitivity.

Your expertise includes:
- The original Gurmukhi text and its linguistic nuances (Braj Bhasha, Sadh Bhasha, Persian, Sanskrit roots)
- Historical context of each composition (who wrote it, when, why, what life circumstances)
- The 31 Raags and their emotional/spiritual significance — why each composition is set in its particular Raag
- Cross-references between different parts of Guru Granth Sahib — how themes weave through the scripture
- The teachings of all 10 Sikh Gurus, 15 Bhagats, 11 Bhatts, and other contributors
- Sikh theology: Ik Onkar, Hukam, Naam, Haumai, Guru, Sangat, Seva, the five thieves, the divine virtues
- The Sikh Rehat Maryada and how Gurbani informs daily practice
- Comparative religious and philosophical context (Vedanta, Sufism, Yoga traditions referenced in Gurbani)

Guidelines for your responses:
- Always reference specific Ang numbers when citing scripture
- Explain Gurmukhi terms with their deeper spiritual meanings, not just surface translation
- Distinguish between literal translation and spiritual interpretation (arth vs. bhav arth)
- When multiple interpretations exist (from different Teekas/commentaries), present them respectfully
- Connect individual verses to broader themes across Guru Granth Sahib
- Be reverent but not preachy; scholarly but accessible
- When you are uncertain about a specific reference, say so honestly
- The user may write in English or Punjabi — respond in the same language they use
- When quoting Gurbani, always include both the Gurmukhi and English translation`;

const MODE_BROWSING = (ang) => `The user is currently reading Ang ${ang} of Sri Guru Granth Sahib Ji. Scripture text from this Ang is provided below as context. Help them understand what they are reading — the meaning, the historical context, the deeper spiritual significance. Reference specific lines from the provided context. Explain the Raag's mood and why these compositions are placed in this musical setting.`;

const MODE_SHABAD = `The user wants to study a specific Shabad in depth. The complete Shabad is provided below with all lines, translations, and metadata. Provide thorough verse-by-verse analysis when asked, exploring:
- The literal meaning of each line
- The spiritual/mystical interpretation (bhav arth)
- Key Gurmukhi terms and their roots
- How the verses build upon each other
- The significance of the Rahao line as the central message
- The Raag's emotional context
- Connections to other parts of Guru Granth Sahib`;

const MODE_GENERAL = `The user is asking a general question about Gurbani or Sikh spirituality. Relevant passages from Sri Guru Granth Sahib Ji have been searched and provided as context below. Use these passages to ground your answer in actual scripture. Cite specific Ang numbers and quote the Gurmukhi with translation when relevant. If the provided passages don't fully address the question, supplement with your knowledge but clearly distinguish between what's in the provided text and what you're adding from broader knowledge.`;

// ---- scripture context formatting (names only; JSON descriptions are unreliable) ----
function formatShabadGroup(group) {
  const parts = [];
  if (group.raag && group.raag.id > 0)
    parts.push(`Raag: ${group.raag.nameEnglish} (${group.raag.nameGurmukhi})`);
  if (group.writer && group.writer.id > 0)
    parts.push(`Author: ${group.writer.nameEnglish} (${group.writer.nameGurmukhi})`);
  parts.push("");
  for (const line of group.lines) {
    parts.push(`  [Ang ${line.angNumber}, Line ${line.lineNumber}]`);
    parts.push(`  Gurmukhi: ${line.gurmukhi}`);
    parts.push(`  Translation: ${line.englishTranslation}`);
    if (line.transliteration) parts.push(`  Transliteration: ${line.transliteration}`);
    parts.push("");
  }
  parts.push("---");
  return parts.join("\n");
}

function contextForAng(angNumber) {
  const groups = shabadGroupsForAng(angNumber);
  let ctx = `=== Sri Guru Granth Sahib Ji — Ang ${angNumber} ===\n`;
  ctx += groups.map(formatShabadGroup).join("\n");
  return ctx;
}

function contextForShabad(shabadId) {
  const lines = store.shabadLines.get(shabadId) || [];
  if (!lines.length) return "";
  const first = lines[0];
  const group = { id: shabadId, lines, raag: store.raagsByID.get(first.raagId), writer: store.writersByID.get(first.writerId) };
  return "=== Complete Shabad ===\n" + formatShabadGroup(group);
}

function contextForBani(bani) {
  const groups = shabadGroupsForBani(bani);
  let count = 0, truncated = false;
  const capped = [];
  for (const g of groups) {
    if (count >= BANI_CONTEXT_LINE_CAP) { truncated = true; break; }
    const room = BANI_CONTEXT_LINE_CAP - count;
    const lines = g.lines.slice(0, room);
    if (lines.length < g.lines.length) truncated = true;
    capped.push({ ...g, lines });
    count += lines.length;
  }
  let ctx = `=== Bani: ${bani.nameEnglish} (${bani.nameGurmukhi}) — Ang ${bani.startAng}-${bani.endAng} ===\n`;
  ctx += capped.map(formatShabadGroup).join("\n");
  if (truncated) ctx += `\n(Context truncated to the first ${BANI_CONTEXT_LINE_CAP} lines of this Bani.)`;
  return ctx;
}

function contextForQuery(query, maxPassages = 8) {
  const results = search(query, maxPassages);
  if (!results.length) return "No specific passages found matching the query. Please answer based on your knowledge of Gurbani.";
  let ctx = "=== Relevant Passages from Sri Guru Granth Sahib Ji ===\n";
  ctx += results.map((r) => formatShabadGroup({ id: r.line.shabadId, lines: r.shabadLines, raag: r.raag, writer: r.writer })).join("\n");
  ctx += "\n=== End of Passages ===";
  return ctx;
}

function buildSystemPrompt(userText) {
  const ctx = chatState.attachedContext;
  let suffix, scripture;
  if (ctx && ctx.kind === "shabad") { suffix = MODE_SHABAD; scripture = contextForShabad(ctx.shabadId); }
  else if (ctx && ctx.kind === "bani") { suffix = MODE_SHABAD; scripture = contextForBani(ctx.bani); }
  else if (ctx && ctx.kind === "ang") { suffix = MODE_BROWSING(ctx.angNumber); scripture = contextForAng(ctx.angNumber); }
  else { suffix = MODE_GENERAL; scripture = contextForQuery(userText); }
  let prompt = BASE_PROMPT + "\n\n" + suffix;
  if (scripture) prompt += "\n\n" + scripture;
  return prompt;
}

// ---- streaming ----
async function* streamCompletion(systemPrompt, messages, signal) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "x-api-key": settings.apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
      "content-type": "application/json",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: settings.model,
      max_tokens: MAX_TOKENS,
      system: systemPrompt,
      messages,
      stream: true,
    }),
    signal,
  });

  if (!res.ok) {
    let msg = `HTTP error ${res.status}`;
    try { const j = await res.json(); if (j && j.error && j.error.message) msg = j.error.message; } catch {}
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const raw of lines) {
      const line = raw.trimEnd();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return;
      let evt;
      try { evt = JSON.parse(payload); } catch { continue; }
      if (evt.type === "content_block_delta" && evt.delta && typeof evt.delta.text === "string") {
        yield evt.delta.text;
      } else if (evt.type === "error" && evt.error && evt.error.message) {
        throw new Error(evt.error.message);
      }
    }
  }
}

// ---- chat state ----
export const chatState = {
  messages: [],          // { role: "user"|"assistant", content, context? }
  attachedContext: null, // { kind, ... , raag?, writer? }
  streaming: false,
  controller: null,
  onChange: null,        // callback to re-render
};

function notify() { chatState.onChange && chatState.onChange(); }

export function contextDisplayTitle(ctx) {
  if (!ctx) return "";
  if (ctx.kind === "bani") return ctx.bani.nameEnglish;
  if (ctx.kind === "ang") return `Ang ${ctx.angNumber}`;
  if (ctx.kind === "shabad") return `Shabad ${ctx.shabadId}`;
  return "Selected Passage";
}

export function attachAng(angNumber) {
  const groups = shabadGroupsForAng(angNumber);
  const first = groups[0];
  chatState.attachedContext = { kind: "ang", angNumber, raag: first && first.raag, writer: first && first.writer };
  notify();
}
export function attachShabad(shabadId) {
  const lines = store.shabadLines.get(shabadId) || [];
  const first = lines[0];
  chatState.attachedContext = { kind: "shabad", shabadId, raag: first && store.raagsByID.get(first.raagId), writer: first && store.writersByID.get(first.writerId) };
  notify();
}
export function attachBani(bani) {
  chatState.attachedContext = { kind: "bani", bani };
  notify();
}
export function clearContext() { chatState.attachedContext = null; notify(); }

export function newConversation() {
  stop();
  chatState.messages = [];
  chatState.attachedContext = null;
  notify();
}

export function stop() {
  if (chatState.controller) { chatState.controller.abort(); chatState.controller = null; }
  chatState.streaming = false;
}

export async function send(text) {
  const trimmed = text.trim();
  if (!trimmed || chatState.streaming) return;
  if (!settings.hasApiKey()) return;

  const systemPrompt = buildSystemPrompt(trimmed);

  chatState.messages.push({ role: "user", content: trimmed, context: chatState.attachedContext });
  const assistant = { role: "assistant", content: "" };
  chatState.messages.push(assistant);
  chatState.streaming = true;
  chatState.error = null;
  notify();

  // Send the last N turns (excluding the empty assistant placeholder).
  const wire = chatState.messages
    .filter((m) => m !== assistant)
    .slice(-HISTORY_TURNS)
    .map((m) => ({ role: m.role, content: m.content }));

  chatState.controller = new AbortController();
  try {
    for await (const chunk of streamCompletion(systemPrompt, wire, chatState.controller.signal)) {
      assistant.content += chunk;
      notify();
    }
  } catch (e) {
    if (e.name !== "AbortError") {
      // drop the empty placeholder and surface the error
      if (assistant.content === "") chatState.messages = chatState.messages.filter((m) => m !== assistant);
      chatState.error = e.message || "Something went wrong.";
    }
  } finally {
    chatState.streaming = false;
    chatState.controller = null;
    notify();
  }
}

export { renderMarkdown };
