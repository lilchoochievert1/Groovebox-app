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

test('Shared AudioContext helper consolidates all AudioContext creation and fixes GB.ctx bug', () => {
  assert.equal(indexHtml.includes('GB.ctx'), false, 'index.html must not reference undefined GB.ctx');
  assert.equal(indexHtml.includes('_lpCatchCtx'), false, 'index.html must not spawn a separate _lpCatchCtx');

  const rawCtxNews = indexHtml.match(/new\s*\(\s*window\.AudioContext\s*\|\|\s*window\.webkitAudioContext\s*\)/g) || [];
  assert.equal(rawCtxNews.length, 0, 'All AudioContext instantiations should go through gbAudioCtx()');

  const block = extractSlice(indexHtml, '/* SHARED_AUDIO_CTX_START */', '/* SHARED_AUDIO_CTX_END */');
  let created = 0;
  class FakeAudioContext {
    constructor(opts) {
      created += 1;
      this.opts = opts;
      this.state = 'running';
    }
  }
  const ctx = {
    window: { AudioContext: FakeAudioContext },
    GB: { ac: null },
  };
  vm.runInNewContext(`${block}; this.out = { gbAudioCtx };`, ctx);

  const a1 = ctx.out.gbAudioCtx();
  const a2 = ctx.out.gbAudioCtx();
  assert.equal(created, 1, 'gbAudioCtx() should instantiate only once');
  assert.equal(a1, a2, 'gbAudioCtx() must return the same shared AudioContext');
  assert.equal(ctx.GB.ac, a1, 'gbAudioCtx() must sync GB.ac');
  assert.equal(a1.opts.sampleRate, 48000);

  // If the context is closed, gbAudioCtx() recreates a fresh one
  a1.state = 'closed';
  const a3 = ctx.out.gbAudioCtx();
  assert.equal(created, 2, 'gbAudioCtx() should recreate after closed state');
  assert.notEqual(a3, a1);
  assert.equal(ctx.GB.ac, a3);
});

test('Storage Manager accurately tracks referenced reels, unused stems, and orphan captures', () => {
  const block = extractSlice(indexHtml, '/* STORAGE_MGR_START */', '/* STORAGE_MGR_END */');
  const ctx = {
    window: {},
    S: { sheet: null, setSec: null },
    SMP_RATE: 48000,
    REELS: new Map(),
    renderSheet: () => {},
  };
  vm.runInNewContext(`${block}; this.out = { stFmtBytes, stCollectUsedReels, stClassifyReels };`, ctx);
  const { stFmtBytes, stCollectUsedReels, stClassifyReels } = ctx.out;

  assert.equal(stFmtBytes(0), '0 B');
  assert.equal(stFmtBytes(512), '512 B');
  assert.equal(stFmtBytes(2048), '2.0 KB');
  assert.equal(stFmtBytes(3 * 1024 * 1024), '3.0 MB');

  const curTracks = [
    { engine: 'looper', sample: 'rad-100::drums', stemOrig: 'rad-100', clips: [{ sample: 'rad-100::drums' }] },
  ];
  const savedProjects = [
    {
      id: 'p1',
      deleted: 0,
      json: JSON.stringify({ tracks: [{ engine: 'sampler', sample: 'm-200', clips: [] }] }),
      versions: [{ json: JSON.stringify({ tracks: [{ engine: 'sampler', sample: 'f-300', clips: [] }] }) }],
    },
    {
      id: 'p_deleted',
      deleted: 1,
      json: JSON.stringify({ tracks: [{ engine: 'sampler', sample: 'rad-999', clips: [] }] }),
    },
  ];

  const used = stCollectUsedReels(curTracks, savedProjects);
  assert.equal(used.has('rad-100'), true, 'Base capture of active stem must be protected');
  assert.equal(used.has('rad-100::drums'), true, 'Active stem must be protected');
  assert.equal(used.has('m-200'), true, 'Saved project capture must be protected');
  assert.equal(used.has('f-300'), true, 'Saved project version capture must be protected');
  assert.equal(used.has('rad-999'), false, 'Deleted project capture should not block cleanup');

  const entries = [
    { id: 'rad-100', name: 'NTS LOOP', bytes: 2_000_000, secs: 10.4 },
    { id: 'rad-100::drums', name: 'NTS LOOP [DRUMS]', bytes: 2_000_000, secs: 10.4 },
    { id: 'rad-100::vocals', name: 'NTS LOOP [VOX]', bytes: 2_000_000, secs: 10.4 },
    { id: 'm-200', name: 'MIC GRAB', bytes: 500_000, secs: 2.6 },
    { id: 'rad-999', name: 'OLD RADIO', bytes: 3_000_000, secs: 15.6 },
  ];
  const cls = stClassifyReels(entries, used);

  assert.equal(cls.captures.length, 3);
  assert.equal(cls.stems.length, 2);
  assert.deepEqual(Array.from(cls.unusedStems, (x) => x.id), ['rad-100::vocals']);
  assert.deepEqual(Array.from(cls.orphanCaptures, (x) => x.id), ['rad-999']);
  assert.equal(cls.unusedStemsBytes, 2_000_000);
  assert.equal(cls.orphanCapturesBytes, 3_000_000);
});

