# Changelog

All notable changes to **Groovebox** are documented here.

## [v253.1] - 2026-12-26
### Hostile-Review Hardening & Cleanup Pass
- **Sample-Accurate P-Lock Parameter Timing:** Timestamped parameter messages (`p`, `f`, `fx`, `dp`, `smp`, `lp`, `dsk`) on `GB.at` in `gbSend` and queued them in `GB_WORKLET` alongside `note`/`pad`/`lph` so step P-Locks fire on the exact audio sample instead of ~120 ms early.
- **Deduplicated Offline DSP (`gb-dsp-core.js`):** Extracted all 11 shared offline DSP functions (Stem Splitter v2, `BEATS` WSOLA, `COMPLEX` Phase Vocoder) into a single `gb-dsp-core.js` loaded by both `index.html` and `gb-dsp-worker.js` (`importScripts`), trimming ~505 duplicate lines from `gb-sampling.js` and ~520 lines from `gb-dsp-worker.js`. Added `gb-dsp-core.js` to `sw.js` `FILES` (`gb-v253.1`).
- **Full Module Syntax Checking (`scripts/check.mjs`):** Updated `check.mjs` to run `node --check` on every root `gb-*.js` module (not just `gb-wasm.js`).
- **Dead Code & UI Polish:** Removed dead `plockHeaderText()`, dead `smpAutoWarps()`, and stale `menu-lab.html`; surfaced Radio Skip-Back grab status via `gbChip(SMP_MSG)` after closing the Sample sheet.

## [v253] - 2026-12-25
### Tight Looper Sync, Single-Stream Radio REC & Streamlined Radio → Loop Workflow
- **Sample-Accurate Looper Clock (`lph`):** Added `'lph'` to the timestamped `GB.at` queue in `gbSend` (without swing/micro-timing) and `GBProc.msg` so bar-boundary looper syncs land on the exact audio sample instead of firing ~100–140 ms early, and compensated scheduler lookahead in `gbSyncLoopers()` for mid-bar edits and async warp finishes.
- **Linear Stretch by Default (No Hidden Auto-Warps):** Replaced automatic `smpAutoWarps` in `smpAutoSync` and `lpCatchTap` with clean linear `smpEnsureWarps` (preserving interior warp pins only when `Pins: ON` is explicitly enabled) and added 32 ms human tap latency compensation to `TAP IN/OUT`.
- **Single-Stream Radio `● REC` & Direct `SRC` Landing:** Kept `● REC` reading from the active Skip-Back stream (`sk.rec`) when already tuned to that station (eliminating the 4s HTTP splice seam), and closed the Sample sheet on `⏪ GRAB` / `● REC` decode so you land directly on the main `SRC` Looper waveform with transport controls ready.
- **Independent `Start`/`End` + Middle-Drag Window Slide & Lean UI:** Decoupled Looper waveform `Start` and `End` drags, added middle-region drag to slide the locked loop window, trimmed the `SRC` Looper toolbar to 4 buttons (`LOOP ▾`, `4B ▾`, `TAP IN/OUT`, `→ S ▾` with `◀ BEAT` / `BEAT ▶`), removed duplicate `AUTO SYNC BEATS` from Looper `EDIT`, and prevented `#smpwave` taps from dropping unused slice markers in Looper mode. Added `tests/looper_sync_v253.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v253`.

## [v252.2] - 2026-12-25
### Floating `.ktag.lk` Lock Readout Over Knobs
- Moved held-step P-Lock value readouts out of the header title bar and directly onto each locked knob's floating `.ktag.lk` tag (styled in magenta), matching the normal knob-twist readout. Holding a step immediately pops up locked values over their knobs and hides them cleanly on release.

## [v252.1] - 2026-12-25
### P-Lock Live Feedback, Hold-vs-Move Fix, Drum Lanes & Restored SEQ Playhead
- **Immediate Audio & Visual P-Lock Playback:** Fixed drum per-pad lock keys to `drums#<pad>:<param>` (matching `vkey`), called `gbSync()` immediately before locked `gbPad`/`gbNote` triggers so the AudioWorklet receives locked values on time, and triggered `kRefreshSoon()` + magenta `.lk` knob bar/corner highlight so you visibly see knobs jump to locked values and snap back while playing.
- **Clean Hold-to-Lock vs. Hold-to-Move Separation:** Twisting any knob while holding a step now sets `S.held.used = true`, cancels `stepStages()` immediately, and locks out thumb-jitter `move`/`vel`/`mt` hijacking (with a 14 px drag deadzone while holding before a knob is touched, plus automatic `histPush()` and `LANES` refresh on release).
- **Drum P-Locks in `LANES` (`plockLaneEntries`):** Wired `clip.hk` locks into `lanesHtml`, `drawLane`, and `drawLaneLine` so drum parameter locks show their `N LOCKS` count and magenta lock squares on the lane timeline.
- **Restored Scanning SEQ Playhead:** Added high-specificity `.row .cell.ph`, `.dgrid .dc.ph`, and `.lens .lc.ph` rules after the theme `box-shadow: none` overrides in `styles.css` so the playhead scans crisply across Roll, Drum Grid, and Lens with `FOLLOW`.

## [v252] - 2026-12-25
### Elektron-Style Hold-and-Twist P-Locks (Drums + Melodic, Zero Extra SEQ Buttons)
- **Drum Track Parameter Locks (`clip.hk` + `holdDrumLock`):** Hold any drum step in `#dgrid` or `#dpad` (~260 ms) and twist any knob (`SRC`/`FILT`/`AMP`/`FX`) to parameter-lock that hit — zero extra buttons added to the SEQ grid. `gbFire` and `gbRestoreLocks` now apply and restore both track/FX parameters and per-pad drum parameters (`Tune`, `Decay`, `Tone`, `Snap`).
- **Live Lock Header & Double-Tap Clear (`PLOCK_V2_START`..`PLOCK_V2_END`):** Upgraded the existing header hold bar to show live locked parameter readouts (`LOCK CH S5 · CUTOFF 82% · HAT DECAY 25%`) while holding any melodic or drum step; double-tapping a locked knob while holding a step clears just that single parameter lock.
- **Visuals, Pattern Operations & Tests:** Added magenta `.dc.lk::after` lock dots and `.dc.held` outlines in `styles.css` matching melodic steps, deep-cloned `clip.hk` in `dupPattern`, preserved `hk` across `quantiseClip` and drum hit moves, cleaned up `hk` on hit deletion, added `tests/plocks.test.mjs`, and bumped `GB_VERSION` / `sw.js` cache to `v252`.

## [v251] - 2026-12-25
### Structural Foundation (Part 2) — Zero-Build Modularization of `index.html`
- **Cut `index.html` in Half (16,510 → 8,425 lines):** Extracted three cleanly bounded zero-build `<script src="...">` modules in exact load order with zero behavioral change:
  - `gb-sampling.js` (3,281 lines) — Samples, Storage Manager, Radio Sampler + Skip-Back, Stem Splitter v2, DSP Worker host bridge, Beat/Key Detect, WSOLA/Complex Stretch, Sound Browser, Breaks core.
  - `gb-gen-perf.js` (3,188 lines) — Web MIDI mapping, Marbles, Cartesian, `AWAKE`, `GEN // VOICE`, Perform Scenes/Bus Pads/KO-II Punch-In FX, `GROOVE` v2 + `GRIDS`, Cats.
  - `gb-breaks-ui.js` (1,620 lines) — In-app menus, Custom Drum Kits, Your Breaks, Breakbeat Generator & Classic `CHOP` UI + 4-bar overlapping FX sequencer.
- **Offline Cache & Verification:** Added all three modules to `sw.js` `FILES` (`CACHE = 'gb-v251'`, keeping `BANK_CACHE = 'gb-banks-v1'` intact), extended `scripts/check.mjs` to syntax-check all local modules and scan them for `Worker` scripts, added `tests/load_app_source.mjs` for modular test loading, and updated `docs/ARCHITECTURE.md` and `KANBAN.md`.

