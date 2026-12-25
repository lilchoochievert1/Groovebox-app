# Groovebox Architecture

> **Important for contributors & coding agents:**
> The WebAssembly DSP binary lives in `gb-wasm.js` (`const GB_WASM = "..."`, ~1.57 MB on a single line). **Never view, grep, or print `gb-wasm.js` in full**, and never inline large base64 blobs back into `index.html`. Always update `CACHE` in `sw.js` and `GB_VERSION` in `index.html` when cutting a release.

## Runtime Overview

1. **`index.html`** — Single-page app containing markup, state management, canvas displays, sequencers, preset browser, Storage Manager (`SET // STORAGE`), and AudioWorklet host logic. All audio features share a single `AudioContext` via `gbAudioCtx()` (`GB.ac`).
2. **`styles.css`** — Externalized hardware-bezel stylesheet (dark/amber/paper/steel themes, `.gdraw-grid`, sheets, presets, knobs, Look Lab).
3. **`gb-wasm.js`** — Loaded synchronously via `<script src="gb-wasm.js"></script>` right before the DSP bootstrap `<script>`. Defines `GB_WASM`, decoded by `gbWasmBytes()` in `index.html` and instantiated inside an `AudioWorklet` (with `ScriptProcessor` fallback in `gbFallback()`).
4. **`gb-bank.js`** — Loaded synchronously via `<script src="gb-bank.js"></script>`. Defines `GB_BANK` (bundled sample & break bank metadata and attribution credits).
5. **`gb-sampling.js`** — Loaded synchronously via `<script src="gb-sampling.js"></script>`. Samples, `STORAGE_MGR`, Radio Sampler + Skip-Back, Stem Splitter v2, DSP Worker host bridge (`DSP_WORKER_START..END`), Beat/Key detect, WSOLA/Complex Stretch, Sound Browser, Breaks core.
6. **`gb-gen-perf.js`** — Loaded synchronously via `<script src="gb-gen-perf.js"></script>`. Web MIDI mapping, Marbles, Cartesian, `AWAKE`, `GEN // VOICE`, Perform Scenes & Bus Pads & KO-II Punch-In FX, `GROOVE` v2 + `GRIDS`, Cats.
7. **`gb-breaks-ui.js`** — Loaded synchronously via `<script src="gb-breaks-ui.js"></script>`. In-app menus (`gmenu`), Custom Drum Kits (`KITS`), Your Breaks, Breakbeat Generator & Classic `CHOP` UI + 4-bar overlapping FX sequencer.
8. **`gb-dsp-worker.js`** — Zero-build Web Worker for heavy offline DSP (Stem Splitter v2, `BEATS` WSOLA, `COMPLEX` Peak-Locked Phase Vocoder) with transferable `Float32Array` outputs, progress updates, job superseding, and automatic synchronous fallback.
9. **`sw.js`** — Offline-first two-cache service worker. Uses network-first for navigation (`index.html`), versioned `CACHE` (`gb-v251`) for app shell assets (`styles.css`, `gb-wasm.js`, `gb-bank.js`, `gb-sampling.js`, `gb-gen-perf.js`, `gb-breaks-ui.js`, `gb-dsp-worker.js`, icons), and stable `BANK_CACHE` (`gb-banks-v1`) for `banks/` so app updates never re-download bundled audio.

## `index.html` Section Map

Approximate line anchors (post-v251 zero-build modularization, ~8,425 lines):

| Section | ~Line | Description |
| --- | --- | --- |
| Data & State | 23 | Engines, tracks, default state, scales, curated presets (`PRE_CURATED`) |
| Helpers & Shared Audio | 275 | Math, formatting, DOM utilities, `gbAudioCtx()` shared AudioContext |
| Glyphs | 509 | 36×36 vector parameter glyphs and tile icons (`engTileIcon`, `fxTileIcon`) |
| Params / Mod / Auto | 663 | Parameter getters/setters, modulation routing, automation |
| Knobs & Sliders | 1022 | Canvas knobs, vertical sliders, waveform/filter displays |
| Perform Page | 1470 | Perform XY pads, KO-II Punch-In FX layouts (`2×6`, `4 XY`, `1×8`, `12P`), scenes |
| Chrome & Device Pages | 1612 | Header, transport, track rail, engine source/FX/mod pages |
| Session & Bottom Tools | 2241 | Clip grid, mixer, PLAY (`HEX`/keys/pads) / SEQ / AUTO dock, Chord mode |
| Sheets | 2858 | Engine selector, Source/Mode + Presets sheet, FX, Settings (`STORAGE`, etc.) |
| Actions & Pointer | 3348 | Event handlers, preset save/load/rename/tags, drag interactions |
| WASM / AudioWorklet | 4184 | `<script src="gb-wasm.js"></script>`, `GB_VERSION`, Plaits + drums DSP, `GBPFX`, `WT_EXTRA`, Bounce |
| Undo / Projects / Presets | 5356 | `projectShape`/`projectLoad`/`pjSafeLoad`, Undo/Redo (`HIST`), preset persistence |
| External Modules | 6959 | `gb-bank.js`, `gb-sampling.js`, `gb-gen-perf.js`, `gb-breaks-ui.js` |
| Sequencer Clock & Layout | 6965 | `ticker()`, play/stop, timer, late-note log, source page layout, SW registration |

## Persistence (`localStorage` & IndexedDB)

- **IndexedDB databases:**
  - `gb-projects` (`p`) — Saved projects, metadata, and version snapshots (`PF_PACK` JSON).
  - `gb-reels` (`reels`) — User captures (`rad-*`, `m-*`, `f-*`), cached STFT stems (`*::drums`, `*::bass`, `*::vocals`, `*::other`), and radio banks. Managed & safely pruned via `SET // STORAGE` (`stCollectUsedReels`).
  - `gb-kits` (`meta`, `pcm`) — Imported custom drum kits.
  - `gb-breaks` (`meta`, `aud`) — Imported custom breakbeat packs.
- **`localStorage` keys:**
  - `gb-auto` — Autosave working copy (sets `window.GB_AUTO_FULL = true` on quota error).
  - `gb-theme` — Theme, layout, haptics, and experiments preferences.
  - `gb-presets`, `gb-pre-favs`, `gb-pre-aud` — User presets, favorites, and auto-audition toggle.
  - `gb-wt-favs`, `gb-midi`, `gb-late` — Wavetable favorites, MIDI map, and diagnostics.

## Release Checklist

1. Bump `GB_VERSION` in `index.html`.
2. Bump `CACHE` in `sw.js` (and ensure any new static assets are in `FILES`).
3. Update `KANBAN.md` and `CHANGELOG.md` (and `README.md` / `docs/ARCHITECTURE.md` when structure changes).
4. Run `node scripts/check.mjs` before committing and pushing.
