# Proposal: Auto Key Detect (`smpAnalyzeKey`) for Sampler, Looper & Radio

## Problem
When grabbing loops from **World Radio**, importing samples, or recording captures into **Looper** / **Sampler**, Groovebox already auto-detects **BPM & Beat 1** (`smpAnalyzeBeats` + `→ SONG`), but leaves **musical key** to guesswork. Finding the key by ear—especially on drum-heavy breaks or slightly off-pitch vinyl/radio streams—breaks flow when you want to layer synths on `KEYS`, `GRID`, `HEX`, or `TONNETZ`.

## Proposed Design (100% Pure JS — Zero WASM Changes)

### 1. DSP Engine (`smpAnalyzeKey`, ~80–120 ms offline on load/tap)
Reuses Groovebox's existing radix-2 FFT (`smpFft`) and stem caches:
1. **Harmonic-First Input:** If the reel already has cached stems, prefers `::other` + `::bass` (drum-free). Otherwise gates out high-flux percussion frames so kicks/snares don't smear the chroma.
2. **36-Bin Micro-Tuning Pass (`±50¢`):** Maps 65 Hz–2.2 kHz onto ⅓-semitone bins to estimate the sample's cent deviation from A4 = 440 Hz (crucial for sped-up vinyl, tape, and radio streams), shifts chroma bin centers by that offset, and reports `detuneCents`.
3. **Bass-Weighted 12-Bin HPCP + Temperley Key Profiles:** Folds harmonics into 12 pitch classes (`C..B`) with extra weight on the 65–260 Hz bass register to disambiguate relative major/minor (`C Maj` vs `A Min`), then scores all 24 Major/Minor profiles.
4. **Output:** `{ root, scale, label, conf, alt: { root, scale, label, conf }, detuneCents, chroma[12] }`, cached on `r.keyInfo`.

### 2. Groovebox-Native UI Placement
- **Sample `EDIT` Sheet (right below the `BPM` `bwSetRow`):**
  - Compact 12-note **Chroma LCD** bar (`C`..`B`, root lit bright, in-scale notes lit warm) showing the harmonic energy of the clip.
  - Native `bwSetRow` (`KEY F# MIN` or `KEY Eb MAJ +22¢`):
    - **`alt` pill** (e.g. `A MAJ`) — 1-tap toggle to the relative/runner-up key when confidence is close.
    - **`→ SONG`** — Sets `S.root` and `S.scale` to the detected key (lights `.on` when already in sync), immediately locking `KEYS`, `GRID`, `HEX`, `TONNETZ`, and `PACHINKO` to the sample.
    - **`MATCH`** — Computes the shortest semitone shift (`±6 st`) from the sample's key to the current Song Key (`S.root`/`S.scale`) and sets the track's `Pitch` knob (pairs cleanly with `COMPLEX` stretch).
- **`SCALE / KEY` Sheet Badge:**
  - If any active Looper/Sampler track has a detected key, shows a quick 1-tap `FROM TRACK: F# MIN` pill at the top of the `SCALE / KEY` sheet.

### 3. Verification Plan
- Zero-dependency Node 22 unit tests (`tests/key_detect.test.mjs`):
  - Synthesizes clean & drum-layered test signals across Major/Minor keys (including `+22¢` detuned audio) and asserts exact key detection, cent estimation accuracy (`±5¢`), relative-key runner-up, and shortest-path `±6 st` `MATCH` semitone math.
  - Verifies `index.html` UI/action wiring and `node scripts/check.mjs` green.
- **Interactive Mock:** `docs/mocks/auto-key-detect-mock.html` (Groovebox-styled UI + live Web Audio loop audition + `SONG KEY` jam pads + file import).
