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