test('stEncodeWav builds valid 16-bit PCM RIFF/WAVE buffers for mono and stereo Mid/Side reels', () => {
  const block = extractSlice(indexHtml, '/* STORAGE_MGR_START */', '/* STORAGE_MGR_END */');
  const ctx = { window: {}, S: {}, SMP_RATE: 48000, REELS: new Map() };
  vm.runInNewContext(`${block}; this.out = { stEncodeWav };`, ctx);
  const { stEncodeWav } = ctx.out;

  // Mono
  const mono = new Float32Array([0, 0.5, -0.5, 1.5]);
  const wavMono = stEncodeWav(mono, null, 48000);
  assert.equal(wavMono.byteLength, 44 + mono.length * 2);
  const dvM = new DataView(wavMono);
  assert.equal(String.fromCharCode(dvM.getUint8(0), dvM.getUint8(1), dvM.getUint8(2), dvM.getUint8(3)), 'RIFF');
  assert.equal(String.fromCharCode(dvM.getUint8(8), dvM.getUint8(9), dvM.getUint8(10), dvM.getUint8(11)), 'WAVE');
  assert.equal(dvM.getUint16(22, true), 1, 'Mono channel count');
  assert.equal(dvM.getUint32(24, true), 48000, 'Sample rate');
  assert.equal(dvM.getInt16(44 + 6, true), 0x7fff, 'Clamped +1.5 to +32767');

  // Stereo Mid/Side: data=0.5, side=0.25 => L=0.75, R=0.25
  const mid = new Float32Array([0.5, -0.5]);
  const side = new Float32Array([0.25, 0.25]);
  const wavStereo = stEncodeWav(mid, side, 48000);
  assert.equal(wavStereo.byteLength, 44 + mid.length * 4);
  const dvS = new DataView(wavStereo);
  assert.equal(dvS.getUint16(22, true), 2, 'Stereo channel count');
  const l0 = dvS.getInt16(44, true);
  const r0 = dvS.getInt16(46, true);
  assert.ok(Math.abs(l0 - Math.round(0.75 * 0x7fff)) <= 1, `Expected L≈0.75, got ${l0}`);
  assert.ok(Math.abs(r0 - Math.round(0.25 * 0x7fff)) <= 1, `Expected R≈0.25, got ${r0}`);
});

