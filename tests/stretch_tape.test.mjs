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

test('gbTapeMk AudioWorklet DSP bypasses cleanly, saturates, modulates stereo wow/flutter, and rolls off HF with tone', () => {
  const block = extractSlice(indexHtml, '/* GB_TAPE_START */', '/* GB_TAPE_END */');
  const ctx = {};
  vm.runInNewContext(`${block}; this.out = { gbTapeMk };`, ctx);
  const { gbTapeMk } = ctx.out;
  const sr = 48000;

  // 1. Bypass (on: false) passes audio through untouched
  const tapeBypass = gbTapeMk(sr);
  const bL = new Float32Array(128), bR = new Float32Array(128);
  for (let i = 0; i < 128; i++) { bL[i] = Math.sin(i * 0.1); bR[i] = Math.cos(i * 0.1); }
  const origL = bL.slice(), origR = bR.slice();
  tapeBypass.run(bL, bR);
  assert.deepEqual(Array.from(bL), Array.from(origL), 'Bypassed tape must not alter L');
  assert.deepEqual(Array.from(bR), Array.from(origR), 'Bypassed tape must not alter R');

  // 2. Active VHS/Cassette processing produces finite stereo audio with L/R wow width
  const tape = gbTapeMk(sr);
  tape.set({ on: true, sat: 0.6, wow: 0.55, flut: 0.35, tone: 0.6, chew: 0.35, mix: 1.0 });
  let peak = 0, diffLR = 0;
  for (let blk = 0; blk < 120; blk++) {
    const L = new Float32Array(128), R = new Float32Array(128);
    for (let i = 0; i < 128; i++) {
      const s = 0.5 * Math.sin((2 * Math.PI * 330 * (blk * 128 + i)) / sr);
      L[i] = s; R[i] = s;
    }
    tape.run(L, R);
    for (let i = 0; i < 128; i++) {
      assert.ok(Number.isFinite(L[i]) && Number.isFinite(R[i]), 'Tape output must remain finite');
      if (Math.abs(L[i]) > peak) peak = Math.abs(L[i]);
      if (blk > 20) diffLR += Math.abs(L[i] - R[i]);
    }
  }
  assert.ok(peak > 0.15 && peak < 2.0, `Tape output should be audible and bounded (peak=${peak})`);
  assert.ok(diffLR > 1.0, `Stereo L/R wow/chew modulation should create real stereo width (diffLR=${diffLR})`);

  // 3. Tone knob rolls off high frequencies (8 kHz test tone)
  const measureHF = (toneVal) => {
    const tp = gbTapeMk(sr);
    tp.set({ on: true, sat: 0, wow: 0, flut: 0, tone: toneVal, chew: 0, mix: 1 });
    let energy = 0;
    for (let blk = 0; blk < 40; blk++) {
      const L = new Float32Array(128), R = new Float32Array(128);
      for (let i = 0; i < 128; i++) {
        const s = 0.5 * Math.sin((2 * Math.PI * 8000 * (blk * 128 + i)) / sr);
        L[i] = s; R[i] = s;
      }
      tp.run(L, R);
      if (blk >= 20) for (let i = 0; i < 128; i++) energy += L[i] * L[i];
    }
    return energy;
  };
  const brightE = measureHF(1.0);
  const darkE = measureHF(0.0);
  assert.ok(darkE < brightE * 0.4, `Dark tape tone must attenuate 8 kHz (dark=${darkE}, bright=${brightE})`);
});

test('smpComplexRender stretches and compresses polyphonic stereo audio while preserving pitch', () => {
  const block = extractSlice(indexHtml, '/* COMPLEX_STRETCH_START */', '/* COMPLEX_STRETCH_END */');
  const SMP_RATE = 48000;
  const ctx = { SMP_RATE };
  vm.runInNewContext(`${block}; this.out = { smpComplexRender };`, ctx);
  const { smpComplexRender } = ctx.out;

  // 0.6s stereo polyphonic chord + transient impulse
  const srcLen = Math.round(SMP_RATE * 0.6);
  const data = new Float32Array(srcLen);
  const side = new Float32Array(srcLen);
  for (let i = 0; i < srcLen; i++) {
    const t = i / SMP_RATE;
    const imp = i < 400 ? Math.exp(-i / 80) * 0.4 : 0;
    data[i] = imp + 0.35 * Math.sin(2 * Math.PI * 440 * t);
    side[i] = 0.2 * Math.sin(2 * Math.PI * 554.37 * t);
  }
  const reel = { data, side };

  // Stretch 0.6s -> 0.9s (1.5x)
  const stretched = smpComplexRender(reel, [0, 0.5, 1], 0.9);
  assert.equal(stretched.data.length, Math.round(0.9 * SMP_RATE));
  assert.ok(stretched.side && stretched.side.length === stretched.data.length, 'Stereo side channel preserved');

  let peakM = 0, peakS = 0, zc = 0;
  const zStart = Math.round(SMP_RATE * 0.25), zEnd = Math.round(SMP_RATE * 0.65);
  for (let i = 0; i < stretched.data.length; i++) {
    assert.ok(Number.isFinite(stretched.data[i]) && Number.isFinite(stretched.side[i]), `Finite sample at ${i}`);
    if (Math.abs(stretched.data[i]) > peakM) peakM = Math.abs(stretched.data[i]);
    if (Math.abs(stretched.side[i]) > peakS) peakS = Math.abs(stretched.side[i]);
    if (i > zStart && i < zEnd && stretched.data[i - 1] <= 0 && stretched.data[i] > 0) zc++;
  }
  assert.ok(peakM > 0.15, `Stretched mid should be audible (peak=${peakM})`);
  assert.ok(peakS > 0.08, `Stretched side should be audible (peak=${peakS})`);

  // Verify pitch preservation of 440 Hz tone during 1.5x stretch (~440 Hz over 0.4s => ~176 rising zero crossings)
  const estHz = zc / ((zEnd - zStart) / SMP_RATE);
  assert.ok(Math.abs(estHz - 440) < 25, `Expected ~440 Hz pitch preserved on 1.5x stretch, got ${estHz.toFixed(1)} Hz`);

  // Compress 0.6s -> 0.4s
  const compressed = smpComplexRender(reel, [0, 1], 0.4);
  assert.equal(compressed.data.length, Math.round(0.4 * SMP_RATE));
});

test('Master Tape Machine UI and Looper COMPLEX | BEATS | TAPE selector are wired', () => {
  assert.ok(indexHtml.includes('TAPE MACHINE'), 'Master TAPE MACHINE card present');
  assert.ok(indexHtml.includes("case 'tape_tog':"), 'tape_tog action wired');
  assert.ok(indexHtml.includes("case 'tape_pre':"), 'tape_pre action wired');
  assert.ok(indexHtml.includes('GBTAPE.run('), 'GBTAPE wired in AudioWorklet process loop');
  assert.ok(indexHtml.includes('st.tape.run('), 'st.tape wired in fallback audio loop');
  assert.ok(indexHtml.includes("['smplpstr:complex', 'COMPLEX'"), 'COMPLEX stretch button wired in Looper EDIT');
  assert.ok(indexHtml.includes("['smplpstr:beats', 'BEATS'"), 'BEATS WSOLA button wired in Looper EDIT');
});
