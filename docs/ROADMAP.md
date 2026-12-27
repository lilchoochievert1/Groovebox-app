# Groovebox — Roadmap

> **Auto-generated from `docs/roadmap.json`** (last synced: `2026-12-26`, `v253`).
> Edit `docs/roadmap.json` and run `python3 web-build/tools/sync_roadmap.py` to update this file and `kanban.html` together.
> For product/design rationale and past reversals, see [`docs/DECISIONS.md`](DECISIONS.md).

## NOW (Active) (1)

- **Mixer SENDS toggle on strip** (`MIX & FX` · `CYCLE 2` · `S`)
  One SENDS toggle on mixer strips to adjust send levels cleanly instead of swiping.

## UP NEXT (10)

- **Per-Track / Per-Bus C++ WASM FX (TAPE, Vult, Comb, Plateau)** (`MIX & FX` · `CYCLE 2` · `L`)
  Add TAPE, Vult ZDF/Wavefolder, Key-Tuned Comb, and Valley Plateau natively into C++ per-track/bus FX, or expose per-bus stereo buffers (gb_bus_l/r) for JS AudioWorklet bus FX.
  *Note: From Groovebox-app KANBAN; C++ source lives here in groovebox.git.*
- **TURING Machine Modulator (MOD -> +)** (`ENGINES` · `CYCLE 2` · `S`)
  Per-track clock-synced shift-register modulator (LOCK, LEN, DIV, SLEW) inside XMODS.
  *Note: Pure JS, ready anytime.*
- **Auto Key Detect + SMEAR TO PAD (Spectral Freeze)** (`SAMPLING` · `SAMPLING` · `M`)
  Refine automatic key detection UI and add SMEAR TO PAD spectral freeze for instant ambient pads from any sample.
  *Note: See docs/AUTO_KEY_DETECT_PROPOSAL.md and docs/mocks/auto-key-detect-mock.html.*
- **Euclidean / Polyrhythmic Generator (EUCLID in GEN)** (`PLAY & SEQ` · `CYCLE 2` · `S`)
  Pure-JS Bjorklund rhythm generator (STEPS, PULSES, ROTATE, PROB) for drums and melodic tracks inside GEN.
- **Pure-JS Per-Track Synth Voice (via gb_ext_buf)** (`ENGINES` · `CYCLE 2` · `M`)
  New per-track synth engine (e.g. West-Coast Buchla Wavefolder / Karplus-Strong Plucked String) feeding straight into existing per-track Filter + FX without recompiling WASM.
- **Breaks Engine (v219) Iteration** (`SAMPLING` · `SAMPLING` · `S`)
  Refine Breakbeat Gen + 4-Bar Overlapping FX Sequencer after hands-on testing vs. CLASSIC CHOP.
  *Note: See docs/TOMORROW_PLAN.md.*
- **First-60s Magic: killer starter grooves** (`UI & PERF` · `CYCLE 2` · `S`)
  Open app -> hit PLAY -> instant balanced groove (plus 2-3 starter templates) so strangers hear the C++ engine quality in 3 seconds.
- **Scenes: names, per-scene tempo, curves** (`UI & PERF` · `CYCLE 2` · `S`)
  Scene names, per-scene tempo, follow actions, and clearer duplicate.
  *Note: Pairs cleanly with SONG auto-export in Bounce to WAV.*
- **Wub: tune types + FILT env/keytrack** (`ENGINES` · `CYCLE 2` · `M`)
  Tune Hollow/Neuro by ear; wire FILT envelope, modes, and key tracking in C++.
- **Internal Resampling (RESAMPLE 1-4 BARS -> SAMPLER / LOOPER / BREAKS)** (`SAMPLING` · `SAMPLING` · `M`)
  Bar-1 quantized capture from Master/Bus/Track + Punch-In FX straight into a clip (pure JS), plus sound-on-sound overdub.
  *Note: See docs/SAMPLING_WORKFLOW.md.*

## BACKLOG (14)

