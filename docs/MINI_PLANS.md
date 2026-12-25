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
- **Next Phases:** `v248` (`Start`/`End` + `+ CLICK` audition + opt-in `LAZY WARP` tap-to-pin), `v249` (Norns `MLR` live cut + SP-404 3-band/Mid-Side Isolator).
- **Isolation & Tests:** Bounded `/* RAD_SKIPBACK_START */ ... /* RAD_SKIPBACK_END */` block + `tests/radio_skipback.test.mjs`.

