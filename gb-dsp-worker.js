// Groovebox Offline DSP Web Worker (v250)
// Runs Stem Splitter v2, WSOLA (BEATS), and Peak-Locked Phase Vocoder (COMPLEX)
// off the main UI/sequencer thread with transferable Float32Array outputs.
'use strict';

let _smpFftTbl = null;
const _smpMedBuf = new Float32Array(21);
let _wsolaWin = null;
let _cxTbl = null;

function smpLevel(d, side) {
  let s = 0, pk = 1e-6;
  for (let i = 0; i < d.length; i += 7) { const v = d[i]; s += v * v; if (Math.abs(v) > pk) pk = Math.abs(v); }
  for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk) pk = Math.abs(d[i]);
  const rms = Math.sqrt(s / Math.ceil(d.length / 7)) || 1e-6, k = Math.min(0.38 / rms, 1.85 / pk, 12);
  if (Math.abs(k - 1) > 0.02) {
    const soft = pk * k > 0.96;
    for (let i = 0; i < d.length; i++) {
      let x = d[i] * k;
      if (soft) { const a = Math.abs(x); if (a > 0.85) x = Math.sign(x) * (0.85 + 0.13 * Math.tanh((a - 0.85) / 0.13)); }
      d[i] = x;
    }
    if (side && side.length === d.length) {
      const sk = Math.min(k, 0.98 / Math.max(pk, 1e-6));
      for (let i = 0; i < side.length; i++) side[i] *= sk;
    }
  }
}

function smpFftInit(N) {
  if (_smpFftTbl && _smpFftTbl.N === N) return _smpFftTbl;
  const rev = new Uint32Array(N), cos = new Float32Array(N >> 1), sin = new Float32Array(N >> 1), win = new Float32Array(N);
  const bits = Math.round(Math.log2(N));
  for (let i = 0; i < N; i++) {
    let x = i, r = 0;
    for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; }
    rev[i] = r;
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / N));
  }
  for (let i = 0; i < (N >> 1); i++) {
    const a = (-2 * Math.PI * i) / N;
    cos[i] = Math.cos(a); sin[i] = Math.sin(a);
  }
  return (_smpFftTbl = { N, rev, cos, sin, win });
}

function smpFft(re, im, inv) {
  const N = re.length, tbl = smpFftInit(N), rev = tbl.rev, cos = tbl.cos, sin = tbl.sin;
  for (let i = 0; i < N; i++) {
    const j = rev[i];
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const sgn = inv ? -1 : 1;
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1, step = N / len;
    for (let i = 0; i < N; i += len) {
      for (let j = 0; j < half; j++) {
        const ti = j * step, wr = cos[ti], wi = sgn * sin[ti];
        const u = i + j, v = u + half;
        const vr = re[v] * wr - im[v] * wi, vi = re[v] * wi + im[v] * wr;
        re[v] = re[u] - vr; im[v] = im[u] - vi;
        re[u] += vr; im[u] += vi;
      }
    }
  }
  if (inv) { const k = 1 / N; for (let i = 0; i < N; i++) { re[i] *= k; im[i] *= k; } }
}

function smpMed(n) {
  for (let i = 1; i < n; i++) {
    const v = _smpMedBuf[i]; let j = i - 1;
    while (j >= 0 && _smpMedBuf[j] > v) { _smpMedBuf[j + 1] = _smpMedBuf[j]; j--; }
    _smpMedBuf[j + 1] = v;
  }
  return _smpMedBuf[n >> 1];
}