test('Project save/load, pjSafeLoad, legacy migration, and undo/redo preserve song invariants', () => {
  const start = indexHtml.indexOf('const projectShape = perf =>');
  const end = indexHtml.indexOf('const lsGet =', start);
  assert.ok(start > 0 && end > start, 'Could not locate project persistence & undo block');
  const block = indexHtml.slice(start, end);

  const tracks = [
    {
      name: 'LEAD',
      engine: 'plaits',
      color: '#6ec49c',
      base: '#6ec49c',
      play: 0,
      start: 0,
      clips: [{ notes: [60] }],
      slots: [],
      chain: [
        { id: 1, type: 'reverb', on: true, v: { Mix: 0.2 } },
        { id: 2, type: 'crush', on: true, pfSlot: true, v: { Bits: 0.2 } },
      ],
      _ephemeral: 'strip-me',
    },
  ];
  const S = {
    bpm: 122,
    root: 0,
    scale: 'minor',
    track: 0,
    scene: 0,
    playing: false,
    buses: [
      { name: 'A', vol: 0.8, pan: 0.5, chain: [] },
      { name: 'B', vol: 0.8, pan: 0.5, chain: [] },
    ],
    perf: { pads: [{ x: 0.5, y: 0, z: 0, mode: 'spring' }], layout: '2x6', xySlots: [0, 3], punch: [] },
    sheet: null,
  };

  const ctx = {
    S,
    tracks,
    HIST: { stack: [], redo: [], at: -1, last: '', dirty: false, timer: 0 },
    HIST_SKIP: new Set(['play', 'queue', 'start', 'playing']),
    EDITED: [],
    LOADED: [],
    COLORS: ['#6ec49c', '#e06b50'],
    FX_SENDABLE: { reverb: 1, delay: 1 },
    FXTYPES: { reverb: { p: [['Mix', 0, 0.2], ['Size', 0, 0.5]] }, delay: { p: [['Mix', 0, 0.2]] } },
    normEngines: () => {},
    renderAll: () => {},
    addEventListener: () => {},
    clearTimeout,
    setTimeout,
    window: {},
  };
  vm.runInNewContext(
    `${block}; this.out = { projectJson, projectLoad, pjSafeLoad, histJson, histUndo, histRedo, HIST };`,
    ctx
  );
  const { projectJson, pjSafeLoad, histUndo, histRedo, HIST } = ctx.out;

  // 1. projectJson strips _ephemeral keys and temporary pfSlot FX
  const saved = JSON.parse(projectJson());
  assert.equal(saved.tracks[0]._ephemeral, undefined, 'Underscore keys must be stripped');
  assert.equal(saved.tracks[0].chain.some((e) => e.pfSlot), false, 'pfSlot temporary FX must be stripped');

  // 2. pjSafeLoad sanitizes XSS-like markup in names & applies legacy migrations (shfx, busUnity, master)
  const legacy = JSON.stringify({
    v: 1,
    S: { bpm: 130, root: 2, scale: 'dorian', buses: [{ name: 'A', vol: 0.8, chain: [] }] },
    tracks: [{ name: '<img src=x>BASS', engine: 'wub', clips: [], slots: [], chain: [{ id: 1, type: 'reverb', v: { Mix: 0.2, Size: 0.9 } }] }],
  });
  pjSafeLoad(legacy);
  assert.equal(tracks[0].name, 'img src=xBASS', 'Markup characters must be stripped from loaded names');
  assert.equal(S.bpm, 130);
  assert.ok(S.shfx, 'Legacy project should receive migrated shfx');
  assert.equal(tracks[0].chain[0].ins, true, 'Tweaked legacy reverb stays an insert');
  assert.equal(S.buses[0].vol, 1, 'Untouched 0.8 bus volume migrates to unity');
  assert.ok(S.master, 'Legacy project receives default master chain');

  // 3. pjSafeLoad rejects corrupt project and leaves current state intact
  assert.throws(() => pjSafeLoad(JSON.stringify({ v: 1, tracks: [] })), /not a groovebox project/);
  assert.equal(S.bpm, 130, 'Failed load must not corrupt current state');

  // 4. Undo / Redo round-trip
  HIST.last = ctx.out.histJson();
  HIST.stack = [];
  HIST.redo = [];
  S.bpm = 144;
  histUndo();
  assert.equal(S.bpm, 130, 'histUndo must restore prior BPM');
  histRedo();
  assert.equal(S.bpm, 144, 'histRedo must restore undone BPM');
});