- **Slides & strumming on keys/grid** (`PLAY & SEQ` · `M`)
  GLIDE mode bending held notes + Stylophone-style strumming across keys/pads.
- **Tonnetz -> Chord-Aware Melody & Shared Chord Spine** (`PLAY & SEQ` · `M`)
  BAKE PATH from Tonnetz into a shared 4-bar Chord Spine, live Chord-Tone Glow on GRID/KEYS, Chord-Locked Harp Ribbon, seventh chords, and deterministic Chord-Aware Motif Melody Generator.
  *Note: Interactive prototype at docs/mocks/tonnetz-melody-mock.html.*
- **Swing where you play** (`PLAY & SEQ` · `S`)
  Bring Swing out of SET into sequencer pane / per-track / perform macro.
- **COMP knob on each mixer strip** (`MIX & FX` · `M`)
  One-knob strip compressor (Punch for drums, Smooth for synths).
- **CloudSeed reverb & Airwindows FX** (`MIX & FX` · `M`)
  MIT reverb, Signalsmith chorus/limiter, ducked delay return.
- **Custom Perform Pages / Layout Builder** (`UI & PERF` · `M`)
  Optional multi-page Perform banks on top of v234 layouts (2x6, 4 XY, 1x8, 12P).
- **FM & Metallic Percussion Expansion** (`ENGINES` · `M`)
  Monomachine / Sophie-inspired metallic FM drum presets, per-voice FM/ring-mod tone shaping & resonant ring delay.
- **Practice Mode (Piano & Rhythm Drills)** (`UI & PERF` · `M`)
  Optional scrolling chord / note / rhythm trainer using Groovebox's built-in keys, pads, and synth engines.
- **Audio-to-Highway Drum / Groove Hero** (`PLAY & SEQ` · `L`)
  Drop any MP3/WAV or Radio clip -> split DRUMS stem into 4 bands (Kick/Snare/Hat/Perc) -> playable 4-lane highway with timing feedback and CAPTURE TO SEQ.
- **Standalone .gbpresets Pack Export / Import** (`UI & PERF` · `S`)
  Export and import shareable .gbpresets preset packs independently of full projects.
- **Scope pictures in Plaits/engine menus** (`UI & PERF` · `M`)
  Live wave previews inside engine mode pickers like Wavetable.
- **CHOP: STRETCH, CLOUD, TUNNEL, JUMP & multi-slice drag** (`SAMPLING` · `SAMPLING` · `M`)
  Per-hit granular STRETCH and CLOUD ops, TUNNEL (same beat from another break), JUMP (random beat offset), and swipe-across-slices multi-drag onto the bar.
  *Note: Recovered from docs/archive/BREAKS_PROPOSAL.md.*
- **Project Library: Folders, daily checkpoints & backup nudge** (`UI & PERF` · `S`)
  Organize saved songs into folders (SET, IDEAS, FINISHED), keep 10 automatic daily checkpoints per project, and show a gentle backup reminder.
  *Note: Recovered from docs/archive/PROJECTS_PROPOSAL.md (Sound Browser already has folders from v187.1).*
- **Sampler/Mangle: Sound-on-sound overdub recording** (`SAMPLING` · `SAMPLING` · `M`)
  Layer mic or internal audio directly over an existing reel buffer like a tape looper.
  *Note: Recovered from docs/archive/sampler-proposal.md; pairs nicely with Sampler LOOP / Resample.*

## TABLED (Sampling Path & Big Bets) (4)

- **CHOP: stacks, scramble, KEEP, SHUFFLE** (`SAMPLING` · `SAMPLING` · `M`)
  Rest of docs/archive/BREAKS_PROPOSAL.md (stacks for visual chance, dice/shuffle, KEEP resolved bar).
- **Engines without modes (FM & Wub macros)** (`ENGINES` · `POST-BETA` · `L`)
  Reach full range of FM and Wub through curated macros; keep presets as starting points.
- **Ableton Move native engine port** (`PLATFORMS` · `POST-BETA` · `L`)
  Run C++ engine on Move ARM chip; phone page becomes Wi-Fi screen/editor.