## [v250] - 2026-12-25
### Structural Foundation (Part 1) — Non-Blocking Offline DSP Web Worker & Two-Cache Service Worker
- **Offline DSP Web Worker (`gb-dsp-worker.js`):** Moved heavy offline DSP (`smpSplitStems`, `smpWsolaRender`, `smpComplexRender`) off the main UI/sequencer thread with transferable `Float32Array` outputs and live `%` progress updates so stem splitting and tempo warping never freeze touch input or hiccup playback.
- **Host Bridge (`DSP_WORKER_START`..`DSP_WORKER_END`):** Clones input `Float32Array`s before transfer (keeping `REELS` intact), supersedes stale warp/stem jobs by key on rapid tempo/mode changes, and automatically falls back to synchronous DSP if `Worker` is unavailable.
- **Two-Cache Service Worker (`sw.js`):** Split precaching into versioned `CACHE = 'gb-v250'` (app shell + `gb-dsp-worker.js`) and stable `BANK_CACHE = 'gb-banks-v1'` (all 62 bundled `banks/*.mp4` files), preserving `BANK_CACHE` across app updates so future releases don't re-download ~20 MB of audio.
- **Tooling & Tests:** Updated `scripts/check.mjs` to syntax-check `Worker` scripts and validate both `FILES` and `BANK_FILES`, added `tests/dsp_worker.test.mjs` (exact worker/sync parity, job superseding, fallback, and 2-cache SW rollover), updated `docs/ARCHITECTURE.md` and `docs/MINI_PLANS.md`, and bumped `GB_VERSION` / `sw.js` cache to `v250`.

## [v249] - 2026-12-25
### Stem Splitter v2 — Multi-Scale HPSS, Onset Kick/Bass, Foreground Vox & True Stereo
- **Multi-Scale HPSS & Sharpened Wiener Masks (`SMP_STEMS_V2_START`..`SMP_STEMS_V2_END`):** Upgraded `smpSplitStems` from narrow 9-tap medians to 13-tap harmonic (~138 ms), 15-tap percussive (~350 Hz), and 15-tap strided background (~310 ms) medians with `p = 2.5` Wiener sharpening for noticeably cleaner drum/harmonic separation.
- **Onset-Gated Kick vs. Harmonic-Extended Bass:** Added low-band (35–165 Hz) positive spectral flux detection so kick drum punch and sub-body route cleanly to `DRUMS`, while sustained `BASS` now retains its sub-fundamental-gated 2nd harmonics (190–420 Hz) for real tonal definition.
- **Foreground Vocal vs. Stereo/Background Other:** Combined sharpened stereo center-panning (`((m² - 1.55 s²)/(m² + s²))^1.5`) with foreground-vs-310ms-background temporal contrast so steady pads, keys, and panned guitars stay in `OTHER` instead of bleeding into `VOX`.
- **3×3 Anti-Musical-Noise Smoothing & True Stereo Stems:** Added a 3-frame × 3-bin mask smoother with exact energy conservation to reduce metallic artifacts, and preserved true stereo `(data, side)` across `DRUMS`, `VOX`, and `OTHER` (eliminating the old Mid+Side comb-filtering bug), persisted in `REELS` and IndexedDB. Added `tests/stem_splitter.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v249`.

## [v248] - 2026-12-25
### Sampling Cleanup — 4s Radio Pre-Roll, Clean Looper `Start`/`End`, Fine Drag, Simple Key & `AUTO SYNC | RAW` A/B
- **4-Second Radio `● REC` Pre-Roll (`radSkipTail`):** Tapping `● REC` on a live station automatically prepends up to 4 seconds from the rolling Skip-Back buffer so starting slightly late never loses Beat 1 (and positions `looper:Start` at the pre-roll boundary when in `RAW` mode so you can pull left if needed).
- **Clean Looper Waveform (`Start` & `End` Only):** Hid interior warp pins (`2, 3, 4…`) and disabled their touch interception by default so you only ever grab `Start` or `End`. Power users can re-enable warp pins anytime via **`Pins: OFF | ON`** inside `SAMPLE // EDIT`.
- **Fine `Start` / `End` Control (Zero Extra Buttons):** Kept pinch-to-zoom on the waveform and added vertical-distance fine-drag scaling — pull your finger up or down while dragging `Start` or `End` to gear down into micro-precision.
- **Simple Read-Only Key Badge (`SMP_KEY_SIMPLE_START`..`SMP_KEY_SIMPLE_END`):** Added a lightweight 12-bin FFT chroma key detector that displays the detected key right next to BPM inside `SAMPLE // EDIT` (e.g., `BPM 118 · F# MIN`).
- **`SET // EXPERIMENTS` A/B (`LOOPER SAMPLE LOAD: AUTO SYNC | RAW`):** Defaults to **`AUTO SYNC`** (runs `smpAutoSync` on load, still fine-draggable) with **`RAW`** to test loading samples untouched. Added `tests/sampling_v248.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v248`.

## [v247] - 2026-12-25
### Sampling Overhaul Phase 1 — SP-404 Style Radio Skip-Back (`⏪ GRAB 30S`)
- **Always-Rolling 30s Skip-Back Buffer (`RAD_SKIPBACK_START`..`RAD_SKIPBACK_END`):** Listening to any recordable (CORS-open) station in `SAMPLE // RADIO` automatically maintains a rolling 30-second FIFO buffer (capped at 1.8 MB). Hear something great → tap **`⏪ GRAB 24S`** *after* it finishes to decode straight into `EDIT` with plenty of audio before and after (zero need to predict Beat 1 or lose bar 8).
- **Decluttered Radio Deck:** Removed the `v246` fixed-bar auto-stop strip and kept free **`● REC`** alongside **`⏪ GRAB`** for longer grabs up to 90s.
- Replaced `tests/radio_bar_cap.test.mjs` with `tests/radio_skipback.test.mjs`, updated `docs/MINI_PLANS.md`, and bumped `GB_VERSION` / `sw.js` cache to `v247`.

## [v246] - 2026-12-25
### Sampling Overhaul Phase 1 — Bar-Locked Radio Capture (`SAMPLE // RADIO`)
- **Bar Target Selector (`2B | 4B | 8B | FREE`):** Added a recessed `.seg-rail` bar-length picker right inside the Radio deck alongside a live Song BPM + exact target duration readout (e.g., `120 BPM · 8.0S`), with dynamic **`● REC 4B`** / **`● REC FREE`** labeling.
- **Synced `BAR · BEAT` Counter & Progress Bar:** Replaced the arbitrary `~B` estimate with a live **`● BAR 2/4 · BT 3`** counter synced to `S.bpm` and a live `#radprog` capture progress bar.
- **Sample-Accurate Auto-Stop & Zero-Click Loop Trim (`radTrimToBars`):** Automatically stops after `N` bars, trims the decoded stereo `(data, side)` buffer to the exact sample count for `N` bars at `S.bpm` with a 3 ms overlap crossfade, and locks `clipBpm` & `lpBars` cleanly on load.
- Added `tests/radio_bar_cap.test.mjs`, logged Phase 1 in `docs/MINI_PLANS.md`, and bumped `GB_VERSION` / `sw.js` cache to `v246`.

