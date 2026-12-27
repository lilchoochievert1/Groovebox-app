# Groovebox — Product & Design Decision Log

Short, append-only log of key product, UX, and architecture decisions — **especially reversals and trade-offs** — so future sessions (human or AI) never re-propose something already tried and rejected.

**Format:** `Version (Date)` · **Decision** · **Why / Replaced**

---

## v252–v253 (2026-12-25) — Elektron Hold-and-Twist P-Locks & Sample-Accurate Looper Sync
- **Decision:** Added hold-and-twist parameter locking across both Drum (`clip.hk`) and Melodic (`n.k`) steps with zero extra `SEQ` buttons and floating magenta `.ktag.lk` readouts directly over locked knobs. Moved Looper phase sync (`lph`) onto the timestamped AudioWorklet `GB.at` queue for sample-accurate bar alignment, defaulted to clean linear stretch (interior warp pins opt-in via `Pins: ON`), and kept Radio `● REC` on the active Skip-Back stream landing straight on `SRC`.
- **Why / Replaced:** Eliminated the ~100–140 ms early looper jump, hidden auto-warp wobble, and 4s HTTP splice seam, while giving drums full Elektron-style per-step modulation without cluttering the `SEQ` bar.

## v250–v251 (2026-12-25) — Zero-Build Modularization & Offline DSP Web Worker
- **Decision:** Split `Groovebox-app` `index.html` into zero-build ES/script modules (`styles.css`, `gb-bank.js`, `gb-wasm.js`, `gb-sampling.js`, `gb-gen-perf.js`, `gb-breaks-ui.js`) and offloaded Stem Splitter v2, `BEATS` WSOLA, and `COMPLEX` Phase Vocoder to `gb-dsp-worker.js`, with a two-cache Service Worker (`CACHE` + stable `BANK_CACHE`).
- **Why / Replaced:** Cut `index.html` in half for fast remote/mobile iteration, eliminated UI freezes during heavy offline DSP, and stopped app updates from re-downloading ~20 MB of audio banks.

## v244–v249 (2026-12-24–25) — SP-404 Radio Skip-Back, Stem Splitter v2, `AWAKE` & `GROOVE v2 / GRIDS`
- **Decision:** Replaced fixed-bar Radio capture prediction (`v246`) with an always-rolling 30s SP-404 Skip-Back buffer (`⏪ GRAB 30S` + 4s `● REC` pre-roll); upgraded Stem Splitter to multi-scale stereo HPSS v2; added Monome Norns `AWAKE` dual-loop sequencer (`ORBITS | NORNS OG`) and `GROOVE v2` + `GRIDS` 5×5 topographic drum map in `GEN`.
- **Why / Replaced:** Hearing a great radio moment and grabbing it *after* the fact beats guessing bar lengths ahead of time; `AWAKE` and `GRIDS` bring iconic Eurorack/Norns generative workflows directly into `GEN`.

## v234–v243 (2026-12-23–24) — Perform Punch-In FX (`2×6`), `EXPR` & `CHAOS` XMODS, Master `TAPE MACHINE`
- **Decision:** Added 13 AudioWorklet Punch-In FX (KO-II Beat Repeat/Stutter, Tape Stop, Reverse, Chop Gate) with `2×6` default layout and reuse-first bus FX; added orientation-aware `EXPR` (`Y` on `KEYS`/`GRID`, `X` on `HEX`) and `CHAOS` (RK4 strange attractors `CX`/`CY`/`CZ`) as addable `XMODS` tabs; added stereo AudioWorklet `TAPE MACHINE` on `MASTER` and `COMPLEX` spectral stretch.
- **Why / Replaced:** Replaced separate per-track stutter ideas with a zero-WASM-change sample-accurate performance deck, and gave expressive touch + non-repeating chaos modulation first-class Mod Matrix lanes.

