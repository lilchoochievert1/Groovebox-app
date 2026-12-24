# Tomorrow's Groovebox Session Plan

## 1. Quick Fixes & Mixing Polish (Start Here — High Impact, Fast)
- **Mixer Fader Taper (`0 dB` to `-12 dB` sweet spot):**
  - Inspect `faderPos` / `t.mix.vol` (`index.html` line ~5789 & ~13324) and re-shape the console fader taper so ~55–65% of the physical fader travel lives in the musical `0 dB` to `-12 dB` mixing zone (like a real SSL/Ableton console fader) instead of wasting travel below `-20 dB`.
- **Sampled Engine Gain Staging (`Sampler` / `Looper` / `Mangle` / `Breaks` vs. Synths):**
  - Audit `smpLevel` (`index.html` line ~7836, currently targeting `0.22` RMS) and per-engine output scaling in the WASM/JS bridge so sampled tracks sit at the same perceived loudness as Plaits / Wavetable / FM / Wub without having to slam faders to 100%.
- **Live World Radio Sampler — Strictly Recordable Stations Only:**
  - Fix `radVisibleList()` fallback (never fall back to showing `recOk === false` stations when `● REC ONLY` is on), tighten `radProbeCors()` to verify `Content-Type: audio/*` + readable stream bytes (not just `200 OK` on an HTML redirect), and expand `RAD_CURATED` to ~24 verified CORS-open stations across genres (`JAZZ`, `SOUL`, `DUB`, `AMBIENT`, `WORLD`, `TALK`, `ELECTRO`, `LOFI`) so you never hit an unrecordable station.

## 2. Iterate on Half-Finished / Active Projects
- **Breaks Engine (`v219` Breakbeat Generator + 4-Bar FX Sequencer):**
  - Gather hands-on feedback from playing with `GEN` vs `CLASSIC CHOP` (via `SETTINGS > EXPERIMENTS`), refine chop feel, FX lane ergonomics, and any rough edges.
- **Spectral Pad Smear (`Dissolver`) + Auto Key Detect → Sample `EDIT`:**
  - If you like the applet feel (`radio_smear_applet.html`), wire one-tap **`SMEAR TO PAD`** + **`DETECT KEY`** right next to **`Stems`** in Sample `EDIT` so you can go: *Radio Grab → Stem Split or Smear to Pad → Play on `HEX`*.
- **Metallic FM Drum Lab (`Sophie` / `Monomachine`) → Drum Synth / Kit:**
  - Decide whether to add a dedicated **Metallic FM Percussion** mode/presets + pitched Ring Delay to the Drum Synth.

## 3. Recommended Shortlist (Worth Keeping on Radar)
1. **One-Tap Internal Resampling (`RESAMPLE 1–4 BARS → SAMPLER / BREAKS`):** Turns Groovebox into a true SP-404 / Octatrack self-feeding workstation (resample any synth + FX + break chop straight into Sampler/Mangle/Stems/Smear).
2. **Captures & Sample Library Manager:** As Radio, Stems, and Smear recordings pile up in `gb-reels`, a clean view to audition, trim, rename, export WAV, and delete captures will keep the app snappy.
3. **Song Mode / Scene Chain (`SESS → SONG`):** Lightweight `S1 ×4 → S2 ×4 → S3 ×2` arranger + `BOUNCE FULL SONG` when you're ready to finish full tracks.

## Saved Prototypes & Proposals to Revisit Anytime
- `docs/PERFORM_FX_PROPOSAL.md` — Tabled Perform Page Punch-In FX design (1–3 custom Perform pages)
- `docs/mocks/tonnetz-melody-mock.html` — Tonnetz `BAKE PATH` → Shared Chord Spine + Chord-Tone Glow
- `docs/mocks/expressive-play-mock.html` — Expressive Slide Surface (needs slide-vs-strum ergonomics work)