## [v245] - 2026-12-25
### `GROOVE` v2 & `GRIDS` Topographic Drum Generator (`GEN`)
- **Modernized Drum `GEN` & 11 Custom Explanatory `T:` Telemetry Glyphs:** Upgraded `drumPageGen()` to match melodic `GEN` (`.ghead`/`.gtitle` mode switcher, recessed `.seg-rail` Style & Phrase controls, 48 px knobs, `.gdice`, and `.shed1`–`.shed5` responsive layout). Designed 11 custom value-reactive `T:` glyphs (`T:grFill`, `T:grVary`, `T:grGhost`, `T:grRoll`, `T:grOpen`, `T:grDrop`, `T:grFeel`, `T:grShuf`, `T:gdKick`, `T:gdSnare`, `T:gdHats`) that visually illustrate what each knob does to the beat.
- **Live `#000` `GROOVE` OLED (`#grvcv`):** Displays live phrase progress (`BAR 1/4`), active `FILL` and `DROP` status badges, and a 4-lane 16-step monitor contrasting your clip's steps against drummer-added ghosts/variations/fills and dropped hits.
- **New `GRIDS` 2D Topographic Drum Map (`DRUMGEN.grids`):** Mutable Instruments Grids–inspired 5×5 bilinear-interpolated map of 25 classic grooves (`HOUSE`, `TECHNO`, `BREAKS`, `HALFTIME`, `IDM`) with a draggable `#grdxy` X/Y pad, live 3-lane BD/SD/HH trigger strip, and `Kick`, `Snare`, `Hats`, `Chaos`, `Shuffle` knobs + `ROLL`.
- **`SEQ` Ghost Cells & Instant `PRINT TO SEQ`:** Overlaid faint dashed `.dc.dg` ghost hits and `.dc.dskip` dropped-step indicators onto `SEQ`'s `#dgrid`, and added instant deterministic `drumGenBake` (`PRINT 1/2/4 BARS TO SEQ`) preserving velocities, shuffle/feel micro-timing, and hat-roll ratchets. Added `tests/drum_gen.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v245`.

#### [v245.1] - 2026-12-25 (`GROOVE` Distinct Glyphs, Native `.seg-rail` Buttons & Dock-Hidden Grid)
- **Distinct Geometric `T:` Silhouettes:** Redesigned all 11 `GROOVE` & `GRIDS` glyphs so none share the same vertical-bar silhouette (launch ramp arc, constellation diamond, fading echo halos, stick-bounce arcs, cymbal iris ring, gravity cliff drop, breathing wave, leaning swing pendulum, sub-bass rings, snare X-crack, and hat diamond ticks).
- **Native `.seg-rail` Buttons & Zero Mobile Clipping:** Switched Style & Phrase controls to native `.btn.sm` inside stacked `.seg-rail` rows so `GARAGE | HOUSE | BREAKS | HALFTIME` and `PHRASE 2 / 4 / 8 BARS` match the rest of the app and never clip on narrow screens.
- **Show `GROOVE` Grid Only With 0 Open Tools:** Hid `#grvcv` whenever any bottom tool is open (`!S.dockOpen` + `.shed1 .grvbox { display: none }`). Bumped `GB_VERSION` / `sw.js` cache to `v245.1`.

## [v244] - 2026-12-25
### `AWAKE` — Monome Norns Dual-Loop Polyrhythmic Sequencer (`GEN`)
- **`AWAKE` Dual-Loop Engine (`AWAKE_GEN_START`..`AWAKE_GEN_END`):** Added a Norns-inspired dual-loop melodic sequencer inside `GEN` alongside `PACHINKO`, `CARTESIAN`, and `VOICE`. Loop 1 (scale degrees `1..8` + rests, independent length `1–8`) phases against Loop 2 (scale-degree transpositions `+0..+7`, independent length `1–8`) locked to Groovebox's global `S.root` / `S.scale`, producing evolving polyrhythmic cycles (e.g. `8 × 5 = 40` steps) with full `CLOCK ÷`, `OCTAVES`, `LOWEST`, `NOTE LENGTH`, and `PRINT 1/2/4 BARS TO SEQ` support.
- **Tactile `#000` LCD Dual-Bar Grid:** Tap or drag across the 8-step Loop 1 & Loop 2 bars with live dual playheads (`genPaint`), independent `− / +` lengths, `RAND 1` / `RAND 2` / `DICE`, and 3 native `T:` telemetry knobs (`Prob` `T:paJit`, `Gate` `T:drumDecay`, `Vel` `T:velSens`).
- Added `docs/MINI_PLANS.md` feature log, updated `.claude/skills/develop-groovebox/SKILL.md` to the Hybrid Feature Workflow, added `tests/awake_gen.test.mjs`, and bumped `GB_VERSION` / `sw.js` cache to `v244`.

#### [v244.3] - 2026-12-25 (`HEX` Zero-Clipping Bounds & Parity Centering)
- **No Cut-Off `HEX` Pads:** Updated `hexLayout()` to filter using full hex vertex extents (`rx`/`ry` + `4 px` margin), align even/odd row and column parity so even counts fit cleanly, and center the surviving honeycomb inside the canvas so no pads are sliced off screen edges on mobile or desktop.
- Added cross-viewport zero-clipping bounds tests in `tests/hex_layout.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v244.3`.

#### [v244.2] - 2026-12-25 (`HEX` Playability, Wicki-Hayden & Menu Icon)
- **Larger `HEX` Pads & Dynamic Labels:** Increased `hexLayout()` radius (`26–46 px`, `w / 10.2`, `h / 6.4`), scaled note label typography with radius (`10–14 px`), and added shear-compensated axial bounds so wide viewports never clip corners or crowd redundant columns.
- **`HARM | WICKI` Layout Toggle:** Added a persisted `HARM | WICKI` (`S.theme.hlay`) switch to the `HEX` play header so players can switch between the flat-top **Harmonic Table** (`+7` up, `+4` up-right, `-3` down-right) and pointy-top **Wicki-Hayden** (`+2` right with zero horizontal repetition, `+7` up-right, `+5` up-left, `+12` two rows up).
- **`HEX` Play Mode Icon:** Added a 3-hexagon honeycomb SVG icon for `HEX` in `gmTileIcon()` matching `GRID`, `KEYS`, `CHORD`, and `TONNETZ`.
- Added unit tests in `tests/hex_layout.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v244.2`.

#### [v244.1] - 2026-12-25 (`AWAKE` Norns OLED Graphic & Tall Step Bars)
- **Live Norns OLED Graphic (`#awcv`, `drawAwakeCanvas`):** Added an 82 px `#000` OLED canvas above the dual step rows displaying twin concentric phase-orbit rings (outer Loop 1 + inner Loop 2 with convergence pulse on step 1) beside a scrolling 24-step melodic trace and live note/scale/cycle telemetry.
- **Generous Touch-Friendly Step Bars:** Enlarged Loop 1 bars from 52 px to **84 px** (displaying actual scale note names like `D`, `F`, `A`) and Loop 2 bars to **64 px** with crisp Norns top-cap LED bars and cleaner right-aligned length/randomize controls.
- Bumped `GB_VERSION` to `"v244.1"` and `sw.js` cache key to `'gb-v244.1'`.

#### [v244.2] - 2026-12-25 (`AWAKE` 0/1/2 Open-Tools Responsive Shedding)
- **Zero-Cutoff Layout with 1 & 2 Tools Open:** Added progressive `.roomy` and `.shed1`–`.shed5` rules in `styles.css` for `.awcv`, `.awrow`, `.awrow.aw2`, `.awhdr`, and `.awknobs` so `AWAKE` scales smoothly into `fitLayout()` across 0, 1, and 2 open bottom tools.
- **Persisted Layout Rule:** Added Core Rule #9 (**0 / 1 / 2 Open Bottom Tools Layout Budget**) to `.claude/skills/develop-groovebox/SKILL.md`.
- Bumped `GB_VERSION` to `"v244.2"` and `sw.js` cache key to `'gb-v244.2'`.

#### [v244.3] - 2026-12-25 (`AWAKE` `ORBITS` vs `NORNS OG` in `SET // EXPERIMENTS`)
- **Side-by-Side UI Experiment (`S.theme.awui`):** Added an **`AWAKE OLED: ORBITS | NORNS OG`** toggle in `SET // EXPERIMENTS` so you can compare the twin phase-orbit + melodic trace view against a faithful monochrome Norns `awake` step-bar OLED (pure `#000`, crisp vertical white step bars, glowing active playhead, live note readout, and compact bottom controls).
- Bumped `GB_VERSION` to `"v244.3"` and `sw.js` cache key to `'gb-v244.3'`.

