import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

function extractSlice(source, startMarker, endMarker) {
  const s = source.indexOf(startMarker);
  assert.notEqual(s, -1, `Could not find start marker: ${startMarker}`);
  const e = source.indexOf(endMarker, s);
  assert.notEqual(e, -1, `Could not find end marker: ${endMarker}`);
  return source.slice(s, e);
}

test('All 4 CHAOS strange attractors stay finite, bounded in [-1, 1], and produce distinct coupled CX/CY/CZ trajectories', () => {
  const block = extractSlice(indexHtml, '/* CHAOS_MOD_START */', '/* CHAOS_MOD_END */');
  const tracks = [{ engine: 'plaits', chaos: { model: 0, rate: 0.65, chaos: 0.65, smooth: 0.1, spread: 0.9, bias: 0.5 } }];
  const ctx = { tracks, performance: { now: () => 0 } };
  vm.runInNewContext(`${block}; this.out = { CHAOS_MODELS, chaosCfgOf, chaosReset, chaosVal, chaosStateOf };`, ctx);
  const { CHAOS_MODELS, chaosCfgOf, chaosReset, chaosVal, chaosStateOf } = ctx.out;
  const t = tracks[0];

  assert.deepEqual(Array.from(CHAOS_MODELS), ['LORENZ', 'ROSSLER', 'THOMAS', 'PENDULUM']);

  for (let m = 0; m < 4; m++) {
    chaosCfgOf(t).model = m;
    chaosReset(0, m, false);
    let minX = 1, maxX = -1, diffXY = 0, diffXZ = 0;
    for (let step = 0; step < 180; step++) {
      const tm = 1 + step * 0.02;
      const cx = chaosVal(t, 'C1', tm);
      const cy = chaosVal(t, 'C2', tm);
      const cz = chaosVal(t, 'C3', tm);
      assert.ok(Number.isFinite(cx) && cx >= -1 && cx <= 1, `Model ${m} CX out of bounds: ${cx}`);
      assert.ok(Number.isFinite(cy) && cy >= -1 && cy <= 1, `Model ${m} CY out of bounds: ${cy}`);
      assert.ok(Number.isFinite(cz) && cz >= -1 && cz <= 1, `Model ${m} CZ out of bounds: ${cz}`);
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      diffXY += Math.abs(cx - cy);
      diffXZ += Math.abs(cx - cz);
    }
    assert.ok(maxX - minX > 0.05, `Model ${CHAOS_MODELS[m]} CX must evolve dynamically (span=${maxX - minX})`);
    assert.ok(diffXY > 1.0 && diffXZ > 1.0, `Model ${CHAOS_MODELS[m]} CX/CY/CZ must be distinct coupled trajectories`);
    assert.ok(chaosStateOf(0).pts.length > 50, `Model ${CHAOS_MODELS[m]} populates 2D phase portrait buffer`);
  }
});

test('CHAOS XMODS tab, CX/CY/CZ columns, and native T: telemetry glyphs on CHAOS & Tape Machine are wired', () => {
  assert.ok(indexHtml.includes("C1: 'CX', C2: 'CY', C3: 'CZ'"), 'CX/CY/CZ registered in SRCS');
  assert.ok(indexHtml.includes("chaos: { label: 'CHAOS', srcs: ['C1', 'C2', 'C3']"), 'chaos registered in XMODS');
  assert.ok(indexHtml.includes("case 'chaos_m':"), 'chaos_m action wired');
  assert.ok(indexHtml.includes("case 'chaos_nudge':"), 'chaos_nudge action wired');
  assert.ok(indexHtml.includes('id="chphase"'), '2D phase portrait canvas wired in CHAOS tab');
  assert.ok(indexHtml.includes("K('Rate', 'rate', 'T:swRate'"), 'CHAOS uses native T: telemetry glyphs');
  assert.ok(indexHtml.includes("tk('sat', 'Sat', 'T:driveCurve'"), 'Tape Machine uses native T: telemetry glyphs');
  assert.ok(indexHtml.includes("case 'modpg': S.modView = (['src', 'add', 'lanes'].includes(x) || !!XMODS[x]) ? x : 'route';"), 'modpg opens full-window editors for all XMODS tabs (EXPR, CHAOS, SWELL, PACHINKO)');
  assert.ok(stylesCss.includes('.chscopes'), 'CHAOS scope grid CSS present in styles.css');
});
