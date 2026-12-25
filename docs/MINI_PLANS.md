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

## v246 — Sampling Overhaul Phase 1: Bar-Locked Radio Capture
- **Status:** Approved & shipped (`v246`); Phases 2–5 (`LAZY WARP` + Click Audition, Norns `MLR` Tape-Cut, Dual-Window HPSS + SP-404 Isolator, Auto Key Detect) queued next.
- **Where it lives:** `SAMPLE // RADIO` deck right above the record button.
- **Controls:** `.seg-rail` bar target selector (**`2B | 4B | 8B | FREE`**, default `4B`) + Song BPM & exact target duration badge (`120 BPM · 8.0S`), live **`● BAR 2/4 · BT 3`** counter replacing the old `~B` estimate, and `#radprog` live capture progress bar.
- **Sample-Accurate Trim & Loop Lock:** `radTrimToBars` trims decoded stereo `(data, side)` to exact `N` bars at `S.bpm` with a 3 ms zero-click loop crossfade and sets `o.clipBpm = bpm`, `o.lpBars = targetBars`, `o.lpStart = 0`, `o.lpEnd = 1` automatically.
- **Isolation & Tests:** Bounded `/* RAD_BAR_CAP_START */ ... /* RAD_BAR_CAP_END */` block + `tests/radio_bar_cap.test.mjs`.