## [v243] - 2026-12-25
### Full-Window `CHAOS` & `EXPR` Mod Editor Tabs Fix
- **Fixed `modpg` Tab Dispatcher:** Updated `case 'modpg':` and `pageMod()` in `index.html` to accept any key registered in `XMODS` (instead of a hardcoded `['tides', 'marb']` list), so tapping **`CHAOS`** or **`EXPR`** in the `MOD` tab bar now opens their full-window editor (scope, 2D phase portrait, controls, and `REMOVE`) instead of bouncing back to `ROUTING`.
- **Native `T:` Glyph on `EXPR` `Sens` Knob:** Upgraded the `Sens` knob in `exprCard` to `T:velSens` (48 px in full-window view).
- Added regression assertion in `tests/chaos_mod.test.mjs` and bumped `GB_VERSION` / `sw.js` cache to `v243`.

#### [v243.1] - 2026-12-25 (Polish Pass)
- **Native `T:` Glyphs Across Master & Shared Sends:** Upgraded remaining legacy glyph strings on Master `GAIN` (`T:gainMeter`), `MONO BASS` (`T:hpSlope`), `CLIP` `Shave` (`T:driveCurve`), and Bus Shared Send mini-knobs (`T:lensMix`) so the entire Master & FX chain renders in Look Lab's modern telemetry style.
- **`EXPR` Full-Window Editor Parity:** Unified `MOD → EXPR` with `.seg-rail` groups (`AUTO | Y UP/DN | X L/R`, `0→1 | ±BI`, `SPRING | HOLD`) directly under the scope, matching `SWELL`, `PACHINKO`, and `CHAOS`.
- Bumped `GB_VERSION` to `"v243.1"` and `sw.js` cache key to `'gb-v243.1'`.

## [v242] - 2026-12-25
### `CHAOS` Strange Attractor Modulator (`MOD → +`) & Native `T:` Glyphs on Tape Machine
- **`CHAOS` Strange Attractor Modulator (`XMODS.chaos`, `MOD → +`):** Added a per-track strange-attractor modulator providing 3 coupled bipolar Mod Matrix columns (`CX`, `CY`, `CZ` in `MOD → ROUTING`) driven by a 4th-order Runge-Kutta (`chaosStep`) engine with 4 selectable models (**`LORENZ`**, **`ROSSLER`**, **`THOMAS`**, **`PENDULUM`**), divergence protection, live 3-trace oscilloscope + 2D phase portrait (`#chphase`), **`⚡ NUDGE`** state perturbation, **`REMOVE`**, and 5 native `T:` telemetry knobs (`Rate`, `Chaos`, `Smooth`, `Spread`, `Bias`).
- **Master `TAPE MACHINE` Native `T:` Telemetry Glyphs:** Upgraded all 6 Tape Machine knobs in `pageMaster()` from legacy vector glyph names to native Groovebox `T:` telemetry glyphs (`T:driveCurve`, `T:chorusDetune`, `T:chorusRate`, `T:hfRoll`, `T:grainSwarm`, `T:lensMix`) so they render cleanly in Look Lab's modern scanline/microdot hardware style, and codified this rule in `.claude/skills/develop-groovebox/SKILL.md`.
- Added zero-dependency Node 22 unit tests in `tests/chaos_mod.test.mjs`.
- Bumped `GB_VERSION` to `"v242"` and `sw.js` cache key to `'gb-v242'`.

## [v241] - 2026-12-24
### Master `TAPE MACHINE` Hardware-Bezel Card Polish
- **Native FX Card Styling (`pageMaster`):** Updated Card 6 (`TAPE MACHINE`) to match Groovebox's modern FX card layout — `.fxc.open`/`.off` state, `.fxh` header with `ON`/`OFF` button on the right, recessed `.seg-rail` preset bar (`REEL | CASS | VHS | SP-303`), and `.knobs.k8` rotary grid.
- Added per-track/per-bus WASM FX (`TAPE`, `VULT`, `COMB`, `PLATEAU`) and per-track `TURING` Machine to `KANBAN.md` roadmap.
- Bumped `GB_VERSION` to `"v241"` and `sw.js` cache key to `'gb-v241'`.

## [v240] - 2026-12-24
### Master Tape Machine (`GBTAPE`) & `COMPLEX` Peak-Locked Spectral Stretch
- **ChowTape-Inspired Master Tape Machine (`gbTapeMk` / `GBTAPE`, `MASTER` Card 6):** Added a zero-WASM stereo analog tape AudioWorklet stage (and fallback) captured in Bounce WAV, featuring asymmetric hysteresis saturation (`Sat`), stereo-offset `Wow` & `Flutter` interpolated delay modulation, magnetic head HF rolloff + warm 105 Hz head bump (`Tone`), tape dropout `Chew` + soft pink hiss, and click-free wet/dry `Mix` — with one-tap **`REEL`**, **`CASS`**, **`VHS`**, and **`SP-303`** presets persisted in `S.master.tape`.
- **`COMPLEX` Peak-Locked Spectral Stretch (`smpComplexRender`):** Added a 2048-pt 75%-overlap stereo Mid/Side Peak-Locked Phase Vocoder with spectral-flux Transient Phase Reset (Signalsmith / Ableton *Complex*-style) for smooth polyphonic chords, vocals, and radio loops across wide tempo changes, exposed in Looper `EDIT` as **`COMPLEX | BEATS | TAPE`** (keeping v233 WSOLA as `BEATS` for punchy drums/breaks).
- Added zero-dependency DSP unit tests in `tests/stretch_tape.test.mjs`.
- Bumped `GB_VERSION` to `"v240"` and `sw.js` cache key to `'gb-v240'`.

## [v239] - 2026-12-24
### `EXPR` as Addable `MOD` Tab (Like `SWELL`, First Column on Left)
- **`XMODS.expr` Integration:** Registered `expr` in `XMODS` alongside `SWELL` (`tides`) and `RANDOM` (`marb`), so adding **`EXPR`** via `+` on the `MOD` page immediately opens its own `EXPR` tab (with full-width live scope, axis/polarity/release/sensitivity controls, and `REMOVE`) and places **`EXPR`** as the **first column on the left** of the `ROUTING` matrix.
- Updated `tests/expr_mod.test.mjs` and bumped `GB_VERSION` to `"v239"` and `sw.js` cache key to `'gb-v239'`.

## [v238] - 2026-12-24
### Dedicated `EXPR` Tab in `MOD` Page
- **Dedicated `EXPR` Tab (`MOD → EXPR`):** Promoted `EXPR` to its own top-level tab in the `MOD` page alongside `ROUTING`, `LFO/ENV`, `SWELL`, and `RANDOM`, featuring its own full-width live scope (`scope(['EX'])`) and `AUTO | Y UP/DN | X L/R`, `0→1 | ±BI`, `SPRING | HOLD`, and `Sens` controls.
- **Uncluttered `PLAY` Header:** Removed the `EX:Y` / `EX:X` button from the `PLAY` header so `EXPR` lives purely as a native Mod Matrix source & `MOD` tab while still providing live amber visual feedback on pressed keys/pads and `HEX` cells.
- Updated `tests/expr_mod.test.mjs` and bumped `GB_VERSION` to `"v238"` and `sw.js` cache key to `'gb-v238'`.

