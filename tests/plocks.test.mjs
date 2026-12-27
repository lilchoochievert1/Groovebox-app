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
const stylesCss = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

function loadPlockHelpers() {
  const sIdx = indexHtml.indexOf('/* PLOCK_V2_START */');
  const eIdx = indexHtml.indexOf('/* PLOCK_V2_END */');
  assert.ok(sIdx > 0 && eIdx > sIdx, 'index.html must contain bounded PLOCK_V2_START..PLOCK_V2_END block');
  const snippet = indexHtml.slice(sIdx, eIdx);
  const ctx = {
    Object,
    Math,
    Array,
    labelOf: (k) => k,
    padSh: (_t, p) => ['BD', 'SD', 'CH', 'OH', 'CP', 'RS', 'TM', 'CB'][p] || ('P' + (p + 1)),
  };
  vm.runInNewContext(snippet, ctx, { filename: 'plock-helpers.js' });
  return ctx;
}

test('PLOCK_V2 helpers support melodic & drum holds, lazy hk creation, single/full clear, and header formatting', () => {
  const ctx = loadPlockHelpers();

  // Drum hold: lazy creation of clip.hk[pad:step]
  const drumClip = { hits: Array.from({ length: 8 }, () => Array(16).fill(false)) };
  drumClip.hits[2][4] = true;
  const drumTrack = { engine: 'drums', lanes: [] };
  const drumHeld = { clip: drumClip, pad: 2, s: 4, k: '2:4' };

  assert.equal(ctx.plockMap(drumHeld, false), null, 'Read without locks should not allocate clip.hk');
  assert.equal(ctx.plockHas(drumHeld, 'Cutoff'), false);

  ctx.plockSet(drumHeld, drumTrack, 'Cutoff', 0.82);
  ctx.plockSet(drumHeld, drumTrack, 'Hat decay', 0.25);
  assert.equal(drumClip.hk['2:4'].Cutoff, 0.82);
  assert.equal(drumClip.hk['2:4']['Hat decay'], 0.25);
  assert.ok(drumTrack.lanes.includes('Cutoff'), 'Setting a drum lock registers param in t.lanes');
  assert.equal(ctx.plockGet(drumHeld, 'Cutoff'), 0.82);
  assert.equal(ctx.plockHas(drumHeld, 'Cutoff'), true);

  // Clear one param
  ctx.plockClearParam(drumHeld, 'Cutoff');
  assert.equal('Cutoff' in drumClip.hk['2:4'], false);
  assert.equal(drumClip.hk['2:4']['Hat decay'], 0.25);

  // Clear last param cleans up empty entry
  ctx.plockClearParam(drumHeld, 'Hat decay');
  assert.equal(drumClip.hk['2:4'], undefined, 'Clearing last lock deletes empty clip.hk slot');

  // Melodic hold compatibility
  const note = { s: 2, p: 60, l: 1, k: {} };
  const melTrack = { engine: 'plaits', lanes: [] };
  const melHeld = { n: note };
  ctx.plockSet(melHeld, melTrack, 'Cutoff', 0.35);
  assert.equal(note.k.Cutoff, 0.35);
  assert.equal(ctx.plockGet(melHeld, 'Cutoff'), 0.35);
  ctx.plockClearAll(melHeld);
  assert.deepEqual(note.k, {});

  // v253.1: sample-accurate P-Lock parameter timestamping in gbSend & GB_WORKLET
  assert.match(indexHtml, /m\.k === 'p' \|\| m\.k === 'f' \|\| m\.k === 'fx'/, 'gbSend timestamps P-Lock parameter messages on GB.at');
  assert.match(indexHtml, /d\.k === 'p' \|\| d\.k === 'f' \|\| d\.k === 'fx'/, 'GB_WORKLET queues timestamped P-Lock parameter messages');
});

