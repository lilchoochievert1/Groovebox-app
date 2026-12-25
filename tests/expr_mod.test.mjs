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
const stylesCss = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');

function extractSlice(source, startMarker, endMarker) {
  const s = source.indexOf(startMarker);
  assert.notEqual(s, -1, `Could not find start marker: ${startMarker}`);
  const e = source.indexOf(endMarker, s);
  assert.notEqual(e, -1, `Could not find end marker: ${endMarker}`);
  return source.slice(s, e);
}

function makeExprHarness() {
  const block = extractSlice(indexHtml, '/* EXPR_MOD_START */', '/* EXPR_MOD_END */');
  const tracks = [
    { engine: 'plaits', slots: [{ src: 'EX', dst: 'Cutoff', amt: 0.6 }, { src: 'EX', dst: 'Reso', amt: -0.3 }], mix: { mdepth: 1 } },
  ];
  const ctx = {
    tracks,
    S: { track: 0, pm: 'grid' },
    document: { getElementById: () => null },
    performance: { now: () => 0 },
  };
  vm.runInNewContext(
    `${block}
    function modOfTest(t, name, tm) {
      let s = 0;
      for (const sl of t.slots) if (sl.dst === name && Math.abs(sl.amt) > 0.005) s += sl.amt * (sl.src === 'EX' ? exprVal(t, tm) : 0);
      return s * (t.mix.mdepth ?? 1);
    }
    this.out = { exprCfgOf, exprAxisFor, exprTravelPx, exprCalc, exprSet, exprRelease, exprVal, modOfTest };`,
    ctx
  );
  return { ...ctx.out, tracks };
}

test('AUTO axis resolves to Y on KEYS/GRID and X on HEX, while respecting manual X/Y overrides', () => {
  const { exprCfgOf, exprAxisFor, tracks } = makeExprHarness();
  const t = tracks[0];

  assert.equal(exprAxisFor(t, 'grid'), 'y', 'GRID defaults to vertical Y expression');
  assert.equal(exprAxisFor(t, 'keys'), 'y', 'KEYS defaults to vertical Y expression');
  assert.equal(exprAxisFor(t, 'hex'), 'x', 'HEX defaults to horizontal X expression (perpendicular to up/down play)');

  exprCfgOf(t).axis = 'x';
  assert.equal(exprAxisFor(t, 'grid'), 'x', 'Explicit X override applies to GRID');
  exprCfgOf(t).axis = 'y';
  assert.equal(exprAxisFor(t, 'hex'), 'y', 'Explicit Y override applies to HEX');
});

test('exprCalc enforces deadzone, respects UNI vs BI polarity, and uses the active surface axis', () => {
  const { exprCfgOf, exprCalc, tracks } = makeExprHarness();
  const t = tracks[0];

  // Deadzone <= 6px produces 0
  assert.equal(exprCalc(t, 'grid', 0, -5), 0);
  assert.equal(exprCalc(t, 'hex', 5, 0), 0);

  // GRID (Y-axis): moving UP (negative dy) increases value; horizontal strum (dx) does not affect Y
  const up = exprCalc(t, 'grid', 90, -41); // eff = 35 / 70 = 0.5
  assert.ok(Math.abs(up - 0.5) < 1e-6, `Expected 0.5, got ${up}`);
  assert.equal(exprCalc(t, 'grid', 90, 41), 0, 'Unipolar mode clamps downward movement to 0');

  // HEX (X-axis): moving RIGHT (positive dx) increases value; vertical play (dy) does not affect X
  const right = exprCalc(t, 'hex', 41, -90);
  assert.ok(Math.abs(right - 0.5) < 1e-6, `Expected 0.5, got ${right}`);

  // Bipolar mode allows negative modulation
  exprCfgOf(t).mode = 'bi';
  const left = exprCalc(t, 'hex', -41, 0);
  assert.ok(Math.abs(left + 0.5) < 1e-6, `Expected -0.5 in bipolar mode, got ${left}`);
});

test('exprRelease decays smoothly in SPRING mode, holds in HOLD mode, and drives Mod Matrix depths', () => {
  const { exprCfgOf, exprSet, exprRelease, exprVal, modOfTest, tracks } = makeExprHarness();
  const t = tracks[0];

  exprSet(0, 1.0);
  assert.equal(exprVal(t, 1.0), 1.0);
  assert.ok(Math.abs(modOfTest(t, 'Cutoff', 1.0) - 0.6) < 1e-6, 'Positive EX->Cutoff slot scales by +0.6');
  assert.ok(Math.abs(modOfTest(t, 'Reso', 1.0) + 0.3) < 1e-6, 'Negative EX->Reso slot scales by -0.3');

  // SPRING release smoothly decays toward 0
  exprRelease(t, 0, 1.0);
  const mid = exprVal(t, 1.09); // ~1 time constant (e^-1 ≈ 0.368)
  assert.ok(mid > 0.3 && mid < 0.45, `Expected smooth decay ~0.37, got ${mid}`);
  const settled = exprVal(t, 2.0);
  assert.equal(settled, 0, 'SPRING release should settle cleanly to 0');

  // HOLD release preserves last expression value
  exprCfgOf(t).rel = 'hold';
  exprSet(0, 0.75);
  exprRelease(t, 0, 2.0);
  assert.equal(exprVal(t, 3.0), 0.75, 'HOLD mode preserves expression after finger lift');
});

test('EX (EXPR) is an XMODS modulator (like SWELL) placed first on the left when added', () => {
  assert.ok(indexHtml.includes("EX: 'EXPR'"), 'EX label registered in SRCS');
  assert.ok(indexHtml.includes("'E4', 'EX', 'T1'"), 'EX registered in MOD_SRCS');
  assert.ok(indexHtml.includes("EX: '#e8a855'"), 'EX amber accent registered in MOD_COL');
  assert.ok(indexHtml.includes("expr: { label: 'EXPR', srcs: ['EX']"), 'expr registered in XMODS');
  assert.ok(indexHtml.includes('data-act="modrm:expr"'), 'EXPR tab includes REMOVE action like SWELL/RANDOM');
  assert.ok(indexHtml.includes("case 'exprcfg':"), 'exprcfg action wired');
  assert.ok(indexHtml.includes("if (view === 'expr') return tabs + scope(['EX'])"), 'EXPR tab renders live scope + card');
  assert.equal(indexHtml.includes('id="exprpill"'), false, 'PLAY header stays uncluttered without an extra EXPR button');
  assert.ok(stylesCss.includes('#kb .down::after'), 'Pressed key/pad EXPR feedback CSS present in styles.css');
});