## [v237] - 2026-12-24
### Orientation-Aware `EXPR` Mod Matrix Source (`KEYS`, `GRID` & `HEX`)
- **First-Class `EX` (`EXPR`) Mod Matrix Source (`EXPR_MOD`):** Added **`EXPR`** (`#e8a855`) directly into Groovebox's Mod Matrix alongside `LFO1–3` and `ENV3–4`, so you can drag bipolar modulation depth from thumb expression to **any combination of track parameters** (Cutoff, Reso, Timbre, Morph, Pos A, Fold, Bright, FX Mix, etc.) and see it live on the Mod scope.
- **Orientation-Aware `AUTO` Axis (Zero Strum Conflict):** Defaults to **`AUTO`** — **vertical Y-slide (up/down)** on `KEYS` and `GRID` (keeping horizontal strumming untouched) and **horizontal X-slide (left/right)** on `HEX` (keeping up-and-down hex playing untouched), with per-track **`AUTO | Y UP/DN | X L/R`**, **`0→1 | ±BI`**, **`SPRING | HOLD`**, and **`Sens`** travel controls right in the `EXPR` Mod card.
- **One-Tap `EX:Y` / `EX:X` Pill & Live Visuals:** Added a compact **`EX:Y`** / **`EX:X`** pill in the `PLAY` header (one tap auto-routes a starter `EXPR → Cutoff +50%` slot if unrouted and jumps straight to the `EXPR` column in `MOD`), plus a 6 px tap deadzone, smooth ~90 ms spring-back on lift, amber vertical fill on pressed keys/pads, and a live amber radial arc on `HEX`.
- Added zero-dependency Node 22 unit tests in `tests/expr_mod.test.mjs`.
- Bumped `GB_VERSION` to `"v237"` and `sw.js` cache key to `'gb-v237'`.

## [v236] - 2026-12-24
### Storage Manager, Shared `AudioContext`, Zero-Build Modularization & Reliability Suite
- **Settings Storage & Captures Manager (`SET // STORAGE`, `STORAGE_MGR`):** Added a hardware-native storage panel in `SETTINGS` with browser quota telemetry (`navigator.storage.estimate()`), per-store breakdown (`gb-projects`, `gb-reels` captures & cached stems, `gb-kits`, `gb-breaks`, `localStorage`), capture audition (`▶`/`■`), 16-bit PCM mono/stereo WAV export (`stEncodeWav`), 2-tap delete, and safe **`PRUNE UNUSED STEMS`** / **`PRUNE ORPHANS`** that scan the live session, all saved projects, and version snapshots (`stCollectUsedReels`) so in-use audio is never removed.
- **Autosave Quota Visibility (`GB_AUTO_FULL`):** `writeAuto()` now tracks `localStorage` quota failures via `window.GB_AUTO_FULL` and surfaces a clear warning in `SET // STORAGE` instead of failing silently.
- **Unified Shared `AudioContext` (`gbAudioCtx()`):** Consolidated all 5 `AudioContext` creation sites (`toneBlip`, `gbUnlock`, `smpAudStart`, `lpCatch`, `voiceStart`) onto a single 48 kHz shared context synced to `GB.ac`, fixing the `GB.ctx` typo that previously spawned duplicate contexts during loop audition and `CATCH`.
- **Zero-Build Modularization (`styles.css`, `gb-bank.js`) & Precache Guard:** Extracted the 1,616-line stylesheet into `styles.css` (189 KB) and `GB_BANK` catalog into `gb-bank.js` (13 KB), added both to `sw.js` `FILES`, and upgraded `scripts/check.mjs` to automatically enforce existence, JS syntax, and `sw.js` precache coverage for every local asset referenced by `index.html`.
- **Reliability Test Suite (`tests/reliability.test.mjs`) & Persistent Git Skills:** Added 6 zero-dependency Node 22 tests covering shared `AudioContext`, storage orphan/stem classification, WAV export, `PF_PACK` persistence & legacy migrations, Undo/Redo, WSOLA time-stretch, and extracted assets; documented all persistent engineering/storage/audio invariants in `.claude/skills/develop-groovebox/SKILL.md` and refreshed `docs/ARCHITECTURE.md` and `README.md`.
- Bumped `GB_VERSION` to `"v236"` and `sw.js` cache key to `'gb-v236'`.

## [v235] - 2026-12-24
### Upgraded Beat Repeat, KO-II AudioWorklet Punch-In DSP & Bus-Specific Latches
- **Upgraded Beat Repeat & KO-II Master AudioWorklet Stage (`gbPfxMk`, `GBPFX`):** Fixed the silent-buffer stutter bug by running a continuously-hot 3-second stereo ring buffer inside `GBProc` (and `gbFallback`), powering click-free tempo-synced **`STUT 1/4`**, **`STUT 1/8`**, **`STUT 1/16`**, pitched metallic **`RING REP`**, pitch-climbing **`RISER REP`**, KO-II **`TAPE STOP`** vinyl brake, live slip **`REVERSE`**, and 1/16th **`CHOP GATE`** with zero bus FX slots consumed and full Bounce WAV capture.
- **Curated KO-II 6-Pad Default (`2×6`):** Row 1 (`STUT 1/8`, `STUT 1/16`, `RING REP`) + Row 2 (`TAPE STOP`, `HP LIFT`, `DUB ECHO`), expanding to `REVERSE`, `CHOP GATE`, `STUT 1/4`, `RISER REP`, `WASH`, and `MUTE DROP` in `1×8` and `12P`.
- **Bus-Specific Latches & Punch Deck Bus Scope:** Replaced the single global latch with per-bus **`LATCH`** toggles on each XY pad header (unlatching springs only that bus back to rest), plus a dedicated **`ALL | A | B | C | D`** bus-scope bar + independent **`PUNCH LATCH`** toggle above the Punch-In deck, leaving **`RESET ALL`** and **`DROP → SCENE N`** cleanly at the bottom.
- Expanded `tests/perform_punch.test.mjs` with sample-level AudioWorklet DSP tests for all 8 `gbPfxMk` modes.
- Bumped `GB_VERSION` to `"v235"` and `sw.js` cache key to `'gb-v235'`.

## [v234] - 2026-12-24
### Perform Punch-In FX, Flexible Layouts (`2×6` Default) & Reuse-First Bus Chain
- **Perform Layout Switcher (`2×6 | 4 XY | 1×8 | 12P`) + `EDIT` Customizer:** Defaults Perform to **`2×6`** (2 large XY macro pads on top + 6 tactile Punch-In FX pads below), with one-tap switching to classic **`4 XY`**, **`1×8`**, or **`12P`** full Punch-In mode, plus a `⇄` bus-swap button on XY slots and an `EDIT` mode opening the `PERF // PUNCH PAD` sheet to pick any FX and target bus (`ALL | A DRUMS | B BASS | C CHORDS | D MELODIC`).
- **Reuse-First Signal Chain & Bus Deduplication (`pfBusDedupe`, `mcDefaults`, `pfPunchApplyToBus`):** Punch-In FX activate and modulate existing bus units (`dj`, `repeat`, `reverb`, `delay`, `drive`, `eq`) without stacking duplicates (only borrowing a single temporary `pfSlot` if a bus lacks that FX type, stripped cleanly on release and never persisted). Deduplicates any stacked FX types (such as double `OTT` on Bus A) on init and project load.
- **13 Multi-Touch Punch-In FX (`PF_PUNCH_FX`):** `STUT 1/4`, `STUT 1/8`, `STUT 1/16`, `RING REP`, `HP LIFT`, `LP DIVE`, `LOW KILL`, `WASH`, `DUB ECHO`, `FREEZE`, `CRUSH`, `SMASH`, and `MUTE DROP` with momentary hold, `LATCH` toggle, and bar-locked `RESET` / `DROP → SCENE N` cleanup.
- Added zero-dependency Node 22 unit tests in `tests/perform_punch.test.mjs`.
- Bumped `GB_VERSION` to `"v234"` and `sw.js` cache key to `'gb-v234'`.

## [v233] - 2026-12-24
### Draggable Bar Warp Markers & WSOLA Piecewise Time-Stretch
- **WSOLA Piecewise Time-Stretch Engine (`smpWsolaRender`, `smpBakeWarp`):** Replaced granular-only stretch on Looper with phase-coherent stereo WSOLA (50% Hann overlap-add with cross-correlated splice matching) rendered per bar segment, playing back cleanly at 1:1 in WASM at the current song BPM with zero metallic granular artifacts.
- **Draggable Bar Warp Pins (`smpEnsureWarps`, `smpAutoWarps`, `smpDraw`):** Auto-snaps interior bar markers (`2`, `3`, `4`…) to kick transients on `AUTO` / `CATCH`, renders draggable numbered warp pins directly on the big Looper waveform with a warp-mapped playhead, and re-bakes WSOLA on release so even drifting live drummers lock dead-on every bar.
- **Scene & Stem Continuity (`smpSendToScene`, `clipRecall`, `smpLoad`):** Per-scene Looper clips save and recall their own `c.warps` markers, and switching stems (`ORIG | DRUMS | BASS | VOX | OTHER`) carries your exact warp markers straight onto the new stem.
- Bumped `GB_VERSION` to `"v233"` and `sw.js` cache key to `'gb-v233'`.

