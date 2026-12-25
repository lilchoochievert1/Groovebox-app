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

function makeHarness() {
  const block = extractSlice(indexHtml, '/* PF_PUNCH_START */', '/* PF_PUNCH_END */');
  const buses = [0, 1, 2, 3].map((i) => ({
    name: 'ABCD'[i],
    vol: 1,
    pan: 0.5,
    chain: [],
    fxid: 1,
    shfx: { reverb: { Size: 0.5, Damp: 0.4 }, delay: { Time: 0.4, Fdbk: 0.4, Tone: 0.5, Sync: 0 } },
  }));
  buses[0].chain = [
    { id: 1, type: 'comp', on: true, mk: 'mix', v: { Amount: 0.35, Speed: 0.45, Mix: 1, Out: 0.5, Type: 0 } },
    { id: 2, type: 'ott', on: true, mk: 'mix', v: { Depth: 0.18, Low: 1, Mid: 1, High: 1 } },
    { id: 3, type: 'dj', on: true, mk: 'mix', v: { Sweep: 0.5, Reso: 0.15, Mix: 1 } },
    { id: 4, type: 'repeat', on: true, mk: 'keep', v: { Grid: 0.3, Repeat: 0, Decay: 0.2, Mix: 0 } },
    { id: 5, type: 'drive', on: false, mk: true, v: { Amt: 0.3, Tone: 0.5, Mix: 0 } },
  ];
  buses[0].fxid = 6;
  buses[1].chain = [
    { id: 1, type: 'ott', on: true, mk: 'mix', v: { Depth: 0.25 } },
    { id: 2, type: 'drive', on: true, mk: 'mix', v: { Amt: 0.25, Tone: 0.45, Mix: 0.25 } },
    { id: 3, type: 'duck', on: true, mk: 'mix', v: { Depth: 0.35 } },
    { id: 4, type: 'dj', on: true, mk: 'mix', v: { Sweep: 0.5, Reso: 0.15, Mix: 1 } },
  ];
  buses[1].fxid = 5;
  buses[2].chain = [
    { id: 1, type: 'eq', on: true, mk: 'mix', v: { Low: 0.5, Mid: 0.5, High: 0.5, 'Low cut': 0.18 } },
    { id: 2, type: 'duck', on: true, mk: 'mix', v: { Depth: 0.3 } },
    { id: 3, type: 'reverb', on: true, mk: 'mix', v: { Mix: 0.22 } },
    { id: 4, type: 'chorus', on: false, mk: true, v: { Rate: 0.3, Depth: 0.3, Mix: 0 } },
    { id: 5, type: 'dj', on: true, mk: 'mix', v: { Sweep: 0.5, Reso: 0.15, Mix: 1 } },
  ];
  buses[2].fxid = 6;
  buses[3].chain = [
    { id: 1, type: 'eq', on: true, mk: 'mix', v: { Low: 0.5, Mid: 0.5, High: 0.5, 'Low cut': 0.16 } },
    { id: 2, type: 'delay', on: true, mk: 'mix', v: { Mix: 0.15 } },
    { id: 3, type: 'reverb', on: true, mk: 'mix', v: { Mix: 0.18 } },
    { id: 4, type: 'dj', on: true, mk: 'mix', v: { Sweep: 0.5, Reso: 0.15, Mix: 1 } },
  ];
  buses[3].fxid = 5;

  const sent = [];
  const ctx = {
    S: {
      bpm: 124,
      buses,
      perf: {
        pads: [0, 1, 2, 3].map((i) => ({
          name: 'ABCD'[i],
          bus: i,
          mode: 'spring',
          v: { x: 0.5, y: 0, z: 0 },
          m: { x: { t: [] }, y: { t: [] }, z: { t: [] } },
        })),
      },
      view: 'perf',
    },
    BUS_ROLE: ['DRUMS', 'BASS', 'CHORDS', 'MELODIC'],
    BUS_COL: ['#e06b50', '#e0b050', '#70c890', '#70a8e0'],
    FX_SENDABLE: { reverb: 1, delay: 1 },
    busSh: (n) => buses[n].shfx,
    gbSend: (m) => { sent.push(m); },
    gbSync: () => {},
    mcBypass: () => {},
    mcApply: () => {},
    perfPads: () => ctx.S.perf.pads,
  };
  vm.runInNewContext(
    `${block}; this.out = { PF_PUNCH_FX, PF_LAYOUTS, PF_PUNCH_LIVE, pfBusDedupe, pfPunchInit, pfPunchSet, pfPunchSync, pfPunchResetAll };`,
    ctx
  );
  return { ...ctx.out, S: ctx.S, buses, sent };
}

