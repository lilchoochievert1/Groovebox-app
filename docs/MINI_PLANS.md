# Groovebox Mini-Plans

A lightweight log of approved feature mini-plans, kept concise so we always know what was agreed, what shipped, and what was refined in `vX.1` / `vX.2` polish passes.

---

## v244 — `AWAKE` (Monome Norns Dual-Loop Polyrhythmic Sequencer in `GEN`)
- **Status:** Approved & implementing (`v244`)
- **Where it lives:** New **`AWAKE`** tab in melodic `GEN` alongside `PACHINKO`, `CARTESIAN`, and `VOICE` (with existing `ON/OFF`, `DICE`, `BAKE → CLIP`, and `REMOVE`).
- **Dual-Loop Engine (locked to `S.root` / `S.scale`):**
  - **Loop 1 (Notes, 1–8 steps):** Independent length `len1` (default `8`); each step holds a scale degree `1..8` (or `0` = rest), editable by tapping/dragging step bars on the `#000` LCD grid.
  - **Loop 2 (Transpose / Offset, 1–8 steps):** Independent length `len2` (default `5`); each step holds a scale-degree offset `0..7` added to Loop 1 (`8 × 5 = 40`-step evolving cycle).
  - Live dual playhead highlighting both active steps on the LCD grid.
- **Controls & Native `T:` Glyphs:**
  - Row actions: **`RAND 1`**, **`RAND 2`**, **`LEN 1` (`1..8`)**, **`LEN 2` (`1..8`)**.
  - 5 native `T:` telemetry knobs: `Rate` (`T:swRate`, division `1/16`–`1/2`), `Gate` (`T:drumDecay`), `Prob` (`T:paJit`), `Octave` (`T:paSpr`), `Vel` (`T:velSens`).
- **Isolation & Tests:** Bounded `/* AWAKE_GEN_START */ ... /* AWAKE_GEN_END */` block + `tests/awake_gen.test.mjs`.

---

## v245 — `GROOVE` v2 & `GRIDS` Topographic Drum Generator (`GEN`)
- **Status:** Approved & implemented (`v245`)
- **Where it lives:** Drum track `GEN` page (`drumPageGen`), modernized to match melodic `GEN` (`.ghead`/`.gtitle` dropdown, `.seg-rail` Style & Phrase rails, `PRINT 1/2/4 BARS TO SEQ`, `.gdice`, responsive `.shed1`–`.shed5` layout).
- **`GROOVE` v2:** Live `#000` OLED phrase/step monitor (`#grvcv`) with `BAR 1/N` pips, `FILL` / `DROP` badges, and 4-lane clip-vs-drummer matrix, plus 8 custom explanatory `T:` telemetry glyphs (`T:grFill`, `T:grVary`, `T:grGhost`, `T:grRoll`, `T:grOpen`, `T:grDrop`, `T:grFeel`, `T:grShuf`).
- **`GRIDS`:** Pure-JS 5×5 bilinear topographic drum map (25 classic patterns) with draggable `#000` 2D X/Y pad (`#grdxy`), live BD/SD/HH trigger strip, and 5 `T:` knobs (`Kick` `T:gdKick`, `Snare` `T:gdSnare`, `Hats` `T:gdHats`, `Chaos` `T:paJit`, `Shuffle` `T:grShuf`) + `.gdice`.
- **`SEQ` Ghost Cells & Baking:** Faint dashed `.dc.dg` ghost hits and `.dc.dskip` dropped-step indicators on `#dgrid`, plus instant deterministic `drumGenBake` (`PRINT TO SEQ`).
- **Isolation & Tests:** Bounded `/* DRUMGEN_V2_START */ ... /* DRUMGEN_V2_END */` block + `tests/drum_gen.test.mjs`.

---

## v246 → v247 — Sampling Overhaul Phase 1: SP-404 Radio Skip-Back (`⏪ GRAB 30S`)
- **Status:** Shipped (`v247`), replacing `v246` fixed-bar prediction after real-world testing showed fixed-bar auto-stop cuts off phrases if you start 1 bar early.
- **Where it lives:** `SAMPLE // RADIO` deck.
- **How it works:** Tuning any recordable station starts a rolling 30-second FIFO stream ring (`RAD_SKIP_SECS = 30`, capped at 1.8 MB). Listen freely, then tap **`⏪ GRAB 24S`** *after* you hear a great phrase to decode straight into `EDIT` with generous padding before/after — plus free **`● REC`** backup up to 90s.
- **Next Phases:** `v248` (4s Radio `● REC` pre-roll, uncluttered `Start`/`End` waveform + vertical fine-drag, opt-in Warp Pins in `EDIT`, simple key badge, `SET // EXPERIMENTS` `AUTO SYNC | RAW`), `v249` (Norns `MLR` live cut + SP-404 3-band/Mid-Side Isolator).
- **Isolation & Tests:** Bounded `/* RAD_SKIPBACK_START */ ... /* RAD_SKIPBACK_END */` block + `tests/radio_skipback.test.mjs`.

---

