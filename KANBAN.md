# Groovebox Kanban

## Done
- **v219** — Breakbeat Generator + 4-Bar Overlapping FX Sequencer (`GEN | CHOP` toggle on Breaks track defaulting to `GEN`; deterministic `SEED` + `NEW`/`MUTATE`, per-break `BREAK MIX` weights across up to 4 loaded breaks, `GROOVE STYLE` [`STRAIGHT`/`JUNGLE`/`2-STEP`/`HALFTIME`/`BRKCORE`], live `CHOP` & `FILLS` sliders, `CHUNK` size, `1B/2B/4B` + `SOLO` bar pages, tap-to-swap break step row, and 5 swipe-to-paint overlapping FX lanes `REV`/`PITCH`/`REP`/`TAPE`/`CRUSH` with `THIS BAR`/`ALL BARS` + per-FX `AMT`/`CHANCE`)
- **v218** — Remaining Sheets Hardware-Bezel Polish (`SCALE / KEY` 6×2 root pad grid + 2-col `.gdraw-grid` scale picker; `BOUNCE WAV` `.kv-b`/`.seg-rail`/`.bwact` + LUFS metering bar; `MIDI CONTROLLER` `.kv-b` device monitor, `.bwact` quick-map, `.seg-rail` banks/clock, and `.tile-del` clear; `TRACK HOLD` inline preset drawer `.kv-b` polish)
- **v217** — Settings & Projects Sheet Visual Polish (`SETTINGS` single-row `.opt` icon cards, `.bwact` UNDO/REDO bar, hero `PROJECTS` card with track/BPM/key telemetry, `.set-foot` version bar; `PROJECTS` recessed `.pjhero` card with compact `VERSIONS ›` pill, full-width `+ NEW PROJECT` CTA, danger delete styling, and 2×2 `.gdraw-grid` Files & Backup tiles)
- **v216** — Non-destructive Preset Auto-Audition (`PREVIEW` toggle in `PRESETS` persisted in `gb-pre-aud`, undo-safe preview with `APPLY`/`CANCEL` bar and automatic revert on close, smart per-engine preview when stopped) and header alignment (preset name directly on `.presetsel` button, removed `.pre-sub`)
- **v215** — Architecture & UI Polish Pass (extracted 1.57 MB `GB_WASM` into `gb-wasm.js` + `sw.js` precache; added GitHub docs system; bumped `GB_VERSION` to `v215`; fixed PERF XY X-axis label collision; fixed Resonator/`.presetsel` text bleed + `.pre-sub` contrast + Wavetable chip padding; added preset folder/tag filter `.pre-tags` and save tag picker `.pre-savetags`; removed unused `.eng-grid`, `.kgrid`, `.kfoot` CSS)
- **v214** — Preset System Polish (active preset name on `SRC`, inline user preset rename, per-engine `INIT` reset patch, `gb-presets` & favs in `PF_PACK` project backup, starter Sampler/Looper/Mangle/Breaks factory presets), live mini FM waveform previews in `PRESETS`, and unified `SEND TO` & `KITS` sheets to `.gdraw-grid` tiles
- **v213** — Moved `PRESETS` tab into the top-right Source/Mode sheet across all engines (`TABLES|PRESETS`, `MODES|PRESETS`, `MODELS|PRESETS`, `TYPES|PRESETS`, `KITS|PRESETS`, `BROWSE|EDIT|PRESETS`); restored big engine title (`engbtn`) to pure Engine Selection
- **v212** — Unified `ENGINE`, `ADD TRACK`, and `FX // ADD EFFECT` sheets to v210 `.gdraw-grid` hardware tiles with dedicated vector icons (`engTileIcon`, `fxTileIcon`)
- **v211** — Unified Preset Engine (`PRE_CURATED`, `gb-presets`, `gb-pre-favs`, `KEEP FX+MOD` toggle OFF by default, `ALL` engine filter, inline `+ SAVE PRESET`)
- **v210** — `.gdraw-grid` hardware tile visual language & Look Lab refinements

## Up Next
- **Punch-In Performance FX (Perform page)** — PO-33 / SP-404 style 12–16 pad momentary & latched live FX grid (1/4–1/16 Stutter / Sophie-style Beat Repeat, HP/LP Sweep, Reverb Wash, Freeze, Crush, Drive, Dub Echo, Tape/Mute Drop)
- **Live World Radio Sampler** — CORS-safe global radio tuner (Radio Browser + curated recordable streams) inside the Sample Browser with `RANDOM STATION` → `REC TO SAMPLER / LOOPER / MANGLE`
- **Fast Offline DSP Stem Extractor** — In-browser Mid/Side + band/transient stem isolation (`BASS`, `VOCALS/MID`, `SIDES`, `DRUMS`) inside the Sample Editor
- **FM & Metallic Percussion Expansion** — Monomachine / Sophie-inspired metallic FM drum presets, per-voice FM/ring-mod tone shaping & resonant ring delay
- **Practice Mode (Piano & Rhythm Drills)** — Optional scrolling chord / note / rhythm trainer using Groovebox's built-in keys, pads, and synth engines
- Sync with local `roadmap.md` once pushed/shared
- Standalone `.gbpresets` preset pack export/import
- Further modularization of `index.html` (CSS / presets / banks) if needed
