---
name: develop-groovebox
description: Development rules, three-agent TDD workflow, verification commands, and GitHub Pages release checklist for Groovebox-app.
---

# Developing Groovebox

Read `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, and `docs/ROADMAP.md` alongside this skill before editing `index.html`, `gb-*.js`, `styles.css`, `sw.js`, or any tooling.

## Two-Repo Split (Public Web App vs. Private C++ Engine)

- **`Groovebox-app` (this public repo):** Primary active web app (`v253+`). Keep 100% MIT/permissive — never commit GPL engines (`InfeKt`, `Drum Synth`, MI C++ `Grids`), ROMs/private sample packs, or the owner's personal email.
- **`groovebox` (private repo):** C++ WASM source (`web-build/src/*` → builds `gbweb.wasm` exported to `gb-wasm.js`), personal GPL build, private design labs, and `web-build/tools/sync_roadmap.py` (regenerates `docs/ROADMAP.md` & `kanban.html` from `docs/roadmap.json`).

## Core Rules

1. **Zero-build HTML/CSS/JS stack**:
   - The app runs directly from static files (`index.html`, `styles.css`, `gb-sampling.js`, `gb-gen-perf.js`, `gb-breaks-ui.js`, `gb-dsp-worker.js`, `gb-wasm.js`, `gb-bank.js`, `sw.js`, `manifest.webmanifest`, `banks/`, `kanban.html`, `menu-lab.html`) served via GitHub Pages (`.nojekyll` enabled).
   - Do not introduce bundlers, transpilers, or runtime npm dependencies.
   - Any new local `<script src="...">` or `<link rel="stylesheet" href="...">` referenced by `index.html` **must** also be added to `FILES` in `sw.js` (enforced by `scripts/check.mjs`).
2. **Zero-dependency Node 22 ESM tooling & tests**:
   - All scripts (`scripts/*.mjs`) and tests (`tests/**/*.test.mjs`) must use standard Node 22 ESM and built-in Node modules only (`node:test`, `node:assert/strict`, `node:fs`, `node:path`, `node:vm`, etc.) with zero third-party packages.
   - Keep `tests/reliability.test.mjs` (shared `AudioContext`, Storage Manager, WAV export, `PF_PACK`/migrations, Undo/Redo, WSOLA), `tests/perform_punch.test.mjs`, and `tests/wavetable.test.mjs` passing, and add tests for any new persistence, storage, or DSP changes.
3. **Never weaken existing tests**:
   - Do not delete, skip, loosen assertions, or narrow coverage on existing tests to make a change pass. If intended behavior changes, update tests explicitly with clear justification.
4. **Shared `AudioContext` invariant**:
   - Never call `new AudioContext()` / `new webkitAudioContext()` directly or reference `GB.ctx`. Always obtain the shared context via `gbAudioCtx()` (48 kHz, `latencyHint: 'interactive'`, synced to `GB.ac` and recreated if closed) to prevent Safari active-context exhaustion and sample-rate mismatches.
5. **Preserve backwards compatibility & storage invariants**:
   - Keep `localStorage` keys and schemas backwards-compatible:
     - `gb-auto` (autosave working copy; quota failures set `window.GB_AUTO_FULL = true` and surface in `SET // STORAGE`)
     - `gb-theme` (UI skin, layout, haptics, experiments)
     - `gb-presets` (user-saved presets), `gb-pre-favs` (favorited preset IDs), `gb-pre-aud` (preset preview toggle)
     - `gb-wt-favs` (favorited wavetables), `gb-midi` (MIDI mappings), `gb-late` (diagnostics)
     - `PF_PACK` / project JSON (song state, clips, automation, kits, presets/favs backup; strip `_`-prefixed ephemeral keys and `pfSlot` temporary FX on save)
   - Keep the 4 IndexedDB databases (`gb-projects`, `gb-reels` [captures + `::drums`/`::bass`/`::vocals`/`::other` stems], `gb-kits`, `gb-breaks`) backwards-compatible.
   - If you add any new field on a track or clip that references a `gb-reels` ID, update `stCollectUsedReels()` in `STORAGE_MGR` so `SET // STORAGE` pruning never deletes in-use audio.
   - Keep Service Worker (`sw.js`) offline behavior intact: network-first navigation for `index.html`, cache-first precaching for static assets and `banks/`, and clean cache rollover when `CACHE` is bumped.
6. **Protect `gb-wasm.js`**:
   - **Never view, grep, or print `gb-wasm.js` in full** (~1.57 MB single-line base64 WASM blob).
   - Keep `gb-wasm.js` externalized via `<script src="gb-wasm.js"></script>` in `index.html`; never inline large base64 blobs back into `index.html`.
7. **Keep `main` green**:
   - `node scripts/check.mjs` must pass locally and in CI (`.github/workflows/check.yml`) on every PR and push to `main`.