- **GEN // VOICE v2: free-form motif, speaker bleed & UX** (`PLAY & SEQ` · `POST-BETA` · `M`)
  Revisit Voice-to-Sequencer after real-world testing: unstructured motif -> bar-quantized clip, speaker bleed handling (echoCancellation / mute-while-rec), own scale picker for song starts, GEN mini-roll vs SEQ roll decision, and header corner-bracket padding.
  *Note: Tabled 2026-12-22 after v206 live test; v206 stays in GEN as working v1.*

## SHIPPED (41)

- **Sample-Accurate Looper Clock, Linear Stretch & Lean Radio-to-SRC** (`SAMPLING` · `v253` · `M`)
  Timestamped sample-accurate lph sync in AudioWorklet, linear stretch default (no hidden auto-warps), single-stream Radio REC, middle-drag loop window slide, and 4-button Looper SRC bar.
- **Elektron Hold-and-Twist P-Locks (Drums & Melodic + .ktag.lk)** (`PLAY & SEQ` · `v252–v252.2` · `L`)
  Hold any drum or melodic step and twist any knob (zero extra SEQ buttons); floating magenta .ktag.lk value tags over locked knobs, drum P-Locks in LANES, hold-vs-move separation, and restored scanning SEQ playhead.
- **Zero-Build Modularization & Offline DSP Web Worker** (`PLATFORMS` · `v250–v251` · `L`)
  Extracted gb-sampling.js, gb-gen-perf.js, gb-breaks-ui.js, gb-wasm.js, styles.css & gb-bank.js; moved Stem Splitter v2, WSOLA & Complex Stretch into gb-dsp-worker.js; split sw.js into app-shell + stable BANK_CACHE.
- **SP-404 Radio Skip-Back (30s), Stem Splitter v2 & Sampling Cleanup** (`SAMPLING` · `v246–v249` · `L`)
  Always-rolling 30s Radio Skip-Back (GRAB 30S) + 4s REC pre-roll, multi-scale HPSS stereo Stem Splitter v2, Looper fine-drag Start/End, read-only chroma Key badge, and AUTO SYNC | RAW A/B.
- **GROOVE v2 & GRIDS 2D Topographic Drum Generator** (`PLAY & SEQ` · `v245–v245.1` · `M`)
  Upgraded drum GEN with 11 custom geometric T: glyphs, live GROOVE phrase/fill/drop OLED, GRIDS 5x5 bilinear 2D drum map across 25 grooves, SEQ ghost cells, and instant PRINT TO SEQ.
- **AWAKE (Monome Norns Dual-Loop Polyrhythmic Sequencer)** (`PLAY & SEQ` · `v244–v244.3` · `M`)
  Dual-loop drag-to-edit Loop 1 Notes + Loop 2 Offset in GEN with twin phase-orbit OLED (ORBITS | NORNS OG A/B), LCM cycle readout, T: telemetry knobs, and responsive 0/1/2-tool layout.
- **CHAOS Strange Attractor Modulator (MOD -> +) & Glyph Polish** (`ENGINES` · `v242–v243.1` · `M`)
  Per-track RK4 strange attractors (Lorenz/Rossler/Thomas/Pendulum) outputting 3 coupled bipolar Mod Matrix sources (CX/CY/CZ) with 2D phase portrait, full-window MOD editor tabs, and T: glyphs on Master & Bus Sends.
- **Master TAPE MACHINE (GBTAPE) & COMPLEX Spectral Stretch** (`MIX & FX` · `v240–v241` · `L`)
  ChowTape-inspired stereo AudioWorklet Tape FX on MASTER (REEL/CASS/VHS/SP-303, hysteresis Sat, Wow/Flutter, Tone, Chew/hiss, Mix) + Peak-Locked Spectral Phase Vocoder COMPLEX stretch alongside BEATS WSOLA and TAPE.
