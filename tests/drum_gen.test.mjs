import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadAppSource } from './load_app_source.mjs';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const indexHtml = loadAppSource();
const stylesCss = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

function extractSlice(source, startMarker, endMarker) {
  const s = source.indexOf(startMarker);
  assert.notEqual(s, -1, `Could not find start marker: ${startMarker}`);
  const e = source.indexOf(endMarker, s);
  assert.notEqual(e, -1, `Could not find end marker: ${endMarker}`);
  return source.slice(s, e);
}

function loadDrumGenContext() {
  const block = extractSlice(indexHtml, '/* DRUMGEN_V2_START */', '/* DRUMGEN_V2_END */');
  const PADS = ['KICK', 'SNARE', 'CLAP', 'CH', 'OH', 'TOM', 'RIM', 'PERC'];
  const pat = s => [...s].map(c => c !== '.');
  const drumClip = rows => ({ hits: PADS.map((_, i) => pat(rows[i] || '................')), notes: [], auto: {} });
  const clipLen = c => (c && c.hits && c.hits[0] ? c.hits[0].length : 16);
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const ctx = {
    Math,
    PADS,
    drumClip,
    clipLen,
    clamp01,
    tracks: [],
    S: { step: 0, bar: 0, playing: false, panes: {}, gBars: 1, gClip: false, gCfg: false, dockOpen: false },
    HAS: {},
    genSeed: () => 123456789,
    document: { addEventListener() {}, querySelectorAll() { return []; }, getElementById() { return null; } },
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame() {},
  };
  vm.runInNewContext(
    `${block}; this.out = { DRUMGEN, GROOVE_STYLES, GROOVE_MAP, GRIDS_NODES, gridsRead, grooveMod, grooveWrite, drumGenPreview, drumGenBake, drummerParams };`,
    ctx
  );
  return ctx.out;
}

test('GRIDS 5x5 topographic map interpolates cleanly, responds to density/X/Y/chaos, and stays deterministic', () => {
  const { DRUMGEN, GRIDS_NODES, gridsRead } = loadDrumGenContext();
  assert.ok(DRUMGEN.grids, 'DRUMGEN.grids must be registered');
  assert.equal(GRIDS_NODES.length, 25, 'GRIDS map has 5x5 = 25 pattern nodes');

  // Bilinear read stays in [0, 255] across corners and interior
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5], [0.33, 0.72]]) {
    for (let ch = 0; ch < 3; ch++) {
      for (let st = 0; st < 16; st++) {
        const v = gridsRead(x, y, ch, st);
        assert.ok(v >= 0 && v <= 255, `gridsRead(${x},${y},${ch},${st}) out of range: ${v}`);
      }
    }
  }

  // Increasing kick density increases or maintains kick hits across a 16-step bar
  const countHits = (bd, sd, hh, x = 0.25, y = 0.35, chaos = 0) => {
    const g = { type: 'grids', seed: 4242, m: { x, y, bd, sd, hh, chaos, shuffle: 0 } };
    let total = 0;
    for (let st = 0; st < 16; st++) total += DRUMGEN.grids.step(null, g, st, 0).length;
    return total;
  };
  assert.equal(countHits(0, 0, 0), 0, 'Zero density across all 3 lanes produces silence');
  const sparse = countHits(0.25, 0.2, 0.2);
  const dense = countHits(0.9, 0.85, 0.9);
  assert.ok(dense > sparse, `Higher density (${dense}) must generate more hits than sparse (${sparse})`);

  // Moving X/Y changes the pattern
  const sig = (x, y) => {
    const g = { type: 'grids', seed: 4242, m: { x, y, bd: 0.55, sd: 0.5, hh: 0.6, chaos: 0, shuffle: 0 } };
    return Array.from({ length: 16 }, (_, st) => DRUMGEN.grids.step(null, g, st, 0).map(h => h[0]).join(',')).join('|');
  };
  assert.notEqual(sig(0, 0), sig(1, 1), 'Opposite corners of the GRIDS map produce distinct grooves');

  // Determinism: same seed/bar/step yields identical hits
  const gA = { type: 'grids', seed: 9999, m: { x: 0.4, y: 0.6, bd: 0.6, sd: 0.5, hh: 0.7, chaos: 0.35, shuffle: 0.2 } };
  const gB = { type: 'grids', seed: 9999, m: { x: 0.4, y: 0.6, bd: 0.6, sd: 0.5, hh: 0.7, chaos: 0.35, shuffle: 0.2 } };
  for (let st = 0; st < 16; st++) {
    assert.deepEqual(DRUMGEN.grids.step(null, gA, st, 2), DRUMGEN.grids.step(null, gB, st, 2), 'GRIDS is deterministic for a given seed & bar');
  }
});