test('pfBusDedupe removes duplicate FX types (e.g. stacked OTT on Drum bus) and stale pfSlot entries', () => {
  const { pfBusDedupe, buses } = makeHarness();
  buses[0].chain.push({ id: 99, type: 'ott', on: true, v: { Depth: 0.65 } });
  buses[0].chain.push({ id: 100, type: 'crush', on: true, pfSlot: true, v: { Bits: 0.3, Mix: 0.9 } });

  pfBusDedupe(buses);

  const otts = buses[0].chain.filter((e) => e.type === 'ott');
  assert.equal(otts.length, 1, 'Drum bus must have at most one OTT');
  assert.equal(otts[0].id, 99, 'User non-mk OTT should be preferred over duplicate mk OTT');
  assert.equal(buses[0].chain.filter((e) => e.pfSlot).length, 0, 'Stale pfSlot entries must be stripped');
});

test('pfPunchInit defaults layout to 2x6 with curated KO-II 6-pad set and independent punch latch/bus', () => {
  const { pfPunchInit, S } = makeHarness();
  pfPunchInit();

  assert.equal(S.perf.layout, '2x6');
  assert.deepEqual(Array.from(S.perf.xySlots), [0, 3]);
  assert.equal(S.perf.punch.length, 12);
  assert.deepEqual(
    Array.from(S.perf.punch.slice(0, 6), (p) => p.fx),
    ['stut8', 'stut16', 'ring', 'tapestop', 'hplift', 'dub']
  );
  assert.equal(S.perf.punchLatch, false);
  assert.equal(S.perf.punchBus, 'all');

  // Existing saved preferences are preserved
  S.perf.layout = '1x8';
  S.perf.xySlots = [1, 2];
  S.perf.punchLatch = true;
  S.perf.punchBus = 0;
  S.perf.punch[0] = { fx: 'crush', tgt: 0 };
  pfPunchInit();
  assert.equal(S.perf.layout, '1x8');
  assert.deepEqual(Array.from(S.perf.xySlots), [1, 2]);
  assert.equal(S.perf.punchLatch, true);
  assert.equal(S.perf.punchBus, 0);
  assert.equal(S.perf.punch[0].fx, 'crush');
});

test('KO-II time/repeat Punch-In FX drive AudioWorklet GBPFX with zero extra bus FX slots, and bus FX reuse existing units', () => {
  const { pfPunchInit, pfPunchSet, pfPunchResetAll, S, buses, sent } = makeHarness();
  pfPunchInit();

  const beforeLens = buses.map((b) => b.chain.length);

  // 1. STUT 1/8 (slot 0) routes to GBPFX mode 2, adding ZERO slots to any bus!
  pfPunchSet(0, true);
  assert.deepEqual(buses.map((b) => b.chain.length), beforeLens, 'STUT 1/8 must not add any bus FX slots');
  const lastPfx = sent.filter((m) => m.k === 'pfx').pop();
  assert.equal(lastPfx.m, 2, 'STUT 1/8 should send GBPFX mode 2');
  assert.equal(lastPfx.bpm, 124);

  // 2. Multi-touch: add HP LIFT (slot 4) while STUT 1/8 is held — reuses existing dj on all 4 buses
  pfPunchSet(4, true);
  buses.forEach((b, bi) => {
    assert.equal(b.chain.length, beforeLens[bi], `Bus ${bi} must not add a duplicate dj filter`);
    assert.ok(b.chain.find((e) => e.type === 'dj').v.Sweep > 0.7);
  });

  // Release STUT 1/8 while keeping HP LIFT — sends pfx mode 0, HP LIFT stays active
  pfPunchSet(0, false);
  assert.equal(sent.filter((m) => m.k === 'pfx').pop().m, 0);
  assert.ok(buses[0].chain.find((e) => e.type === 'dj').v.Sweep > 0.7);

  // 3. DUB ECHO (slot 5) scoped to Bus D (punchBus = 3) reuses Bus D's existing delay (no second delay!)
  pfPunchResetAll();
  S.perf.punchBus = 3;
  pfPunchSet(5, true);
  assert.equal(buses[3].chain.filter((e) => e.type === 'delay').length, 1, 'Bus D must not stack a second delay');
  assert.ok(buses[3].chain.find((e) => e.type === 'delay').v.Mix >= 0.6);
  assert.ok(buses[3].shfx.delay.Fdbk >= 0.75);
  assert.equal(buses[0].chain.filter((e) => e.type === 'delay').length, 0, 'Bus A untouched when punchBus is 3');
  pfPunchSet(5, false);
  assert.equal(buses[3].chain.find((e) => e.type === 'delay').v.Mix, 0.15);
  assert.equal(buses[3].shfx.delay.Fdbk, 0.4);

  // 4. MUTE DROP (slot 11) zeroes vol and restores exact vol on reset
  S.perf.punchBus = 'all';
  buses[0].vol = 0.82;
  pfPunchSet(11, true);
  assert.equal(buses[0].vol, 0);
  pfPunchResetAll();
  assert.equal(buses[0].vol, 0.82);
});