- **Orientation-Aware EXPR Mod Matrix Tab (KEYS, GRID & HEX)** (`PLAY & SEQ` · `v237–v239` · `M`)
  Addable EXPR XMODS tab with AUTO axis (Y on KEYS/GRID, X on HEX), 0->1 / +/-BI, SPRING | HOLD, Sens knob, and live amber key/pad expression fill.
- **SET // STORAGE Manager, Shared AudioContext & Reliability Suite** (`PLATFORMS` · `v236` · `M`)
  Quota telemetry, per-store breakdown, capture WAV export, safe PRUNE UNUSED STEMS & PRUNE ORPHANS, unified gbAudioCtx(), and reliability test suite.
- **Perform Punch-In FX (2x6) & KO-II AudioWorklet Beat Repeat** (`UI & PERF` · `v234–v235` · `L`)
  Sample-accurate stereo ring-buffer AudioWorklet Punch-In FX (STUT 1/4-1/16, RING REP, RISER REP, TAPE STOP, REVERSE, CHOP GATE), 2x6/4XY/1x8/12P layouts, per-bus XY LATCH, and reuse-first bus chain.
- **Looper Beat Grid, CATCH IN/OUT, Auto Beat Sync & WSOLA Warp Markers** (`SAMPLING` · `v230–v233` · `L`)
  Numbered bar/beat grid, two-tap CATCH IN/OUT, kick-weighted Auto Beat/Downbeat Sync, draggable bar warp pins + stereo WSOLA stretch, live in-sheet Stem A/B audition, and RECORDED IDB folder.
- **Breaks Hardware UI, Radio 90s Scenes & Console Fader Taper** (`MIX & FX` · `v226–v229` · `M`)
  Native hardware UI for Breaks, 90s Radio capture with bar-locked section finder + Send to Scene, piecewise-dB console fader taper (0 to -12 dB sweet spot), loudness match, and glitch-free reroute/sequential numbering.
- **Live World Radio Sampler, Stem Splitter v1, HEX Table & 6 Wavetables** (`SAMPLING` · `v220–v225` · `L`)
  Curated + global CORS-filtered World Radio Sampler in Sample sheet, offline HPSS+M/S Stem Splitter v1, isomorphic HEX Harmonic Table play surface, and 6 new procedural wavetables + folder browser.
- **Breakbeat Generator + 4-Bar FX Seq & Settings/Sheets Bezel Polish** (`SAMPLING` · `v217–v219` · `L`)
  Deterministic Breakbeat Generator (GEN | CHOP) with 4-bar overlapping FX sequencer (REV/PITCH/REP/TAPE/CRUSH), plus hardware-bezel polish for Settings, Projects, Scale, Bounce, MIDI & Track Hold sheets.
- **Unified Preset Browser (Curated, Auto-Audition, Tags & Wave Previews)** (`UI & PERF` · `v211–v216` · `L`)
  PRE_CURATED + user presets + favs across all engines (TABLES|PRESETS, MODES|PRESETS, etc.), non-destructive PREVIEW auto-audition with APPLY/CANCEL, tag filters, inline rename/INIT, and mini FM waveform previews.
- **Universal Hardware Bezel Bottom Drawer & Picker Telemetry Emblems** (`UI & PERF` · `v209–v210` · `M`)
  Unified Quick Picks, Macro MODES, Sampling [MODE/BARS/AUTO], and Change Engine onto 44px 2-col tiles with inline SVG emblems (Macro/Wub/Resonator/Drums/Filter/Play) and 3-level Sample Browser hierarchy.
  *Note: Lab archived in docs/labs/menu-lab-v2.html.*
- **Sampler SLICES v2 + Standalone Looper + Breaks in DRUMS** (`SAMPLING` · `v207–v207.2` · `M`)
  Standalone Looper engine with single-bar [MODE] switcher, Breaks in DRUMS, zero-crossing snap, and 8 per-slice auto-saving macros with SLICE|ALL scope.
  *Note: Lab archived in docs/labs/sampler-eco-lab.html.*