## v248 — Sampling Cleanup: 4s Radio Pre-Roll, Clean `Start`/`End`, Fine Drag, Simple Key & `AUTO SYNC | RAW` A/B
- **Status:** Approved & implemented (`v248`)
- **4s Pre-Roll on Radio `● REC`:** Prepends up to 4 seconds from the rolling `RAD_LIVE.skip` buffer (`radSkipTail`) when tapping `● REC`, so starting slightly late never loses Beat 1 (and positions `looper:Start` at the pre-roll boundary in `RAW` mode).
- **Clean Looper Waveform (`Start` & `End` only):** Interior warp pins (`2, 3, 4…`) are hidden and non-interactive by default; deeper warp pin editing moves to an opt-in **`Pins: OFF | ON`** row inside `SAMPLE // EDIT`.
- **Fine `Start`/`End` Control (Zero Extra Buttons):** Existing pinch-to-zoom on the waveform plus vertical-distance fine-drag scaling when pulling a finger vertically away from `Start`/`End`.
- **Simple Read-Only Key Badge:** Bounded `/* SMP_KEY_SIMPLE_START */ ... /* SMP_KEY_SIMPLE_END */` 12-bin FFT chroma detector displays the detected key right next to BPM inside `SAMPLE // EDIT` (e.g., `BPM 118 · F# MIN`).
- **`SET // EXPERIMENTS` A/B (`LOOPER SAMPLE LOAD: AUTO SYNC | RAW`):** Defaults to `AUTO SYNC` (auto-syncs beat grid on load, still fine-draggable) with `RAW` to test loading samples untouched.
- **Isolation & Tests:** `tests/sampling_v248.test.mjs`.

---

## v249 — Stem Splitter v2 (Multi-Scale HPSS, Onset Kick/Bass, Foreground Vox & True Stereo)
- **Status:** Approved & implemented (`v249`)
- **Multi-Scale HPSS & Sharpened Wiener Masks:** Upgraded `smpSplitStems` from narrow 9-tap medians to 13-tap harmonic (~138 ms), 15-tap percussive (~350 Hz), and 15-tap strided background (~310 ms) medians with `p = 2.5` Wiener sharpening.
- **Onset-Gated Kick vs. Harmonic Bass:** Uses low-band (35–165 Hz) positive spectral flux to route kick transients to `DRUMS` while extending `BASS` with sub-fundamental-gated 2nd harmonics (190–420 Hz) for clearer bass definition.
- **Foreground Vocal vs. Background/Stereo Other:** Combines sharpened stereo center-panning with foreground-vs-310ms-background temporal contrast so steady pads and panned instruments stay cleanly in `OTHER`.
- **Anti-Musical-Noise 3×3 Smoothing & True Stereo Preservation:** Adds a zero-allocation 3-frame × 3-bin mask smoother and preserves true stereo `(data, side)` for `DRUMS`, `VOX`, and `OTHER` (fixing the old Mid+Side comb-filtering bug), stored in `REELS` and IndexedDB.
- **Isolation & Tests:** Bounded `/* SMP_STEMS_V2_START */ ... /* SMP_STEMS_V2_END */` block + `tests/stem_splitter.test.mjs`.

---

## v250 — Structural Foundation (Part 1): Non-Blocking Offline DSP Web Worker & Two-Cache Service Worker
- **Status:** Approved & implemented (`v250`)
- **Offline DSP Web Worker (`gb-dsp-worker.js`):** Moves heavy offline DSP (`smpSplitStems`, `smpWsolaRender`, `smpComplexRender`) off the main UI/sequencer thread with transferable `Float32Array` outputs and live progress updates so stem splitting and tempo warping never freeze touch input or hiccup playback.
- **Host Bridge (`DSP_WORKER_START`..`DSP_WORKER_END`):** Clones input `Float32Array`s before transfer (preserving `REELS` buffers), supersedes stale jobs by key on rapid tempo/mode edits, and falls back synchronously if `Worker` is unavailable.
- **Two-Cache Service Worker (`sw.js`):** Splits precaching into versioned `CACHE = 'gb-v250'` (app shell including `gb-dsp-worker.js`) and stable `BANK_CACHE = 'gb-banks-v1'` (the 62 bundled `banks/*.mp4` files), preserving `BANK_CACHE` across app updates so future releases don't re-download ~20 MB of samples.
- **Isolation & Tests:** `gb-dsp-worker.js`, bounded `/* DSP_WORKER_START */ ... /* DSP_WORKER_END */` in `index.html`, updated `scripts/check.mjs` precache & worker validation, and `tests/dsp_worker.test.mjs`.

---

## v252 — Elektron-Style Hold-and-Twist P-Locks (Drums + Melodic, Zero Extra SEQ Buttons)
- **Status:** Approved & implemented (`v252`)
- **Pure Hold-and-Twist Ergonomics (Zero Extra SEQ Buttons):** Extended existing melodic step hold (`holdLock`) to Drum Grid / Pad steps (`holdDrumLock`) — hold any drum or melodic step (~260 ms) and twist any knob (`SRC`/`FILT`/`AMP`/`FX`) to parameter-lock that exact hit.
- **Full Drum P-Locks (`clip.hk`):** Stores per-hit locks in `clip.hk[pad + ':' + step]` (matching `hv`/`hc`/`hr`/`hm`/`hcd`). `gbFire` applies both track-level (`paramList`) and per-pad drum (`t.vals[engine:pad:param]`) locks on that hit and restores base values on the next step via `gbRestoreLocks`.
- **Live Lock Header & Double-Tap Clear:** Upgraded the existing header hold banner (`plockHeaderText`) to display the held step + locked parameter values in real time (`LOCK CH S5 · CUTOFF 82%`), and made double-tapping a locked knob while holding a step clear just that single parameter lock.
- **Visual Lock Dots & Lifecycle:** Added `.dc.lk::after` and `.dc.held` in `styles.css` matching melodic cells, deep-cloned `clip.hk` in `dupPattern`, preserved `hk` in `quantiseClip` and drum hit moves, and cleaned up `hk` when deleting a drum hit.
- **Isolation & Tests:** Bounded `/* PLOCK_V2_START */ ... /* PLOCK_V2_END */` helpers + `tests/plocks.test.mjs`.

