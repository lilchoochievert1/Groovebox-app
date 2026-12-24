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

function extractSlice(source, startMarker, endMarker) {
  const s = source.indexOf(startMarker);
  assert.notEqual(s, -1, `Could not find start marker: ${startMarker}`);
  const e = source.indexOf(endMarker, s);
  assert.notEqual(e, -1, `Could not find end marker: ${endMarker}`);
  return source.slice(s, e);
}

test('WT_ALL preserves original 40 tables and appends the 6 new wavetables with sonic folders', () => {
  const block = extractSlice(indexHtml, 'const WT_AKWF =', 'const WUB_TYPES =');
  const ctx = {};
  vm.runInNewContext(
    `${block}; this.out = { WT_PROC, WT_AKWF, WT_USER, WT_EXTRA, WT_ALL, WT_FOLDERS, WT_CAT, wtFolderOf };`,
    ctx
  );
  const { WT_PROC, WT_AKWF, WT_USER, WT_EXTRA, WT_ALL, WT_FOLDERS, WT_CAT, wtFolderOf } = ctx.out;

  assert.equal(WT_PROC.length, 8);
  assert.equal(WT_AKWF.length, 20);
  assert.equal(WT_USER.length, 12);
  assert.deepEqual(Array.from(WT_EXTRA), ['BASIC SHAPES', 'MODULAR18', 'FFT ADD 2NDS', 'FM FREAK', 'HARM MORPH', '4088']);
  assert.equal(WT_ALL.length, 46);

  // Backwards compatibility: original indices 0..39 unchanged
  assert.equal(WT_ALL[0], 'SAW-SQUARE');
  assert.equal(WT_ALL[8], 'BLEND');
  assert.equal(WT_ALL[28], 'MY SINE-SAW');
  assert.equal(WT_ALL[39], 'MY RND MORPH');

  // New tables appended at 40..45
  assert.equal(WT_ALL[40], 'BASIC SHAPES');
  assert.equal(WT_ALL[41], 'MODULAR18');
  assert.equal(WT_ALL[42], 'FFT ADD 2NDS');
  assert.equal(WT_ALL[43], 'FM FREAK');
  assert.equal(WT_ALL[44], 'HARM MORPH');
  assert.equal(WT_ALL[45], '4088');

  // No "S-TIER" folder; every table belongs to a valid sonic folder
  assert.ok(Array.isArray(WT_FOLDERS) && WT_FOLDERS.length >= 4);
  assert.ok(!WT_FOLDERS.some((f) => /s[- ]?tier/i.test(f)), 'Must not have an S-TIER folder');
  for (let i = 0; i < WT_ALL.length; i++) {
    const folder = wtFolderOf(i);
    assert.ok(WT_FOLDERS.includes(folder), `Table ${i} (${WT_ALL[i]}) has invalid folder: ${folder}`);
    assert.equal(WT_CAT[i], folder);
  }
  assert.equal(wtFolderOf(40), 'ANALOG');
  assert.equal(wtFolderOf(41), 'ANALOG');
  assert.equal(wtFolderOf(42), 'DIGITAL');
  assert.equal(wtFolderOf(43), 'DIGITAL');
  assert.equal(wtFolderOf(44), 'DIGITAL');
  assert.equal(wtFolderOf(45), 'ANALOG');
});