- **GEN // VOICE: Hum & Beatbox to Sequencer** (`PLAY & SEQ` · `v206` · `L`)
  Local YIN pitch tracker (scale snap, octave shift, legato merge) + 3-band Beatbox onset classifier (KIK/SNR/HAT) inside GEN with Alt A Telemetry Pitch Radar, scrolling ribbon, live mini piano roll, 1-bar count-in, and KEEP -> SEQ.
- **Phase-Locked Looper Engine (Nested in Sampler LOOP Mode)** (`SAMPLING` · `v205` · `M`)
  Dedicated C++ gbsm::Looper engine (eng 11) with STRETCH (Hann overlap-add + independent Pitch/Window) & REPITCH, 1B-16B, ÷2/×2, AUTO bar guesser, Ableton-clip auto-play, 8 Looper macros, and 1-tap -> MGL handoff.
- **Mangle v2: Live Per-Pad [Start->End] Windows & Perform LOCK** (`SAMPLING` · `v204` · `M`)
  C++ per-voice [Start, End] regions in sampler.h, live auto-save per pad (1-8) with draggable waveform brackets, removed accidental HOLD-to-save, added Perform LOCK toggle, and aligned SRC dropdowns.
- **Whole-Instrument North Star: OPEN folder tabs, OG dock, DOTTED SEQ & LANES** (`UI & PERF` · `v202–v203.1` · `M`)
  Unified dock & bottom tools, seamless single-box SEQ note capsules on OG dotted warm-gray grid, matte neutral PLAY pads/keys, 88px expanded LANES + telemetry picker glyphs, flush OPEN folder tabs, and organized SET > LOOK menu.
- **Sequencer Pass: lenses, ratchets, trig conditions, per-row Euclidean & sheet dropdowns** (`PLAY & SEQ` · `v201` · `M`)
  Mode-Bar Lenses (NOTE/VEL/RTCH/PROB/NUDGE with drag support), 1x-4x ratchets, Elektron trig conditions, 8-bar clips, polymeter lengths, 1-tap Humanize, per-row Euclidean (drums & synth notes), grouped PATTERN sheet, and Alt B Bottom Sheet dropdowns.
- **Fix multi-track clip start/stop bar alignment on song load** (`PLAY & SEQ` · `v200` · `S`)
  Reset S.bar/S.step/S.sub and track play/queue/start on pjLoadIntoPage, and re-align all active tracks on Stop->Play in togglePlay(). Added clock.test.mjs regression test.
- **Surface polish: SESS, MIX, PERF & AMP/FILT** (`UI & PERF` · `v199` · `M`)
  Hardware Pad Deck clips on SESS, Recessed Hardware Strips with tick-marked faders & segmented LED meters on MIX, Hardware Bezel XY pads with live tracking crosshairs & square reticles on PERF/XYZ, and Precision Scope bezel graphs on AMP/FILT.
- **Menu & Sheet Overhaul + Crisp GEN/MOD knobs** (`UI & PERF` · `v198` · `M`)
  Hardware Bezel sheet headers with breadcrumbs, numbered Grouped Deck Cards with live pills, Inline Key-Value rows + Segmented Rails in SET, 2x2 Tactile Action Tiles + red DELETE bar on Clip/Scene/Track hold menus, stacked GEN CONFIG selects, crisp 56px Pachinko knobs/die, and archived all labs in docs/labs/.
- **Finish Wub + MOD/GEN telemetry glyphs, chrome fixes & Pachinko CONFIG** (`UI & PERF` · `v196–v197` · `S`)
  Completed 100% telemetry glyph coverage across Wub (6 types), Swell, Pachinko, and LFO 1-3; killed duplicate arrows app-wide; fixed Macro LPG DECAY / MODES clipping; decluttered GEN Pachinko into a collapsible CONFIG drawer.
- **Retro-futuristic telemetry glyphs, Display Finish & Track->Bus FX** (`UI & PERF` · `v192–v195.2` · `L`)
  HiDPI 100x100 telemetry glyphs for Resonator (6 modes), all 13 FX, Macro (24 Plaits models), Drums, FILT, Wavetable (live Ableton-style carousel), and FM (all 12 macros + 8 Warp modes); SET > LOOK Glyph display (SCANLINE default + MICRO-DOT/PHOSPHOR/VECTOR); clean Track->Bus FX + Chorus/Delay/Crush DSP upgrades.
