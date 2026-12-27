// Groovebox Offline DSP Web Worker (thin shell — shared DSP lives in gb-dsp-core.js)
if (typeof importScripts === 'function') importScripts('gb-dsp-core.js');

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