function smpSplitStems(data, side, sr, onProgress) {
  const N = 2048, H = 512, B = (N >> 1) + 1;
  const win = smpFftInit(N).win;
  const rate = sr || 48000;
  const len = Math.min(data.length, rate * 30);
  const hasSide = !!(side && side.length >= len);
  const F = Math.max(1, Math.ceil((len + N) / H));
  const mRe = new Float32Array(F * B), mIm = new Float32Array(F * B), mMag = new Float32Array(F * B);
  const sRe = hasSide ? new Float32Array(F * B) : null;
  const sIm = hasSide ? new Float32Array(F * B) : null;
  const sMag = hasSide ? new Float32Array(F * B) : null;
  const re = new Float32Array(N), im = new Float32Array(N);

  const binHz = rate / N;
  const kLo = Math.max(1, Math.floor(35 / binHz)), kHi = Math.min(B - 1, Math.ceil(165 / binHz));
  const kickEnv = new Float32Array(F);
  let kDecay = 0;
  let lastPct = -1;
  const report = (pct) => {
    if (!onProgress) return;
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    if (p >= lastPct + 10 || (p === 100 && lastPct < 100)) {
      lastPct = p;
      onProgress(p / 100);
    }
  };
  report(0);

  for (let f = 0; f < F; f++) {
    const base = f * H - (N >> 1), off = f * B;
    for (let i = 0; i < N; i++) {
      const idx = base + i;
      re[i] = (idx >= 0 && idx < len) ? data[idx] * win[i] : 0;
      im[i] = 0;
    }
    smpFft(re, im, false);
    let flux = 0, lowSum = 1e-6;
    for (let b = 0; b < B; b++) {
      const r = re[b], ii = im[b], mg = Math.hypot(r, ii);
      mRe[off + b] = r; mIm[off + b] = ii; mMag[off + b] = mg;
      if (b >= kLo && b <= kHi) {
        lowSum += mg;
        if (f > 0) { const d = mg - mMag[(f - 1) * B + b]; if (d > 0) flux += d; }
      }
    }
    const rawK = Math.min(1, (flux / lowSum) * 1.9);
    kDecay = Math.max(rawK, kDecay * 0.72);
    kickEnv[f] = kDecay;
    if (hasSide) {
      for (let i = 0; i < N; i++) {
        const idx = base + i;
        re[i] = (idx >= 0 && idx < len) ? side[idx] * win[i] : 0;
        im[i] = 0;
      }
      smpFft(re, im, false);
      for (let b = 0; b < B; b++) {
        const r = re[b], ii = im[b];
        sRe[off + b] = r; sIm[off + b] = ii; sMag[off + b] = Math.hypot(r, ii);
      }
    }
    if ((f & 15) === 0) report((f / F) * 35);
  }

  const bassW = new Float32Array(B), vocW = new Float32Array(B), bassHarmW = new Float32Array(B);
  const vocLo = Math.max(2, Math.floor(185 / binHz)), vocHi = Math.min(B - 1, Math.ceil(5400 / binHz));
  const bHarmLo = Math.max(2, Math.floor(185 / binHz)), bHarmHi = Math.min(B - 1, Math.ceil(420 / binHz));
  for (let b = 0; b < B; b++) {
    const hz = b * binHz;
    bassW[b] = 1 / (1 + Math.pow(hz / 195, 6));
    const loCut = 1 / (1 + Math.pow(215 / (hz + 1), 5));
    const hiCut = 1 / (1 + Math.pow(hz / 4800, 5));
    vocW[b] = loCut * hiCut;
    bassHarmW[b] = (b >= bHarmLo && b <= bHarmHi) ? (1 - bassW[b]) * (1 / (1 + Math.pow(hz / 380, 5))) : 0;
  }

  const out = {
    drums: new Float32Array(len),
    bass: new Float32Array(len),
    vocals: new Float32Array(len),
    other: new Float32Array(len),
    side: hasSide ? { drums: new Float32Array(len), bass: null, vocals: new Float32Array(len), other: new Float32Array(len) } : null,
  };
  const outs = [out.drums, out.bass, out.vocals, out.other];
  const sOuts = hasSide ? [out.side.drums, out.side.vocals, out.side.other] : null;
  const hMag = new Float32Array(B), pMag = new Float32Array(B), bgMag = new Float32Array(B);
  const oRe = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  const oIm = [new Float32Array(N), new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  const mRing = [
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
  ];
  const sRing = hasSide ? [
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
    [new Float32Array(B), new Float32Array(B), new Float32Array(B)],
  ] : null;
  const cola = 2 / 3, eps = 1e-12;

  const emitFrame = (ef) => {
    const off = ef * B, base = ef * H - (N >> 1);
    const sPrev = Math.max(0, ef - 1) % 3, sCur = ef % 3, sNext = Math.min(F - 1, ef + 1) % 3;
    for (let b = 0; b < B; b++) {
      const bm = b > 0 ? b - 1 : 0, bp = b < B - 1 ? b + 1 : B - 1;
      let g0 = 0, g1 = 0, g2 = 0, g3 = 0;
      for (let k = 0; k < 4; k++) {
        const rP = mRing[k][sPrev], rC = mRing[k][sCur], rN = mRing[k][sNext];
        const tC = 0.2 * rC[bm] + 0.6 * rC[b] + 0.2 * rC[bp];
        const tP = 0.2 * rP[bm] + 0.6 * rP[b] + 0.2 * rP[bp];
        const tN = 0.2 * rN[bm] + 0.6 * rN[b] + 0.2 * rN[bp];
        const sm = 0.25 * tP + 0.5 * tC + 0.25 * tN;
        if (k === 0) g0 = sm; else if (k === 1) g1 = sm; else if (k === 2) g2 = sm; else g3 = sm;
      }
      const sum = g0 + g1 + g2 + g3 + eps;
      const mr = mRe[off + b], mi = mIm[off + b];
      oRe[0][b] = mr * (g0 / sum); oIm[0][b] = mi * (g0 / sum);
      oRe[1][b] = mr * (g1 / sum); oIm[1][b] = mi * (g1 / sum);
      oRe[2][b] = mr * (g2 / sum); oIm[2][b] = mi * (g2 / sum);
      oRe[3][b] = mr * (g3 / sum); oIm[3][b] = mi * (g3 / sum);
    }
    for (let k = 0; k < 4; k++) {
      const rk = oRe[k], ik = oIm[k], dst = outs[k];
      for (let b = 1; b < (N >> 1); b++) { rk[N - b] = rk[b]; ik[N - b] = -ik[b]; }
      smpFft(rk, ik, true);
      for (let i = 0; i < N; i++) {
        const idx = base + i;
        if (idx >= 0 && idx < len) dst[idx] += rk[i] * win[i] * cola;
      }
    }
    if (hasSide) {
      for (let b = 0; b < B; b++) {
        const bm = b > 0 ? b - 1 : 0, bp = b < B - 1 ? b + 1 : B - 1;
        let sg0 = 0, sg1 = 0, sg2 = 0;
        for (let k = 0; k < 3; k++) {
          const rP = sRing[k][sPrev], rC = sRing[k][sCur], rN = sRing[k][sNext];
          const tC = 0.2 * rC[bm] + 0.6 * rC[b] + 0.2 * rC[bp];
          const tP = 0.2 * rP[bm] + 0.6 * rP[b] + 0.2 * rP[bp];
          const tN = 0.2 * rN[bm] + 0.6 * rN[b] + 0.2 * rN[bp];
          const sm = 0.25 * tP + 0.5 * tC + 0.25 * tN;
          if (k === 0) sg0 = sm; else if (k === 1) sg1 = sm; else sg2 = sm;
        }
        const ssum = Math.max(1, sg0 + sg1 + sg2 + eps);
        const sr0 = sRe[off + b], si0 = sIm[off + b];
        oRe[0][b] = sr0 * (sg0 / ssum); oIm[0][b] = si0 * (sg0 / ssum);
        oRe[1][b] = sr0 * (sg1 / ssum); oIm[1][b] = si0 * (sg1 / ssum);
        oRe[2][b] = sr0 * (sg2 / ssum); oIm[2][b] = si0 * (sg2 / ssum);
      }
      for (let k = 0; k < 3; k++) {
        const rk = oRe[k], ik = oIm[k], dst = sOuts[k];
        for (let b = 1; b < (N >> 1); b++) { rk[N - b] = rk[b]; ik[N - b] = -ik[b]; }
        smpFft(rk, ik, true);
        for (let i = 0; i < N; i++) {
          const idx = base + i;
          if (idx >= 0 && idx < len) dst[idx] += rk[i] * win[i] * cola;
        }
      }
    }
  };

  for (let f = 0; f < F; f++) {
    const off = f * B, slot = f % 3, kEnv = kickEnv[f];
    for (let b = 0; b < B; b++) {
      let c = 0;
      for (let dt = -6; dt <= 6; dt++) { const ff = f + dt; if (ff >= 0 && ff < F) _smpMedBuf[c++] = mMag[ff * B + b]; }
      hMag[b] = smpMed(c);
      c = 0;
      for (let df = -7; df <= 7; df++) { const bb = b + df; if (bb >= 0 && bb < B) _smpMedBuf[c++] = mMag[off + bb]; }
      pMag[b] = smpMed(c);
      if (b >= vocLo && b <= vocHi) {
        c = 0;
        for (let dt = -14; dt <= 14; dt += 2) { const ff = f + dt; if (ff >= 0 && ff < F) _smpMedBuf[c++] = mMag[ff * B + b]; }
        bgMag[b] = smpMed(c);
      } else {
        bgMag[b] = hMag[b];
      }
    }

    const rD = mRing[0][slot], rB = mRing[1][slot], rV = mRing[2][slot], rO = mRing[3][slot];
    const rsD = hasSide ? sRing[0][slot] : null, rsV = hasSide ? sRing[1][slot] : null, rsO = hasSide ? sRing[2][slot] : null;

    for (let b = 0; b < B; b++) {
      const h = hMag[b], p = pMag[b] * 1.12;
      const hp = h * h * Math.sqrt(h + eps), pp = p * p * Math.sqrt(p + eps);
      const wP = pp / (hp + pp + eps);
      const bw = bassW[b], vw = vocW[b];

      const kBoost = bw * Math.min(1, kEnv * 2.1);
      const dGain = Math.min(1, wP + kBoost * (1 - wP) * 0.85);
      const hRem = Math.max(0, 1 - dGain);

      let bOvertone = 0;
      if (bassHarmW[b] > 0.01) {
        const fund = hMag[b >> 1];
        const ratio = fund / (fund + h + eps);
        bOvertone = bassHarmW[b] * Math.max(0, (ratio - 0.32) * 1.1);
      }
      const bGain = hRem * Math.min(1, bw + bOvertone);
      const hiH = Math.max(0, hRem - bGain);

      let voxCue = 0;
      if (vw > 0.01) {
        const fg = Math.min(1, Math.max(0.22, (h - 0.55 * bgMag[b]) / (h + eps)));
        if (hasSide) {
          const m2 = mMag[off + b] * mMag[off + b], s2 = sMag[off + b] * sMag[off + b];
          const rawC = Math.max(0, (m2 - 1.55 * s2) / (m2 + s2 + eps));
          const center = rawC * Math.sqrt(rawC);
          voxCue = center * (0.6 + 0.4 * fg);
        } else {
          voxCue = 0.72 * fg;
        }
      }
      const vGain = hiH * vw * voxCue;
      const oGain = Math.max(0, hiH - vGain);

      rD[b] = dGain; rB[b] = bGain; rV[b] = vGain; rO[b] = oGain;
      if (hasSide) {
        const sd = wP * (b > kHi ? 0.92 : 0.12);
        const sv = vGain * 0.2;
        const so = Math.max(0, 1 - sd - sv);
        rsD[b] = sd; rsV[b] = sv; rsO[b] = so;
      }
    }

    if (f >= 1) emitFrame(f - 1);
    if ((f & 15) === 0) report(35 + (f / F) * 60);
  }
  emitFrame(F - 1);

  for (const k of ['drums', 'bass', 'vocals', 'other']) {
    const d = out[k], s = out.side ? out.side[k] : null;
    let pk = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
    if (pk > 1e-4) smpLevel(d, s);
  }
  report(100);
  return out;
}

function wsolaWin(W) {
  if (_wsolaWin && _wsolaWin.length === W) return _wsolaWin;
  const w = new Float32Array(W);
  for (let i = 0; i < W; i++) w[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / W));
  return (_wsolaWin = w);
}

