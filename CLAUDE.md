# Groovebox Agent Instructions

Before making any code changes in this repository:

1. Read [`.claude/skills/develop-groovebox/SKILL.md`](.claude/skills/develop-groovebox/SKILL.md) for development rules, workflow, and release requirements.
2. Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the modular file map, runtime architecture, and persistence keys.
3. Read [`docs/DECISIONS.md`](docs/DECISIONS.md) (product/design decision log — never re-propose rejected ideas) and [`docs/ROADMAP.md`](docs/ROADMAP.md) / [`KANBAN.md`](KANBAN.md).

## Two-Repo Architecture

- **This repo (`lilchoochievert1/Groovebox-app`, public, GitHub Pages)** is the **primary active web app** (`v253+`): zero-build HTML/CSS/JS modules, AudioWorklet DSP, tests, docs, and live `kanban.html`. Keep it 100% MIT/permissive — **never commit GPL code (`InfeKt`, `Drum Synth`, MI C++ `Grids`) or the owner's personal email**.
- **`lilchoochievert1/groovebox` (private)** holds the **C++ WASM source** (`web-build/src/*` → rebuilds `gb-wasm.js`), Android source, personal GPL builds, private design labs, and `web-build/tools/sync_roadmap.py`.

## Hard Rules

- **Never view, grep, or print `gb-wasm.js` in full.** It is a ~1.57 MB single-line base64 WebAssembly bundle (`const GB_WASM = "..."`). Keep it externalized and never inline large base64 blobs back into `index.html`.
- **Always run `node scripts/check.mjs` before committing or pushing.** Fix any failures before pushing to `main`.
