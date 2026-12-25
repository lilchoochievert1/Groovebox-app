# Groovebox

A hardware-inspired, offline-capable Web Audio PWA groovebox running Mutable Instruments Plaits, drum synthesis, sampling, granular mangling, break slicing, generative sequencing, and performance macros directly in the browser via WebAssembly + AudioWorklet.

## Quick Start

Serve the repository over any local static HTTP server (required for Service Worker & AudioWorklet):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/` in a modern browser. It is also deployed directly via GitHub Pages (`.nojekyll` enabled).

## Repository Layout

| Path | Purpose |
| --- | --- |
| `index.html` | Main application (markup, UI renderer, state, sequencers, presets, Storage Manager, AudioWorklet glue) |
| `styles.css` | Externalized Groovebox hardware-bezel stylesheet |
| `gb-wasm.js` | Base64-encoded WebAssembly DSP engine (`const GB_WASM = ...`, ~1.57 MB). **Do not open or print in full** — kept separate so `index.html` stays fast and safe to edit. |
| `gb-bank.js` | Bundled sample & break bank catalog and attribution credits (`GB_BANK`) |
| `sw.js` | Offline PWA service worker precaching `index.html`, `styles.css`, `gb-wasm.js`, `gb-bank.js`, icons, and audio/break banks |
| `manifest.webmanifest` | PWA manifest |
| `banks/` | Bundled sample banks (`banks/audio/`, `banks/breaks/`) |
| `scripts/check.mjs` | Release verification script (syntax, version sync, local asset & precache coverage, unit tests) |
| `tests/` | Zero-dependency Node 22 unit tests (`reliability.test.mjs`, `perform_punch.test.mjs`, `wavetable.test.mjs`) |
| `menu-lab.html` | Standalone UI/menu experimentation sandbox |
| `KANBAN.md` | Current release board (Done / Up Next) |
| `CHANGELOG.md` | Version-by-version release notes |
| `docs/` | `ARCHITECTURE.md`, design proposals (`PERFORM_FX_PROPOSAL.md`, `TOMORROW_PLAN.md`), and tabled prototypes (`docs/mocks/`) |

## Documentation & Workflow

- Check [`KANBAN.md`](KANBAN.md) for current priorities and what shipped recently.
- Check [`CHANGELOG.md`](CHANGELOG.md) for version history (`v210`–`v236+`).
- Check [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) before editing `index.html` to jump straight to the right section without scanning the whole file.
- Run `node scripts/check.mjs` before committing or pushing.