function smpWsolaRender(r, warps, targetSecs, sr, onProgress) {
  const rate = sr || 48000;
  const src = r.data, side = r.side, srcLen = src.length;
  const B = Math.max(1, warps.length - 1);
  const outLen = Math.max(2048, Math.min(rate * 64, Math.round(targetSecs * rate)));
  const out = new Float32Array(outLen);
  const outSide = side ? new Float32Array(outLen) : null;
  const W = 1024, Hs = 512, search = 256, win = wsolaWin(W);
  const numFrames = Math.ceil(outLen / Hs);
  let prevPos = Math.round(warps[0] * srcLen);
  let lastPct = -1;
  for (let f = 0; f < numFrames; f++) {
    const outOff = f * Hs;
    const u = Math.min(0.999999, outOff / outLen);
    const seg = Math.min(B - 1, Math.floor(u * B));
    const localU = u * B - seg;
    let targetPos = Math.round((warps[seg] + localU * (warps[seg + 1] - warps[seg])) * srcLen);
    targetPos = Math.max(0, Math.min(srcLen - W - 1, targetPos));
    let bestPos = targetPos;
    if (f > 0) {
      const natPos = Math.max(0, Math.min(srcLen - Hs - 1, prevPos + Hs));
      const lo = Math.max(0, targetPos - search), hi = Math.min(srcLen - W - 1, targetPos + search);
      let bestScore = -1e18;
      for (let cand = lo; cand <= hi; cand += 4) {
        let dot = 0, e1 = 1e-8, e2 = 1e-8;
        for (let j = 0; j < Hs; j += 4) {
          const a = src[cand + j], b = src[natPos + j];
          dot += a * b; e1 += a * a; e2 += b * b;
        }
        const sc = dot / Math.sqrt(e1 * e2);
        if (sc > bestScore) { bestScore = sc; bestPos = cand; }
      }
    }
    const maxJ = Math.min(W, outLen - outOff);
    for (let j = 0; j < maxJ; j++) {
      const wv = win[j];
      out[outOff + j] += src[bestPos + j] * wv;
      if (outSide) outSide[outOff + j] += side[bestPos + j] * wv;
    }
    prevPos = bestPos;
    if (onProgress && (f & 31) === 0) {
      const p = Math.round((f / numFrames) * 100);
      if (p >= lastPct + 20) { lastPct = p; onProgress(p / 100); }
    }
  }
  if (onProgress) onProgress(1);
  return { data: out, side: outSide };
}

