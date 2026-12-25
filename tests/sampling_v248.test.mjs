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

function radix2Fft(re, im) {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = -2 * Math.PI / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let cRe = 1, cIm = 0;
      for (let j = 0; j < (len >> 1); j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + (len >> 1)] * cRe - im[i + j + (len >> 1)] * cIm;
        const vIm = re[i + j + (len >> 1)] * cIm + im[i + j + (len >> 1)] * cRe;
        re[i + j] = uRe + vRe; im[i + j] = uIm + vIm;
        re[i + j + (len >> 1)] = uRe - vRe; im[i + j + (len >> 1)] = uIm - vIm;
        const nRe = cRe * wRe - cIm * wIm;
        cIm = cRe * wIm + cIm * wRe;
        cRe = nRe;
      }
    }
  }
}

function synthChord(midis, secs = 1.5, sr = 48000) {
  const n = Math.floor(secs * sr);
  const out = new Float32Array(n);
  const freqs = midis.map(m => 440 * Math.pow(2, (m - 69) / 12));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k];
      s += 0.35 * Math.sin(2 * Math.PI * f * t) + 0.12 * Math.sin(2 * Math.PI * 2 * f * t);
    }
    out[i] = s / freqs.length;
  }
  return out;
}

test('radSkipTail extracts the last 4 seconds of rolling Skip-Back audio for Radio REC pre-roll', () => {
  const block = extractSlice(indexHtml, '/* RAD_SKIPBACK_START */', '/* RAD_SKIPBACK_END */');
  const ctx = { AbortController, Uint8Array, performance: { now: () => 12000 } };
  vm.runInNewContext(`${block}; this.out = { radSkipCreate, radSkipPush, radSkipTail };`, ctx);
  const { radSkipCreate, radSkipPush, radSkipTail } = ctx.out;

  const sk = radSkipCreate({ name: 'NTS 1', url: 'https://example.com' }, 0);
  for (let s = 0; s < 12; s++) {
    const ch = new Uint8Array(10000);
    ch[0] = s;
    radSkipPush(sk, ch, s * 1000);
  }
  const tail = radSkipTail(sk, 4, 12000);
  assert.ok(tail.chunks.length >= 4 && tail.chunks.length <= 5, 'Captures ~4s tail chunks');
  assert.equal(tail.bytes, tail.chunks.length * 10000, 'Byte count matches included chunks');
  assert.ok(tail.secs >= 3.0 && tail.secs <= 4.5, `Reported pre-roll secs (${tail.secs}) is ~4s`);
  assert.equal(tail.chunks[tail.chunks.length - 1][0], 11, 'Latest chunk is preserved at tail end');
});

test('smpSimpleKey detects major and minor tonal centers accurately from audio PCM', () => {
  const block = extractSlice(indexHtml, '/* SMP_KEY_SIMPLE_START */', '/* SMP_KEY_SIMPLE_END */');
  const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const ctx = { Float32Array, Float64Array, NOTE, SMP_RATE: 48000, smpFft: radix2Fft };
  vm.runInNewContext(`${block}; this.out = { smpSimpleKey };`, ctx);
  const { smpSimpleKey } = ctx.out;

  // C Major: C3 (48), C4 (60), E4 (64), G4 (67)
  assert.equal(smpSimpleKey(synthChord([48, 60, 64, 67]), 48000), 'C MAJ');
  // A Minor: A2 (45), A3 (57), C4 (60), E4 (64)
  assert.equal(smpSimpleKey(synthChord([45, 57, 60, 64]), 48000), 'A MIN');
  // F# Minor: F#2 (42), F#3 (54), A3 (57), C#4 (61)
  assert.equal(smpSimpleKey(synthChord([42, 54, 57, 61]), 48000), 'F# MIN');
  // Too short returns empty string safely
  assert.equal(smpSimpleKey(new Float32Array(512), 48000), '');
});

test('v248 Looper cleanup: Experiments A/B toggle, Warp Pins opt-in, and vertical fine-drag scaling are wired', () => {
  assert.ok(indexHtml.includes("opt('ab:lpauto:auto'"), 'Experiments AUTO SYNC option present');
  assert.ok(indexHtml.includes("opt('ab:lpauto:raw'"), 'Experiments RAW option present');
  assert.ok(indexHtml.includes("'lpauto'"), 'lpauto present in Settings ab: allowlists');
  assert.ok(indexHtml.includes("S.theme.lpauto !== 'raw'"), 'smpLoad respects Experiments AUTO SYNC / RAW toggle');
  assert.ok(indexHtml.includes("case 'smplppins': o.showPins = x === '1';"), 'Warp Pins toggle wired in smpAct');
  assert.ok(indexHtml.includes("bwSetRow('Pins'"), 'Warp Pins row lives inside Sample EDIT');
  assert.ok(indexHtml.includes('Math.abs(G.curY - e.clientY)'), 'Vertical-distance fine-drag scaling wired on Start/End');
  assert.ok(indexHtml.includes("keyLbl ? ' · ' + keyLbl : ''"), 'Read-only key badge displayed next to BPM in EDIT');
});