## v211–v233 (2026-12-22–23) — Unified Preset Browser, Breakbeat Gen, Live World Radio, `HEX` & Looper WSOLA
- **Decision:** Built the Unified Preset System (`PRE_CURATED`, user presets, favs, tags, non-destructive `PREVIEW` auto-audition, FM wave previews) integrated as a `PRESETS` tab inside every engine's source picker; added deterministic Breakbeat Gen + 4-bar FX seq (`GEN | CHOP`), Live World Radio Sampler + Stem Splitter, `HEX` Harmonic Table play surface, 6 procedural wavetables, console fader taper (`0` to `-12 dB`), and Looper beat grid + `CATCH IN/OUT` + draggable WSOLA warp markers.
- **Why / Replaced:** Fulfilled the unified preset/folder vision from `v209–v210` and rounded out the complete live-sampling + performance ecosystem on `Groovebox-app.git`.

## v209 (2026-12-22) — Universal Hardware Bezel Bottom Drawer (Role-Based Menu Consistency)
- **Decision:** Replaced item-count-based floating popovers and `Macro`'s inline mode takeover with **one universal Hardware Bezel Bottom Drawer** across all engines (`Quick: B`, `Browser: A`, `Params: B`, `Sheets: A`): `44px` 2-col tactile tiles for modes/models/quick picks (`Macro`, `Resonator`, `Wub`, `Play mode`, `Filter`, `FX`, `Sample Mode`, `Loop Length`, `Auto Chop`), preserving wave previews on `FM` and `Wavetable`, and keeping `BROWSE / EDIT` strictly for audio files. Removed redundant Macro modes from `Change Engine` and simplified `LOOP` bar to `[LOOP ▾] · [4B ▾] · [WARP]`.
- **Why / Replaced:** Replaced `v208`'s floating popovers (`.gpop`/`.smpdrop`) and `Macro`'s inline `S.pmodes` takeover so tapping the primary picker button on *any* engine always produces the exact same thumb-reachable drawer, header, motion, and tile geometry.

## v208 (2026-12-22) — 2-Tier Menu Standard (Thumb-Sized Quick Popovers vs. Deep Bottom Sheets)
- **Decision:** Standardized the whole app on a **2-tier menu model**: quick picks (`2–8` items: `MODE ▾`, `AUTO ▾`, `4B ▾`, `Play mode`, `Filter mode`, `Resonator` models, `Wub` types, `FX` types, `LFO` shapes) open as **thumb-sized (`36px` rows, `224px` wide) floating bezel popovers** right beside the control without covering `PLAY`; deep/grouped workspaces (`Sample Browser`, `FM` patches, parameter glyph pickers, `Add Track`, `PATTERN`, `SET`) remain full hardware bezel bottom sheets.
- **Why / Replaced:** Eliminated the inconsistency between sampling's floating popovers and bottom-sheet `<select>` pickers while sizing popover rows up from `26px` to `36px` for comfortable phone thumb use.

## v207.2 (2026-12-22) — Single-Bar Unified Sampling Deck ("Tape vs. Deck" Mental Model)
- **Decision:** Standardized all 4 sample manipulation modes (`1-SHOT`, `SLICES`, `LOOP`, `MANGLE`) on one clean mental model: **top-right sample pill = the audio file ("WHAT")**, **single bar under waveform = live deck controls ("HOW")** starting with a **`[MODE ▾]`** switcher on the left and 3–4 spacious controls beside it (putting `1B–16B / AUTO DETECT` under `[4B ▾]` and `AUTO 4/8/16/CLR + EDIT SCOPE` under `[AUTO ▾]`). Removed the extra 4-way rail and temporary `RAIL | HEADER` A/B toggle.
- **Why / Replaced:** Eliminated the two-layer tax (separate mode rail + action bar) and competing config menus while giving maximum vertical room to the waveform and both rows of 8 macros with zero scrolling.