test('Procedural extra wavetable builder produces valid, morphing, band-limited waveforms', () => {
  const block = extractSlice(indexHtml, 'function gbSwtTables()', '/* END_GB_SWT */');
  const ctx = {};
  vm.runInNewContext(`${block}; this.out = { gbSwtTables, gbSwtMk };`, ctx);
  const { gbSwtTables } = ctx.out;
  const tables = gbSwtTables();

  assert.equal(tables.length, 6, 'Should build 6 procedural wavetables');
  for (let t = 0; t < tables.length; t++) {
    const frames = tables[t];
    assert.equal(frames.length, 64, `Table ${t} should have 64 morph frames`);
    let f0 = frames[0];
    let fLast = frames[frames.length - 1];
    assert.equal(f0.length, 256, `Table ${t} frame should have 256 samples`);

    let diffSum = 0;
    for (let f = 0; f < frames.length; f++) {
      const fr = frames[f];
      let peak = 0;
      let sum = 0;
      for (let i = 0; i < fr.length; i++) {
        const s = fr[i];
        assert.ok(Number.isFinite(s), `Table ${t} frame ${f} sample ${i} not finite`);
        const a = Math.abs(s);
        if (a > peak) peak = a;
        sum += s;
      }
      assert.ok(peak > 0.5 && peak <= 1.05, `Table ${t} frame ${f} peak ${peak} out of normalized range`);
      assert.ok(Math.abs(sum / fr.length) < 0.05, `Table ${t} frame ${f} has excessive DC offset`);
    }
    for (let i = 0; i < f0.length; i++) diffSum += Math.abs(f0[i] - fLast[i]);
    assert.ok(diffSum / f0.length > 0.05, `Table ${t} does not morph meaningfully from start to end`);
  }
});

test('gbSwtMk renders audio into gb_ext_buf for new tables and releases cleanly to idle', () => {
  const block = extractSlice(indexHtml, 'function gbSwtTables()', '/* END_GB_SWT */');
  const ctx = {};
  vm.runInNewContext(`${block}; this.out = { gbSwtMk };`, ctx);
  const { gbSwtMk } = ctx.out;

  const mem = new Float32Array(256);
  let extOnState = 0;
  const fakeX = {
    memory: { buffer: mem.buffer },
    gb_ext_buf: () => 0,
    gb_ext_on: (_t, on) => { extOnState = on; },
    gb_wt_frame: (_bank, _pos, len) => {
      // Return a simple sine in memory at byte offset 128*4
      for (let i = 0; i < len; i++) mem[128 + i] = Math.sin((2 * Math.PI * i) / len);
      return 128 * 4;
    },
  };

  const swt = gbSwtMk(48000);
  swt.setOn(0, 1, fakeX);
  swt.set(0, 0, 45); // Table A = 4088
  swt.set(0, 2, 0);  // Table B = SAW-SQUARE (WASM fallback table)
  swt.set(0, 4, 0.5); // Mix 50/50
  swt.set(0, 10, 0.4); // Unison
  swt.set(0, 11, 0.25); // FM
  swt.set(0, 12, 0.2); // Fold
  swt.env(0, 0.01, 0.2, 0.8, 0.05, 0.7);
  swt.note(0, 48, 0.9, 4800);

  let maxAmp = 0;
  for (let b = 0; b < 10; b++) {
    swt.run(fakeX);
    for (let i = 0; i < 128; i++) {
      assert.ok(Number.isFinite(mem[i]), `Non-finite output sample at block ${b}, sample ${i}`);
      const a = Math.abs(mem[i]);
      if (a > maxAmp) maxAmp = a;
    }
  }
  assert.ok(maxAmp > 0.05, `Expected audible output from gbSwtMk, got peak ${maxAmp}`);
  assert.equal(extOnState, 1, 'Expected gb_ext_on(0, 1) while playing');

  // Release and verify it settles to silence and sleeps
  swt.off(0, 48);
  for (let b = 0; b < 600; b++) swt.run(fakeX);
  assert.equal(extOnState, 0, 'Expected gb_ext_on(0, 0) after voices finish and go idle');
});

test('Wavetable browser markup, actions, search handler, and curated presets are wired in index.html', () => {
  assert.match(indexHtml, /const\s+WT_FAV_KEY\s*=\s*['"]gb-wt-favs['"]/);
  assert.match(indexHtml, /id="wtq"/);
  assert.match(indexHtml, /id="wtbody"/);
  assert.match(indexHtml, /data-act="wt-cat:/);
  assert.match(indexHtml, /data-act="wt-fav"/);
  assert.match(indexHtml, /data-act="wt-star:/);
  assert.match(indexHtml, /data-act="wtstep:/);
  assert.match(indexHtml, /f:wt:4088/);
  assert.match(indexHtml, /f:wt:fmfreak/);
});