## [v232] - 2026-12-24
### Auto Beat/Downbeat Sync & Live In-Sheet Stem Audition
- **Kick-Weighted Auto Beat & Beat-1 Phase Finder (`smpAnalyzeBeats`, `smpAutoSync`):** Combines 180 Hz low-band kick flux (65%) with full-band onset flux (35%) across 0.5 BPM steps (`70–170 BPM`), then aligns Beat 1 across the 4-beat bar phase and locks `Start..End` automatically when loading a new sample onto a Looper track — or on demand via the **`AUTO`** toolbar button / **`AUTO SYNC BEATS`** in `EDIT`.
- **Live In-Sheet Loop Audition & Seamless Stem A/B (`SMP_AUD`, `smpAudStart`):** Added **`▶ AUDITION LOOP`** right below the waveform in Sample `EDIT` with a live playhead; tapping `ORIG | DRUMS | BASS | VOX | OTHER` while auditioning switches stems seamlessly at the exact same loop phase.
- Bumped `GB_VERSION` to `"v232"` and `sw.js` cache key to `'gb-v232'`.

## [v231] - 2026-12-24
### Looper Visual Beat Grid & Two-Tap `CATCH` (`IN` / `OUT`)
- **Visual Bar & Beat Grid on Looper Waveform (`smpDraw`):** Draws numbered bar lines (`1, 2, 3, 4…`) and beat ticks inside the `Start..End` bracket so you can visually align kick transients and spot tempo drift immediately.
- **Two-Tap `CATCH` (`● TAP IN` → `■ TAP OUT`, `lpCatchTap`):** Auditions the raw recording straight through (pausing transport cleanly while you tap, and auto-resuming when you finish) with a live red playhead; tap `IN` on beat 1 and `OUT` on the next beat 1 to micro-snap both to transients (±75 ms), auto-pick the cleanest bar count, derive the exact BPM, and lock straight into your song.
- **Span-Preserving `End` Drag:** Dragging `End` on the big Looper waveform now updates `clipBpm` from your exact `End − Start` span so subsequent `Start` slides, `SNAP 1`, and `Length` changes preserve your true tempo instead of snapping back to an auto-guess.
- Bumped `GB_VERSION` to `"v231"` and `sw.js` cache key to `'gb-v231'`.

## [v230] - 2026-12-24
### Looper Workflow Redesign, 3-Tab Sample Sheet & `RECORDED` Library
- **6 Streamlined Looper Macros (`Start`, `Length`, `Nudge`, `Pitch`, `Tone`, `Level`):** Added stepped **`Length`** (`1/2B`, `1B`, `2B`, `4B`, `8B`, `16B`) and bar-locked `Start` sliding (`lpSyncLock`) so dragging `Start` on the big waveform or turning the `Start`/`Length` knobs slides/resizes an exact bar-locked loop live while playing. Moved set-and-forget `Fade` (`OFF | SHORT | SMOOTH`) and `Grain` (`TIGHT | STD | WIDE`) into `EDIT`.
- **Main-Page `SNAP 1` & `→ SCENE ▾` Popover:** Added `SNAP 1` (transient-flux downbeat snap around `Start`, resetting `Nudge` to center) and `→ SCENE ▾` (`◀ BAR` / `BAR ▶` + one-tap `SCENE 1–6` drop) directly under the big Looper waveform.
- **3-Tab Sample Sheet (`BROWSE | RADIO | EDIT`) & Slim `EDIT`:** Cut the Sample sheet from 4 tabs to 3, moved `PRESETS ›` to a clean button at the bottom of `EDIT` (with `‹ BACK TO EDIT`), and removed redundant section/scene clutter from `EDIT`.
- **`RECORDED` User Folder in `BROWSE` (`smpUserRefresh`, `smpUserDel`):** Surfaced all saved IndexedDB Radio, Mic, and File recordings at the top of `BROWSE` with duration tags and one-tap delete so captures can be reused across tracks and projects.
- Bumped `GB_VERSION` to `"v230"` and `sw.js` cache key to `'gb-v230'`.

## [v229] - 2026-12-24
### Breaks Engine Native Groovebox Hardware UI
- **Native Recessed Fill-Bar Sliders (`.bg-slbar`):** Replaced all raw browser `<input type="range">` controls (Break Mix weights, `CHOP`, `FILLS`, `FX AMT`, `FX CHANCE`) with Groovebox-style touch-drag fill bars (`bgApplySlider`, excluded from `pageSwipe`).
- **Dark LCD Step Strip & Hardware Panels:** Replaced hardcoded prototype applet hex colors and bright solid rainbow step blocks with Groovebox CSS theme tokens (`var(--bg)`, `var(--bg2)`, `var(--line)`, `var(--ink)`), dark recessed 16-step cells with 3px colored top LED bars, and native `.seg-rail` selectors.
- **Single-Screen Pinned Layout (`PATTERN & MIX | FX SEQUENCER`):** Kept Seed controls, 4-Bar Matrix, and the 16-step live pattern strip pinned at the top while switching cleanly between `PATTERN & MIX` and `FX SEQUENCER` (with live active-FX step count badge) — zero vertical scrolling required on mobile.
- Updated `README.md`, `docs/ARCHITECTURE.md`, `KANBAN.md`, and bumped `GB_VERSION` to `"v229"` / `sw.js` cache to `'gb-v229'`.

## [v228] - 2026-12-24
### Live Radio Long Capture, Bar-Locked Sections & Remix Scenes
- **90-Second Radio Capture & Live Bar Readout (`RAD_MAX_SECS = 90`, `RAD_MAX_BYTES = 12 MB`):** Capture full verses and choruses from live radio with a live **`● REC 16.4S · ~8.2B`** readout synced to song BPM.
- **Strict `● REC ONLY` CORS Filter (`radProbeCors`, `radVisibleList`):** Tightened CORS probing to verify audio MIME types (`audio/*`, `mpeg`, `aac`, `ogg`, `octet-stream`) and removed the unrecordable fallback so `● REC ONLY` never surfaces blocked stations.
- **Auto-BPM Bar-Locked Section Finder (`smpDetectBpm`, `smpSetSection`, `smpNudgeSection`):** Added fast onset-flux BPM detection (cached on each reel) plus `BPM` (`÷2` / `×2` / `→ SONG`), `Section` (`2B | 4B | 8B | 16B`), and `Move` (`◀ BAR | ◀ BT | BT ▶ | BAR ▶`) rows in Sample `EDIT` to lock exact integer-bar brackets and slide them across a long capture.
- **One-Tap `→ Scene` Remix Arrangement (`smpSendToScene`, `clipRecall`, `gbSyncLoopers`):** Send any bar-locked section straight to Scenes `S1–S6` in time-stretched `WARP` (`looper`) mode with per-clip `Start`, `End`, and `lpBars` — zero sample duplication, so S1 can hold a 4-bar Intro, S2 an 8-bar Verse, and S3 an 8-bar Chorus.
- Bumped `GB_VERSION` to `"v228"` and `sw.js` cache key to `'gb-v228'`.

## [v227] - 2026-12-24
### Sequential Track Numbering Fix
- Kept WASM track slots fixed on bus rerouting/duplication (zero audio skips) while displaying sequential `1..N` visual track numbers (`trkNum` / `sessOrder()`) consistently across Session headers, the Track rail, bus track chips, and sheet titles.
- Bumped `GB_VERSION` to `"v227"` and `sw.js` cache key to `'gb-v227'`.

