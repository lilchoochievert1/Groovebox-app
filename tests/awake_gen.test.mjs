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

test('AWAKE dual-loop engine phases Loop 1 and Loop 2 cleanly, respects rests, and stays locked to S.root/S.scale', () => {
  const block = extractSlice(indexHtml, '/* AWAKE_GEN_START */', '/* AWAKE_GEN_END */');
  const SCALES = { Minor: [0, 2, 3, 5, 7, 8, 10], Major: [0, 2, 4, 5, 7, 9, 11] };
  const S = { root: 2, scale: 'Minor' }; // D Minor
  const ctx = { SCALES, S, Math };
  vm.runInNewContext(`${block}; this.out = { awakeDef, awakeOf, awakeCycle, awakeRand, awakeNote, awakeStep };`, ctx);
  const { awakeDef, awakeOf, awakeCycle, awakeRand, awakeNote, awakeStep } = ctx.out;

  const g = { type: 'awake', base: 48, oct: 2, awake: awakeDef() };
  g.awake.prob = 1.0; // deterministic for cycle test
  assert.equal(awakeCycle(g.awake), 40, 'Default 8x5 loops produce 40-step polyrhythmic cycle');
  assert.equal(awakeNote(g, 0, 3), null, 'Degree 0 produces a rest (null)');

  const allowed = new Set(SCALES.Minor.map(d => (S.root + d) % 12));
  const seq = [];
  for (let i = 0; i < 40; i++) {
    const n = awakeStep(g);
    seq.push(n);
    if (n !== null) {
      assert.ok(n >= 48 && n <= 84, `MIDI note in range: ${n}`);
      assert.ok(allowed.has(n % 12), `Note ${n} (pc ${n % 12}) must belong to D Minor`);
    }
  }
  // Step 3 (0-indexed) has s1[3] = 0 -> rest
  assert.equal(seq[3], null, 'Loop 1 rest at index 3 produces silence');
  // First 8 steps vs next 8 steps must differ because Loop 2 (len 5) has shifted phase!
  assert.notDeepEqual(seq.slice(0, 8), seq.slice(8, 16), 'Polyrhythmic Loop 2 phase shift creates evolving melodies');

  // Repeatability after full 40-step cycle
  const next8 = [];
  for (let i = 0; i < 8; i++) next8.push(awakeStep(g));
  assert.deepEqual(next8, seq.slice(0, 8), 'Full 40-step LCM cycle wraps cleanly');

  // awakeRand mutates loops cleanly within bounds
  awakeRand(g, 1);
  awakeRand(g, 2);
  assert.equal(g.awake.s1.length, 8);
  assert.equal(g.awake.s2.length, 8);
  assert.ok(g.awake.s1.every(v => v >= 0 && v <= 8), 'Randomized Loop 1 degrees in 0..8');
  assert.ok(g.awake.s2.every(v => v >= 0 && v <= 7), 'Randomized Loop 2 offsets in 0..7');
});

test('AWAKE GEN UI, native T: glyphs, dual playhead, and gx_awlen forwarding are wired', () => {
  assert.ok(indexHtml.includes('data-act="gx_add:awake"'), 'AWAKE add button wired in GEN');
  assert.ok(indexHtml.includes("chip('gx_type:awake', 'AWAKE'"), 'AWAKE type switcher wired in GEN');
  assert.ok(indexHtml.includes("if (act.startsWith('gx_')) { genAct(act, x, y); return; }"), 'genAct receives y parameter for gx_awlen');
  assert.ok(indexHtml.includes("K('Prob', () => a.prob"), 'AWAKE Prob knob wired');
  assert.ok(indexHtml.includes("'T:paJit'") && indexHtml.includes("'T:drumDecay'") && indexHtml.includes("'T:velSens'"), 'AWAKE uses native T: telemetry glyphs');
  assert.ok(indexHtml.includes("'brkui', 'awui'"), 'awui theme experiment key allowed in case ab');
  assert.ok(stylesCss.includes('.awbox') && stylesCss.includes('.awrow') && stylesCss.includes('.awc'), 'AWAKE LCD CSS present in styles.css');
});
