# Groovebox Kanban

## Done
- **v216** — Preset Auto-Audition (`PREVIEW` toggle in `PRESETS` persisted in `gb-pre-aud`, smart per-engine preview when stopped: scale-aware triad for pads/chords, low root for bass/Wub, 3-hit kick/hat/snare mini-groove for drums, slice 0 for breaks/chopped samples, async preview after sample load) and header alignment (preset name directly on `.presetsel` button, removed `.pre-sub`)
- **v215** — Architecture & UI Polish Pass (extracted 1.57 MB `GB_WASM` into `gb-wasm.js` + `sw.js` precache; added GitHub docs system; bumped `GB_VERSION` to `v215`; fixed PERF XY X-axis label collision; fixed Resonator/`.presetsel` text bleed + `.pre-sub` contrast + Wavetable chip padding; added preset folder/tag filter `.pre-tags` and save tag picker `.pre-savetags`; removed unused `.eng-grid`, `.kgrid`, `.kfoot` CSS)
- **v214** — Preset System Polish (active preset name on `SRC`, inline user preset rename, per-engine `INIT` reset patch, `gb-presets` & favs in `PF_PACK` project backup, starter Sampler/Looper/Mangle/Breaks factory presets), live mini FM waveform previews in `PRESETS`, and unified `SEND TO` & `KITS` sheets to `.gdraw-grid` tiles
- **v213** — Moved `PRESETS` tab into the top-right Source/Mode sheet across all engines (`TABLES|PRESETS`, `MODES|PRESETS`, `MODELS|PRESETS`, `TYPES|PRESETS`, `KITS|PRESETS`, `BROWSE|EDIT|PRESETS`); restored big engine title (`engbtn`) to pure Engine Selection
- **v212** — Unified `ENGINE`, `ADD TRACK`, and `FX // ADD EFFECT` sheets to v210 `.gdraw-grid` hardware tiles with dedicated vector icons (`engTileIcon`, `fxTileIcon`)
- **v211** — Unified Preset Engine (`PRE_CURATED`, `gb-presets`, `gb-pre-favs`, `KEEP FX+MOD` toggle OFF by default, `ALL` engine filter, inline `+ SAVE PRESET`)
- **v210** — `.gdraw-grid` hardware tile visual language & Look Lab refinements

## Up Next
- Sync with local `roadmap.md` once pushed/shared
- Standalone `.gbpresets` preset pack export/import
- Settings & Projects sheet visual polish pass
- Further modularization of `index.html` (CSS / presets / banks) if needed