test('gbFire applies drum clip.hk parameter locks on locked steps and restores base values on the next step', () => {
  const sIdx = indexHtml.indexOf('const gbLocked = new Map();');
  const eIdx = indexHtml.indexOf('/* the sequence is read on the quarter-step clock', sIdx);
  assert.ok(sIdx > 0 && eIdx > sIdx, 'Could not locate gbFire block');
  const snippet = indexHtml.slice(sIdx, eIdx);

  const params = { Cutoff: 0.4, 'Hat decay': 0.5 };
  const fired = [];
  const track = { engine: 'drums', lanes: ['Cutoff', 'Hat decay'] };
  const clip = {
    len: 16,
    notes: [],
    hits: Array.from({ length: 8 }, () => Array(16).fill(false)),
    hk: { '2:4': { Cutoff: 0.9, 'Hat decay': 0.15 } },
  };
  clip.hits[2][4] = true;
  clip.hits[2][5] = true;

  const ctx = {
    Map,
    Math,
    Object,
    S: { follow: false, panes: { seq: false } },
    GB: { mt: 0, bo: null },
    clipLen: (c) => c.len || 16,
    cval: () => 0.6,
    isDrum: () => true,
    isBrk: () => false,
    tr: () => track,
    paramList: () => Object.keys(params).map((k) => ({
      k,
      get: () => params[k],
      set: (v) => { params[k] = v; },
    })),
    gbPad: (_t, pad, vel) => {
      fired.push({ pad, vel, Cutoff: params.Cutoff, hatDecay: params['Hat decay'] });
    },
    gbNote: () => {},
    gbSteps: () => 0.125,
    trkDiv: () => 1,
  };
  vm.runInNewContext(snippet, ctx, { filename: 'gbfire-plock.js' });

  // Step 4: locked hit should fire with locked Cutoff (0.9) and Hat decay (0.15)
  ctx.gbFire(track, clip, 4, 0);
  assert.equal(fired.length, 1);
  assert.equal(fired[0].Cutoff, 0.9);
  assert.equal(fired[0].hatDecay, 0.15);

  // Step 5: unlocked hit should restore base Cutoff (0.4) and Hat decay (0.5)
  ctx.gbFire(track, clip, 5, 0);
  assert.equal(fired.length, 2);
  assert.equal(fired[1].Cutoff, 0.4);
  assert.equal(fired[1].hatDecay, 0.5);
});

test('dupPattern deep-clones drum clip.hk, and drum grid CSS + hold-and-twist wiring are intact with no extra SEQ buttons', () => {
  const dupStart = indexHtml.indexOf('function dupPattern(t)');
  const dupEnd = indexHtml.indexOf('function laneShape(', dupStart);
  assert.ok(dupStart > 0 && dupEnd > dupStart, 'Could not locate dupPattern');
  const dupCode = indexHtml.slice(dupStart, dupEnd);
  assert.ok(dupCode.includes("'hk'"), 'dupPattern must copy drum clip.hk locks');

  // Verify deep-clone semantics in dupPattern
  const clip = {
    len: 16,
    notes: [],
    hits: Array.from({ length: 8 }, () => Array(16).fill(false)),
    hk: { '0:2': { Cutoff: 0.77 } },
  };
  clip.hits[0][2] = true;
  const ctx = {
    S: { follow: true },
    JSON,
    Object,
    Math,
    Number,
    curClipIdx: () => 0,
    clipOf: () => clip,
    clipLen: (c) => c.len,
  };
  vm.runInNewContext(dupCode, ctx, { filename: 'dup-pattern.js' });
  ctx.dupPattern({ pg: 0 });
  assert.equal(clip.hk['0:18'].Cutoff, 0.77, 'Doubled pattern must copy drum P-locks to step + L');
  clip.hk['0:18'].Cutoff = 0.2;
  assert.equal(clip.hk['0:2'].Cutoff, 0.77, 'Copied drum P-lock object must be cloned, not aliased');

  // Verify drum grid holdLock wiring, .lk/.held CSS, double-tap lock clear, and restored playhead CSS
  assert.ok(indexHtml.includes('holdDrumLock('), 'dgridDown must wire holdDrumLock for hold-and-twist on drums');
  assert.ok(indexHtml.includes('plockClearParam('), 'Double-tapping a locked knob while holding must clear that lock');
  assert.ok(indexHtml.includes('if (S.held && S.held.used) return;'), 'Twisting a knob while holding must lock out move/vel/mt jitter');
  assert.ok(stylesCss.includes('.dc.lk::after'), 'styles.css must style locked drum cells (.dc.lk::after)');
  assert.ok(stylesCss.includes('.dc.held'), 'styles.css must style held drum cells (.dc.held)');
  assert.ok(stylesCss.includes('.ktag.lk'), 'styles.css must style floating .ktag.lk over locked knobs');
  assert.ok(stylesCss.includes('.row .cell.ph, .dgrid .dc.ph'), 'styles.css must restore scanning SEQ playhead CSS after theme overrides');
});