- **Dynamic Accordion FX Rack (drag-reorder headers, clean Bus FX)** (`UI & PERF` · `v191` · `M`)
  All FX slots visible without pagination; 1 open with bottom tools, 2 most-recent open without tools or on Bus FX; whole-header tap & drag-reorder; removed redundant Bus Level/Pan.
- **Mutable Rings resonator engine (MIT)** (`ENGINES` · `v190` · `M`)
  Resonator (RES) engine in C++/WASM: all 6 Rings models (Modal, Sympathetic, String, FM Voice, Symp Chord, String Verb), 8 macros, Odd/Even stereo spread, -12 dBFS calibrated.
- **Purposeful Bus Mix chains + dry Drums/Breaks/Bass** (`MIX & FX` · `v189` · `S`)
  One transparent FX chain per bus driven directly by PERF (A: Comp, B: OTT+Drive+Duck, C: EQ+Duck, D: EQ+light Rev/Dly), dry defaults for Drums/Breaks/Wub, and RESET button on Bus FX.
- **DESLOP final pass (consistent menus & gestures)** (`UI & PERF` · `v188.4` · `M`)
  Unified Modern look fonts (Michroma, Doto only on engine titles & track rail, canvas graphs -> Michroma), fixed select arrow, MOD ENV4 clipping at 390px, PERF Z label inset, FILT env spacing.
- **Calibrate loudness across all engines** (`MIX & FX` · `v188.3` · `S`)
  Trimmed Sampler, Mangle, and Breaks calGain to 0.530 (-5.5 dB) in gbweb.cpp so every engine sits at -11.2 to -12.4 dBFS. Also shipped on-grid Clip COPY TO selection.
- **Public Beta Prep: renames + Phone Checklist** (`PLATFORMS` · `v188.3` · `S`)
  Verified clean: Plaits->Macro, Tides->Swell, Marbles->Pachinko, Beads->Grains, Rene->Cartesian; SET > ABOUT credits & licences complete; zero GPL/email in site/.
- **Phone CPU & audio-skipping fix** (`PLATFORMS` · `v188.2` · `M`)
  Eliminated bar-line header/rail layout thrashing, 30fps slider reflows, duplicate knobTick timer, redundant 25Hz sel postMessages, and background-tab loops; widened clock lookahead to 140ms. 8-track WASM bench: 7.88% RT.
- **Bounce to WAV + integrated LUFS** (`MIX & FX` · `v188–188.1` · `M`)
  48 kHz stereo 16-bit PCM WAV export: dedicated Bounce Sheet (SONG auto-scenes with A->B overrides, LOOP 4/8/16, LIVE), global STOP bar, LUFS/peak meter, plus Clip COPY TO multi-select.
- **Folders in Sound Browser & Library** (`UI & PERF` · `v187.1` · `S`)
  Unified FOLDERS with breadcrumbs, hold-to-rename/move/delete, and folder import.
- **Mangle Workbench + 8 Saved Texture Pads** (`SAMPLING` · `v187` · `M`)
  Live waveform scrub, 8 Snapshot Pads, SEED, Freeze knob, SYNC | DRIFT playhead.
- **Sampler SLICES (404 / Koala / Digitakt)** (`SAMPLING` · `v186–186.1` · `M`)
  C++ Choke, tempo-synced Stutter, draggable slice markers + audition, region chop, live MARK, AUTO 8/16, mid-band onset chop.
- **Michroma everywhere + cleaner Sound Browser** (`UI & PERF` · `v185.1` · `S`)
  Fixed look2 font inheritance, 4-slot Breaks, single IMPORT..., cleaner EDIT setting rows.
- **CHOP rebuilt (Breaks workspace)** (`SAMPLING` · `v183–183.4` · `L`)
  4 break strips, slide-and-drop onto bars, bar loop/copy gestures, per-block FX chips.
