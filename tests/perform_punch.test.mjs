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
  // Seed realistic default chains (matching mcDefaults)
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

  let syncCount = 0;
  let bypassCount = 0;
  const ctx = {
    S: {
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
    gbSync: () => { syncCount++; },
    mcBypass: () => { bypassCount++; },
    mcApply: () => {},
    perfPads: () => ctx.S.perf.pads,
  };
  vm.runInNewContext(
    `${block}; this.out = { PF_PUNCH_FX, PF_LAYOUTS, PF_PUNCH_LIVE, pfBusDedupe, pfPunchInit, pfPunchSet, pfPunchSync, pfPunchResetAll };`,
    ctx
  );
  return { ...ctx.out, S: ctx.S, buses, getSyncCount: () => syncCount, getBypassCount: () => bypassCount };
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

test('pfPunchInit defaults layout to 2x6 with 2 XY slots and 12 punch slots while preserving saved state', () => {
  const { pfPunchInit, S } = makeHarness();
  pfPunchInit();

  assert.equal(S.perf.layout, '2x6');
  assert.deepEqual(Array.from(S.perf.xySlots), [0, 3]);
  assert.equal(S.perf.punch.length, 12);
  assert.equal(S.perf.punch[0].fx, 'stut8');
  assert.equal(S.perf.punch[5].fx, 'mute');

  // Existing saved preferences are preserved
  S.perf.layout = '1x8';
  S.perf.xySlots = [1, 2];
  S.perf.punch[0] = { fx: 'crush', tgt: 0 };
  pfPunchInit();
  assert.equal(S.perf.layout, '1x8');
  assert.deepEqual(Array.from(S.perf.xySlots), [1, 2]);
  assert.equal(S.perf.punch[0].fx, 'crush');
  assert.equal(S.perf.punch[0].tgt, 0);
});

test('Punch-In FX reuses existing bus FX without duplicating delay, reverb, dj, or repeat', () => {
  const { pfPunchInit, pfPunchSet, pfPunchResetAll, S, buses } = makeHarness();
  pfPunchInit();

  // 1. HP LIFT on ALL reuses existing dj on all 4 buses
  const beforeLens = buses.map((b) => b.chain.length);
  pfPunchSet(2, true); // slot 2 = hplift, tgt 'all'
  buses.forEach((b, bi) => {
    assert.equal(b.chain.length, beforeLens[bi], `Bus ${bi} must not add a duplicate dj filter`);
    const djs = b.chain.filter((e) => e.type === 'dj');
    assert.equal(djs.length, 1);
    assert.ok(djs[0].v.Sweep > 0.7, `Bus ${bi} dj Sweep should sweep high`);
  });

  // Release restores exact pre-punch Sweep (0.5)
  pfPunchSet(2, false);
  buses.forEach((b, bi) => {
    const dj = b.chain.find((e) => e.type === 'dj');
    assert.equal(dj.v.Sweep, 0.5, `Bus ${bi} dj Sweep should restore to 0.5`);
  });

  // 2. DUB ECHO on Bus D (index 3) reuses existing delay + bus shfx.delay (no second delay!)
  S.perf.punch[3] = { fx: 'dub', tgt: 3 };
  pfPunchSet(3, true);
  assert.equal(buses[3].chain.filter((e) => e.type === 'delay').length, 1, 'Bus D must not stack a second delay');
  assert.ok(buses[3].chain.find((e) => e.type === 'delay').v.Mix >= 0.6);
  assert.ok(buses[3].shfx.delay.Fdbk >= 0.75);
  pfPunchSet(3, false);
  assert.equal(buses[3].chain.find((e) => e.type === 'delay').v.Mix, 0.15);
  assert.equal(buses[3].shfx.delay.Fdbk, 0.4);

  // 3. STUT 1/8 on ALL reuses Bus A's existing repeat and uses a single pfSlot fallback on B/C/D
  pfPunchSet(0, true); // slot 0 = stut8, tgt 'all'
  assert.equal(buses[0].chain.filter((e) => e.type === 'repeat').length, 1, 'Bus A reuses its repeat');
  assert.equal(buses[0].chain.filter((e) => e.pfSlot).length, 0, 'Bus A needs no pfSlot for repeat');
  assert.equal(buses[1].chain.filter((e) => e.type === 'repeat').length, 1, 'Bus B gets single pfSlot repeat');
  assert.equal(buses[1].chain.filter((e) => e.pfSlot).length, 1);
  assert.ok(buses.every((b) => b.chain.length <= 6), 'No bus may exceed 6 WASM FX slots');

  // 4. Multi-touch: add HP LIFT while STUT 1/8 is held, then release STUT 1/8
  pfPunchSet(2, true);
  assert.ok(buses[0].chain.find((e) => e.type === 'dj').v.Sweep > 0.7);
  assert.equal(buses[0].chain.find((e) => e.type === 'repeat').v.Repeat, 1);

  pfPunchSet(0, false); // release stutter, keep HP LIFT
  assert.equal(buses[0].chain.find((e) => e.type === 'repeat').v.Repeat, 0, 'Stutter released cleanly');
  assert.equal(buses[1].chain.filter((e) => e.pfSlot).length, 0, 'Temporary pfSlot removed on release');
  assert.ok(buses[0].chain.find((e) => e.type === 'dj').v.Sweep > 0.7, 'HP LIFT remains active');

  // 5. MUTE DROP zeroes vol and pfPunchResetAll restores everything
  buses[0].vol = 0.85;
  pfPunchSet(5, true); // slot 5 = mute, tgt 'all'
  assert.equal(buses[0].vol, 0);
  pfPunchResetAll();
  assert.equal(buses[0].vol, 0.85, 'Bus A vol restored after reset');
  assert.equal(buses[0].chain.find((e) => e.type === 'dj').v.Sweep, 0.5, 'HP LIFT restored after reset');
});

test('Perform layouts, punch-in controls, and punch sheet are wired in index.html', () => {
  assert.ok(indexHtml.includes("case 'pf_lay':"), 'Missing pf_lay action');
  assert.ok(indexHtml.includes("case 'pf_edit':"), 'Missing pf_edit action');
  assert.ok(indexHtml.includes("case 'pf_xyswap':"), 'Missing pf_xyswap action');
  assert.ok(indexHtml.includes("case 'pf_pset':"), 'Missing pf_pset action');
  assert.ok(indexHtml.includes("case 'pf_ptgt':"), 'Missing pf_ptgt action');
  assert.ok(indexHtml.includes('punch: punchSheet'), 'Missing punchSheet registration in SHEETS');
});
