# Proposal: `CHAOS` — Strange Attractor Modulator (`MOD → +`)

## Why `CHAOS` (vs. `RANDOM` / Marbles)?
Groovebox already has **Marbles (`RANDOM`)** for clocked, stepped, and Turing-style looping random voltages, and **Tides 2 (`SWELL`)** for looping/AD/AR slopes.

**`CHAOS`** fills the missing Eurorack niche inspired by **Nonlinearcircuits Triple Sloths** and **Vult Caudal**: **continuous, deterministic 3D nonlinear differential-equation attractors**. Instead of stepped random jumps or mechanical LFO cycles, `CHAOS` produces **three organically coupled, never-repeating, self-similar trajectories (`CX`, `CY`, `CZ`)** that orbit around dual lobes, spiral, and flip unpredictably — making synths, filters, wavetables, and stereo fields breathe like living weather.

---

## Architecture (Zero WASM Recompile)
- **Per-track `XMODS` entry (`XMODS.chaos`)** — added via **`+`** on the `MOD` page just like `EXPR`, `SWELL`, and `RANDOM`.
- **3 Coupled Mod Matrix Columns (`C1`, `C2`, `C3` → `CX`, `CY`, `CZ`)** placed on the left of `ROUTING` when added to a track, driving any track/FX parameter via `srcVal(t, src, tm)` → `modOf()`.
- **Pure-JS RK4 Integrator (`chaosStep`)** — evaluated per track at animation/sync rate with clamped `dt`, NaN/divergence guard, and automatic soft-saturation normalization into `[-1, 1]` so it never blows up or stalls CPU.

---

## 4 Strange Attractor Models
1. **`LORENZ`** *(Triple Sloths / Butterfly)* — Classic dual-lobe weather attractor (`σ=10, ρ=28, β=8/3`). Smooth circular orbits with sudden dramatic flips between lobes.
2. **`ROSSLER`** *(Spiral + Spikes)* — Smooth hypnotic spiral on `CX`/`CY` paired with occasional sharp vertical spikes on `CZ` (incredible for organic filter pings and accent swells).
3. **`THOMAS`** *(Cyclical Labyrinth)* — 3-way symmetric cyclical attractor (`dx = sin(y) - b·x`). Silky, balanced 3-axis ambient drift with zero harsh jumps.
4. **`PENDULUM`** *(Vult Caudal / Double Pendulum)* — Mechanical coupled double-pendulum physics: bursts of wild kinetic energy that naturally settle into slow swinging arcs.

---

## Controls & UI (`MOD → CHAOS` Tab)
Matches Groovebox's exact `MOD` page hardware layout:
- **Top Scope (`mscope`):** Live scrolling 3-trace waveform (`CX`, `CY`, `CZ` in muted hardware tones `#d48a6a`, `#c9a86a`, `#7eb8a8`) paired with a compact **2D Phase Portrait** (`X` vs `Y`/`Z`) on the right so you can see the attractor's orbit live.
- **Row 1:** `.seg-rail` model selector (`LORENZ | ROSSLER | THOMAS | PENDULUM`) + `⚡ NUDGE` (kick orbit) + `REMOVE`.
- **Row 2 (`.knobs` — 5 Groovebox rotary canvas knobs):**
  1. **`Rate`** — Geological *Sloths* drift (`0.03×`) up to rapid flutter (`8×`)
  2. **`Chaos`** — Bifurcation / energy parameter (calm periodic orbit → full chaotic flipping)
  3. **`Smooth`** — Output inertia / slew damping
  4. **`Spread`** — Bipolar output range (`0–100%`)
  5. **`Bias`** — DC offset (`-50%` to `+50%`)

---

## Persistence & Tests
- Stored per track in `t.chaos = { model, rate, chaos, smooth, spread, bias }` and `t.xmods` (fully backwards-compatible with `PF_PACK`).
- Unit tests (`tests/chaos_mod.test.mjs`) verifying all 4 RK4 attractors stay finite and bounded in `[-1, 1]`, produce distinct non-constant coupled `CX/CY/CZ` trajectories, respond to `NUDGE`, and wire cleanly into `XMODS`, `SRCS`, `MOD_SRCS`, and `srcVal()`.