function _cxGetTbl(N) {
  if (_cxTbl && _cxTbl.N === N) return _cxTbl;
  const bits = Math.round(Math.log2(N));
  const rev = new Uint32Array(N);
  for (let i = 0; i < N; i++) {
    let x = i, r = 0;
    for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; }
    rev[i] = r;
  }
  const cos = new Float32Array(N >> 1), sin = new Float32Array(N >> 1);
  for (let i = 0; i < (N >> 1); i++) {
    const a = (-2 * Math.PI * i) / N;
    cos[i] = Math.cos(a); sin[i] = Math.sin(a);
  }
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  return (_cxTbl = { N, rev, cos, sin, win });
}

function _cxFft(re, im, inv) {
  const N = re.length, T = _cxGetTbl(N), rev = T.rev, cos = T.cos, sin = T.sin;
  for (let i = 0; i < N; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const sgn = inv ? -1 : 1;
  for (let len = 2; len <= N; len <<= 1) {
    const half = len >> 1, step = N / len;
    for (let i = 0; i < N; i += len) {
      for (let j = 0, idx = 0; j < half; j++, idx += step) {
        const wr = cos[idx], wi = sgn * sin[idx];
        const u = i + j, v = u + half;
        const tr = re[v] * wr - im[v] * wi, ti = re[v] * wi + im[v] * wr;
        re[v] = re[u] - tr; im[v] = im[u] - ti;
        re[u] += tr; im[u] += ti;
      }
    }
  }
  if (inv) {
    const sc = 1 / N;
    for (let i = 0; i < N; i++) { re[i] *= sc; im[i] *= sc; }
  }
}

function _cxStretchChan(src, warps, outLen, onProgress, pBase, pSpan) {
  const srcLen = src.length, B = Math.max(1, warps.length - 1);
  const N = 2048, half = N >> 1, Hs = 512, twoPi = 2 * Math.PI;
  const T = _cxGetTbl(N), win = T.win;
  const out = new Float32Array(outLen);
  const re = new Float32Array(N), im = new Float32Array(N);
  const mag = new Float32Array(half + 1), prevMag = new Float32Array(half + 1);
  const anaPh = new Float32Array(half + 1), prevAnaPh = new Float32Array(half + 1);
  const synPh = new Float32Array(half + 1), prevSynPh = new Float32Array(half + 1);
  const peaks = new Int32Array(half + 1);
  const omega = new Float32Array(half + 1);
  for (let k = 0; k <= half; k++) omega[k] = (twoPi * k) / N;
  const numFrames = Math.ceil(outLen / Hs);
  const olaGain = 2 / 3;
  let prevPos = Math.round(warps[0] * srcLen), avgFlux = 0;
  let lastPct = -1;

  for (let f = 0; f < numFrames; f++) {
    const outOff = f * Hs;
    const u = Math.min(0.999999, outOff / outLen);
    const seg = Math.min(B - 1, Math.floor(u * B));
    const localU = u * B - seg;
    let srcPos = Math.round((warps[seg] + localU * (warps[seg + 1] - warps[seg])) * srcLen);
    srcPos = Math.max(0, Math.min(Math.max(0, srcLen - N), srcPos));
    const Ha = f === 0 ? Hs : Math.max(1, srcPos - prevPos);

    for (let j = 0; j < N; j++) {
      const idx = srcPos + j;
      re[j] = (idx < srcLen ? src[idx] : 0) * win[j];
      im[j] = 0;
    }
    _cxFft(re, im, false);

    let flux = 0;
    for (let k = 0; k <= half; k++) {
      const m = Math.hypot(re[k], im[k]);
      mag[k] = m;
      anaPh[k] = Math.atan2(im[k], re[k]);
      const df = m - prevMag[k];
      if (df > 0) flux += df;
    }
    avgFlux = f === 0 ? flux : avgFlux * 0.85 + flux * 0.15;
    const isTransient = f === 0 || (avgFlux > 1e-4 && flux > avgFlux * 2.35);

    if (isTransient) {
      for (let k = 0; k <= half; k++) synPh[k] = anaPh[k];
    } else {
      let np = 0;
      for (let k = 1; k < half; k++) {
        if (mag[k] >= mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > 1e-7) peaks[np++] = k;
      }
      if (np === 0) {
        for (let k = 0; k <= half; k++) {
          let dp = anaPh[k] - prevAnaPh[k] - omega[k] * Ha;
          dp -= twoPi * Math.round(dp / twoPi);
          synPh[k] = prevSynPh[k] + (omega[k] + dp / Ha) * Hs;
        }
      } else {
        synPh[0] = anaPh[0]; synPh[half] = anaPh[half];
        for (let pi = 0; pi < np; pi++) {
          const pk = peaks[pi];
          let dp = anaPh[pk] - prevAnaPh[pk] - omega[pk] * Ha;
          dp -= twoPi * Math.round(dp / twoPi);
          const pkSyn = prevSynPh[pk] + (omega[pk] + dp / Ha) * Hs;
          const rot = pkSyn - anaPh[pk];
          const lo = pi === 0 ? 1 : ((peaks[pi - 1] + pk) >> 1) + 1;
          const hi = pi === np - 1 ? half - 1 : ((pk + peaks[pi + 1]) >> 1);
          for (let b = lo; b <= hi; b++) synPh[b] = anaPh[b] + rot;
        }
      }
    }

    re[0] = mag[0] * Math.cos(synPh[0]); im[0] = 0;
    re[half] = mag[half] * Math.cos(synPh[half]); im[half] = 0;
    for (let k = 1; k < half; k++) {
      const r = mag[k] * Math.cos(synPh[k]), ii = mag[k] * Math.sin(synPh[k]);
      re[k] = r; im[k] = ii;
      re[N - k] = r; im[N - k] = -ii;
    }
    _cxFft(re, im, true);

    const maxJ = Math.min(N, outLen - outOff);
    for (let j = 0; j < maxJ; j++) out[outOff + j] += re[j] * win[j] * olaGain;

    prevMag.set(mag);
    prevAnaPh.set(anaPh);
    prevSynPh.set(synPh);
    prevPos = srcPos;
    if (onProgress && (f & 15) === 0) {
      const p = Math.round(((pBase || 0) + (f / numFrames) * (pSpan || 1)) * 100);
      if (p >= lastPct + 20) { lastPct = p; onProgress(p / 100); }
    }
  }
  return out;
}

function smpComplexRender(r, warps, targetSecs, sr, onProgress) {
  const rate = sr || 48000;
  const outLen = Math.max(2048, Math.min(rate * 64, Math.round(targetSecs * rate)));
  const hasSide = !!(r.side && r.side.length === r.data.length);
  const data = _cxStretchChan(r.data, warps, outLen, onProgress, 0, hasSide ? 0.5 : 1);
  const side = hasSide ? _cxStretchChan(r.side, warps, outLen, onProgress, 0.5, 0.5) : null;
  if (onProgress) onProgress(1);
  return { data, side };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = function (ev) {
    const d = ev && ev.data;
    if (!d || !d.op) return;
    const id = d.id;
    const op = d.op;
    const sendProg = (pct) => {
      self.postMessage({ id, type: 'progress', op, pct });
    };
    try {
      if (op === 'stems') {
        const stems = smpSplitStems(d.data, d.side || null, d.sr || 48000, sendProg);
        const transfer = [
          stems.drums.buffer,
          stems.bass.buffer,
          stems.vocals.buffer,
          stems.other.buffer,
        ];
        if (stems.side) {
          if (stems.side.drums) transfer.push(stems.side.drums.buffer);
          if (stems.side.vocals) transfer.push(stems.side.vocals.buffer);
          if (stems.side.other) transfer.push(stems.side.other.buffer);
        }
        self.postMessage({ id, ok: true, op, stems }, transfer);
      } else if (op === 'warp') {
        const mode = d.mode === 'beats' ? 'beats' : 'complex';
        const r = { data: d.data, side: d.side || null };
        const res = mode === 'beats'
          ? smpWsolaRender(r, d.warps, d.targetSecs, d.sr || 48000, sendProg)
          : smpComplexRender(r, d.warps, d.targetSecs, d.sr || 48000, sendProg);
        const transfer = [res.data.buffer];
        if (res.side) transfer.push(res.side.buffer);
        self.postMessage({ id, ok: true, op, mode, data: res.data, side: res.side }, transfer);
      } else {
        self.postMessage({ id, ok: false, op, error: 'Unknown DSP op: ' + op });
      }
    } catch (err) {
      self.postMessage({ id, ok: false, op, error: err && err.message ? err.message : String(err) });
    }
  };
}
