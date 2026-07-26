// Settings persisted to localStorage (browser analog of the iOS Keychain +
// UserDefaults). Includes a factory reset that wipes all local state.

const KEYS = {
  apiKey: "gv.apiKey",
  model: "gv.model",
  fontSize: "gv.fontSize",
  showTranslation: "gv.showTranslation",
  showTransliteration: "gv.showTransliteration",
};

export const MODELS = [
  { id: "claude-sonnet-5", label: "Claude Sonnet 5 (balanced)" },
  { id: "claude-opus-5", label: "Claude Opus 5 (deepest)" },
  { id: "claude-haiku-4-5", label: "Claude Haiku 4.5 (fastest)" },
];

export const FONT_SIZES = [
  { label: "Small", value: 18 },
  { label: "Medium", value: 22 },
  { label: "Large", value: 26 },
  { label: "Extra Large", value: 32 },
];

function getBool(key, dflt) {
  const v = localStorage.getItem(key);
  return v === null ? dflt : v === "true";
}

export const settings = {
  get apiKey() { return localStorage.getItem(KEYS.apiKey) || ""; },
  set apiKey(v) { v ? localStorage.setItem(KEYS.apiKey, v) : localStorage.removeItem(KEYS.apiKey); },

  get model() { return localStorage.getItem(KEYS.model) || "claude-sonnet-5"; },
  set model(v) { localStorage.setItem(KEYS.model, v); },

  get fontSize() { return parseInt(localStorage.getItem(KEYS.fontSize) || "22", 10); },
  set fontSize(v) { localStorage.setItem(KEYS.fontSize, String(v)); },

  get showTranslation() { return getBool(KEYS.showTranslation, true); },
  set showTranslation(v) { localStorage.setItem(KEYS.showTranslation, String(!!v)); },

  get showTransliteration() { return getBool(KEYS.showTransliteration, false); },
  set showTransliteration(v) { localStorage.setItem(KEYS.showTransliteration, String(!!v)); },

  hasApiKey() { return this.apiKey.trim().length > 0; },
};

// Wipe every local trace of the app so the next launch is a fresh install:
// localStorage, all Cache Storage entries, IndexedDB, and the service worker.
export async function factoryReset() {
  try { localStorage.clear(); } catch {}
  try { sessionStorage.clear(); } catch {}
  try {
    if (window.caches) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
    }
  } catch {}
  try {
    if (window.indexedDB && indexedDB.databases) {
      const dbs = await indexedDB.databases();
      await Promise.all((dbs || []).map((d) => d.name && indexedDB.deleteDatabase(d.name)));
    }
  } catch {}
  try {
    if (navigator.serviceWorker) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {}
}