test('drumGenPreview returns ghost hits for both GROOVE and GRIDS, and drumGenBake prints full multi-bar drum clips', () => {
  const { DRUMGEN, grooveWrite, drumGenPreview, drumGenBake } = loadDrumGenContext();

  // GROOVE preview & bake
  const baseClip = { hits: Array.from({ length: 8 }, () => Array(16).fill(false)), hv: {}, hm: {}, hc: {}, notes: [], auto: {} };
  grooveWrite(baseClip, 0); // GARAGE
  const gGroove = { type: 'groove', on: true, seed: 777, m: Object.assign({}, DRUMGEN.groove.defs, { ghost: 0.8, vary: 0.8, fill: 0.95, phrase: 0 }) };
  const prevG = drumGenPreview(gGroove, baseClip, 1); // bar 1 is last bar of 2-bar phrase -> fill active
  assert.ok(prevG.size > 0, 'GROOVE preview emits drummer-added/fill ghost hits for #dgrid');

  const bakedGroove = drumGenBake(gGroove, baseClip, 2);
  assert.equal(bakedGroove.hits[0].length, 32, 'Baking 2 bars creates a 32-step drum clip');
  assert.ok(bakedGroove.hits.some(row => row.some(Boolean)), 'Baked GROOVE clip contains hits');
  assert.ok(Object.keys(bakedGroove.hv || {}).length > 0, 'Baked GROOVE clip preserves velocities');

  // GRIDS preview & bake
  const gGrids = { type: 'grids', on: true, seed: 888, m: Object.assign({}, DRUMGEN.grids.defs, { x: 0.3, y: 0.7, bd: 0.65, sd: 0.55, hh: 0.7, shuffle: 0.3 }) };
  const prevGrids = drumGenPreview(gGrids, null, 0);
  assert.ok(prevGrids.size > 0, 'GRIDS preview emits ghost hits for #dgrid');

  const bakedGrids = drumGenBake(gGrids, null, 2);
  assert.equal(bakedGrids.hits[0].length, 32, 'Baking 2 bars of GRIDS creates a 32-step drum clip');
  assert.ok(bakedGrids.hits[0].some(Boolean) && bakedGrids.hits[3].some(Boolean), 'Baked GRIDS clip contains kick and hat hits');
});

test('GROOVE v2 & GRIDS UI use modern .ghead, .seg-rail, .gdice, custom T: telemetry glyphs, SEQ ghost styling, and responsive .shed rules', () => {
  const customGlyphs = ['grFill', 'grVary', 'grGhost', 'grRoll', 'grOpen', 'grDrop', 'grFeel', 'grShuf', 'gdKick', 'gdSnare', 'gdHats'];
  for (const gl of customGlyphs) {
    assert.ok(indexHtml.includes(`case '${gl}':`), `Custom T: telemetry glyph case '${gl}' must exist`);
    assert.ok(indexHtml.includes(`'T:${gl}'`), `Custom T: telemetry glyph 'T:${gl}' must be wired to a knob`);
  }
  assert.ok(indexHtml.includes('id="grvcv"') && indexHtml.includes('id="grdxy"'), 'GROOVE OLED canvas and GRIDS 2D X/Y pad canvas are rendered');
  assert.ok(indexHtml.includes('drumGenPreview'), 'SEQ #dgrid integrates drumGenPreview for ghost cells');
  assert.ok(stylesCss.includes('.dc.dg') && stylesCss.includes('.grvbox') && stylesCss.includes('.grdbox'), 'SEQ ghost cell and drummer OLED CSS present in styles.css');
  assert.ok(stylesCss.includes('.shed1 .grvbox') && stylesCss.includes('.shed4 .grvbox'), 'Responsive .shed1-.shed4 rules present for drummer OLED');
});
