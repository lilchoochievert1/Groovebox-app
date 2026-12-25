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

test('radBarSecs, radBarBeatText, and radTrimToBars compute exact bar-synced lengths with zero-click loop crossfade', () => {
  const block = extractSlice(indexHtml, '/* RAD_BAR_CAP_START */', '/* RAD_BAR_CAP_END */');
  const ctx = {};
  vm.runInNewContext(`${block}; this.out = { radBarSecs, radBarBeatText, radTrimToBars };`, ctx);
  const { radBarSecs, radBarBeatText, radTrimToBars } = ctx.out;

  assert.equal(radBarSecs(4, 120), 8, '4 bars at 120 BPM is exactly 8.0 seconds');
  assert.equal(radBarSecs(2, 120), 4, '2 bars at 120 BPM is exactly 4.0 seconds');
  assert.equal(radBarBeatText(0, 120, 4), '● BAR 1/4 · BT 1');
  assert.equal(radBarBeatText(2.5, 120, 4), '● BAR 2/4 · BT 2');
  assert.equal(radBarBeatText(9.5, 120, 4), '● BAR 4/4 · BT 4', 'Clamps bar counter at targetBars');
  assert.equal(radBarBeatText(2.5, 120, 0), '● BAR 2 · BT 2 · 2.5S', 'FREE mode displays live bar, beat, and seconds');

  // Synthesize a 2.35s stereo buffer at 48 kHz and trim to exact 1 bar (2.0s = 96,000 samples) at 120 BPM
  const sr = 48000;
  const rawLen = Math.round(2.35 * sr);
  const data = new Float32Array(rawLen);
  const side = new Float32Array(rawLen);
  for (let i = 0; i < rawLen; i++) {
    data[i] = Math.sin(2 * Math.PI * 220 * i / sr);
    side[i] = Math.cos(2 * Math.PI * 110 * i / sr) * 0.25;
  }
  // Force a step discontinuity between raw start (0.8) and loop point (-0.8) to verify overlap crossfade smooths wrap
  data[0] = 0.8;
  data[96000 - 1] = -0.8;
  data[96000] = -0.79;
  const res = radTrimToBars(data, side, 1, 120, sr);
  assert.equal(res.trimmed, true);
  assert.equal(res.data.length, 96000, 'Trimmed mono/mid length matches exact 1 bar at 120 BPM');
  assert.equal(res.side.length, 96000, 'Trimmed stereo side length matches exact 1 bar at 120 BPM');
  assert.ok(Math.abs(res.data[0] - res.data[96000 - 1]) < 0.05, 'Loop wrap boundary is sample-continuous with zero click');
});

test('Bar-locked Radio capture UI (2B/4B/8B/FREE), progress bar, and smpradbars action are wired', () => {
  assert.ok(indexHtml.includes('data-act="smpradbars:'), '2B/4B/8B/FREE selector wired in Radio deck');
  assert.ok(indexHtml.includes("case 'smpradbars':"), 'smpradbars action wired in smpAct');
  assert.ok(indexHtml.includes('id="radprog"'), 'Live capture progress bar wired in Radio deck');
  assert.ok(stylesCss.includes('.rad-bars') && stylesCss.includes('.rad-progw'), 'Radio bar-capture CSS present in styles.css');
});
