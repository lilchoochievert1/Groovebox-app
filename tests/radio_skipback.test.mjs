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

test('Radio Skip-Back rolling ring buffer bounds memory/age, reports buffered seconds, and trims to valid MPEG sync', () => {
  const block = extractSlice(indexHtml, '/* RAD_SKIPBACK_START */', '/* RAD_SKIPBACK_END */');
  const ctx = { AbortController, Uint8Array, performance: { now: () => 0 } };
  vm.runInNewContext(`${block}; this.out = { RAD_SKIP_SECS, RAD_SKIP_MAX_BYTES, radSkipCreate, radSkipPush, radSkipSecs, radSkipAssemble };`, ctx);
  const { RAD_SKIP_SECS, RAD_SKIP_MAX_BYTES, radSkipCreate, radSkipPush, radSkipSecs, radSkipAssemble } = ctx.out;

  const sk = radSkipCreate({ name: 'NTS 1', url: 'https://example.com' }, 0);
  // Push 40 seconds of 1-second 20 KB chunks; ring should prune anything older than RAD_SKIP_SECS + 2
  for (let s = 0; s < 40; s++) {
    const ch = new Uint8Array(20000);
    if (s === 8) { ch[50] = 0xff; ch[51] = 0xfb; ch[52] = 0x90; } // valid MPEG sync byte
    radSkipPush(sk, ch, s * 1000);
  }
  const secs = radSkipSecs(sk, 39000);
  assert.equal(secs, RAD_SKIP_SECS, 'Buffered duration caps cleanly at RAD_SKIP_SECS (30s)');
  assert.ok(sk.bytes <= RAD_SKIP_MAX_BYTES, 'Ring buffer enforces byte cap');
  assert.ok(sk.chunks.length <= RAD_SKIP_SECS + 3, 'Old chunks beyond 32s window are pruned');

  // Assemble strips leading garbage bytes before first MPEG frame sync (0xff 0xe0+)
  const sk2 = radSkipCreate({ name: 'FIP', url: 'https://example.com' }, 0);
  const ch = new Uint8Array(5000);
  ch[0] = 0x12; ch[1] = 0x34;
  ch[123] = 0xff; ch[124] = 0xfb;
  radSkipPush(sk2, ch, 1000);
  const out = radSkipAssemble(sk2);
  assert.ok(out && out.length === 5000 - 123, 'radSkipAssemble trims leading partial frame bytes');
  assert.equal(out[0], 0xff);
  assert.equal(out[1], 0xfb);
});

test('Radio Skip-Back ⏪ GRAB button and smpradgrab action are wired cleanly in index.html', () => {
  assert.ok(indexHtml.includes('id="radgrab" data-act="smpradgrab"'), 'Skip-Back ⏪ GRAB button wired in Radio deck');
  assert.ok(indexHtml.includes("case 'smpradgrab': radSkipGrab(); return;"), 'smpradgrab action wired in smpAct');
  assert.ok(indexHtml.includes('radSkipStart(st)'), 'Skip-Back starts automatically when listening to a recordable station');
});