8. **Hybrid Feature Workflow (Mini-Plan + Real-App Iteration)**:
   - Always use Groovebox's **actual modern hardware-bezel visual language** (`styles.css` tokens `#000`/`#0a0a0d`, `var(--line)`, `var(--ink)`, `.fxc`/`.fxh`, `.seg-rail`, `.gdraw-grid`, `.mscope`/`.mlegend`, real rotary canvas knobs, `.bg-slbar` where appropriate — never generic Tailwind UI that doesn't look like Groovebox).
   - **Always use native `T:` telemetry glyphs on all new knobs** (e.g. `T:driveCurve`, `T:chorusDetune`, `T:chorusRate`, `T:hfRoll`, `T:grainSwarm`, `T:lensMix`, `T:swRate`, `T:paJit`, `T:swSmooth`, `T:paSpr`, `T:paBias`, `T:velSens`, matching `FXTYPES` and `SWELL`/`RANDOM` in `index.html`) — **never** use old legacy vector glyph strings like `'Drive'`, `'Phase'`, `'Rate'`, `'bright'`, `'Noise'`, or `'Level'`.
   - **Before implementing a feature:** share a crisp 5-bullet mini-plan in chat (where it lives, exact controls, `T:` glyphs), and once approved, log it in `docs/MINI_PLANS.md` and keep implementation in a bounded `/* <FEAT>_START */ ... /* <FEAT>_END */` block so it can be cleanly iterated (`vX.1`, `vX.2`) or removed.
   - **When to ship directly vs. mock first:**
     - **Ship directly (`vX.0` → live testing → `vX.1` polish):** Features that plug into existing Groovebox slots (`GEN` sequencers, `XMODS` modulators, `SEQ` transforms, `gb_ext_buf` voices).
     - **Interactive HTML mock first:** Only for brand-new unproven touch surfaces (e.g. `HEX`, `TONNETZ`, `MLR` cut grid) or fuzzy DSP algorithms that need tuning on real audio before wiring into `index.html` (e.g. Auto Key Detect).
9. **0 / 1 / 2 Open Bottom Tools Layout Budget (`fitLayout()` & `.shed1`–`.shed5`)**:
   - Every new page view or visual widget in `#page` **must** work cleanly with **0 tools** (`.roomy` / `.huge` / `.big`), **1 tool** (`.shed1`–`.shed3`, ~50% height), and **2 tools open** (`.shed4` / `.shedk` / `.shed5`, ~30–34% height, ~180–220 px total).
   - Never rely only on fixed pixel heights for custom canvases or bar grids: pair them with progressive `.shed1`–`.shed5` CSS rules in `styles.css` (shrinking bar/canvas heights on `.shed1`–`.shed3`, hiding secondary visualizers on `.shed4` like `canvas.echo`, and collapsing secondary rows on `.shed5`) so nothing clips or cuts off when 1 or 2 tools are open.

## Three-Agent TDD Workflow

For non-trivial features or bug fixes, use a three-role TDD loop with a **maximum of 3 rounds**:

1. **Test Writer**:
   - Reads the requirements, `docs/ARCHITECTURE.md`, and relevant code.
   - Writes failing zero-dependency Node 22 tests under `tests/**/*.test.mjs` covering the expected behavior, edge cases, and backwards-compatibility invariants (`gb-presets`, `gb-pre-favs`, `PF_PACK`, etc.).
   - Does not modify production code.
2. **Coder**:
   - Implements the minimal, clean production changes needed to make the new and existing tests pass while obeying all Core Rules.
   - Runs `node scripts/check.mjs` (which also executes `node --test` on `tests/**/*.test.mjs`) and confirms everything passes.
   - Does not weaken or bypass the Test Writer's tests.
3. **Read-Only Reviewer**:
   - Reviews the diff, tests, and `node scripts/check.mjs` output without editing files.
   - Checks for regressions, persistence/SW compatibility, inline script cleanliness, `gb-wasm.js` hygiene, and missing edge cases.
   - Either **approves** or returns actionable findings for the next round (up to **3 rounds max**; if unresolved after 3 rounds, escalate to the user with the open tradeoffs).

## Local Development & Verification Commands

- **Run local static server** (required for Service Worker & AudioWorklet):
  ```bash
  python3 -m http.server 8000
  ```
  Then open `http://localhost:8000/`.
- **Run full repository check suite** (required before committing or pushing):
  ```bash
  node scripts/check.mjs
  ```
- **Run tests directly** (when `tests/**/*.test.mjs` files exist):
  ```bash
  node --test tests/**/*.test.mjs
  ```

## GitHub Pages Release Checklist

Before cutting a release and pushing to `main`:

1. Bump `GB_VERSION` in `index.html`:
   - Use whole numbers (`v244`, `v245`, …) for new features or major releases.
   - Use nested point versions (`v243.1`, `v243.2`, …) for small bug fixes, polish, or follow-up tweaks to the current version.
2. Bump `CACHE` in `sw.js` to match (`const CACHE = 'gb-v243.1'`).
3. Ensure any new static assets or `banks/` files are included in `FILES` in `sw.js` (and icons in `manifest.webmanifest` exist).
4. Update `KANBAN.md`, `CHANGELOG.md` (nest `vX.Y` notes under the parent feature), `docs/DECISIONS.md` (whenever a product/design call is made or reversed), and `docs/roadmap.json` (sync `docs/ROADMAP.md` & `kanban.html` when updating roadmap).
5. Run `node scripts/check.mjs` and confirm all checks pass.
6. Commit and push to `main`, then verify the GitHub Actions `check.yml` workflow is green and the GitHub Pages deployment serves the new version cleanly.
