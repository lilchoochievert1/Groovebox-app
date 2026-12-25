import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadAppSource } from './load_app_source.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const indexHtml = loadAppSource();
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

function loadWorkerSandbox() {
  const workerPath = path.join(ROOT, 'gb-dsp-worker.js');
  assert.ok(fs.existsSync(workerPath), 'gb-dsp-worker.js must exist');
  const code = fs.readFileSync(workerPath, 'utf8');
  const messages = [];
  const selfObj = {
    importScripts: () => {},
    postMessage(msg, transfer) {
      messages.push({ msg, transfer: transfer || [] });
    },
    onmessage: null,
  };
  const ctx = {
    self: selfObj,
    Float32Array,
    Int32Array,
    Uint32Array,
    Math,
    Array,
    Object,
    String,
    Error,
    Number,
  };
  vm.runInNewContext(code, ctx, { filename: 'gb-dsp-worker.js' });
  assert.equal(typeof selfObj.onmessage, 'function', 'gb-dsp-worker.js must attach self.onmessage');
  return { selfObj, messages };
}

function loadSyncDspFromIndex() {
  const fftStart = indexHtml.indexOf('function smpFftInit(');
  const stemsEnd = indexHtml.indexOf('/* SMP_STEMS_V2_END */');
  const levelStart = indexHtml.indexOf('function smpLevel(');
  const levelEnd = indexHtml.indexOf('const SMP_FAIL =', levelStart);
  const wsolaStart = indexHtml.indexOf('let _wsolaWin = null;');
  const cxEnd = indexHtml.indexOf('/* COMPLEX_STRETCH_END */');

  assert.ok(fftStart > 0 && stemsEnd > fftStart, 'Could not locate FFT + Stem Splitter v2 block in index.html');
  assert.ok(levelStart > 0 && levelEnd > levelStart, 'Could not locate smpLevel in index.html');
  assert.ok(wsolaStart > 0 && cxEnd > wsolaStart, 'Could not locate WSOLA + Complex Stretch block in index.html');

  const snippet = [
    'const SMP_RATE = 48000;',
    'let _smpFftTbl = null;',
    indexHtml.slice(levelStart, levelEnd),
    indexHtml.slice(fftStart, stemsEnd),
    indexHtml.slice(wsolaStart, cxEnd),
  ].join('\n');

  const ctx = { Float32Array, Int32Array, Uint32Array, Math };
  vm.runInNewContext(snippet, ctx, { filename: 'index-sync-dsp.js' });
  return ctx;
}

function makeTestStereo(sr = 48000, secs = 0.6) {
  const n = Math.floor(sr * secs);
  const data = new Float32Array(n);
  const side = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const kick = (i % 6000) < 350 ? Math.sin(2 * Math.PI * 75 * t) * Math.exp(-(i % 6000) / 140) * 0.6 : 0;
    const bass = Math.sin(2 * Math.PI * 110 * t) * 0.28;
    const vox = Math.sin(2 * Math.PI * 660 * t) * (0.2 + 0.15 * Math.sin(2 * Math.PI * 3.5 * t));
    const pad = Math.sin(2 * Math.PI * 1320 * t) * 0.18;
    data[i] = kick + bass + vox + pad;
    side[i] = pad * 0.65;
  }
  return { data, side };
}

test('gb-dsp-worker.js runs stems with progress, transferables, and exact parity with sync smpSplitStems', () => {
  const { selfObj, messages } = loadWorkerSandbox();
  const sync = loadSyncDspFromIndex();
  const { data, side } = makeTestStereo(48000, 0.5);

  const syncRes = sync.smpSplitStems(new Float32Array(data), new Float32Array(side));

  selfObj.onmessage({
    data: {
      id: 1,
      op: 'stems',
      data: new Float32Array(data),
      side: new Float32Array(side),
      sr: 48000,
    },
  });

  const prog = messages.filter((m) => m.msg && m.msg.type === 'progress');
  const done = messages.find((m) => m.msg && m.msg.id === 1 && m.msg.ok === true);
  assert.ok(prog.length >= 1, 'stems worker job should emit progress updates');
  assert.ok(done, 'stems worker job should post ok result');
  assert.ok(done.transfer.length >= 4, 'stems worker result should transfer output ArrayBuffers');

  for (const k of ['drums', 'bass', 'vocals', 'other']) {
    const a = syncRes[k];
    const b = done.msg.stems[k];
    assert.equal(b.length, a.length, `stem ${k} length must match sync`);
    let maxDiff = 0;
    for (let i = 0; i < a.length; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > maxDiff) maxDiff = d;
    }
    assert.ok(maxDiff < 1e-6, `stem ${k} must match sync smpSplitStems (maxDiff=${maxDiff})`);
  }
  for (const k of ['drums', 'vocals', 'other']) {
    const a = syncRes.side[k];
    const b = done.msg.stems.side[k];
    assert.equal(b.length, a.length, `stereo side ${k} length must match sync`);
    let maxDiff = 0;
    for (let i = 0; i < a.length; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (d > maxDiff) maxDiff = d;
    }
    assert.ok(maxDiff < 1e-6, `stereo side ${k} must match sync (maxDiff=${maxDiff})`);
  }
});