## v207 (2026-12-22) — Standalone `Looper`, `Breaks → DRUMS`, Alt A Zero-Scroll Toolbar & `SLICES v2`
- **Decision:** Pulled `Looper` (`eng 11`) out into its own top-level engine under `SAMPLING` (`Sampler`, `Looper`, `Mangle`) with 1-tap shared-reel handoff (`→ SMPL`, `→ LOOP`, `→ MGL`), moved `Breaks` to `DRUMS`, adopted the **Alt A** single-row toolbar + `CONFIG ▾` (collapses when a bottom tool is open so all 8 macros fit with zero vertical scrolling at `390×844`), and upgraded `Sampler SLICES` to 8 per-slice auto-saving macros (`Tune`, `Level`, `Pan`, `Attack`, `Decay`, `Filter`, `Stutter`, `Reverse`) with `SLICE | ALL` scope and zero-crossing snap.
- **Why / Replaced:** Replaced the `v205` nested `LOOP` toggle inside Sampler (which added extra toolbar rows and made Sampler's surface busy) and the `v186` 4-macro `SLICES` view. Separating `Sampler` (one-shots & per-slice chops), `Looper` (phase-locked long loops/vocals), and `Mangle` (granular textures) makes every engine's job obvious while keeping 1-tap handoff between all three.

## v206 (2026-12-21) — `GEN // VOICE` (Hum & Beatbox to Sequencer) Inside `GEN` Tab
- **Decision:** Placed Voice-to-Sequencer (`HUM` melodic YIN pitch tracker + `BOX` 3-band beatbox onset classifier) inside the **`GEN`** tab alongside `Pachinko` and `Cartesian`, using the **Alt A** Telemetry Pitch Radar + Scrolling Ribbon + Live Mini Piano Roll layout. Commits quantized notes/hits directly to the active clip via `KEEP → SEQ`.
- **Why / Replaced:** Keeps the `SEQ` toolbar uncluttered while giving Voice the full `#page` height for a crisp, readable phosphor tuner and live quantized preview.

## v205 (2026-12-20) — Dedicated Phase-Locked `Looper` Engine Nested Inside Sampler (`LOOP` Mode)
- **Decision:** Built a dedicated C++ `gbsm::Looper` engine (`eng 11`) sharing the track's reel buffer (`REELS`), nested under Sampler's `ONE-SHOT | SLICES | LOOP` toggle so Looper's 8 time-stretch/phase controls stay completely separate from Sampler's one-shot/slice controls (and can be promoted to a top-level engine anytime in ~15 lines). Loops play Ableton-clip-style phase-locked to the song clock with `1B–16B`, `÷2 / ×2`, `AUTO` bar guesser for unknown-BPM vocals, `STRETCH | REPITCH`, and 1-tap `→ MGL` handoff.
- **Why / Replaced:** Keeps unknown-BPM vocal acapellas and long stems locked in the pocket while trimming `[Start, End]` or auditioning half/double time, without cluttering Sampler's one-shot/slice knobs.

## v204 (2026-12-19) — Mangle Live Per-Pad `[Start → End]` Windows + Perform `LOCK`
- **Decision:** Every Mangle pad (`1–8`) owns its own `[Start, End]` waveform window and all 8 granular macros. Tapping/holding a pad selects and sustains it; dragging `[Start]`/`[End]` handles, scrubbing `Position`, or turning knobs **auto-saves live** to the active pad. Added a **`LOCK`** (Perform Lock) toggle so you can jam live on all macros without overwriting saved pads (tapping any pad snaps back).
- **Why / Replaced:** Replaced `v187`'s `HOLD`-to-save pad snapshots. Holding a pad to sustain a texture accidentally triggered save overwrites, and tweaking knobs before saving got wiped the moment you tapped the pad to audition. Per-pad `[Start, End]` also resolves the tension between slicing and scrubbing without adding another engine.

## v204 (2026-12-19) — Dropped InfeKt Engine from Roadmap
- **Decision:** Dropped the `Wavetable vs InfeKt role split` work and stopped investing in InfeKt.
- **Why / Replaced:** GPL restriction keeps InfeKt out of the shared site anyway, and Wavetable + FM + Wub + Macro + Resonator already cover the synth palette cleanly.

## v203 (2026-12-19) — Whole-Instrument North Star Defaults ("Sculpted Hardware Shell + Recessed Screens")
- **Decision:** Keep the **OG chamfered hardware shell** (`OG` chamfered dock tabs matching top transport & track rail), use **slanted `OPEN` folder tabs** (single-line unbroken ink outline merging into `#page`, zero solid inversion), restore **OG `DOTTED` warm neutral-gray `SEQ`** grid (paired with `v202.1`'s seamless single-box note capsules), and use **neutral charcoal `MATTE` `PLAY` pads/keys** (zero green tint, zero neon glow). Expose all variants (`OPEN/SOLID/CHAMFER`, `OG/RAIL/LED`, `DOTTED/CHARCOAL/SLATE`, `MATTE/LED`) in an organized 3-section `SET > LOOK` menu.
- **Why / Replaced:** `v202` drifted too far toward pitch-black minimal rectangles + green-tinted backlit columns, creating two competing visual styles against the OG chamfered header/tracks. Unifying on *OG chamfered hardware shell + clean recessed interior screens* keeps Groovebox's tactile personality while preserving all layout/readability wins.

## v201–v201.1 (2026-12-19) — Sequencer Mode-Bar Lenses & Stretch-to-Fit Polymeter
- **Decision:** Separated `SEQ` gestures via a collapsible **`NOTE ▾`** lens tray (`NOTE | VEL | RTCH | PROB | NUDGE`). In `NOTE` mode, horizontal drag is *always* note length. `VEL`/`PROB` support vertical drag, `NUDGE` supports L↔R swipe. Added sample-accurate AudioWorklet `1×–4×` ratchets and trig conditions (`1:2..4:4`), 8-bar clips, stretch-to-fit Polymeter (`LOOP LENGTH` slider `1–64`), and kept Euclidean fill inside `PATTERN`.
- **Why / Replaced:** Replaced overloaded drag gestures where long-note dragging conflicted with retrigger/micro-timing, and replaced dead greyed-out polymeter cells with full-width stretched columns.

## v198–v199 (2026-12-18) — Hardware Bezel Sheets, Grouped Cards & Surface Polish
- **Decision:** Standardized all sheets (`SET`, `PATTERN`, `FX`, hold menus) on hardware bezel headers with breadcrumbs (`SET // LOOK`), numbered grouped cards, inline key-value toggles, and 2×2 action tiles + red `DELETE` bar. Polished `SESS` (pad deck), `MIX` (recessed fader strips + LED meters), `PERF`/`XYZ` (reticles + tracking crosshairs), and `AMP`/`FILT` (precision scope graphs). Archived all interactive design labs into `docs/labs/` (private repo only).
- **Why / Replaced:** Replaced inconsistent legacy drawers and mismatched font/border treatments across pages.

## v192–v197 (2026-12-17–18) — Retro-Futuristic Telemetry Glyphs (`100×100` HiDPI) + Display Finish
- **Decision:** Replaced generic waves/icons across all engines, FX, MOD, and GEN with physics-linked `100×100` HiDPI telemetry glyphs (`docs/GLYPH_DESIGN.md`) so the eyes match the ears. Default display finish is **`SCANLINE`** (with `MICRO-DOT`, `PHOSPHOR`, and `VECTOR` in `SET > LOOK`). Kept **`Doto`** bit font *only* on engine/generator titles and the left track rail; **`Michroma`** everywhere else in Modern look.
- **Why / Replaced:** Replaced repetitive sine-wave / sun-icon placeholders and generic 2-bit graphics that didn't communicate what a parameter actually did to the sound.

## v189–v191 (2026-12-17) — Transparent Track → Bus FX Chain & Dynamic Accordion Rack
- **Decision:** One transparent FX chain per bus driven directly by `PERF` (`A` Drums: Comp, `B` Bass: OTT + Drive + Duck, `C` Chords: EQ + Duck, `D` Lead: EQ + light Rev/Dly). Tracks start dry by default and show a **`THIS TRACK → BUS`** scope switcher on their FX page. FX cards use a dynamic accordion (1 open when bottom tools are open, 2 most-recent when tools are closed) with drag-to-reorder headers.
- **Why / Replaced:** Replaced confusing duplicate track+bus effects (e.g., drums/bass getting default reverb sends) and removed redundant Level/Pan from the FX page (already on `MIX`) and up/down reorder buttons.

## v188–v188.3 (2026-12-16) — Bounce to WAV, Phone CPU Budget & `-12 dBFS` Gain Calibration
- **Decision:** Added 48 kHz 16-bit PCM WAV export (`SONG` auto-scenes with `A→B` overrides, `LOOP 4/8/16`, `LIVE`) with integrated LUFS/peak metering; eliminated bar-line DOM thrashing and widened clock lookahead to `140ms` (8-track WASM bench: `7.88%` RT); calibrated all engines to `-11.2 to -12.4 dBFS`.
- **Why / Replaced:** Replaced manual multi-menu recording flows and fixed intermittent phone audio skipping and hot sampler/breaks output levels.