test('smpWsolaRender produces finite, non-silent stereo audio at target stretched and compressed durations', () => {
  const start = indexHtml.indexOf('let _wsolaWin = null;');
  const end = indexHtml.indexOf('let _warpTimer = 0;', start);
  assert.ok(start > 0 && end > start, 'Could not locate WSOLA block in index.html');
  const block = indexHtml.slice(start, end);

  const SMP_RATE = 48000;
  const ctx = { SMP_RATE };
  vm.runInNewContext(`${block}; this.out = { smpWsolaRender };`, ctx);
  const { smpWsolaRender } = ctx.out;

  // 1-second stereo Mid/Side 220 Hz + 330 Hz test tone
  const srcLen = SMP_RATE;
  const data = new Float32Array(srcLen);
  const side = new Float32Array(srcLen);
  for (let i = 0; i < srcLen; i++) {
    data[i] = 0.5 * Math.sin((2 * Math.PI * 220 * i) / SMP_RATE);
    side[i] = 0.25 * Math.sin((2 * Math.PI * 330 * i) / SMP_RATE);
  }
  const reel = { data, side };

  // Stretch 1.0s -> 1.5s across 2 warp segments
  const stretched = smpWsolaRender(reel, [0, 0.45, 1], 1.5);
  assert.equal(stretched.data.length, Math.round(1.5 * SMP_RATE));
  assert.ok(stretched.side && stretched.side.length === stretched.data.length, 'Stereo side channel preserved');

  let peakM = 0, peakS = 0;
  for (let i = 0; i < stretched.data.length; i++) {
    assert.ok(Number.isFinite(stretched.data[i]), `Non-finite mid sample at ${i}`);
    assert.ok(Number.isFinite(stretched.side[i]), `Non-finite side sample at ${i}`);
    const am = Math.abs(stretched.data[i]); if (am > peakM) peakM = am;
    const as = Math.abs(stretched.side[i]); if (as > peakS) peakS = as;
  }
  assert.ok(peakM > 0.2, `Stretched mid should be audible (peak=${peakM})`);
  assert.ok(peakS > 0.1, `Stretched side should be audible (peak=${peakS})`);

  // Compress 1.0s -> 0.7s
  const compressed = smpWsolaRender(reel, [0, 0.5, 1], 0.7);
  assert.equal(compressed.data.length, Math.round(0.7 * SMP_RATE));
});

test('Extracted styles.css, gb-bank.js, and SET // STORAGE wiring are present and valid', () => {
  const cssPath = path.join(ROOT, 'styles.css');
  const bankPath = path.join(ROOT, 'gb-bank.js');
  assert.ok(fs.existsSync(cssPath) && fs.statSync(cssPath).size > 50_000, 'styles.css must exist and contain app styles');
  assert.ok(fs.existsSync(bankPath) && fs.statSync(bankPath).size > 5_000, 'gb-bank.js must exist and contain GB_BANK');

  const bankSrc = fs.readFileSync(bankPath, 'utf8');
  const bankCtx = {};
  vm.runInNewContext(`${bankSrc}; this.GB_BANK = GB_BANK;`, bankCtx);
  assert.ok(Array.isArray(bankCtx.GB_BANK.credits) && bankCtx.GB_BANK.credits.length > 0, 'GB_BANK.credits populated');
  assert.ok(Array.isArray(bankCtx.GB_BANK.breaks) && bankCtx.GB_BANK.breaks.length > 0, 'GB_BANK.breaks populated');

  assert.ok(indexHtml.includes('<link rel="stylesheet" href="styles.css">'), 'index.html loads styles.css');
  assert.ok(indexHtml.includes('<script src="gb-bank.js"></script>'), 'index.html loads gb-bank.js');
  for (const mod of ['gb-sampling.js', 'gb-gen-perf.js', 'gb-breaks-ui.js']) {
    const modPath = path.join(ROOT, mod);
    assert.ok(fs.existsSync(modPath) && fs.statSync(modPath).size > 20_000, `${mod} must exist and be non-trivial`);
    assert.ok(indexHtml.includes(`<script src="${mod}"></script>`), `index.html loads ${mod}`);
  }
  assert.ok(indexHtml.includes('["storage","STORAGE"'), 'SETTINGS includes STORAGE section');
  assert.ok(indexHtml.includes('st-prune-stems'), 'Storage prune stems action wired');
  assert.ok(indexHtml.includes('st-prune-orphans'), 'Storage prune orphans action wired');
  assert.ok(indexHtml.includes('GB_AUTO_FULL'), 'Autosave quota tracking wired');
});
