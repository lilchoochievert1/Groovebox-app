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

function loadStemSplitter() {
  // Pull smpFftInit + smpFft + SMP_STEMS_V2 block together
  const fftStart = indexHtml.indexOf('let SMP_STEM_BUSY = false, _smpFftTbl = null;');
  const v2End = indexHtml.indexOf('/* SMP_STEMS_V2_END */');
  assert.notEqual(fftStart, -1, 'Could not locate smpFftInit block');
  assert.notEqual(v2End, -1, 'Could not locate SMP_STEMS_V2_END');
  const code = indexHtml.slice(fftStart, v2End);
  const ctx = { Float32Array, Uint32Array, SMP_RATE: 48000 };
  vm.runInNewContext(`${code}; this.out = { smpSplitStems };`, ctx);
  return ctx.out.smpSplitStems;
}

function rms(arr, start = 0, end = arr.length) {
  let s = 0;
  for (let i = start; i < end; i++) s += arr[i] * arr[i];
  return Math.sqrt(s / Math.max(1, end - start));
}

test('Stem Splitter v2 conserves energy, preserves true stereo Mid/Side, and isolates drums/bass/vocals/other cleanly', () => {
  const smpSplitStems = loadStemSplitter();
  const sr = 48000, secs = 1.6, n = Math.floor(sr * secs);
  const mid = new Float32Array(n);
  const side = new Float32Array(n);

  // 1) Sustained Bass (0.0s–1.6s): 82 Hz + 164 Hz centered
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    mid[i] += 0.25 * Math.sin(2 * Math.PI * 82 * t) + 0.08 * Math.sin(2 * Math.PI * 164 * t);
  }
  // 2) Sharp Percussive Drum bursts at 0.35s and 0.95s (broadband click/snare)
  let seed = 1337;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 0xffffffff) * 2 - 1; };
  for (const hitSec of [0.35, 0.95]) {
    const h0 = Math.floor(hitSec * sr);
    for (let k = 0; k < Math.floor(0.035 * sr) && h0 + k < n; k++) {
      const env = Math.exp(-k / (0.008 * sr));
      mid[h0 + k] += 0.55 * env * rand();
      side[h0 + k] += 0.15 * env * rand();
    }
  }
  // 3) Centered Dynamic Vocal (0.5s–1.2s): 600 Hz + 1200 Hz with syllable modulation
  for (let i = Math.floor(0.5 * sr); i < Math.floor(1.2 * sr); i++) {
    const t = i / sr;
    const syl = 0.5 + 0.5 * Math.sin(2 * Math.PI * 4.5 * t);
    mid[i] += 0.28 * syl * (Math.sin(2 * Math.PI * 600 * t) + 0.4 * Math.sin(2 * Math.PI * 1200 * t));
  }
  // 4) Wide Stereo Pad (0.0s–1.6s): strong Side channel at 440 Hz + 660 Hz
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const pad = 0.24 * (Math.sin(2 * Math.PI * 440 * t) + 0.7 * Math.sin(2 * Math.PI * 660 * t));
    mid[i] += pad * 0.2;
    side[i] += pad * 0.95;
  }

  const res = smpSplitStems(mid, side);
  assert.ok(res.drums && res.bass && res.vocals && res.other, 'All 4 Mid stems returned');
  assert.ok(res.side && res.side.drums && res.side.vocals && res.side.other, 'True stereo Side channels returned');
  assert.equal(res.side.bass, null, 'Bass remains focused mono');

  // Check finiteness & energy conservation (sum of 4 Mid stems closely reconstructs input Mid)
  let errSq = 0, refSq = 0;
  const margin = 2048;
  for (let i = margin; i < n - margin; i++) {
    const sum = res.drums[i] + res.bass[i] + res.vocals[i] + res.other[i];
    assert.ok(Number.isFinite(sum), 'All output samples are finite');
    const diff = sum - mid[i];
    errSq += diff * diff;
    refSq += mid[i] * mid[i];
  }
  const reconErr = Math.sqrt(errSq / refSq);
  assert.ok(reconErr < 0.08, `Mid reconstruction error (${reconErr.toFixed(4)}) should be < 0.08`);

  // Wide stereo pad energy should live overwhelmingly in OTHER side, not VOCALS side
  const otherSideRms = rms(res.side.other, margin, n - margin);
  const voxSideRms = rms(res.side.vocals, margin, n - margin);
  assert.ok(otherSideRms > voxSideRms * 4, `OTHER side (${otherSideRms.toFixed(3)}) >> VOX side (${voxSideRms.toFixed(3)})`);

  // Sustained bass should dominate BASS stem; drums should capture transient burst
  assert.ok(rms(res.bass, margin, n - margin) > 0.08, 'BASS stem captures sustained low end');
  const hitWinStart = Math.floor(0.345 * sr), hitWinEnd = Math.floor(0.385 * sr);
  assert.ok(rms(res.drums, hitWinStart, hitWinEnd) > rms(res.drums, Math.floor(0.1 * sr), Math.floor(0.25 * sr)) * 3, 'DRUMS stem strongly isolates percussive hits');
  assert.ok(rms(res.vocals, Math.floor(0.55 * sr), Math.floor(1.15 * sr)) > 0.05, 'VOX stem captures centered dynamic vocal');
});

test('smpUseStem persists stereo side channels and uses v2 cache key', () => {
  assert.ok(indexHtml.includes('/* SMP_STEMS_V2_START */'), 'Bounded SMP_STEMS_V2 block present');
  assert.ok(indexHtml.includes('SMP_STEMS.set(baseId, 2)'), 'Stem cache tagged as v2');
  assert.ok(indexHtml.includes('side: stems.side ? stems.side[k] : null'), 'Stereo side stored on split stem reels');
});