## [v226] - 2026-12-24
### Mixing & Stability Polish
- **Pro Console Mixer Fader Taper (`faderPos` / `faderGain`):** Replaced `p^3` curve (which wasted 40% of travel below `-24 dB`) with a piecewise-dB console curve putting **60% of fader travel in the `0 dB` to `-12 dB` sweet spot** (`0`, `-3`, `-6`, `-12`, `-24 dB` marks) while keeping stored linear gain values 100% backward-compatible.
- **Sampled Engine Loudness Match (`smpLevel` + Sampler/Looper defaults):** Raised `smpLevel` target RMS from `0.22` to `0.38` with a transparent soft-ceiling limiter above `0.85` (preserving stereo `side` scaling) and raised default `Sampler`/`Looper` `Level` from `0.75` to `0.95` so sampled engines match synth loudness.
- **Glitch-Free Track Rerouting, Duplication & Deletion (`routeTo`, `duptrack`, `retrack`):** Stopped permuting WASM track slots on bus reroute (`sessOrder()` already groups the UI by bus), appended duplicated tracks instead of shifting existing slots, and updated `retrack()` to selectively invalidate only moved/deleted slots with immediate `gbSync()` instead of nuking all 8 tracks' WASM caches.
- Bumped `GB_VERSION` to `"v226"` and `sw.js` cache key to `'gb-v226'`.

## [v225] - 2026-12-24
### Expanded Wavetables & Folder Browser
- **6 new procedural multi-frame wavetables (`WT_EXTRA`, indices 40–45):** Added `BASIC SHAPES`, `MODULAR18`, `FFT ADD 2NDS`, `FM FREAK`, `HARM MORPH`, and `4088` powered by a pure-JS AudioWorklet dual-wavetable synth (`gbSwtMk`) routed through `gb_ext_buf`, keeping existing `0..39` WASM tables and saved projects 100% intact.
- **Integrated Wavetable Folder Browser:** Replaced the flat two-carousel picker with a unified folder/search/favourites browser matching the `PRESETS` tab — sonic folder pills (`ALL | ANALOG | DIGITAL | KEYS | STRINGS | VOX`), live search (`#wtq`), ★ favourites (`gb-wt-favs`, backed up in `PF_PACK`), `OSC A / OSC B` switcher, `◀ / ▶` quick step scanning with instant audition, and live stacked-frame waveform previews.
- **4 new curated Wavetable presets:** `4088 ANALOG BASS`, `FM FREAK GROWL`, `MODULAR18 LEAD`, and `FFT SHIMMER PAD`.
- Added zero-dependency Node 22 unit tests in `tests/wavetable.test.mjs`.
- Bumped `GB_VERSION` to `"v225"` and `sw.js` cache key to `'gb-v225'`.

## [v224] - 2026-12-23
### Hexagonal Harmonic Table (`HEX`) Play Surface
- **New `HEX` mode in `PLAY` (`GRID | KEYS | CHORD | TONNETZ | HEX`):** Isomorphic Harmonic Table lattice where straight up = Perfect 5th (`+7`), up-right = Major 3rd (`+4`), and down-right = Minor 3rd (`-3`) — tight 3-hex triad clusters and identical finger shapes in every key.
- **Multi-touch & Drag-to-Strum (`hexDown` / `hexDraw`):** Hold polyphonic chords with multiple fingers or drag across hexes for effortless arpeggio runs, with subtle Y-axis velocity sensitivity, `SCALE | ALL` lock toggle, native Groovebox `BUBBLE` / `TICK` haptics + visual pop ripples, and live `REC` recording into clips.
- Saved the tabled Expressive Slide Surface prototype to `docs/mocks/expressive-play-mock.html`.
- Bumped `GB_VERSION` to `"v224"` and `sw.js` cache key to `'gb-v224'`.

## [v223] - 2026-12-23
### Fast Offline DSP Stem Splitter
- **Stereo Mid/Side preservation (`smpDecodeStereo`):** Radio recordings, imported audio files, and built-in stereo banks now preserve the stereo `side` channel alongside mono `data` (gain-matched in `smpLevel`) to enable clean center-vocal and stereo-instrument separation.
- **In-browser STFT HPSS + Mid/Side Stem Engine (`smpSplitStems`):** 2048-pt Hann overlap-add STFT with 9-tap temporal/spectral median Harmonic-Percussive Separation (HPSS), smooth 185 Hz bass crossover, and Mid/Side center-dominance Wiener masking producing 4 stems (`DRUMS`, `BASS`, `VOX`, `OTHER`) in ~0.4–1s with zero external downloads.
- **Instant `Stems` bar in Sample `EDIT` (`ORIG | DRUMS | BASS | VOX | OTHER`):** First tap splits and caches all 4 stems in memory; switching between stems and the original clip is instantaneous and persists the active stem to IndexedDB (`smpIdbPut`) so chopping, looping, and mangling work seamlessly.
- Bumped `GB_VERSION` to `"v223"` and `sw.js` cache key to `'gb-v223'`.

## [v222] - 2026-12-23
### Live World Radio Sampler — Auto-Filter Recordable Stations
- **Parallel CORS pre-probe (`radProbeCors`):** World directory searches and genre tags now automatically probe each station's CORS header support in parallel (aborting immediately on headers without downloading audio) and sort recordable stations to the top.
- **`● REC ONLY` filter (ON by default) + `REC` / `LISTEN` row badges:** Hides non-CORS streams while digging for samples so you don't hit dead ends, with a one-tap toggle to show listen-only stations too. `🎲 RANDOM` also prefers verified recordable stations.
- Bumped `GB_VERSION` to `"v222"` and `sw.js` cache key to `'gb-v222'`.

## [v221] - 2026-12-23
### Live World Radio Sampler — Stream & CORS Fix
- **Replaced curated streams** (`RAD_CURATED`) after SomaFM returned `403 Forbidden` on `GET` requests with 12 verified CORS-open HTTPS MP3 stations: **NTS 1**, **NTS 2**, **FIP Radio / Groove / Jazz / World / Electro / Hip-Hop**, **France Culture**, **Radio Paradise**, **UK Bass Radio**, and **Yojosuknam LoFi**.
- **Decoupled listening from recording:** Live playback now uses a plain `Audio` element (works reliably across iOS Safari & non-CORS streams without Web Audio hijacking), while `● REC TO SAMPLER` captures live MP3 chunks directly via `fetch(..., { mode: 'cors' })` + `ReadableStream`, trims to the first MPEG sync frame, and decodes via `smpDecode`.
- **Service Worker (`sw.js`) fix:** Bypassed SW interception for cross-origin non-font requests, audio destinations, and range requests so live radio streams connect directly.
- Bumped `GB_VERSION` to `"v221"` and `sw.js` cache key to `'gb-v221'`.

## [v220] - 2026-12-23
### Live World Radio Sampler
- **New `RADIO` tab in the Sample sheet (`BROWSE | RADIO | EDIT | PRESETS`)** for `Sampler`, `Looper`, and `Mangle` tracks:
  - **12 Curated CORS-Safe Streams (`RAD_CURATED`):** Instant one-tap SomaFM channels (`Groove Salad`, `Drone Zone`, `Secret Agent`, `Space Station`, `Sonic Universe`, `Lush`, `DEF CON Radio`, `Suburbs of Goa`, `Beat Blender`, `Deep Space One`, `CliqHop IDM`, `Seven Inch Soul`) guaranteed to support browser audio capture.
  - **Global Radio Browser Directory (`radSearch`):** Browse worldwide HTTPS stations by genre tag (`JAZZ`, `SOUL`, `DUB`, `TALK`, `WORLD`, `AMBIENT`, `ELECTRO`), search by station name, paste any custom `https://` stream URL, or hit `🎲 RANDOM` to channel-surf.
  - **Direct-to-Sampler Recording (`radRecToggle` / `radRecFinish`):** Captures up to 20 seconds of live mono PCM via Web Audio, detects CORS-blocked silent streams with a clear message, resamples to 48 kHz (`SMP_RATE`), levels via `smpLevel`, persists to `REELS` + IndexedDB (`smpIdbPut`), loads straight into the active track, and jumps directly to the `EDIT` waveform tab for chopping or mangling.
  - Auto-stops radio playback cleanly when switching tabs or closing the Sample sheet.
