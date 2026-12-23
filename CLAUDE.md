# Groovebox Agent Instructions

Before making any code changes in this repository:

1. Read [`.claude/skills/develop-groovebox/SKILL.md`](.claude/skills/develop-groovebox/SKILL.md) for development rules, workflow, and release requirements.
2. Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the `index.html` section map, runtime architecture, and persistence keys.

## Hard Rules

- **Never view, grep, or print `gb-wasm.js` in full.** It is a ~1.57 MB single-line base64 WebAssembly bundle (`const GB_WASM = "..."`). Keep it externalized and never inline large base64 blobs back into `index.html`.
- **Always run `node scripts/check.mjs` before committing or pushing.** Fix any failures before pushing to `main`.
