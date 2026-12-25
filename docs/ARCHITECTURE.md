# Groovebox Architecture

> **Important for contributors & coding agents:**
> The WebAssembly DSP binary lives in `gb-wasm.js` (`const GB_WASM = "..."`, ~1.57 MB on a single line). **Never view, grep, or print `gb-wasm.js` in full**, and never inline large base64 blobs back into `index.html`. Always update `CACHE` in `sw.js` and `GB_VERSION` in `index.html` when cutting a release.

## Runtime Overview

1. **`index.html`** — Single-page app containing markup, state management, canvas displays, sequencers, preset browser, Storage Manager (`SET // STORAGE`), and AudioWorklet host logic. All audio features share a single `AudioContext` via `gbAudioCtx()` (`GB.ac`).
2. **`styles.css`** — Externalized hardware-bezel stylesheet (dark/amber/paper/steel themes, `.gdraw-grid`, sheets, presets, knobs, Look Lab).
3. **`gb-wasm.js`** — Loaded synchronously via `<script src="gb-wasm.js"></script>` right before the DSP bootstrap `<script>`. Defines `GB_WASM`, decoded by `gbWasmBytes()` in `index.html` and instantiated inside an `AudioWorklet` (with `ScriptProcessor` fallback in `gbFallback()`).
4. **`gb-bank.js`** — Loaded synchronously via `<script src="gb-bank.js"></script>`. Defines `GB_BANK` (bundled sample & break bank metadata and attribution credits).
5. **`gb-dsp-worker.js`** — Zero-build Web Worker for heavy offline DSP (Stem Splitter v2, `BEATS` WSOLA, `COMPLEX` Peak-Locked Phase Vocoder) with transferable `Float32Array` outputs, progress updates, job superseding, and automatic synchronous fallback in `index.html` (`DSP_WORKER_START`..`DSP_WORKER_END`).
6. **`sw.js`** — Offline-first two-cache service worker. Uses network-first for navigation (`index.html`), versioned `CACHE` (`gb-v250`) for app shell assets (`styles.css`, `gb-wasm.js`, `gb-bank.js`, `gb-dsp-worker.js`, icons), and stable `BANK_CACHE` (`gb-banks-v1`) for `banks/` so app updates never re-download bundled audio.

## `index.html` Section Map

Approximate line anchors (post-`styles.css` & `gb-bank.js` extraction):

| Section | ~Line | Description |
| --- | --- | --- |
| Data & State | 25 | Engines, tracks, default state, scales, curated presets (`PRE_CURATED`) |
| Helpers & Shared Audio | 270 | Math, formatting, DOM utilities, `gbAudioCtx()` shared AudioContext |
| Glyphs | 495 | 36×36 vector parameter glyphs and tile icons (`engTileIcon`, `fxTileIcon`) |
| Params / Mod / Auto | 650 | Parameter getters/setters, modulation routing, automation |
| Knobs & Sliders | 845 | Canvas knobs, vertical sliders, waveform/filter displays |
| Perform Page | 1275 | Perform XY pads, KO-II Punch-In FX layouts (`2×6`, `4 XY`, `1×8`, `12P`), scenes |
| Chrome & Device Pages | 1410 | Header, transport, track rail, engine source/FX/mod pages |
| Session & Bottom Tools | 1940 | Clip grid, mixer, PLAY (`HEX`/keys/pads) / SEQ / AUTO dock, Chord mode |
| Sheets | 2520 | Engine selector, Source/Mode + Presets sheet, FX, Settings (`STORAGE`, etc.) |
| Actions & Pointer | 2970 | Event handlers, preset save/load/rename/tags, drag interactions |
| WASM / AudioWorklet | 3950 | `<script src="gb-wasm.js"></script>`, `GB_VERSION`, Plaits + drums DSP, `GBPFX`, `WT_EXTRA` |
| Undo / Projects / Presets | 5030 | `projectShape`/`projectLoad`/`pjSafeLoad`, Undo/Redo (`HIST`), preset persistence |
| Samples, Radio, Stems & Storage | 6635 | `<script src="gb-bank.js"></script>`, `STORAGE_MGR`, Radio Sampler, STFT Stems, WSOLA Warp |
| MIDI & Generative Seq | 8360 | Web MIDI mapping, Marbles, Cartesian, GEN // VOICE |
| Perform Macros & Menus | 9560 | Scenes/crossfader, `clipRecall`, 4 bus pads, GROOVE drum gen, in-app menus |
| Breaks & Gen FX Sequencer | 12100 | Drum break slicing, Breakbeat Generator (`GEN`), 4-bar overlapping FX sequencer |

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