test('gbPfxMk AudioWorklet DSP produces real non-silent beat repeat, ring rep, riser, tape stop, reverse, and chop gate', () => {
  const block = extractSlice(indexHtml, '/* GB_PFX_START */', '/* GB_PFX_END */');
  const ctx = {};
  vm.runInNewContext(`${block}; this.out = { gbPfxMk };`, ctx);
  const { gbPfxMk } = ctx.out;

  const sr = 48000;
  const pfx = gbPfxMk(sr);
  const L = new Float32Array(128);
  const R = new Float32Array(128);

  // Feed 0.6s of live 220 Hz stereo tone so the ring buffer is hot
  let phase = 0;
  for (let b = 0; b < 225; b++) {
    for (let i = 0; i < 128; i++) {
      L[i] = Math.sin(phase) * 0.6;
      R[i] = Math.cos(phase) * 0.6;
      phase += (2 * Math.PI * 220) / sr;
    }
    pfx.run(L, R);
  }

  // Test STUT 1/8 (mode 2), STUT 1/16 (mode 3), RING REP (mode 4), RISER (mode 5), REVERSE (mode 7)
  // Feed SILENCE as live input while active — output MUST be non-silent repeated/reversed audio from the ring buffer!
  for (const mode of [1, 2, 3, 4, 5, 7]) {
    pfx.set(mode, 120);
    let peak = 0;
    for (let b = 0; b < 40; b++) {
      L.fill(0);
      R.fill(0);
      pfx.run(L, R);
      for (let i = 0; i < 128; i++) {
        assert.ok(Number.isFinite(L[i]) && Number.isFinite(R[i]), `Mode ${mode} produced non-finite sample`);
        peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
      }
    }
    assert.ok(peak > 0.25 && peak <= 1.2, `Mode ${mode} should output strong bounded audio from hot buffer (got peak=${peak})`);
    pfx.set(0, 120);
    // Refill hot buffer briefly between modes
    for (let b = 0; b < 60; b++) {
      for (let i = 0; i < 128; i++) {
        L[i] = Math.sin(phase) * 0.6;
        R[i] = Math.cos(phase) * 0.6;
        phase += (2 * Math.PI * 220) / sr;
      }
      pfx.run(L, R);
    }
  }

  // Test TAPE STOP (mode 6): starts audible, decelerates smoothly to silence after ~0.45s
  pfx.set(6, 120);
  let earlyPeak = 0;
  let latePeak = 0;
  for (let b = 0; b < 200; b++) {
    L.fill(0);
    R.fill(0);
    pfx.run(L, R);
    let p = 0;
    for (let i = 0; i < 128; i++) p = Math.max(p, Math.abs(L[i]));
    if (b < 15) earlyPeak = Math.max(earlyPeak, p);
    if (b > 170) latePeak = Math.max(latePeak, p);
  }
  assert.ok(earlyPeak > 0.2, `Tape stop should be audible as it slows down (earlyPeak=${earlyPeak})`);
  assert.ok(latePeak < 0.02, `Tape stop should reach near-silence once stopped (latePeak=${latePeak})`);

  // Test CHOP GATE (mode 8): modulates live signal into loud and quiet phases
  pfx.set(8, 120);
  let minBlk = 1;
  let maxBlk = 0;
  for (let b = 0; b < 120; b++) {
    L.fill(0.5);
    R.fill(0.5);
    pfx.run(L, R);
    let p = 0;
    for (let i = 0; i < 128; i++) p = Math.max(p, Math.abs(L[i]));
    minBlk = Math.min(minBlk, p);
    maxBlk = Math.max(maxBlk, p);
  }
  assert.ok(maxBlk > 0.4 && minBlk < 0.08, `Chop gate should alternate loud/quiet (min=${minBlk}, max=${maxBlk})`);

  // Release returns to clean dry pass-through
  pfx.set(0, 120);
  for (let b = 0; b < 4; b++) { L.fill(0.42); R.fill(-0.42); pfx.run(L, R); }
  assert.ok(Math.abs(L[127] - 0.42) < 0.01, 'Dry pass-through restored cleanly after release');
});

test('Perform layouts, bus-specific latches, punch bus selector, and punch sheet are wired in index.html', () => {
  assert.ok(indexHtml.includes("case 'pf_lay':"), 'Missing pf_lay action');
  assert.ok(indexHtml.includes("case 'pf_edit':"), 'Missing pf_edit action');
  assert.ok(indexHtml.includes("case 'pf_xyswap':"), 'Missing pf_xyswap action');
  assert.ok(indexHtml.includes("case 'pf_platch':"), 'Missing pf_platch action');
  assert.ok(indexHtml.includes("case 'pf_pbus':"), 'Missing pf_pbus action');
  assert.ok(indexHtml.includes("case 'pf_pset':"), 'Missing pf_pset action');
  assert.ok(indexHtml.includes("case 'pf_ptgt':"), 'Missing pf_ptgt action');
  assert.ok(indexHtml.includes('punch: punchSheet'), 'Missing punchSheet registration in SHEETS');
});