test('gb-dsp-worker.js runs beats (WSOLA) and complex warp with transferables and exact parity', () => {
  const { selfObj, messages } = loadWorkerSandbox();
  const sync = loadSyncDspFromIndex();
  const { data, side } = makeTestStereo(48000, 0.45);
  const warps = [0, 0.25, 0.5, 0.75, 1];
  const targetSecs = 0.52;

  for (const mode of ['beats', 'complex']) {
    messages.length = 0;
    const syncRes = mode === 'beats'
      ? sync.smpWsolaRender({ data: new Float32Array(data), side: new Float32Array(side) }, warps, targetSecs)
      : sync.smpComplexRender({ data: new Float32Array(data), side: new Float32Array(side) }, warps, targetSecs);

    selfObj.onmessage({
      data: {
        id: mode === 'beats' ? 2 : 3,
        op: 'warp',
        mode,
        data: new Float32Array(data),
        side: new Float32Array(side),
        warps,
        targetSecs,
        sr: 48000,
      },
    });

    const done = messages.find((m) => m.msg && m.msg.ok === true && m.msg.op === 'warp');
    assert.ok(done, `${mode} warp job should post ok result`);
    assert.equal(done.transfer.length, 2, `${mode} stereo warp should transfer mid + side ArrayBuffers`);
    assert.equal(done.msg.data.length, syncRes.data.length, `${mode} output length must match sync`);

    let maxDiff = 0;
    for (let i = 0; i < syncRes.data.length; i++) {
      const d = Math.abs(syncRes.data[i] - done.msg.data[i]);
      if (d > maxDiff) maxDiff = d;
    }
    assert.ok(maxDiff < 1e-6, `${mode} mid output must match sync (maxDiff=${maxDiff})`);

    let maxSideDiff = 0;
    for (let i = 0; i < syncRes.side.length; i++) {
      const d = Math.abs(syncRes.side[i] - done.msg.side[i]);
      if (d > maxSideDiff) maxSideDiff = d;
    }
    assert.ok(maxSideDiff < 1e-6, `${mode} side output must match sync (maxSideDiff=${maxSideDiff})`);
  }
});

test('index.html DSP_WORKER bridge clones inputs before transfer, supports job superseding, and falls back synchronously', async () => {
  const sIdx = indexHtml.indexOf('/* DSP_WORKER_START */');
  const eIdx = indexHtml.indexOf('/* DSP_WORKER_END */');
  assert.ok(sIdx > 0 && eIdx > sIdx, 'index.html must contain bounded DSP_WORKER_START..DSP_WORKER_END block');

  const block = indexHtml.slice(sIdx, eIdx);
  assert.ok(block.includes('gb-dsp-worker.js'), 'DSP_WORKER host bridge must reference gb-dsp-worker.js');

  // 1) Mock Worker mode: verify input ArrayBuffer is NOT detached & job superseding works
  const posted = [];
  let lastWorker = null;
  class FakeWorker {
    constructor(url) {
      this.url = url;
      this.onmessage = null;
      this.onerror = null;
      lastWorker = this;
    }
    postMessage(msg, transfer) {
      posted.push({ msg, transfer: transfer || [] });
    }
    terminate() {}
  }

  const ctxWithWorker = {
    Worker: FakeWorker,
    Float32Array,
    Promise,
    Map,
    Error,
    SMP_RATE: 48000,
    smpSplitStems: () => ({ drums: new Float32Array(8), bass: new Float32Array(8), vocals: new Float32Array(8), other: new Float32Array(8), side: null }),
    smpWsolaRender: () => ({ data: new Float32Array(8), side: null }),
    smpComplexRender: () => ({ data: new Float32Array(8), side: null }),
  };
  vm.runInNewContext(block, ctxWithWorker, { filename: 'dsp-worker-bridge.js' });
  assert.equal(typeof ctxWithWorker.dspWorkerRun, 'function', 'dspWorkerRun must be defined');

  const orig = new Float32Array([0.1, 0.2, 0.3, 0.4]);
  const p1 = ctxWithWorker.dspWorkerRun('warp', { mode: 'beats', data: orig, side: null, warps: [0, 1], targetSecs: 0.5 }, { key: 'warp:0' });
  const p2 = ctxWithWorker.dspWorkerRun('warp', { mode: 'complex', data: orig, side: null, warps: [0, 1], targetSecs: 0.5 }, { key: 'warp:0' });

  assert.equal(posted.length, 2, 'Both jobs should post to worker');
  assert.notEqual(posted[0].transfer[0], orig.buffer, 'Host bridge must clone Float32Array before transferring so REELS buffer is never detached');

  // Resolve job 1 (now stale) and job 2 (latest)
  assert.ok(lastWorker, 'FakeWorker should have been instantiated');
  lastWorker.onmessage({ data: { id: posted[0].msg.id, ok: true, op: 'warp', data: new Float32Array([1]), side: null } });
  lastWorker.onmessage({ data: { id: posted[1].msg.id, ok: true, op: 'warp', data: new Float32Array([2]), side: null } });

  const r1 = await p1;
  const r2 = await p2;
  assert.equal(r1.stale, true, 'Superseded job must resolve as stale');
  assert.equal(r2.stale, false, 'Latest job must not be stale');
  assert.equal(r2.data[0], 2, 'Latest job must return its payload');

  // 2) Fallback mode when Worker is unavailable
  let syncCalled = false;
  const ctxNoWorker = {
    Worker: undefined,
    Float32Array,
    Promise,
    Map,
    Error,
    SMP_RATE: 48000,
    smpSplitStems: () => {
      syncCalled = true;
      return { drums: new Float32Array(4), bass: new Float32Array(4), vocals: new Float32Array(4), other: new Float32Array(4), side: null };
    },
    smpWsolaRender: () => ({ data: new Float32Array(4), side: null }),
    smpComplexRender: () => ({ data: new Float32Array(4), side: null }),
  };
  vm.runInNewContext(block, ctxNoWorker, { filename: 'dsp-worker-fallback.js' });
  const fb = await ctxNoWorker.dspWorkerRun('stems', { data: new Float32Array(4), side: null }, { key: 'stems:test' });
  assert.equal(syncCalled, true, 'When Worker is unavailable, dspWorkerRun must fall back synchronously');
  assert.equal(fb.stale, false);
  assert.equal(fb.stems.drums.length, 4);
});

