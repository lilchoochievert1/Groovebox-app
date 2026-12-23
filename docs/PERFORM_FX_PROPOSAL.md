# Perform Page: Punch-In FX Proposal (Tabled for Later)

Captured from v219 design exploration so we can revisit once Breakbeat Gen v219 has had real-world testing.

## Core Idea
Add a PO-33 / SP-404 style **Punch-In Performance FX** surface to the Perform page alongside the existing 4-Bus XY Pads, sharing the same `LATCH | RESET | DROP → SCENE N` bar.

## Layout Options Explored
1. **Perform View Switcher (`XY PADS | PUNCH FX | SPLIT`)**
   - **`XY PADS`:** Existing 2×2 4-Bus macro XY grid (untouched).
   - **`PUNCH FX`:** 12–16 tactile momentary/latched FX pads (`STUT 1/4`, `STUT 1/8`, `STUT 1/16`, `RING REP` [Sophie-style], `HP SWEEP`, `LP SWEEP`, `WASH`, `FREEZE`, `CRUSH`, `OVERDRIVE`, `DUB ECHO`, `TAPE STOP`, `LOW KILL`, `MUTE DROP`).
   - **`SPLIT`:** 1 roomy focused XY pad (top) + 8 core Punch-In FX pads (bottom) for two-thumb simultaneous control.
2. **Custom Perform Pages (User Preference to Explore):**
   - 1–3 customizable Perform pages rather than strictly 1 page per bus, where each page can hold custom XY targets or Punch-In FX targeting `ALL` (full mix) or specific buses.

## DSP Integration Notes (No WASM Rewrite Needed)
- Every track (`0–7`) and bus (`8–11`) already supports 6 live WASM FX slots via `gbSyncChain` (`repeat`, `dj`, `filter`, `reverb`, `beads`, `crush`, `drive`, `delay`, `eq`, `comp`, `ott`, `duck`).
- Pressing a Punch-In pad temporarily injects the FX into the last slot of the target bus(es) (or `ALL` active buses + master-routed tracks) and cleanly restores original chains on release, `RESET`, or `DROP → SCENE N`.
- Pressing `DROP → SCENE N` resets both latched XY pads and latched Punch-In FX on the exact bar line.