test('v252.1: per-pad drum locks use drums#pad:param keys, trigger immediate gbSync + kRefreshSoon, and appear in plockLaneEntries', () => {
  const plockCtx = loadPlockHelpers();
  const drumClip = {
    len: 16,
    notes: [],
    hits: Array.from({ length: 8 }, () => Array(16).fill(false)),
    hk: { '2:4': { Decay: 0.12, Cutoff: 0.88 } },
  };
  drumClip.hits[2][4] = true;
  drumClip.hits[2][5] = true;

  const entries = plockCtx.plockLaneEntries(drumClip, 'Cutoff');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].s, 4);
  assert.equal(entries[0].v, 0.88);
  assert.equal(entries[0].pad, 2);

  // Verify gbFire writes drums#2:Decay, calls gbSync before gbPad, and refreshes visible knobs
  const sIdx = indexHtml.indexOf('const gbLocked = new Map();');
  const eIdx = indexHtml.indexOf('/* the sequence is read on the quarter-step clock', sIdx);
  const snippet = indexHtml.slice(sIdx, eIdx);

  const events = [];
  const params = { Cutoff: 0.4 };
  const track = { engine: 'drums', vals: { 'drums#2:Decay': 0.6 }, lanes: ['Cutoff', 'Decay'] };
  const ctx = {
    Map, Math, Object,
    S: { follow: false, panes: { seq: false } },
    GB: { mt: 0, bo: null },
    clipLen: (c) => c.len || 16,
    cval: () => 0.6,
    isDrum: () => true,
    isBrk: () => false,
    tr: () => track,
    paramList: () => [{ k: 'Cutoff', get: () => params.Cutoff, set: (v) => { params.Cutoff = v; } }],
    gbSync: () => events.push({ ev: 'sync', decay: track.vals['drums#2:Decay'], cutoff: params.Cutoff }),
    kRefreshSoon: () => events.push({ ev: 'refresh' }),
    gbPad: (_t, pad) => events.push({ ev: 'pad', pad, decay: track.vals['drums#2:Decay'], cutoff: params.Cutoff }),
    gbNote: () => {},
    gbSteps: () => 0.125,
    trkDiv: () => 1,
  };
  vm.runInNewContext(snippet, ctx, { filename: 'gbfire-plock-v2521.js' });

  ctx.gbFire(track, drumClip, 4, 0);
  const syncIdx = events.findIndex((e) => e.ev === 'sync');
  const padIdx = events.findIndex((e) => e.ev === 'pad');
  assert.ok(syncIdx >= 0 && padIdx > syncIdx, 'gbSync must run immediately BEFORE gbPad fires');
  assert.equal(events[padIdx].decay, 0.12, 'Per-pad drum lock must apply to drums#pad:param');
  assert.equal(events[padIdx].cutoff, 0.88, 'Track-level lock must apply before gbPad');
  assert.ok(events.some((e) => e.ev === 'refresh'), 'kRefreshSoon must run on active track so knobs move visibly');

  // Next step restores base drums#2:Decay and Cutoff
  events.length = 0;
  ctx.gbFire(track, drumClip, 5, 0);
  const pad2 = events.find((e) => e.ev === 'pad');
  assert.equal(pad2.decay, 0.6, 'Base drums#2:Decay must be restored on the next step');
  assert.equal(pad2.cutoff, 0.4, 'Base Cutoff must be restored on the next step');
});
