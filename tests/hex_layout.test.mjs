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

function extractSlice(source, startMarker, endMarker) {
  const s = source.indexOf(startMarker);
  assert.notEqual(s, -1, `Could not find start marker: ${startMarker}`);
  const e = source.indexOf(endMarker, s);
  assert.notEqual(e, -1, `Could not find end marker: ${endMarker}`);
  return source.slice(s, e);
}

function makeHexHarness(theme = {}) {
  const block = extractSlice(indexHtml, 'const HEX = { touches:', 'function hexNoteOn(');
  const ctx = {
    SCALES: { Minor: [0, 2, 3, 5, 7, 8, 10], Major: [0, 2, 4, 5, 7, 9, 11] },
    S: { scale: 'Major', root: 0, octave: 3, theme: { glay: 'scale', hlay: 'harm', ...theme } },
  };
  vm.runInNewContext(`${block}\nthis.out = { hexLayout, hexHit, S };`, ctx);
  return ctx.out;
}

test('Harmonic Table layout preserves 5th/3rd intervals, flat-top orientation, and larger pad radius', () => {
  const { hexLayout } = makeHexHarness({ hlay: 'harm' });
  const mob = hexLayout(390, 240);
  assert.equal(mob.pointy, false);
  assert.ok(mob.R >= 32, `expected larger mobile hex radius >= 32, got ${mob.R}`);

  const desk = hexLayout(720, 300);
  assert.ok(desk.R >= 42, `expected larger desktop hex radius >= 42, got ${desk.R}`);

  const byKey = new Map(desk.hexes.map(h => [h.key, h]));
  const c = byKey.get('0,0');
  assert.ok(c, 'center hex (0,0) should exist');
  assert.equal(c.midi, 48); // C3
  assert.equal(byKey.get('0,-1').midi - c.midi, 7, 'straight up should be +7 (P5)');
  assert.equal(byKey.get('1,-1').midi - c.midi, 4, 'up-right should be +4 (M3)');
  assert.equal(byKey.get('1,0').midi - c.midi, -3, 'down-right should be -3 (m3)');
});

test('Wicki-Hayden layout uses pointy-top hexes with +2 right, +7 up-right, +5 up-left, and +12 two rows up', () => {
  const { hexLayout, hexHit } = makeHexHarness({ hlay: 'wicki' });
  const L = hexLayout(720, 340);
  assert.equal(L.pointy, true);

  const byKey = new Map(L.hexes.map(h => [h.key, h]));
  const c = byKey.get('0,0');
  assert.ok(c, 'center hex (0,0) should exist');
  assert.equal(c.midi, 48);

  const right = byKey.get('1,0');
  const upRight = byKey.get('1,-1');
  const upLeft = byKey.get('0,-1');
  const octUp = byKey.get('1,-2');

  assert.equal(right.midi - c.midi, 2, 'straight right should be +2 (whole tone)');
  assert.equal(Math.round(right.y - c.y), 0, 'straight right should share the same row y');
  assert.equal(upRight.midi - c.midi, 7, 'up-right should be +7 (P5)');
  assert.equal(upLeft.midi - c.midi, 5, 'up-left should be +5 (P4)');
  assert.equal(octUp.midi - c.midi, 12, 'two rows up should be +12 (exact octave)');
  assert.ok(Math.abs(octUp.x - c.x) < 1e-6, 'two rows up should align vertically with center hex');

  // Horizontal row should strictly ascend with zero pitch repetition
  const row0 = L.hexes.filter(h => h.r === 0).sort((a, b) => a.x - b.x);
  assert.ok(row0.length >= 6, 'row 0 should span at least 6 hexes on desktop');
  for (let i = 1; i < row0.length; i++) {
    assert.equal(row0[i].midi - row0[i - 1].midi, 2, 'each horizontal step should climb by 2 semitones');
  }

  // Hit testing resolves center of pointy-top hexes accurately
  const hit = hexHit(L, right.x, right.y);
  assert.ok(hit && hit.hx.key === right.key, 'hexHit should resolve pointy-top hex center');
});

test('No hex pad vertices are clipped off the canvas in either layout across mobile and desktop sizes', () => {
  for (const hlay of ['harm', 'wicki']) {
    const { hexLayout } = makeHexHarness({ hlay });
    for (const [w, h] of [[375, 230], [390, 480], [720, 300]]) {
      const L = hexLayout(w, h);
      assert.ok(L.hexes.length > 0, `${hlay} ${w}x${h} should render hexes`);
      const rx = L.pointy ? L.R * Math.sqrt(3) * 0.5 : L.R;
      const ry = L.pointy ? L.R : L.R * Math.sqrt(3) * 0.5;
      for (const hx of L.hexes) {
        assert.ok(hx.x - rx >= 0, `${hlay} ${w}x${h} clipped left at ${hx.x - rx}`);
        assert.ok(hx.x + rx <= w, `${hlay} ${w}x${h} clipped right at ${hx.x + rx}`);
        assert.ok(hx.y - ry >= 0, `${hlay} ${w}x${h} clipped top at ${hx.y - ry}`);
        assert.ok(hx.y + ry <= h, `${hlay} ${w}x${h} clipped bottom at ${hx.y + ry}`);
      }
    }
  }
});

test('HEX HARM / WICKI toggle, action handler, and play mode icon are wired in index.html', () => {
  assert.match(indexHtml, /segBtn\('hlay',\s*\['HARM',\s*'WICKI'\]/);
  assert.match(indexHtml, /case 'hlay':\s*S\.theme\.hlay\s*=\s*S\.theme\.hlay\s*===\s*'wicki'\s*\?\s*'harm'\s*:\s*'wicki'/);
  assert.match(indexHtml, /if \(c\.includes\('PLAY'\) && s === 'HEX'\) return svg\(/);
});