test('sw.js uses two-cache strategy (CACHE for app shell + BANK_CACHE for banks/) and preserves BANK_CACHE on app update', async () => {
  assert.match(swJs, /\bconst\s+CACHE\s*=\s*['"]gb-v/, 'sw.js must define versioned app shell CACHE');
  assert.match(swJs, /\bconst\s+BANK_CACHE\s*=\s*['"]gb-banks-v\d+['"]/, 'sw.js must define separate BANK_CACHE');
  assert.match(swJs, /\bconst\s+BANK_FILES\s*=\s*\[/, 'sw.js must separate BANK_FILES from app FILES');
  assert.ok(swJs.includes('gb-dsp-worker.js'), 'sw.js FILES must precache gb-dsp-worker.js');

  // Simulate activate event in a minimal SW sandbox
  const listeners = {};
  const deleted = [];
  const storedCaches = new Map([
    ['gb-v249', {}],
    ['gb-v250', {}],
    ['gb-banks-v1', {}],
    ['gb-old-junk', {}],
  ]);

  const cacheMatch = swJs.match(/\bconst\s+CACHE\s*=\s*(['"])([^'"]+)\1/);
  const bankCacheMatch = swJs.match(/\bconst\s+BANK_CACHE\s*=\s*(['"])([^'"]+)\1/);
  const currentAppCache = cacheMatch[2];
  const currentBankCache = bankCacheMatch[2];
  storedCaches.set(currentAppCache, {});
  storedCaches.set(currentBankCache, {});

  const swCtx = {
    self: {
      location: { origin: 'https://example.test' },
      addEventListener(evt, fn) { listeners[evt] = fn; },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve() },
    },
    caches: {
      keys: () => Promise.resolve([...storedCaches.keys()]),
      delete: (k) => { deleted.push(k); storedCaches.delete(k); return Promise.resolve(true); },
      open: () => Promise.resolve({ addAll: () => Promise.resolve(), match: () => Promise.resolve(null), add: () => Promise.resolve() }),
    },
    Promise,
    URL,
  };
  vm.runInNewContext(swJs, swCtx, { filename: 'sw.js' });
  assert.equal(typeof listeners.activate, 'function', 'sw.js must register activate listener');

  let waitPromise = null;
  listeners.activate({ waitUntil(p) { waitPromise = p; } });
  await waitPromise;

  assert.equal(deleted.includes(currentAppCache), false, 'activate must keep current app CACHE');
  assert.equal(deleted.includes(currentBankCache), false, 'activate must preserve BANK_CACHE across app version bumps');
  assert.equal(deleted.includes('gb-old-junk'), true, 'activate must delete obsolete caches');
});
