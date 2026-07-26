# ੴ Gurbani Vichar (Web)

A responsive web app for contemplative study of **Sri Guru Granth Sahib Ji** — browse all 1430 Angs, search Gurbani in Gurmukhi and English, and discuss it with an AI scholar powered by Claude. A browser port of the iOS **GurbaniVichar** app, built to run on phone and desktop and installable as a PWA.

**Live:** https://shavindermultani.github.io/gurbani-vichar-web/

## Features

- **Browse** — by **Ang** (1–1430 with a pager), by **Raag**, by **Bani** (13 curated banis with a full reader), and by **Author**.
- **Search** — keyword search across Gurmukhi and English, using the same dual inverted index + AND-matching as the original app.
- **Vichar (AI chat)** — streaming conversation with Claude as a Gurbani scholar. Context is auto-attached from the Ang / Shabad / Bani you're viewing, or found by searching scripture for general questions.
- **Settings** — bring-your-own Claude API key, model selector (Sonnet 5 / Opus 5 / Haiku), Gurmukhi font size, translation & transliteration toggles, and a **Reset to Factory Settings** button that wipes all local data.
- **PWA** — installable, works offline after first load (service worker caches the app shell and scripture data).

## How the AI chat works

The app is fully static — there is no backend. The **Vichar** feature calls the Anthropic API **directly from your browser** using your own API key (with the `anthropic-dangerous-direct-browser-access` header), exactly the same "bring your own key" model as the iOS app. Your key is stored only in this browser's `localStorage` and is sent only to Anthropic to authenticate.

Enter your key under **Settings → Claude API Key** (get one at [console.anthropic.com](https://console.anthropic.com/)).

## Architecture

Zero-dependency vanilla JavaScript (ES modules), no build step:

```
index.html          # shell
css/styles.css      # navy + saffron theme on warm cream
data/GuruGranthSahib.json   # full scripture (~35 MB, 1430 Angs / 60,555 lines)
js/
  app.js            # shell: loading, tabs, service worker
  data.js           # load JSON, build inverted indexes, shabad grouping, search
  banis.js          # the 13 curated Banis
  chat.js           # Vichar: system prompt, context building, Claude streaming
  markdown.js       # assistant markdown renderer
  browse.js         # Browse tab (Ang / Raag / Bani / Author / Search)
  chatui.js         # Vichar tab UI
  settingsui.js     # Settings tab UI
  settings.js       # settings persistence + factory reset
  ui.js             # DOM/SVG helpers + scripture rendering
sw.js               # service worker (precache shell, cache-first data)
manifest.json       # PWA manifest
```

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. (Camera/network is not needed; the AI chat requires your own API key.)

## Notes on the data

The scripture JSON's per-raag and per-author *description* fields are misaligned in the source data, so this app intentionally shows raag/author **names and Ang ranges only** and omits those unreliable bios. Bani descriptions come from the app's own curated list and are shown in full.

## Credits

- Scripture text: GurbaniNow data (Gurmukhi, English & Punjabi translation, transliteration).
- AI: [Claude by Anthropic](https://www.anthropic.com/).

This project is provided for educational and spiritual purposes. The Gurbani text is the sacred scripture of the Sikh faith and belongs to all of humanity.