- Documented the tabled Perform Punch-In FX design in `docs/PERFORM_FX_PROPOSAL.md`.
- Bumped `GB_VERSION` to `"v220"` and `sw.js` cache key to `'gb-v220'`.

## [v219] - 2026-12-23
### Breakbeat Generator + 4-Bar Overlapping FX Sequencer
- **New `GEN | CHOP` view toggle on Breaks tracks** (defaulting to `GEN`, while preserving the classic `CHOP` waveform editor one tap away).
- **Deterministic Breakbeat Generator (`brkGenBuild` / `brkGenBake`):**
  - `SEED #` stepper + `NEW` + `MUTATE` (evolves ~24% of Bars 2–4).
  - **Break Mix:** Per-break probability weights across up to 4 loaded source breaks (`0% = OFF`).
  - **Groove Style:** `STRAIGHT`, `JUNGLE`, `2-STEP`, `HALFTIME`, and `BRKCORE` anchor skeletons.
  - **Live `CHOP` (0–100%), `CHUNK` (`1/4`, `1/8`, `1/16`, `MIX`), and `FILLS` (0–100%, every `2B` or `4B`)** — all deterministic per seed and baked directly into native clip notes + `GB.bo` ops.
- **4-Bar Page Strip & Overlapping FX Lanes:**
  - `1B / 2B / 4B` length + `SOLO` bar looping + mini break/FX dot previews on each bar tab (`B1`–`B4`).
  - Tap any step in the 16-step Break Row to cycle its source break & audition immediately.
  - 5 decoupled, swipe-to-paint FX lanes (`REV`, `PITCH`, `REP`, `TAPE`, `CRUSH`) supporting overlapping ranges across `THIS BAR` or `ALL BARS`, with per-FX `AMT` and `CHANCE` sliders and live playhead tracking.
- Bumped `GB_VERSION` to `"v219"` and `sw.js` cache key to `'gb-v219'`.

## [v218] - 2026-12-23
### Remaining Sheets Hardware-Bezel Polish
- **SCALE / KEY sheet (`keySheet`):** Added active key summary bar, 6×2 hardware root-note pad grid (`.key-roots`, with sharp/flat visual recession), and a 2-column `.gdraw-grid` scale picker showing note counts and `NOW` indicator.
- **BOUNCE WAV sheet (`gbBounceSheetHtml`):** Upgraded to `.kv-b` hardware card with `.seg-rail` capture mode & bar-length controls, `.bwact` bounce/download bar, and a `.set-foot` LUFS/peak metering readout.
- **MIDI CONTROLLER (`midiSectionHtml`):** Rebuilt with `.kv-b` Device & Monitor card, `.bwact` Quick Map bar (`MAP 8 KNOBS` / `MAP 16 PADS`), 3-column `.midi-btns` grid, `.seg-rail` bank/scale/clock toggles, and `.tile-del` `CLEAR ALL MAPPINGS`.
- **TRACK HOLD inline presets (`trackSheet`):** Upgraded inline saved-preset rows to `.kv-b` / `.kv-row` hardware styling.
- Bumped `GB_VERSION` to `"v218"` and `sw.js` cache key to `'gb-v218'`.

## [v217] - 2026-12-23
### Settings & Projects Sheet Polish
- **SETTINGS home:** Upgraded to a compact 2-column `.gdraw-grid` hardware tile deck with dedicated vector icons (`setTileIcon`) and live value badges (`SCANLINE`, `PAIRED`, `STRONG`, `1/16`, `LIMIT`), paired with a `.bwact` `↶ UNDO / ↷ REDO` bar, an accent hero `PROJECTS` card showing track count / BPM / key, and a `.set-foot` version bar.
- **PROJECTS sheet:** Upgraded the active project into a recessed `.pjhero` card with `OPEN NOW` badge and live track-color strip, modernized all buttons & project/version cards to flat hardware-bezel surfaces with danger-styled `DELETE` buttons (`.pjdel`), and upgraded the `Files & Backup` actions (`OPEN FILE`, `SAVE THIS`, `BOUNCE`, `BACK UP ALL`) to a 2×2 `.gdraw-grid` tile deck with vector icons.
- Bumped `GB_VERSION` to `"v217"` and `sw.js` cache key to `'gb-v217'`.

## [v216] - 2026-12-23
### Preset Auto-Audition & Header Polish
- Added an optional `PREVIEW` toggle (ON by default, persisted in `gb-pre-aud`) in the `PRESETS` sheet bar so tapping any preset while transport is stopped immediately auditions the sound without closing the drawer:
  - **Pads / Chords / Atmos:** Plays a scale-aware triad in the current song key/scale.
  - **Bass / Wub:** Plays a low root note in the current song key.
  - **Drums / Kits:** Plays a quick Kick → Hat → Snare 3-hit mini-groove.
  - **Breaks / Chopped Sampler:** Triggers slice 0; melodic/looper/mangle sample presets audition automatically once the sample finishes loading.
  - Rapid taps and pressing `PLAY` cleanly cancel queued preview timers.
- Moved active preset names directly onto the `.presetsel` button (for Plaits, Resonator, Wub, InfeKt, and FM) and removed the separate `.pre-sub` line under `.engbtn` for a cleaner header layout.
- Bumped `GB_VERSION` to `"v216"` and `sw.js` cache key to `'gb-v216'`.

## [v215] - 2026-12-23
### Architecture & Tooling
- Extracted the 1.57 MB base64 WebAssembly blob (`GB_WASM`) out of `index.html` into `gb-wasm.js` and added it to `sw.js` precache (`CACHE = 'gb-v215'`). This keeps `index.html` lightweight and prevents huge single-line context overflows.
- Added repository documentation system: `README.md`, expanded `KANBAN.md`, `CHANGELOG.md`, and `docs/ARCHITECTURE.md`.
- Updated `GB_VERSION` to `"v215"`.

### UI & Preset Polish
- Added folder/tag filtering (`.pre-tags`) to the `PRESETS` browser and an inline tag picker (`.pre-savetags`) when saving custom presets.
- Fixed Resonator / `.presetsel` text bleed in mode buttons with proper inner truncation (`text-overflow: ellipsis`) and improved Wavetable chip padding and `.pre-sub` contrast.
- Fixed PERF XY pad X-axis label collision with the default thumb position.
- Removed unused legacy `.eng-grid`, `.kgrid`, and `.kfoot` CSS rules superseded by `.gdraw-grid` and `.bwact`.

## [v214] - 2026-12-23
- Preset System Polish: active preset name shown on `SRC`, inline user preset rename, per-engine `INIT` reset patch, `gb-presets` & favorites included in `PF_PACK` project backup, and starter Sampler/Looper/Mangle/Breaks factory presets.
- Added live mini FM waveform previews in `PRESETS`.
- Unified `SEND TO` and `KITS` sheets to `.gdraw-grid` hardware tiles.

## [v213] - 2026-12-23
- Moved `PRESETS` tab into the top-right Source/Mode sheet across all engines (`TABLES|PRESETS`, `MODES|PRESETS`, `MODELS|PRESETS`, `TYPES|PRESETS`, `KITS|PRESETS`, `BROWSE|EDIT|PRESETS`).
- Restored big engine title (`engbtn`) to pure Engine Selection.

## [v212] - 2026-12-23
- Unified `ENGINE`, `ADD TRACK`, and `FX // ADD EFFECT` sheets to v210 `.gdraw-grid` hardware tiles with dedicated vector icons (`engTileIcon`, `fxTileIcon`).

## [v211] - 2026-12-23
- Unified Preset Engine (`PRE_CURATED`, `gb-presets`, `gb-pre-favs`, `KEEP FX+MOD` toggle OFF by default, `ALL` engine filter, inline `+ SAVE PRESET`).

## [v210] - 2026-12-22
- Introduced `.gdraw-grid` hardware tile styling and Look Lab visual refresh.
