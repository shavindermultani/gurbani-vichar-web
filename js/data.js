// Data store: loads GuruGranthSahib.json, builds lookups + inverted indexes,
// and provides shabad grouping + search. Mirrors the Swift GurbaniDataStore.

export const store = {
  loaded: false,
  angsByNumber: new Map(),   // int -> ang { id, lines }
  linesByID: new Map(),      // string -> line
  shabadLines: new Map(),    // shabadId -> [line]
  raagsByID: new Map(),      // int -> raag
  writersByID: new Map(),    // int -> writer
  sortedRaags: [],           // by startAng
  sortedWriters: [],         // by id
  englishIndex: new Map(),   // token -> Set(lineId)
  gurmukhiIndex: new Map(),
};

// Tokenizer identical to the Swift InvertedIndex: lowercase, split on anything
// outside [alphanumeric] ∪ [Gurmukhi block U+0A01–U+0A75], drop tokens of len<=1.
const TOKEN_RE = /[^0-9a-zਁ-ੵ]+/;
function tokenize(text) {
  const out = [];
  for (const t of text.toLowerCase().split(TOKEN_RE)) {
    if (t.length > 1) out.push(t);
  }
  return out;
}

function indexAdd(index, token, id) {
  let set = index.get(token);
  if (!set) { set = new Set(); index.set(token, set); }
  set.add(id);
}

export async function loadData(onProgress) {
  if (store.loaded) return store;
  onProgress && onProgress("Downloading scripture…");
  const res = await fetch("data/GuruGranthSahib.json");
  if (!res.ok) throw new Error("Failed to load scripture data (" + res.status + ")");
  const data = await res.json();

  onProgress && onProgress("Indexing…");
  for (const r of data.raags) store.raagsByID.set(r.id, r);
  for (const w of data.writers) store.writersByID.set(w.id, w);
  store.sortedRaags = [...data.raags].sort((a, b) => a.startAng - b.startAng);
  store.sortedWriters = [...data.writers].sort((a, b) => a.id - b.id);

  for (const ang of data.angs) {
    store.angsByNumber.set(ang.id, ang);
    for (const line of ang.lines) {
      store.linesByID.set(line.id, line);
      let arr = store.shabadLines.get(line.shabadId);
      if (!arr) { arr = []; store.shabadLines.set(line.shabadId, arr); }
      arr.push(line);
      // build indexes
      for (const tok of tokenize(line.englishTranslation)) indexAdd(store.englishIndex, tok, line.id);
      for (const tok of tokenize(line.gurmukhi)) indexAdd(store.gurmukhiIndex, tok, line.id);
    }
  }
  store.loaded = true;
  return store;
}

export function raag(id) { return store.raagsByID.get(id) || null; }
export function writer(id) { return store.writersByID.get(id) || null; }

// Group an Ang's lines into consecutive-run shabad groups (Swift shabadGroups(forAng:)).
export function shabadGroupsForAng(angNumber) {
  const ang = store.angsByNumber.get(angNumber);
  if (!ang) return [];
  const groups = [];
  let cur = null;
  for (const line of ang.lines) {
    if (!cur || cur.id !== line.shabadId) {
      cur = { id: line.shabadId, lines: [], raag: raag(line.raagId), writer: writer(line.writerId) };
      groups.push(cur);
    }
    cur.lines.push(line);
  }
  return groups;
}

// Bani -> ordered shabad groups across its Ang range, merging groups that share
// a shabadId across Ang boundaries, sliced first..last shabadId inclusive.
export function shabadGroupsForBani(bani) {
  const merged = [];
  for (let a = bani.startAng; a <= bani.endAng; a++) {
    for (const g of shabadGroupsForAng(a)) {
      const prev = merged[merged.length - 1];
      if (prev && prev.id === g.id) prev.lines.push(...g.lines);
      else merged.push({ id: g.id, lines: [...g.lines], raag: g.raag, writer: g.writer });
    }
  }
  let started = false;
  const out = [];
  for (const g of merged) {
    if (!started && g.id === bani.firstShabadId) started = true;
    if (started) out.push(g);
    if (started && g.id === bani.lastShabadId) break;
  }
  return out;
}

function indexSearch(index, query) {
  const tokens = tokenize(query);
  if (!tokens.length) return new Set();
  let acc = index.get(tokens[0]);
  if (!acc) return new Set();
  acc = new Set(acc);
  for (let i = 1; i < tokens.length; i++) {
    const next = index.get(tokens[i]);
    if (!next) return new Set();
    for (const id of acc) if (!next.has(id)) acc.delete(id);
    if (!acc.size) break;
  }
  return acc;
}

function relevance(text, query) {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (t.includes(q)) return 1.0;
  const qWords = new Set(q.split(/\s+/).filter(Boolean));
  const tWords = new Set(t.split(/\s+/).filter(Boolean));
  let inter = 0;
  for (const w of qWords) if (tWords.has(w)) inter++;
  return inter / Math.max(qWords.size, 1);
}

// Search: English index then Gurmukhi, dedupe by shabadId (English wins),
// score, sort desc, cap. Mirrors GurbaniDataStore.search.
export function search(query, limit = 50) {
  const q = query.trim();
  if (!q) return [];
  const results = [];
  const seenShabads = new Set();

  const collect = (ids, matchType) => {
    for (const id of ids) {
      const line = store.linesByID.get(id);
      if (!line || seenShabads.has(line.shabadId)) continue;
      seenShabads.add(line.shabadId);
      const text = matchType === "english" ? line.englishTranslation : line.gurmukhi;
      results.push({
        id,
        line,
        shabadLines: store.shabadLines.get(line.shabadId) || [line],
        raag: raag(line.raagId),
        writer: writer(line.writerId),
        matchType,
        relevanceScore: relevance(text, q),
      });
    }
  };
  collect(indexSearch(store.englishIndex, q), "english");
  collect(indexSearch(store.gurmukhiIndex, q), "gurmukhi");

  results.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return results.slice(0, limit);
}
