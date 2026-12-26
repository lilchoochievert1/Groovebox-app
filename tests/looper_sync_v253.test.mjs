import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { loadAppSource } from './load_app_source.mjs';

const appSource = loadAppSource();

test('v253 sample-accurate lph scheduling is wired in both gbSend and AudioWorklet GBProc.msg', () => {
  assert.ok(
    appSource.includes("if (d.at !== undefined && (d.k === 'note' || d.k === 'pad' || d.k === 'off' || d.k === 'dspad' || d.k === 'kphit' || d.k === 'lph'))"),
    'GBProc.msg queues timestamped lph messages sample-accurately'
  );
  assert.ok(
    appSource.includes("if (GB.at !== undefined && m.k === 'lph') { m.at = GB.at; }"),
    'gbSend stamps lph with GB.at without applying swing or micro-timing'
  );
});

test('v253 gbSyncLoopers compensates lookahead when called mid-bar (GB.at undefined)', () => {
  const start = appSource.indexOf('function gbSyncLoopers()');
  const end = appSource.indexOf('function gbSmSync(');
  assert.ok(start > 0 && end > start, 'Found gbSyncLoopers source');
  const fnSrc = appSource.slice(start, end);

  const sent = [];
  const ctx = {
    GB: { ready: true, at: undefined, eng: [11] },
    S: { playing: true, bar: 1, step: 0, sub: 0, bpm: 120 },
    gbNextT: 10.15625, // one sub (0.03125s) past a scheduled bar-1 tick at 10.125s
    gbClockNow: () => 10.0, // real audio is 0.125s (1 full 16th step) behind -> step 15
    tracks: [{ engine: 'looper', play: 0, start: 0, mix: { mute: false }, smp: { lpBars: 4 }, clips: [{}] }],
    gbSend: m => sent.push(m),
  };
  vm.runInNewContext(`${fnSrc}; gbSyncLoopers();`, ctx);

  assert.equal(sent.length, 1);
  assert.equal(sent[0].k, 'lph');
  assert.equal(sent[0].on, 1);
  // Real audio is at step 15 out of 64 steps (4 bars) -> 15 / 64 = 0.234375 (not 16 / 64 = 0.25)
  assert.ok(Math.abs(sent[0].p - 15 / 64) < 1e-6, `Expected phase ~${15 / 64}, got ${sent[0].p}`);
});

test('v253 smpEnsureWarps stays strictly linear when Pins are OFF and preserves interior pins only when Pins are ON', () => {
  const start = appSource.indexOf('function smpWarpBars(');
  const end = appSource.indexOf('function smpAutoWarps(');
  assert.ok(start > 0 && end > start, 'Found smpEnsureWarps source');
  const fnSrc = appSource.slice(start, end);

  const ctx = {
    clamp01: v => Math.max(0, Math.min(1, v)),
    val: (t, n) => t.vals['looper:' + n],
  };
  vm.runInNewContext(`${fnSrc}; this.smpEnsureWarps = smpEnsureWarps;`, ctx);

  const t = { vals: { 'looper:Start': 0.1, 'looper:End': 0.9 } };
  const o = { id: 'rad-1', lpBars: 4, showPins: false, warpId: 'rad-1', warps: [0.1, 0.22, 0.55, 0.72, 0.9] };
  const lin = ctx.smpEnsureWarps(t, o);
  assert.deepEqual(Array.from(lin, x => +x.toFixed(4)), [0.1, 0.3, 0.5, 0.7, 0.9], 'Linear warps enforced when Pins OFF');

  o.showPins = true;
  o.warps = [0.1, 0.28, 0.52, 0.71, 0.9];
  const kept = ctx.smpEnsureWarps(t, o);
  assert.deepEqual(Array.from(kept, x => +x.toFixed(4)), [0.1, 0.28, 0.52, 0.71, 0.9], 'Custom pins preserved when Pins ON');
});

test('v253 Radio single-stream REC, direct SRC landing, and lean 4-button Looper workflow are wired', () => {
  assert.ok(appSource.includes('if (sk) { sk.rec = r; return; }'), 'radRecToggle reuses active Skip-Back stream');
  assert.ok(appSource.includes('if (r.fromSkip)'), 'radRecFinish cleanly decodes single-stream Skip-Back recording');
  assert.ok(appSource.includes("if (S.sheet && S.sheet.kind === 'sample') S.sheet = null;"), 'Radio grab/rec closes sheet to land on SRC');
  assert.ok(appSource.includes('>TAP IN/OUT</button>'), 'CATCH renamed to TAP IN/OUT');
  assert.ok(appSource.includes("else if (f > sa + handleTol && f < sb - handleTol) { G.mode = 'slide';"), 'Middle-region waveform slide wired');
  assert.ok(appSource.includes("data-act=\"smpsecnudge:-1\""), 'Beat nudge controls wired in scene popover');
  assert.ok(appSource.includes("if (!r || t.engine !== 'sampler') return;"), '#smpwave tap guarded for sampler only');
});
