# Groovebox Architecture

> **Important for contributors & coding agents:**
> The WebAssembly DSP binary lives in `gb-wasm.js` (`const GB_WASM = "..."`, ~1.57 MB on a single line). **Never view, grep, or print `gb-wasm.js` in full**, and never inline large base64 blobs back into `index.html`. Always update `CACHE` in `sw.js` and `GB_VERSION` in `index.html` when cutting a release.

## Runtime Overview

1. **`index.html`** — Single-page app containing CSS, markup, state management, canvas displays, sequencers, preset browser, and AudioWorklet host logic.
2. **`gb-wasm.js`** — Loaded synchronously via `<script src="gb-wasm.js"></script>` right before the DSP bootstrap `<script>`. Defines `GB_WASM`, decoded by `gbWasmBytes()` in `index.html` and instantiated inside an `AudioWorklet` (with `ScriptProcessor` fallback in `gbFallback()`).
3. **`sw.js`** — Offline-first service worker. Uses network-first for navigation (`index.html`) so updates appear on first visit, and cache-first for precached assets (`gb-wasm.js`, icons, and `banks/`).

## `index.html` Section Map

Approximate line anchors (post-`GB_WASM` extraction):

| Section | ~Line | Description |
| --- | --- | --- |
| `<style>` | 10 | Base layout, dark hardware theme, `.gdraw-grid`, sheets, presets, knobs |
| Look Lab CSS | 951 | Extended labels, cut corners, recessed screens, corner brackets |
| Data & State | 1523 | Engines, tracks, default state, scales, curated presets (`PRE_CURATED`) |
| Helpers | 1764 | Math, formatting, DOM utilities |
| Glyphs | 1980 | 36×36 vector parameter glyphs and tile icons (`engTileIcon`, `fxTileIcon`) |
| Params / Mod / Auto | 2134 | Parameter getters/setters, modulation routing, automation |
| Knobs & Sliders | 2328 | Canvas knobs, vertical sliders, waveform/filter displays |
| Perform Page | 2762 | Perform XY pads, scene triggers, bus macros |
| Chrome & Device Pages | 2895 | Header, transport, track rail, engine source/FX/mod pages |
| Session & Bottom Tools | 3425 | Clip grid, mixer, PLAY / SEQ / AUTO dock, Chord mode |
| Sheets | 4005 | Engine selector, Source/Mode + Presets sheet, FX, Send To, Kits |
| Actions & Pointer | 4451 | Event handlers, preset save/load/rename/tags, drag interactions |
| Boot | 5241 | `applyTheme()`, `renderAll()`, `requestAnimationFrame(frame)` |
| WASM / AudioWorklet | 5507 | `<script src="gb-wasm.js"></script>`, `GB_VERSION`, Plaits + drums DSP bridge, `WT_EXTRA` AudioWorklet |
| Undo / Projects / Presets | 6200 | Undo/redo stack, `PF_PACK` project save/load, preset persistence |
| Samples, Radio, Stems & Sections | 7700 | `GB_BANK`, Sampler, Looper, Mangle, Live Radio Sampler, STFT Stem Splitter, Auto-BPM Bar-Locked Sections & Send to Scene |
| Breaks & Gen FX Sequencer | 13400 | Drum break slicing, Breakbeat Generator (`GEN`), 4-bar overlapping FX sequencer, manual `CLASSIC CHOP` |
| MIDI & Generative Seq | 9700 | Web MIDI mapping, Marbles, Cartesian, GEN // VOICE |
| Perform Macros & Menus | 10900 | Scenes/crossfader, `clipRecall`, 4 bus pads, GROOVE drum gen, in-app menus |
| Clock & Source Layout | 13900 | Sequencer tick timer, play/stop, source page layout |

## Persistence (`localStorage` Keys)

- `gb-presets` — User-saved presets (array of preset objects with `id`, `name`, `eng`, `tag`, `data`, etc.)
- `gb-pre-favs` — Array of favorited preset IDs (factory & user)
- `gb-pre-aud` — Non-destructive preset preview toggle state
- `gb-wt-favs` — Favorited wavetable indices (backed up in `PF_PACK`)
- `PF_PACK` / project storage — Full song state, clips (including per-clip `lpBars`), automation, kits, plus `gb-presets` & favs backup

## Release Checklist

1. Bump `GB_VERSION` in `index.html`.
2. Bump `CACHE` in `sw.js` (and ensure any new static assets are in `FILES`).
3. Update `KANBAN.md` and `CHANGELOG.md` (and `README.md` / `docs/ARCHITECTURE.md` when structure changes).
4. Run `node scripts/check.mjs` before committing and pushing.
