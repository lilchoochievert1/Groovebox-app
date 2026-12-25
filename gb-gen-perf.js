/* ============================ MIDI controller mapping ============================
   Any controller: a monitor shows what each control sends, wizards learn knobs, pads and buttons, and the learned controls drive actions that
   follow the page you are on (macros on a track page, track volumes in the session, slices on a Breaks track, clip launch in the session).
   Notes and CCs nobody has mapped keep working the old way: notes play, the first eight CCs turn the macros. */
const MIDI_KEY = 'gb-midimap';
MIDI.map = {}; MIDI.log = []; MIDI.learn = null; MIDI.bank = 0; MIDI.clockStart = true; MIDI.modes = true; MIDI.seen = []; MIDI.scaleLock = true; MIDI.snap = {}; MIDI.tw = 0; MIDI.sw = 0;   // modes: the four banks switch what the whole controller does; tw, sw: the session window (which four tracks, which four scenes)
try { const sv = JSON.parse(localStorage.getItem(MIDI_KEY)); if (sv && sv.map) { MIDI.map = sv.map; MIDI.clockStart = sv.clockStart !== false; MIDI.modes = sv.modes !== false; MIDI.scaleLock = sv.scaleLock !== false; MIDI.seen = Array.isArray(sv.seen) ? sv.seen.slice(0, 8) : []; } } catch (e) { /* storage unavailable */ }
const midiSave = () => { try { localStorage.setItem(MIDI_KEY, JSON.stringify({ map: MIDI.map, clockStart: MIDI.clockStart, modes: MIDI.modes, scaleLock: MIDI.scaleLock, seen: MIDI.seen })); } catch (e) { /* storage unavailable */ } };

const MIDI_BTN = [   // buttons you can map: id, label
  ['play', 'PLAY'], ['stop', 'STOP'], ['rec', 'REC'], ['capture', 'CAPTURE'], ['undo', 'UNDO'], ['redo', 'REDO'],
  ['trk-', 'PREV TRACK'], ['trk+', 'NEXT TRACK'], ['page-', 'PREV PAGE'], ['page+', 'NEXT PAGE'], ['view', 'SESSION / TRACK'], ['perf', 'PERFORM'],
  ['bank1', 'BANK 1'], ['bank2', 'BANK 2'], ['bank3', 'BANK 3'], ['bank4', 'BANK 4'], ['bank+', 'NEXT BANK'],
  ['scene1', 'SCENE 1'], ['scene2', 'SCENE 2'], ['scene3', 'SCENE 3'], ['scene4', 'SCENE 4'], ['scene5', 'SCENE 5'], ['scene6', 'SCENE 6'],
];
const midiLabel = a => { let m; if ((m = /^knob:(\d+)$/.exec(a))) return 'KNOB ' + m[1]; if ((m = /^pad:(\d+)$/.exec(a))) return 'PAD ' + m[1]; const b = MIDI_BTN.find(x => x[0] === a); return b ? b[1] : a; };

function midiParse(d) {
  const st = d[0], hi = st & 0xf0, ch = (st & 15) + 1;
  if (st >= 0xf0) return { type: 'sys', st };
  if (hi === 0x90) return d[2] > 0 ? { type: 'note', ch, num: d[1], val: d[2] / 127, down: true } : { type: 'note', ch, num: d[1], val: 0, down: false };
  if (hi === 0x80) return { type: 'note', ch, num: d[1], val: 0, down: false };
  if (hi === 0xb0) return { type: 'cc', ch, num: d[1], val: d[2] / 127, down: d[2] > 0 };
  if (hi === 0xc0) return { type: 'pc', ch, num: d[1], val: 1, down: true };
  if (hi === 0xe0) return { type: 'pb', ch, num: 0, val: (d[1] | (d[2] << 7)) / 16383, down: true };
  return { type: 'other', ch, st };
}
const midiKeyOf = m => m.type + ':' + m.ch + ':' + m.num;
const midiKeyText = k => { const [t, c, n] = k.split(':'); return (t === 'cc' ? 'CC ' + n : t === 'note' ? 'NOTE ' + n + ' (' + midiNoteName(+n) + ')' : t === 'pb' ? 'PITCH BEND' : 'PROGRAM ' + n) + '  CH ' + c; };
const midiNoteName = n => NOTE[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);

let midiRedrawT = 0;
function midiPaint() {   // the monitor and the learn prompt update in place: rebuilding the sheet under a finger would swallow taps
  midiRedrawT = 0;
  const lg = document.getElementById('midilog'); if (lg) lg.innerHTML = MIDI.log.length ? MIDI.log.map(smpEsc).join('<br>') : 'MOVE A KNOB OR PRESS A PAD.';
  const ln = document.getElementById('midilearn'); if (ln) ln.innerHTML = midiLearnText();
}
function midiRedraw() { if (!midiRedrawT) midiRedrawT = setTimeout(midiPaint, 120); }
function midiNote(m, d, act) {
  const what = m.type === 'cc' ? 'CC ' + m.num + ' = ' + d[2] : m.type === 'note' ? (m.down ? 'NOTE ON ' : 'NOTE OFF ') + m.num + ' (' + midiNoteName(m.num) + ')' + (m.down ? ' VEL ' + d[2] : '') : m.type === 'pc' ? 'PROGRAM ' + m.num : m.type === 'pb' ? 'PITCH BEND ' + Math.round(m.val * 100) + '%' : m.type === 'sys' ? 'SYSTEM ' + m.st.toString(16).toUpperCase() : 'STATUS ' + d[0].toString(16).toUpperCase();
  MIDI.log.unshift(what + '  CH ' + (m.ch || '-') + (act ? '  >  ' + midiLabel(act) : m.type === 'note' && m.down ? '  >  UNMAPPED: PLAYS A NOTE' : m.type === 'cc' ? '  >  UNMAPPED' : '')); if (MIDI.log.length > 8) MIDI.log.pop(); midiRedraw();
}

/* ---- actions ---- */
function midiKnobTrackPage(slot, v, page) {   // the same pages the old auto-learn turned
  const t = tr(), E = ENGINES[t.engine], P = page === undefined ? S.page : page, byName = (n, x = v) => { const p = paramList(t).find(q => q.k === n); if (p) p.set(x); else if (E.drum && E.params.includes(n)) setVal(t, n, x); else return; if (typeof recAuto === 'function') recAuto(n, x); };   // a hardware knob records automation (REC) and is remembered for capture, like a knob on screen   // drum macros belong to the selected pad, so they are not in the parameter list
  if (P === 0) { const n = srcSlotName(t, slot); if (n) byName(n); if (isWt(t) && n === 'Depth') byName('Length', wtEnvTime(v)); }
  else if (P === 1) { if (slot < 4) byName(['Cutoff', 'Reso', 'Env amt', 'Gain'][slot]); else t.fenv['adsr'[slot - 4]] = v; }
  else if (P === 2) { if (slot < 4) t.aenv['adsr'[slot]] = v; }
  else if (P === 4) { const o = fxOwner(), fx = o.chain && o.chain[0]; if (fx) { const T = FXTYPES[fx.type]; if (T.p[slot]) fx.v[T.p[slot][0]] = v; } }
  kRefreshSoon(); document.querySelectorAll('#page .vs').forEach(paintSlider);
}
const MIDI_MODES = ['PLAY', 'SHAPE', 'SESSION', 'BUSES'];
function midiApplyBank() {   // modes: put the screen where this bank's knobs and pads are
  if (!MIDI.modes) return; const b = MIDI.bank;
  if (b === 0) { S.view = 'track'; S.page = 0; } else if (b === 1) { S.view = 'track'; S.page = 1; } else if (b === 2) S.view = 'sess';
  else { S.view = 'bus'; S.fxBus = Math.max(0, S.fxBus); S.page = 4; S.fxTop = 0; S.fxN = undefined; }
  renderAll();
}
function midiKnob(n, v) {   // knob n (1 to 8): what it does depends on the bank (modes) or on what is on screen
  const mode = MIDI.modes ? MIDI.bank : (S.view === 'sess' ? 2 : S.view === 'bus' ? 3 : 0), t = tr();
  if (mode === 2) {   // session: the volume of the nth strip as laid out on screen, then the buses
    if (S.view !== 'sess') return; const order = sessOrder(), ti = order[n - 1];
    if (ti !== undefined) tracks[ti].mix.vol = v; else { const b = S.buses[n - 1 - tracks.length]; if (b) b.vol = v; }
    document.querySelectorAll('.vs').forEach(paintSlider); return;
  }
  if (mode === 3) {   // buses: knob 1 is the bus level, then the parameters of its first two effects
    const bus = S.buses[Math.max(0, S.fxBus)]; if (!bus) return;
    if (n === 1) bus.vol = v;
    else { const fx = bus.chain[n <= 5 ? 0 : 1]; if (fx) { const T = FXTYPES[fx.type], q = n <= 5 ? n - 2 : n - 6; if (T.p[q]) fx.v[T.p[q][0]] = v; } }
    if (S.view === 'bus') { renderPage(''); } return;
  }
  if (MIDI.modes && mode === 1) {   // shape: filter on 1 to 4 (the screen shows the filter), amp envelope on 5 to 8 (the screen follows to the amp page)
    const want = n <= 4 ? 1 : 2; if (S.view === 'track' && S.page !== want) fire('page:' + want);
    if (n <= 4) { const nm = ['Cutoff', 'Reso', 'Env amt', 'F drive'][n - 1], p = paramList(t).find(x => x.k === nm); if (p) { p.set(v); if (typeof recAuto === 'function') recAuto(nm, v); } } else t.aenv['adsr'[n - 5]] = v;
    kRefreshSoon(); document.querySelectorAll('#page .vs').forEach(paintSlider); return;
  }
  if (S.view === 'track' || S.view === 'bus') midiKnobTrackPage(n - 1, v, MIDI.modes ? 0 : undefined);
}
function midiPadNote(n) {   // the note a pad plays on this page; null when the pad does nothing here
  const t = tr(), i = n - 1;
  if (isDrum(t)) return 36 + (i % 8);
  if (isBrk(t)) { const o = brkOf(t), slot = Math.min(S.brkSlot || 0, 7); return o.slices > 8 ? brkNote(o, slot, i) : brkNote(o, (slot + (i >> 3)) % 8, i % 8); }
  const sc = SCALES[S.scale] || SCALES.Major, len = sc.length, deg = i + (MIDI.modes ? 0 : MIDI.bank * 4);   // melodic: a scale grid (in the old bank style each bank climbs a little)
  return 12 * (S.octave + 1) + S.root + sc[deg % len] + 12 * Math.floor(deg / len);
}
function midiSnap(note) {   // in a scale mode a note from a keyboard or pad lands on the nearest note of the scale
  const t = tr(); if (!MIDI.scaleLock || isDrum(t) || isBrk(t)) return note;
  const sc = SCALES[S.scale]; if (!sc || sc.length >= 12) return note;
  const rel = ((note - S.root) % 12 + 12) % 12; let best = rel, dist = 99;
  sc.forEach(deg => [-12, 0, 12].forEach(o => { const d = Math.abs(rel - (deg + o)); if (d < dist) { dist = d; best = deg + o; } }));
  return note - rel + best;
}
const midiLitEls = note => { const t = tr(); return document.querySelectorAll(isDrum(t) ? `#kb [data-pad="${((note - 36) % 8 + 8) % 8}"]` : `#kb [data-note="${note}"]`); };
function midiLit(note) { midiLitEls(note).forEach(el => el.classList.add('down')); }   // every key or pad with that note lights, and stays lit while the pad is held
function midiUnlit(note) { midiLitEls(note).forEach(el => el.classList.remove('down')); }
function midiPad(n, down, vel) {
  const mode = MIDI.modes ? MIDI.bank : -1;
  if (mode === 3) {   // buses: the bottom row picks bus A to D, the next row bypasses the selected bus's first four effects
    if (!down) return; const bus = S.buses[Math.max(0, S.fxBus)];
    if (n <= 4) { S.view = 'bus'; S.fxBus = n - 1; S.fxTop = 0; S.fxN = undefined; S.page = 4; renderAll(); }
    else if (n <= 8 && bus && bus.chain[n - 5]) { bus.chain[n - 5].on = !bus.chain[n - 5].on; if (S.view === 'bus') renderPage(''); }
    return;
  }
  if (S.view === 'sess' && (mode === 2 || mode === -1)) {   // clip launch: four tracks across, four scenes up (the top row is the first scene of the window)
    if (!down) return; const row = Math.floor((n - 1) / 4), col = (n - 1) % 4, tw = mode === 2 ? MIDI.tw : (MIDI.bank & 1), sw = mode === 2 ? MIDI.sw : (MIDI.bank >> 1), ti = sessOrder()[col + 4 * tw], sc = 3 - row + 4 * sw;
    if (ti !== undefined && sc < 6) fire(`clip:${ti}:${sc}`); return;
  }
  MIDI.padHeld = MIDI.padHeld || {};
  if (!down) {   // let go: end the note the pad started, whatever has changed on screen since
    const held = MIDI.padHeld[n]; if (held === undefined) return; delete MIDI.padHeld[n];
    midiPlay({ data: [0x80, held, 0] }); midiUnlit(held); return;
  }
  if (S.view !== 'track') return;
  const note = midiPadNote(n); if (note === null || note === undefined || note < 0 || note > 127) return;
  if (MIDI.padHeld[n] !== undefined) { midiPlay({ data: [0x80, MIDI.padHeld[n], 0] }); midiUnlit(MIDI.padHeld[n]); }
  MIDI.padHeld[n] = note;
  midiPlay({ data: [0x90, note, Math.max(1, Math.round((vel || .8) * 127))] }); midiLit(note);
}
function midiButton(a) {
  let m;
  switch (a) {
    case 'play': fire('play'); return;
    case 'stop': if (S.playing) fire('play'); return;
    case 'rec': fire('rec'); return;
    case 'capture': fire('capture'); return;
    case 'undo': histUndo(); return; case 'redo': histRedo(); return;
    case 'trk-': case 'trk+': if (MIDI.modes && MIDI.bank === 2 && S.view === 'sess') { MIDI.tw = Math.max(0, Math.min(Math.ceil(tracks.length / 4) - 1, MIDI.tw + (a === 'trk+' ? 1 : -1))); if (typeof gbChip === 'function') { gbChip('TRACKS ' + (MIDI.tw * 4 + 1) + '-' + Math.min(tracks.length, MIDI.tw * 4 + 4)); setTimeout(() => gbChip(''), 900); } return; } { S.track = (S.track + (a === 'trk+' ? 1 : -1) + tracks.length) % tracks.length; if (S.view === 'bus') S.view = 'track'; renderAll(); return; }
    case 'page-': case 'page+': if (MIDI.modes && MIDI.bank === 2 && S.view === 'sess') { MIDI.sw = Math.max(0, Math.min(1, MIDI.sw + (a === 'page+' ? 1 : -1))); if (typeof gbChip === 'function') { gbChip('SCENES ' + (MIDI.sw * 4 + 1) + '-' + Math.min(6, MIDI.sw * 4 + 4)); setTimeout(() => gbChip(''), 900); } return; } if (S.view === 'track') fire('page:' + Math.max(0, Math.min(4, S.page + (a === 'page+' ? 1 : -1)))); return;
    case 'view': fire('view'); return;
    case 'perf': if (S.view !== 'perf') { S.view = 'perf'; renderAll(); } else { S.view = 'sess'; renderAll(); } return;
    case 'bank+': MIDI.bank = (MIDI.bank + 1) % 4; midiApplyBank(); midiBankChip(); return;
  }
  if ((m = /^bank(\d)$/.exec(a))) { MIDI.bank = +m[1] - 1; midiApplyBank(); midiBankChip(); return; }
  if ((m = /^scene(\d)$/.exec(a))) { fire('scene:' + (+m[1] - 1)); return; }
}
const midiBankChip = () => { if (typeof gbChip === 'function') { gbChip('BANK ' + 'ABCD'[MIDI.bank] + (MIDI.modes ? ' ' + MIDI_MODES[MIDI.bank] : '')); setTimeout(() => gbChip(''), 900); } midiRedraw(); };
function midiRun(act, m) {
  let r;
  if ((r = /^knob:(\d+)$/.exec(act))) { if (m.type === 'note' && !m.down) return; midiKnob(+r[1], m.val); return; }
  if ((r = /^pad:(\d+)$/.exec(act))) { midiPad(+r[1], m.down, m.val); return; }
  if (m.down) midiButton(act);
}

/* ---- learning ---- */
function midiLearnStart(queue) { MIDI.learn = { queue, i: 0, got: [] }; midiRedraw(); renderSheet(); }
function midiLearnInput(m) {
  const L = MIDI.learn, act = L.queue[L.i], key = midiKeyOf(m), isKnob = act.startsWith('knob:');
  if (!m.down && m.type === 'note') return true;           // wait for the press (a knob that sends notes is welcome: its velocity is the value)
  if (L.cur) {                                             // the control just learned is still moving: everything it sends belongs to it (a knob that sends two messages used to eat the next knob)
    if (!MIDI.map[key]) MIDI.map[key] = L.cur; L.got.push(key); clearTimeout(L.timer); L.timer = setTimeout(() => midiLearnNext(), 450); return true;
  }
  if (L.got.includes(key)) return true;                    // the same control again
  Object.keys(MIDI.map).forEach(k => { if (MIDI.map[k] === act || k === key) delete MIDI.map[k]; });   // one control per action, one action per control
  MIDI.map[key] = act; L.got.push(key);
  if (isKnob) { L.cur = act; L.timer = setTimeout(() => midiLearnNext(), 450); midiPaint(); return true; }
  midiLearnNext(); return true;
}
function midiLearnNext() {
  const L = MIDI.learn; if (!L) return; L.cur = null; L.i++;
  if (L.i >= L.queue.length) { MIDI.learn = null; midiSave(); renderSheet(); } else midiPaint();
}

/* ---- every incoming message ---- */
function midiMsg(e) {
  const d = e.data, m = midiParse(d);
  if (m.type === 'sys') {   // clock is ignored; start and stop move the transport when the option is on
    if (MIDI.clockStart && d[0] === 0xfa && !S.playing) fire('play'); else if (MIDI.clockStart && d[0] === 0xfc && S.playing) fire('play');
    if (d[0] !== 0xf8 && d[0] !== 0xfe) midiNote(m, d); return;
  }
  if (m.type === 'other') return;
  if (MIDI.learn) { midiNote(m, d); if (midiLearnInput(m)) return; }
  const act = MIDI.map[midiKeyOf(m)];
  if (!MIDI.learn) midiNote(m, d, act);
  if (act) { midiRun(act, m); return; }
  if (m.type === 'note') {   // nothing mapped here: notes play (following the scale when a scale mode is on), and the first eight CCs turn the macros
    const n2 = m.down ? midiSnap(d[1]) : (MIDI.snap[d[1]] !== undefined ? MIDI.snap[d[1]] : d[1]); if (m.down) MIDI.snap[d[1]] = n2; else delete MIDI.snap[d[1]];
    midiPlay({ data: [d[0], n2, d[2]] }); if (m.down) midiLit(n2); else midiUnlit(n2); return;
  }
  midiPlay(e);
}

/* ---- the settings section ---- */
function midiLearnText() {
  const L = MIDI.learn; if (!L) return '';
  const a = L.queue[L.i], last = MIDI.log[0] ? '<br>LAST SEEN: ' + smpEsc(MIDI.log[0]) : '<br>NOTHING RECEIVED YET: CHECK THE DEVICE ABOVE';
  return `<div class="hint" style="margin:6px 0;color:var(--rec)">${a.startsWith('knob:') ? 'TURN ' + midiLabel(a) : a.startsWith('pad:') ? 'PRESS ' + midiLabel(a) + (L.queue.length === 16 ? ' (BOTTOM LEFT FIRST, ROW BY ROW)' : '') : 'PRESS THE CONTROL FOR ' + midiLabel(a)}  (${L.i + 1} OF ${L.queue.length})${last}</div><button class="btn sm" data-act="mm_cancel">CANCEL</button>`;
}
function midiSectionHtml() {
  const L = MIDI.learn;
  const opt = (act, label, on) => `<button class="btn sm ${on ? 'on' : ''}" data-act="${act}">${label}</button>`;
  const dev = MIDI.names && MIDI.names.length ? MIDI.names.join(', ') : (MIDI.err ? (/permissions policy|not granted/i.test(MIDI.err) ? 'BLOCKED HERE. OPEN THE APP IN ITS OWN BROWSER TAB.' : MIDI.err.toUpperCase()) : 'NONE FOUND YET');
  const rows = Object.entries(MIDI.map).sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true })).map(([k, a]) => `<div class="kv-row"><label style="color:var(--ink2)">${midiKeyText(k)}</label><div class="kv-tog"><span class="pjpill" style="margin-right:4px">${midiLabel(a)}</span><button class="btn sm" data-act="mm_del:${k.replace(/:/g, '_')}" aria-label="Remove">✕</button></div></div>`).join('');
  const nk = Object.values(MIDI.map).filter(a => a.startsWith('knob:')).length, np = Object.values(MIDI.map).filter(a => a.startsWith('pad:')).length;
  return `<div class="lbl" style="margin-top:0">DEVICE &amp; MONITOR</div><div class="kv-b">
    <div class="kv-row"><label style="color:#dbe3de;min-width:0;overflow:hidden;text-overflow:ellipsis">${smpEsc(dev)}</label><div class="kv-tog">${opt('midi-connect', MIDI.names && MIDI.names.length ? 'RESCAN' : 'CONNECT', false)}</div></div>
    <div class="kv-row stack"><label>LAST MESSAGES</label><div class="hint" id="midilog" style="margin:0;line-height:1.5">${MIDI.log.length ? MIDI.log.map(smpEsc).join('<br>') : 'MOVE A KNOB OR PRESS A PAD.'}</div></div>
  </div>
  <div class="lbl">QUICK MAP (${nk} KNOBS · ${np} PADS)</div>
  <div class="bwact">${opt('mm_knobs', 'MAP 8 KNOBS', false)}${opt('mm_pads', 'MAP 16 PADS', false)}</div>
  <div id="midilearn">${midiLearnText()}</div>
  <div class="midi-btns">${opt('mm_flipk', 'SWAP KNOBS', false)}${opt('mm_revk', 'REV KNOBS', false)}${opt('mm_flipp', 'SWAP PADS', false)}</div>
  <div class="lbl">BUTTONS (PICK ONE, THEN PRESS CONTROL)</div>
  <div class="midi-btns">${MIDI_BTN.map(([id, l]) => opt('mm_btn:' + id, l, L && L.queue.length === 1 && L.queue[0] === id)).join('')}</div>
  <div class="lbl">BEHAVIOUR &amp; BANKS</div><div class="kv-b">
    <div class="kv-row stack"><label>BANK MODE</label><div class="seg-rail">${opt('mm_modes:1', 'SWITCH MODES', MIDI.modes)}${opt('mm_modes:0', 'MOVE PADS', !MIDI.modes)}</div></div>
    <div class="kv-row stack"><label>ACTIVE BANK</label><div class="seg-rail">${[0, 1, 2, 3].map(b => opt('mm_bank:' + b, 'ABCD'[b] + (MIDI.modes ? ' ' + MIDI_MODES[b] : ''), MIDI.bank === b)).join('')}</div></div>
    <div class="kv-row stack"><label>INCOMING NOTES</label><div class="seg-rail">${opt('mm_scale:1', 'FOLLOW SCALE', MIDI.scaleLock)}${opt('mm_scale:0', 'AS SENT', !MIDI.scaleLock)}</div></div>
    <div class="kv-row stack"><label>START / STOP CLOCK</label><div class="seg-rail">${opt('mm_clock:1', 'TRANSPORT', MIDI.clockStart)}${opt('mm_clock:0', 'IGNORE', !MIDI.clockStart)}</div></div>
  </div>
  <div class="lbl">MAPPED CONTROLS</div>${rows ? `<div class="kv-b">${rows}</div><button class="tile-del" data-act="mm_clear">CLEAR ALL MAPPINGS</button>` : '<div class="hint" style="margin:2px 0">NOTHING MAPPED YET.</div>'}`;
}
function midiRemap(kind, fn) {   // renumber the learned knobs or pads
  const out = {}; Object.entries(MIDI.map).forEach(([k, a]) => { const m = new RegExp('^' + kind + ':(\\d+)$').exec(a); out[k] = m ? kind + ':' + fn(+m[1]) : a; }); MIDI.map = out; midiSave();
}
function midiAct(act, x) {
  switch (act) {
    case 'mm_knobs': midiLearnStart(Array.from({ length: 8 }, (_, i) => 'knob:' + (i + 1))); return;
    case 'mm_pads': midiLearnStart(Array.from({ length: 16 }, (_, i) => 'pad:' + (i + 1))); return;
    case 'mm_btn': midiLearnStart([x]); return;
    case 'mm_cancel': MIDI.learn = null; renderSheet(); return;
    case 'mm_flipk': midiRemap('knob', n => (n - 1 + 4) % 8 + 1); renderSheet(); return;
    case 'mm_revk': midiRemap('knob', n => 9 - n); renderSheet(); return;
    case 'mm_flipp': midiRemap('pad', n => (3 - Math.floor((n - 1) / 4)) * 4 + (n - 1) % 4 + 1); renderSheet(); return;
    case 'mm_clear': MIDI.map = {}; MIDI.learn = null; midiSave(); renderSheet(); return;
    case 'mm_del': delete MIDI.map[x.replace(/_/g, ':')]; midiSave(); renderSheet(); return;
    case 'mm_bank': MIDI.bank = +x; midiApplyBank(); renderSheet(); return;
    case 'mm_modes': MIDI.modes = x === '1'; midiSave(); if (MIDI.modes) midiApplyBank(); renderSheet(); return;
    case 'mm_scale': MIDI.scaleLock = x === '1'; midiSave(); renderSheet(); return;
    case 'mm_clock': MIDI.clockStart = x === '1'; midiSave(); renderSheet(); return;
  }
}

/* a controller nobody has mapped still works in a sensible order: its knobs are numbered by CC number, lowest first, and the order is remembered */
function midiCc(cc, v) {
  if (!MIDI.seen.includes(cc)) { if (MIDI.seen.length >= 8) MIDI.seen = []; MIDI.seen.push(cc); MIDI.seen.sort((a, b) => a - b); midiSave(); }
  const slot = MIDI.seen.indexOf(cc); if (slot < 0 || slot > 7) return;
  MIDI.last = 'CC ' + cc + ' = ' + Math.round(v * 127) + ' > KNOB ' + (slot + 1);
  midiKnob(slot + 1, v);
}

/* ============================ sequencer tab: Marbles and Cartesian ============================
   A track can have a note generator in front of its sound. While it is on it plays instead of the clip. PRINT records what it plays into the
   clip, so the result can be edited on the piano roll. MARBLES is the real Marbles random sampler (Emilie Gillet, MIT), clocked by the
   sequencer. CARTESIAN walks a 4 by 4 grid of pitches and gates with an X clock and a Y clock, the way the Make Noise René does. */
const GEN_PAGE = 5;
const GEN_MODELS = ['COMPLEMENTARY', 'CLUSTERS', 'DRUMS', 'INDEPENDENT', 'DIVIDER', 'THREE STATES', 'MARKOV'];
const GEN_MODELS_S = ['COMP', 'CLST', 'DRUM', 'IND', 'DIV', '3-ST', 'MRKV'];
const GEN_DIRS = ['FORWARD', 'REVERSE', 'PENDULUM', 'RANDOM'];
const GEN_DIRS_S = ['FWD', 'REV', 'PEND', 'RND'];
function genPaintDie(cv, k) {
  if (!cv) return;
  const face = k === undefined ? +(cv.dataset.die || 0) : k;
  cv.dataset.die = String(face);
  const col = getComputedStyle(cv).color || '#72e6b0';
  if (window.drawTelGlyph) window.drawTelGlyph(cv, 'paDie', face / 5, col, undefined, false);
}
const genSeed = () => 1 + Math.floor(Math.random() * 9998);
const genNew = type => ({
  type, on: true, base: 36, oct: 2, lock: true, len: 1, gsrc: 0, xsrc: 0, seed: genSeed(), seedSet: true, div: 1,   // each clip keeps its own sequence; the dice picks a new one
  m: { model: 0, deja: .5, length: .35, spread: .5, bias: .5, jitter: .1, steps: .9, xbias: .5 },
  cart: { cells: Array.from({ length: 16 }, (_, i) => ({ p: [.1, .5, .3, .8, .45, .2, .65, .9, .35, .6, .15, .75, .5, .25, .85, .4][i], g: i % 5 !== 3 })), xd: 0, yd: 0, yevery: 0 },
  awake: awakeDef(),
});
/* AWAKE_GEN_START */
function awakeDef() {
  return { s1: [1, 3, 5, 0, 4, 2, 6, 3], s2: [0, 0, 2, 0, 4, 1, 0, 3], l1: 8, l2: 5, prob: 0.92, gate: 0.72, vel: 0.85 };
}
function awakeOf(g) {
  if (!g.awake || !Array.isArray(g.awake.s1)) g.awake = awakeDef();
  return g.awake;
}
function awakeGcd(a, b) { return b ? awakeGcd(b, a % b) : a; }
function awakeCycle(a) { const l1 = Math.max(1, a.l1 || 8), l2 = Math.max(1, a.l2 || 5); return (l1 * l2) / awakeGcd(l1, l2); }
function awakeRand(g, which) {
  const a = awakeOf(g);
  if (!which || which === 1) a.s1 = Array.from({ length: 8 }, () => Math.random() < 0.2 ? 0 : 1 + Math.floor(Math.random() * 8));
  if (!which || which === 2) a.s2 = Array.from({ length: 8 }, () => Math.random() < 0.45 ? 0 : 1 + Math.floor(Math.random() * 6));
}
function awakeNote(g, deg1, deg2) {
  if (!deg1 || deg1 <= 0) return null;
  const sc = (typeof SCALES !== 'undefined' && SCALES[S.scale]) ? SCALES[S.scale] : [0, 2, 3, 5, 7, 8, 10];
  const deg = (deg1 - 1) + Math.max(0, deg2 || 0);
  const octSpan = Math.max(1, g.oct || 2);
  const oct = Math.floor(deg / sc.length) % octSpan;
  const n = (g.base ?? 48) + (S.root || 0) + sc[deg % sc.length] + 12 * oct;
  return Math.max(0, Math.min(127, n));
}
function awakeStep(g) {
  const a = awakeOf(g);
  const l1 = Math.max(1, Math.min(8, a.l1 || 8)), l2 = Math.max(1, Math.min(8, a.l2 || 5));
  const p1 = (g._aw1 || 0) % l1, p2 = (g._aw2 || 0) % l2;
  g._awp1 = p1; g._awp2 = p2;
  g._aw1 = (p1 + 1) % l1; g._aw2 = (p2 + 1) % l2;
  const pr = a.prob ?? 0.92;
  const n = (pr < 0.99 && Math.random() > pr) ? null : awakeNote(g, a.s1[p1], a.s2[p2]);
  g._awLast = n;
  const h = g._awHist || (g._awHist = []);
  h.push(n); if (h.length > 24) h.shift();
  return n;
}
function drawAwakeCanvas(cv, g, t) {
  const s = setupCanvas(cv); if (!s || !g) return;
  const { g: ctx, w, h } = s, a = awakeOf(g);
  const col = (t && t.color) || SK.ink || '#f3f0e8';
  const live = S.playing && g.on && genPlaying(t) === g;
  const l1 = Math.max(1, Math.min(8, a.l1 || 8)), l2 = Math.max(1, Math.min(8, a.l2 || 5));
  const p1 = g._awp1 || 0, p2 = g._awp2 || 0;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  // Subtle Norns OLED scanline/grid backdrop
  ctx.strokeStyle = 'rgba(243,240,232,.07)'; ctx.lineWidth = 1;
  for (let y = 16; y < h; y += 16) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(w, y + .5); ctx.stroke(); }
  // Left: twin concentric Norns phase rings (Loop 1 outer, Loop 2 inner)
  const cx = Math.min(46, h * .52), cy = h * .5, r1 = Math.min(31, h * .38), r2 = r1 * .58;
  ctx.strokeStyle = 'rgba(243,240,232,.14)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r1, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r2, 0, Math.PI * 2); ctx.stroke();
  const drawRing = (len, arr, cur, rad, is2) => {
    for (let i = 0; i < len; i++) {
      const ang = -Math.PI / 2 + (i / len) * Math.PI * 2;
      const x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
      const on = arr[i] > 0, isCur = live && i === cur;
      if (isCur) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      }
      ctx.fillStyle = isCur ? '#fff' : on ? col : 'rgba(243,240,232,.22)';
      ctx.beginPath(); ctx.arc(x, y, isCur ? 3.4 : on ? (is2 ? 2.0 : 2.4) : 1.3, 0, Math.PI * 2); ctx.fill();
    }
  };
  drawRing(l1, a.s1, p1, r1, false);
  drawRing(l2, a.s2, p2, r2, true);
  // Center convergence dot (glows bright when both loops hit step 1 together)
  const aligned = live && p1 === 0 && p2 === 0;
  ctx.fillStyle = aligned ? '#fff' : 'rgba(243,240,232,.28)';
  ctx.beginPath(); ctx.arc(cx, cy, aligned ? 3.2 : 1.8, 0, Math.PI * 2); ctx.fill();
  // Divider
  const rx = Math.round(cx * 2 + 8) + .5;
  ctx.strokeStyle = 'rgba(243,240,232,.12)'; ctx.beginPath(); ctx.moveTo(rx, 6); ctx.lineTo(rx, h - 6); ctx.stroke();
  // Right: scrolling Norns melodic trace + live note telemetry
  const gx = rx + 8, gw = Math.max(40, w - gx - 8), gy = 22, gh = h - 30;
  const hist = g._awHist || [];
  const lo = (g.base ?? 36), hi = lo + Math.max(1, g.oct || 2) * 12 + 7;
  if (hist.length) {
    const stepW = gw / 24;
    let prev = null;
    for (let i = 0; i < hist.length; i++) {
      const n = hist[i];
      const x = gx + (24 - hist.length + i + .5) * stepW;
      if (n === null || n === undefined) { prev = null; continue; }
      const norm = Math.max(0, Math.min(1, (n - lo) / Math.max(12, hi - lo)));
      const y = gy + (1 - norm) * gh;
      if (prev) {
        ctx.strokeStyle = 'rgba(243,240,232,.25)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(x, y); ctx.stroke();
      }
      const isLast = i === hist.length - 1;
      ctx.fillStyle = isLast && live ? '#fff' : col;
      ctx.fillRect(Math.round(x - (isLast ? 2.5 : 1.8)), Math.round(y - (isLast ? 2.5 : 1.8)), isLast ? 5 : 3.6, isLast ? 5 : 3.6);
      prev = [x, y];
    }
  } else {
    ctx.fillStyle = 'rgba(243,240,232,.28)'; ctx.font = '9px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('PRESS PLAY TO WATCH LOOPS PHASE', gx + 2, gy + gh * .5);
  }
  // Telemetry header inside OLED
  const lastN = g._awLast;
  const noteTxt = (lastN !== null && lastN !== undefined) ? (NOTE[lastN % 12] + (Math.floor(lastN / 12) - 1)) : '--';
  ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = live && lastN != null ? '#fff' : col;
  ctx.fillText(noteTxt, gx, 6);
  ctx.font = '9px monospace'; ctx.fillStyle = 'rgba(243,240,232,.55)'; ctx.textAlign = 'right';
  ctx.fillText(`${NOTE[S.root]} ${S.scale.toUpperCase().slice(0, 5)} · ${awakeCycle(a)} ST`, w - 8, 7);
}
/* AWAKE_GEN_END */
/* Generator clips: a clip can hold a sequencer state (clip.gen) instead of notes. The generator plays while its clip plays, and launching
   the clip starts it from the top with that clip's settings, like any clip. Each clip keeps its own state, so a track can have an intro, a
   build and a drop in its column, duplicated and varied like note clips.
   genOf: the state the GEN page shows and edits (the selected clip's); genPlaying: the one sounding now; genLive: the one a scene should
   write to (the clip about to start on the bar, else the one playing, else the selected one). */
const genIn = (t, s) => { const c = t && s >= 0 && t.clips[s]; return c && c.gen ? c.gen : null; };
const genEditIdx = t => (t.queue !== undefined && t.queue >= 0 && genIn(t, t.queue)) ? t.queue : curClipIdx(t);   // the clip about to start, else the one playing or selected
const genOf = t => genIn(t, genEditIdx(t));
const genAny = t => !!t && t.clips.some(c => c && c.gen);
const genPlaying = t => { const g = genIn(t, t.play); return g && g.on ? g : null; };
const genLive = t => (t.queue !== undefined && t.queue >= 0 && genIn(t, t.queue)) || genIn(t, t.play) || genOf(t);
const genAll1 = (t, f) => t.clips.forEach(c => { if (c && c.gen) f(c.gen); });
function genAttach(t, g, s) {   // put a sequencer in a clip (the selected one by default), making the clip if the slot is empty
  const k = s === undefined ? curClipIdx(t) : s, clip = clipOf(t, k, true); clip.gen = g; return g;
}
function genDetach(t, s) { const c = t.clips[s === undefined ? curClipIdx(t) : s]; if (c) delete c.gen; }
function genMigrate(t) {   // projects from before generator clips kept one sequencer on the track: it moves into the clip that was playing (or the first)
  if (!t || !t.gen) return; const k = t.play >= 0 ? t.play : Math.max(0, t.clips.findIndex(c => c)); genAttach(t, t.gen, k); delete t.gen;
}
function genLaunch(t) { const g = genIn(t, t.play); if (g) genRestart(g); }   // a clip started on the bar: its generator starts from the top
function genRestart(g) { g._dv = 0; g._x = 0; g._y = 0; g._aw1 = 0; g._aw2 = 0; g._awp1 = 0; g._awp2 = 0; g._tick = 0; g._init = false; delete g._seed; delete g._dx; delete g._dy; delete g._bar; delete g._rs; g._hist = []; }
function genSnap(note) {   // onto the nearest note of the scale
  const sc = SCALES[S.scale]; if (!sc || sc.length >= 12) return note;
  const rel = ((note - S.root) % 12 + 12) % 12; let best = rel, dist = 99;
  sc.forEach(deg => [-12, 0, 12].forEach(o => { const d = Math.abs(rel - (deg + o)); if (d < dist) { dist = d; best = deg + o; } }));
  return note - rel + best;
}
const genPitch = (g, u) => { const n = g.base + Math.floor(clamp01(u) * g.oct * 12 + 1e-6); return Math.max(0, Math.min(127, g.lock ? genSnap(n) : n)); };

/* ---- stepping ---- */
/* Cartesian phrases: a clip can keep up to four bars (c.bars, slots 0-3, null when empty), each a whole grid (cells, clocks, and a seed
   for the random clocks). WRITE then a bar number copies the grid on screen into that bar. c.edit is the bar shown and edited on the page
   (-1: the live grid). With PHRASE on the clip plays bar 1 up to the last written bar (an empty bar between is a rest); off, it plays the
   grid on screen. Once a clip has bars, the walk starts again from the top-left cell on every bar, so a bar sounds the same anywhere. */
const genShown = g => { const c = g.cart; return (c.edit >= 0 && c.bars && c.bars[c.edit]) || c; };
const genLen = c => { const b = c.bars || []; let n = b.length; while (n > 0 && !b[n - 1]) n--; return n; };   // the phrase runs to the last written bar
const GEN_REST = { cells: Array.from({ length: 16 }, () => ({ p: 0, g: false })), xd: 0, yd: 0, yevery: 0, seed: 1 };
const genPlaySrc = g => { const c = g.cart, n = genLen(c); return n && c.phrase ? (c.bars[(g._bar || 0) % n] || GEN_REST) : genShown(g); };
function genSrc(g) {   // the grid to walk on this step; on the bar line, the next bar of the phrase
  const c = g.cart; if (!genLen(c)) return c;
  if (S.step === 0) { g._bar = g._bar === undefined ? 0 : g._bar + 1; const src = genPlaySrc(g); g._x = 0; g._y = 0; g._tick = 0; delete g._dx; delete g._dy; g._rs = src.seed || (src.seed = genSeed()); }
  return genPlaySrc(g);
}
const genRnd = g => { if (g._rs === undefined) return Math.random(); g._rs = (Math.imul(g._rs, 1664525) + 1013904223) >>> 0; return g._rs / 4294967296; };
function genWalk(g, src) {   // the Cartesian walk: where the X and Y clocks are now, then move them on
  const c = src || g.cart, x = g._x || 0, y = g._y || 0, out = c.cells[y * 4 + x]; g._plx = x; g._ply = y;
  const mv = (pos, dir, key) => { if (dir === 0) return (pos + 1) % 4; if (dir === 1) return (pos + 3) % 4; if (dir === 3) return Math.floor(genRnd(g) * 4); let d = g[key] === undefined ? 1 : g[key]; if (pos + d > 3 || pos + d < 0) d = -d; g[key] = d; return pos + d; };
  const nx = mv(x, c.xd, '_dx'); g._tick = (g._tick || 0) + 1;
  const wrapped = c.xd === 0 ? nx === 0 : c.xd === 1 ? nx === 3 : false;
  g._x = nx; if (c.yevery === 0 ? (wrapped || c.xd >= 2 && g._tick % 4 === 0) : g._tick % c.yevery === 0) g._y = mv(y, c.yd, '_dy');
  return out;
}
const GEN_DIVS = [1, 2, 3, 4, 8];   // CLOCK: the generator steps on every step, or every 2nd, 3rd, 4th or 8th (counted from the clip's launch)
const genDiv = g => GEN_DIVS.includes(g.div) ? g.div : 1;
function genStep(t, i, g) {
  if (g.type === 'voice') return;
  if (typeof DRUMGEN !== 'undefined' && DRUMGEN[g.type]) return drumGenStep(t, i, g);   // groove.js
  let note = null; const d = genDiv(g);
  const src = g.type === 'cart' ? genSrc(g) : null;   // (the phrase still moves on at every bar line)
  if (g.type === 'cart' && genLen(g.cart) && S.step === 0) g._dv = 0;   // and in a phrase every bar starts on a beat, so a bar sounds the same anywhere
  const ph = g._dv || 0; g._dv = ph + 1;
  if (ph % d) { (g._hist || (g._hist = []))[S.step % 16] = null; return; }
  if (g.type === 'cart') { const cell = genWalk(g, src); if (cell.g) note = genPitch(g, cell.p); }
  else if (g.type === 'awake') { note = awakeStep(g); }
  else if (typeof GBV !== 'undefined' && !GBV) { if (typeof gbvInit === 'function') gbvInit(); return; }
  else if (typeof GBV !== 'undefined' && GBV && GBV.gb_gen_step) {
    if (!g._init) {   // the clip's own seed: launching it again replays the same sequence. Older clips on RANDOM keep the one they get now.
      if (!g.seed) g.seed = genSeed();
      g._seed = g.seed; GBV.gb_gen_init(i, g._seed); g._init = true; }
    const m = g.m, P = [m.model, m.jitter, m.bias, m.deja, m.length, m.spread, m.xbias, m.steps, .5];
    P.forEach((v, id) => GBV.gb_gen_param(i, id, v));
    const bits = GBV.gb_gen_step(i);
    if (bits & (1 << g.gsrc)) note = genPitch(g, (GBV.gb_gen_x(i, g.xsrc) + 1) / 2);
  }
  (g._hist || (g._hist = []))[S.step % 16] = note;   // what it played on each step of the bar, for the piano roll's preview of a Marbles clip
  if (note === null) return;
  const gMul = g.type === 'awake' ? (0.2 + (awakeOf(g).gate ?? 0.72) * 1.1) : 0.95;
  const vel = g.type === 'awake' ? Math.max(0.15, Math.min(1, (awakeOf(g).vel ?? 0.85) * (0.9 + Math.random() * 0.15))) : 0.9;
  gbNote(t, note, Math.max(1, g.len) * d * gbSteps() * gMul, vel);
  if (typeof midiLit === 'function' && t === tr()) { midiLit(note); setTimeout(() => midiUnlit(note), 140); }   // only the track it plays on lights up (another track's pads used to follow it)
  if (g.cap) genCapture(t, g, note);
}
function genCapture(t, g, note) {   // PRINT: the output lands in the clip, from the next bar line
  const c = g.cap; if (c.wait) return;
  const clip = clipOf(t, c.row, true), s = c.at;
  if (s < c.n * 16) { clip.notes = clip.notes.filter(x => !(x.s === s && x.p === note)); clip.notes.push({ s, p: note, l: Math.max(1, g.len) * genDiv(g), k: {} }); }
}
function genAdvanceCapture(t, g) {
  const c = g.cap; if (!c || c.wait) return; c.at++;
  if (c.at >= c.n * 16) { const clip = clipOf(t, c.row, true); clip.len = c.n * 16; g.cap = null; g.printed = c.row; if (S.view === 'track' && S.page === GEN_PAGE) renderPage(''); if (S.view === 'sess') renderSession(); }   // the generator clip carries on; the notes are in a clip of their own
}
function genAll() {
  tracks.forEach((t, i) => { const g = genPlaying(t); if (!g || i > 7) return; try { if (g.cap && g.cap.wait && S.step === 0) { g.cap.wait = false; g.cap.at = 0; } genStep(t, i, g); genAdvanceCapture(t, g); } catch (e) { /* a missing engine instance just skips a step */ } });
  if (S.view === 'track' && S.page === GEN_PAGE) genPaint();
  if (S.step === 0 && S.panes && S.panes.seq && genOf(tr())) { if (isDrum(tr()) && typeof paintDgrid === 'function') paintDgrid(); else if (typeof paintRoll === 'function') paintRoll(); }   // the preview moves on each bar
}
function genReset(t) {
  if (!t) return; genAll1(t, genRestart);
  if (typeof gbvInit === 'function' && t.clips.some(c => c && c.gen && c.gen.type === 'marb')) gbvInit();
}
/* The piano roll's preview of a generator clip: what it is about to play. A Cartesian walk is worked out ahead from where it is now; a
   Marbles clip shows what it played over the last bar (with Deja vu locked, that is what comes next). Steps are the clip's 16 columns. */
function genPreview(t, g) {
  const out = new Map(); if (!g) return out; const playing = S.playing && genPlaying(t) === g;
  if (g.type === 'cart') {
    const src = playing ? genPlaySrc(g) : genShown(g), w = { cart: g.cart, _x: playing ? g._x : 0, _y: playing ? g._y : 0, _tick: playing ? g._tick : 0, _dx: playing ? g._dx : undefined, _dy: playing ? g._dy : undefined, _rs: playing ? g._rs : (genLen(g.cart) ? src.seed : undefined) };
    const d = genDiv(g), ph = playing ? (g._dv || 0) : 0, L = Math.max(1, g.len) * d;
    for (let j = 0; j < 16; j++) { if ((ph + j) % d) continue; const cell = genWalk(w, src), s = playing ? (S.step + 1 + j) % 16 : j; if (cell.g) out.set(genPitch(g, cell.p) + ':' + s, L); }
  } else (g._hist || []).forEach((p, s) => { if (p !== null && p !== undefined) out.set(p + ':' + s, Math.max(1, g.len) * genDiv(g)); });
  return out;
}
/* The Marbles knobs are parameters like any other: automation lanes, capture, MIDI and the perform pads reach them.
   They act on the clip that is playing (or the one on screen). */
const GEN_PARAMS = [['Gen deja vu', 'deja', .5], ['Gen length', 'length', .35], ['Gen spread', 'spread', .5], ['Gen bias', 'bias', .5], ['Gen jitter', 'jitter', .1], ['Gen steps', 'steps', .9], ['Gen pitch bias', 'xbias', .5]];
function genParams(t, l) {
  const GG = { deja: 'Deja', length: 'Loop', spread: 'Scatter', bias: 'Gate', jitter: 'Jitter', steps: 'Stairs', xbias: 'Lean' };   // the GEN page knobs' glyphs
  if (genAny(t)) GEN_PARAMS.forEach(([k, key, d]) => l.push({ k, def: d, glyph: GG[key],
    get: () => { const g = genPlaying(t) || genOf(t); return g ? (g.m[key] ?? d) : d; },
    set: v => { const g = genPlaying(t) || genOf(t); if (g) g.m[key] = v; } }));
}

/* ---- the page ---- */
const genCell = (c, i, cur) => `<div class="cc ${c.g ? 'on' : ''} ${cur ? 'cur' : ''}" data-cx="${i}"><i style="height:${Math.round(c.p * 100)}%"></i></div>`;
function genPaint() {
  const t = tr(), g = genOf(t); if (!g) return;
  const live = S.playing && g.on && genPlaying(t) === g;
  if (typeof DRUMGEN !== 'undefined' && DRUMGEN[g.type] && typeof drumGenPaint === 'function') { drumGenPaint(t, g, live); return; }
  if (g.type === 'awake') {
    document.querySelectorAll('#aw1 .awc').forEach(el => el.classList.toggle('cur', live && +el.dataset.i === (g._awp1 || 0)));
    document.querySelectorAll('#aw2 .awc').forEach(el => el.classList.toggle('cur', live && +el.dataset.i === (g._awp2 || 0)));
    const cv = document.getElementById('awcv'); if (cv) drawAwakeCanvas(cv, g, t);
    const nt = document.getElementById('awnote');
    if (nt) nt.textContent = (live && g._awLast != null) ? (NOTE[g._awLast % 12] + (Math.floor(g._awLast / 12) - 1)) : '--';
    return;
  }
  if (g.type !== 'cart') return; const now = (g._ply || 0) * 4 + (g._plx || 0), c = g.cart, n = genLen(c);
  document.querySelectorAll('#cart .cc').forEach(el => el.classList.toggle('cur', live && genPlaySrc(g) === genShown(g) && +el.dataset.cx === now));
  document.querySelectorAll('#gph .gbs[data-bar]').forEach(el => el.classList.toggle('pl', live && !!n && c.phrase && +el.dataset.bar === (g._bar || 0) % n));   // the phrase's playhead
}
function pageGen(t) { const g = genOf(t); if (g && g.type === 'voice' && typeof voicePageHtml === 'function') return voicePageHtml(t, g); return HAS.drummers && isDrum(t) ? drumPageGen(t) : notePageGen(t); }   // drums get the drummers (groove.js), voice gets Alt A tuner
function notePageGen(t) {
  const g = genOf(t), k = curClipIdx(t), chip = (act, label, on, w) => `<button class="btn sm ${on ? 'on' : ''}" data-act="${act}" style="flex:${w || '1 1 22%'}">${label}</button>`;
  if (!g) return `<div class="lbl" style="margin-top:0">Sequencer: clip ${k + 1}</div><div class="chips"><button class="btn" style="flex:1" data-act="gx_add:marb">${NMU('rnd')}</button><button class="btn" style="flex:1" data-act="gx_add:cart">CARTESIAN</button><button class="btn" style="flex:1" data-act="gx_add:awake">AWAKE</button><button class="btn" style="flex:1" data-act="gx_add:voice">VOICE</button></div>`;
  const modeNm = g.type === 'cart' ? 'Cartesian' : g.type === 'awake' ? 'Awake' : g.type === 'voice' ? 'Voice' : NM.rnd;
  const pb = S.gBars || 1, dockOpen = !!S.dockOpen, cfgOpen = !dockOpen || !!S.gCfg, hasFree = sessFreeRow(t, k) >= 0;
  const head = `<div class="ghead"><button class="gtitle ${g.on ? '' : 'off'}" data-act="gx_clip" aria-label="Change generator mode"><b>${modeNm}</b><i>${S.gClip ? '▴' : '▾'}</i></button><div class="ghead-r">${chip('gx_on:' + (g.on ? 0 : 1), g.on ? 'ON' : 'OFF', g.on, '0 0 42px')}${dockOpen ? chip('gx_cfg', cfgOpen ? 'CONFIG ▴' : 'CONFIG ▾', !!S.gCfg, '0 0 auto') : ''}</div></div>${S.gClip ? `<div class="gmdraw gclipdraw">
    <div class="chips" style="margin-bottom:6px">${chip('gx_type:marb', NMU('rnd'), g.type === 'marb')}${chip('gx_type:cart', 'CARTESIAN', g.type === 'cart')}${chip('gx_type:awake', 'AWAKE', g.type === 'awake')}${chip('gx_type:voice', 'VOICE', g.type === 'voice')}</div>
    <button class="opt" data-act="gx_del"><div class="opt-top"><b>BACK TO A NOTE CLIP</b></div><span>Removes the generator from clip ${k + 1}. Any notes in it stay.</span></button></div>` : ''}${g.printed !== undefined && g.printed !== null ? `<div class="hint" style="margin:3px 0 0">LAST PRINT IS IN CLIP ${g.printed + 1}</div>` : ''}`;
  const step = (id, label, opts, cur, wide) => `<div class="gstep${wide ? ' wide' : ''}" data-gs="${id}"><span>${label}</span><div class="gsc" style="--n:${opts.length}">${opts.map((o, q) => `<b class="${q === cur ? 'on' : ''}" data-q="${q}">${o}</b>`).join('')}</div></div>`;   // a row of values you tap or drag across
  const gSteps = (extra) => `<div class="gsteps">${extra}${step('oct', 'OCTAVES', ['1', '2', '3', '4'], g.oct - 1)}${step('len', 'NOTE LENGTH', ['1', '2', '3', '4'], g.len - 1)}${step('base', 'LOWEST', Array.from({ length: 7 }, (_, q) => 'C' + (q + 1)), Math.round((g.base - 24) / 12), true)}${step('div', 'CLOCK ÷', ['1', '2', '3', '4', '8'], GEN_DIVS.indexOf(genDiv(g)))}${step('lock', 'SCALE LOCK', ['OFF', 'ON'], g.lock ? 1 : 0)}${step('bars', 'PRINT BARS', ['1', '2', '4'], [1, 2, 4].indexOf(pb))}</div><div class="rowline" style="margin-top:6px"><button class="btn sm grow ${g.cap ? 'on' : ''}" data-act="gx_print:${pb}" ${hasFree || g.cap ? '' : 'disabled'}>${g.cap ? (g.cap.wait ? 'WAITING FOR BAR...' : 'PRINTING...') : `PRINT ${pb} BAR${pb > 1 ? 'S' : ''} TO SEQ`}</button></div>`;
  const foot = (extra) => `${cfgOpen ? `<div class="gmdraw" style="margin-top:6px">${gSteps(extra)}</div>` : ''}${g.cap ? `<div class="hint" style="margin:3px 0 0;color:var(--rec)">INTO CLIP ${g.cap.row + 1}${g.cap.wait ? '' : ': ' + g.cap.at + ' / ' + g.cap.n * 16}</div>` : ''}`;
  if (g.type === 'awake') {
    const a = awakeOf(g), sc = SCALES[S.scale] || SCALES.Minor, norns = S.theme && S.theme.awui === 'norns';
    const degLbl = (v, isOff) => !v ? '·' : isOff ? '+' + v : NOTE[((S.root || 0) + sc[(v - 1) % sc.length]) % 12];
    const barRow = (id, arr, len, maxV, isOff) => `<div class="awrow ${isOff ? 'aw2' : ''}" id="${id}" data-aw="${isOff ? 2 : 1}">${arr.map((v, i) => {
      const pct = Math.round((v / maxV) * 100);
      return `<div class="awc ${v ? 'on' : ''} ${i >= len ? 'off' : ''}" data-i="${i}"><i style="height:${pct}%"></i><b>${degLbl(v, isOff)}</b></div>`;
    }).join('')}</div>`;
    const K = (n, get, set, gl, d, fmt) => knob(n, get, set, { glyph: gl, def: d, key: null, size: 48, fmt });
    if (!norns) requestAnimationFrame(() => { const cv = document.getElementById('awcv'); if (cv) drawAwakeCanvas(cv, g, t); });
    const awBox = norns
      ? `<div class="awbox norns">
          <div class="awn-top"><b id="awnote">--</b><span>${NOTE[S.root]} ${S.scale.toUpperCase().slice(0, 5)} · ${awakeCycle(a)} ST</span></div>
          ${barRow('aw1', a.s1, a.l1, 8, false)}
          ${barRow('aw2', a.s2, a.l2, 7, true)}
          <div class="awn-foot">
            <span class="awn-grp">L1 <button class="btn sm" data-act="gx_awlen:1:-1">−</button><b>${a.l1}</b><button class="btn sm" data-act="gx_awlen:1:1">+</button><button class="btn sm" data-act="gx_awrand:1">R1</button></span>
            <span class="awn-grp">L2 <button class="btn sm" data-act="gx_awlen:2:-1">−</button><b>${a.l2}</b><button class="btn sm" data-act="gx_awlen:2:1">+</button><button class="btn sm" data-act="gx_awrand:2">R2</button></span>
          </div>
        </div>`
      : `<div class="awbox">
          <canvas id="awcv" class="awcv" aria-label="AWAKE phase orbits and melodic trace"></canvas>
          <div class="awhdr"><b>LOOP 1 · NOTES</b><span class="awlen"><button class="btn sm" data-act="gx_awlen:1:-1">−</button><b>${a.l1}</b><button class="btn sm" data-act="gx_awlen:1:1">+</button></span><button class="btn sm" data-act="gx_awrand:1">RAND</button></div>
          ${barRow('aw1', a.s1, a.l1, 8, false)}
          <div class="awhdr"><b>LOOP 2 · OFFSET</b><span class="awlen"><button class="btn sm" data-act="gx_awlen:2:-1">−</button><b>${a.l2}</b><button class="btn sm" data-act="gx_awlen:2:1">+</button></span><button class="btn sm" data-act="gx_awrand:2">RAND</button></div>
          ${barRow('aw2', a.s2, a.l2, 7, true)}
        </div>`;
    const awKnobs = `<div class="knobs awknobs" style="padding-top:4px;grid-template-columns:repeat(4,1fr)">${K('Prob', () => a.prob ?? .92, v => { a.prob = v; }, 'T:paJit', .92)}${K('Gate', () => a.gate ?? .72, v => { a.gate = v; }, 'T:drumDecay', .72)}${K('Vel', () => a.vel ?? .85, v => { a.vel = v; }, 'T:velSens', .85)}<div class="knob gdicew"><span class="kl">DICE</span><button class="gdice" data-act="gx_dice" aria-label="Randomize both AWAKE loops"><canvas class="gdice-cv" width="48" height="48" data-die="${(g.seed || 1) % 6}"></canvas></button><div class="kbar" style="opacity:.28"><u style="width:100%"></u></div></div></div>`;
    return head + awBox + awKnobs + foot('');
  }
  if (g.type === 'cart') {
    const c = genShown(g), cb = g.cart, b = cb.bars || [], ed = cb.edit >= 0 && b[cb.edit] ? cb.edit : -1;
    const mini = x => `<i class="gm">${x.cells.map(q => `<u class="${q.g ? 'on' : ''}"></u>`).join('')}</i>`;
    const wr = !!S.gWrite;
    const strip = `<div class="gph ${wr ? 'wr' : ''}" id="gph">${chip('gx_write', 'WRITE', wr, '0 0 54px')}<div class="gbars">${[0, 1, 2, 3].map(n => `<div class="gbs ${b[n] ? '' : 'nil'} ${ed === n ? 'ed' : ''}" data-bar="${n}"><b>${n + 1}</b>${b[n] ? mini(b[n]) : ''}</div>`).join('')}</div>${chip('gx_phrase:' + (cb.phrase ? 0 : 1), 'PHRASE', !!cb.phrase, '0 0 58px')}</div>`;
    const cExtra = step('xd', 'X CLOCK', GEN_DIRS_S, c.xd) + step('yd', 'Y CLOCK', GEN_DIRS_S, c.yd) + step('ye', 'Y MOVES', ['WRAP', '1', '2', '4', '8'], c.yevery === 0 ? 0 : c.yevery === 1 ? 1 : c.yevery === 2 ? 2 : c.yevery === 4 ? 3 : 4, true);
    return head + strip + `<div class="cart ${ed >= 0 ? 'ed' : ''}" id="cart">${c.cells.map((cell, i) => genCell(cell, i, false)).join('')}</div>` + foot(cExtra);
  }
  const m = g.m, K = (n, get, set, gl, d) => knob(n, get, set, { glyph: gl, def: d, key: 'Gen ' + n.toLowerCase(), size: 48 });   // keys match GEN_PARAMS: automation, capture and mapping reach them
  const mExtra = step('model', 'GATES', GEN_MODELS_S, m.model, true) + step('gsrc', 'PLAY ON', ['T1', 'T2', 'T3'], g.gsrc) + step('xsrc', 'PITCH', ['X1', 'X2', 'X3'], g.xsrc);
  return head + `<div class="knobs" style="padding-top:4px;grid-template-columns:repeat(4,1fr)">${K('Deja vu', () => m.deja, v => { m.deja = v; }, 'T:paDeja', .5)}${K('Length', () => m.length, v => { m.length = v; }, 'T:paLen', .35)}${K('Spread', () => m.spread, v => { m.spread = v; }, 'T:paSpr', .5)}${K('Bias', () => m.bias, v => { m.bias = v; }, 'T:paBias', .5)}</div>
    <div class="knobs" style="padding-top:4px;grid-template-columns:repeat(4,1fr)">${K('Jitter', () => m.jitter, v => { m.jitter = v; }, 'T:paJit', .1)}${K('Steps', () => m.steps, v => { m.steps = v; }, 'T:paStep', .9)}${K('Pitch bias', () => m.xbias, v => { m.xbias = v; }, 'T:paBias', .5)}<div class="knob gdicew"><span class="kl">ROLL</span><button class="gdice" data-act="gx_dice" aria-label="New sequence (roll the dice)"><canvas class="gdice-cv" width="48" height="48" data-die="${(g.seed || 1) % 6}"></canvas></button><div class="kbar" style="opacity:.28"><u style="width:100%"></u></div></div></div>` + foot(mExtra);
}

function genAct(act, x, y) {
  if (act === 'gx_style' || act === 'gx_fevery') return grooveAct(act, x);
  const t = tr(), k = genEditIdx(t); let g = genOf(t);
  const play = () => { if (t.play !== k) t.queue = k; };   // a generator clip sounds while it plays: launch it (on the next bar)
  switch (act) {
    case 'gx_menu': S.page = GEN_PAGE; renderHeader(); renderStrip(); renderPage(''); return;
    case 'gx_add': { const ng = genAttach(t, genNew(x), k); if (x === 'voice') { ng.on = false; if (typeof VC !== 'undefined') { VC.userMode = false; VC.msg = ''; } } else { genRestart(ng); play(); } S.page = GEN_PAGE; renderStrip(); renderPage(''); if (isDrum(t) && S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid(); return; }
    case 'gx_type': S.gClip = false; if (g && g.type !== x) { g.type = x; if (x === 'voice') { g.on = false; if (typeof VC !== 'undefined') VC.userMode = false; } else { if (typeof DRUMGEN !== 'undefined' && DRUMGEN[x]) g.m = Object.assign({}, DRUMGEN[x].defs, g.m); genRestart(g); } } renderPage(''); if (isDrum(t) && S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid(); return;
    case 'gx_on': if (g) { g.on = x === '1'; if (g.on) { genRestart(g); play(); } } renderPage(''); if (isDrum(t) && S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid(); return;
    case 'gx_del': S.gClip = false; if (g) { genDetach(t, k); if (!genAny(t)) S.page = 0; renderStrip(); renderPage(''); if (isDrum(t) && S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid(); } return;
    case 'gx_awrand': if (g) { awakeRand(g, +x || 0); if (typeof histPush === 'function') histPush(); renderPage(''); } return;
    case 'gx_awlen': if (g) { const a = awakeOf(g), lk = x === '2' ? 'l2' : 'l1'; a[lk] = Math.max(1, Math.min(8, (a[lk] || 8) + (+y || 0))); if (typeof histPush === 'function') histPush(); renderPage(''); } return;
    case 'gx_dice': if (g) { g.seed = genSeed(); if (g.type === 'awake') awakeRand(g, 0); if (g.type === 'grids' && g.m) { g.m.x = +(Math.random() * .92 + .04).toFixed(2); g.m.y = +(Math.random() * .92 + .04).toFixed(2); } genRestart(g); if (isDrum(t) && S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid(); const b = document.querySelector('.gdice'), cv = b && b.querySelector('canvas'); if (b && cv) { b.classList.remove('roll'); void b.offsetWidth; b.classList.add('roll'); let n = 0; const spin = setInterval(() => { genPaintDie(cv, Math.floor(Math.random() * 6)); if (++n > 7) { clearInterval(spin); renderPage(''); } }, 55); } else renderPage(''); } return;   // a new sequence, with a roll
    case 'gx_var': { S.gClip = false; const row = sessFreeRow(t, k); if (row < 0 || !t.clips[k]) return; const copy = JSON.parse(JSON.stringify(t.clips[k])); if (copy.gen) { genRestart(copy.gen); delete copy.gen.cap; } t.clips[row] = copy;   // VARIATION: the same clip in the next empty slot, and you land in it
      t.queue = row; S.scene = row; if (!S.playing) t.play = -1; if (typeof histPush === 'function') histPush(); renderAll(); return; }   // it starts on the next bar (or when you press play), and the page follows it now
    case 'gx_cfg': S.gCfg = !S.gCfg; renderPage(''); return;
    case 'gx_clip': { const dr = document.querySelector('.gclipdraw'); if (S.gClip && dr) { drawOut(dr, () => { S.gClip = false; renderPage(''); }); return; } S.gClip = !S.gClip; renderPage(''); if (S.gClip) drawIn(document.querySelector('.gclipdraw')); return; }   // the clip's actions fold open under its button
    case 'gx_write': S.gWrite = !S.gWrite; renderPage(''); return;   // WRITE, then a bar number
    case 'gx_phrase': if (g && g.type === 'cart') { g.cart.phrase = x === '1'; if (typeof histPush === 'function') histPush(); } renderPage(''); return;
    case 'gx_lock': if (g) g.lock = x === '1'; renderPage(''); return;
    case 'gx_print': if (g) {
      if (isDrum(t) && typeof DRUMGEN !== 'undefined' && DRUMGEN[g.type] && typeof drumGenBake === 'function') {
        const row = sessFreeRow(t, k); if (row < 0) { renderPage(''); return; }
        t.clips[row] = drumGenBake(g, t.clips[k], +x || 1); g.printed = row;
        if (typeof histPush === 'function') histPush();
        if (typeof gbChip === 'function') gbChip(`PRINTED ${+x || 1}B → CLIP ${row + 1}`);
        renderPage(''); if (S.view === 'sess') renderSession(); return;
      }
      const row = g.cap ? g.cap.row : sessFreeRow(t, k); if (row < 0) { renderPage(''); return; } g.cap = { n: +x, wait: true, at: 0, row }; t.clips[row] = melClip([]); if (!g.on) { g.on = true; genRestart(g); } play(); if (!S.playing) togglePlay();
    } renderPage(''); return;   // into the next empty clip: the generator clip stays as it is
  }
}
function genChange(el) {
  const t = tr(), g = genOf(t); if (!g) return false; const k = el.dataset.gx, v = +el.value;
  if (k === 'oct') g.oct = v + 1; else if (k === 'base') g.base = 24 + v * 12; else if (k === 'len') g.len = v + 1; else if (k === 'div') { g.div = GEN_DIVS[v] || 1; g._dv = 0; }
  else if (k === 'model') g.m.model = v; else if (k === 'gsrc') g.gsrc = v; else if (k === 'xsrc') g.xsrc = v; else if (k === 'lock') g.lock = v === 1;
  else if (k === 'xd') genShown(g).xd = v; else if (k === 'yd') genShown(g).yd = v; else if (k === 'ye') genShown(g).yevery = [0, 1, 2, 4, 8][v];
  return true;
}
/* AWAKE step bars: tap or drag vertically to set scale degree (Loop 1: 0..8) or offset (Loop 2: 0..7) */
addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('.awrow .awc'); if (!el) return; e.preventDefault(); e.stopPropagation();
  const row = el.parentElement, is2 = row.dataset.aw === '2', maxV = is2 ? 7 : 8, t = tr(), g = genOf(t); if (!g) return;
  const a = awakeOf(g), arr = is2 ? a.s2 : a.s1, id = e.pointerId, sc = SCALES[S.scale] || SCALES.Minor;
  const paintCell = (cell, v) => {
    cell.classList.toggle('on', v > 0);
    cell.firstElementChild.style.height = Math.round((v / maxV) * 100) + '%';
    cell.lastElementChild.textContent = !v ? '·' : is2 ? '+' + v : NOTE[((S.root || 0) + sc[(v - 1) % sc.length]) % 12];
  };
  const setAt = ev => {
    const rb = row.getBoundingClientRect(), idx = Math.max(0, Math.min(7, Math.floor((ev.clientX - rb.left) / Math.max(1, rb.width) * 8)));
    const frac = clamp01(1 - (ev.clientY - rb.top) / Math.max(1, rb.height));
    const v = frac < 0.1 ? 0 : Math.max(1, Math.min(maxV, Math.ceil(frac * maxV)));
    if (arr[idx] !== v) { arr[idx] = v; paintCell(row.children[idx], v); const cv = document.getElementById('awcv'); if (cv) drawAwakeCanvas(cv, g, t); if (typeof hapFeel === 'function') hapFeel('pick'); }
  };
  setAt(e);
  const mv = ev => { if (ev.pointerId === id) setAt(ev); };
  const up = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (typeof histPush === 'function') histPush(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);
/* Cartesian cells: tap for the gate, drag for the pitch */
addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('#cart .cc'); if (!el) return; e.preventDefault();
  const t = tr(), g = genOf(t); if (!g) return; const cell = genShown(g).cells[+el.dataset.cx], id = e.pointerId, r = el.getBoundingClientRect(), y0 = e.clientY; let moved = false;
  const set = ev => { cell.p = clamp01(1 - (ev.clientY - r.top) / Math.max(1, r.height)); el.firstElementChild.style.height = Math.round(cell.p * 100) + '%'; };
  const mv = ev => { if (ev.pointerId !== id) return; if (Math.abs(ev.clientY - y0) > 5) { moved = true; set(ev); } };
  const up = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!moved) { cell.g = !cell.g; el.classList.toggle('on', cell.g); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);
/* Phrase bars: with WRITE lit, a tap writes the grid on screen into that bar (overwriting it); otherwise a tap opens the bar to edit
   (again for the live grid) and a hold clears it */
function genWrite(g, n) {
  const c = g.cart, b = c.bars || (c.bars = []), src = genShown(g); if (!c.seed) c.seed = genSeed();
  while (b.length <= n) b.push(null);
  b[n] = { cells: JSON.parse(JSON.stringify(src.cells)), xd: src.xd, yd: src.yd, yevery: src.yevery, seed: src.seed || c.seed };
  if (c.edit >= 0 && c.edit !== n && !b[c.edit]) c.edit = -1;
}
function genClear(g, n) {
  const c = g.cart, b = c.bars || []; if (!b[n]) return false; b[n] = null; while (b.length && !b[b.length - 1]) b.pop();
  if (c.edit === n) c.edit = -1; return true;
}
addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('#gph .gbs[data-bar]'); if (!el) return; e.preventDefault(); e.stopPropagation();   // not a page swipe
  const t = tr(), g = genOf(t); if (!g) return; const c = g.cart, n = +el.dataset.bar, id = e.pointerId; let held = false;
  const hold = setTimeout(() => { if (S.gWrite || !c.bars || !c.bars[n]) return; held = true; genClear(g, n); if (navigator.vibrate) navigator.vibrate(12); if (typeof histPush === 'function') histPush(); renderPage(''); }, 450);
  const up = ev => { if (ev.pointerId !== id) return; clearTimeout(hold); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (held || ev.type === 'pointercancel') return;
    if (S.gWrite) { genWrite(g, n); S.gWrite = false; if (typeof histPush === 'function') histPush(); }
    else if (c.bars && c.bars[n]) c.edit = c.edit === n ? -1 : n;
    renderPage(''); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);

function pageStep(dir) {   // swiping between pages: the GEN page sits first when the track has one
  const t = tr(), ord = genAny(t) ? [5, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4], i = ord.indexOf(S.page); let k = i + dir;
  if (noAmp(t) && ord[k] === 2) k += dir; if (k < 0 || k >= ord.length) return; gotoPage(ord[k], dir);
}

/* the OCTAVES / LOWEST / NOTE LENGTH / CLOCK / BARS rows: tap a value or slide a finger across them */
addEventListener('pointerdown', e => {
  const row = e.target.closest && e.target.closest('.gstep .gsc'); if (!row) return; e.preventDefault();
  const id = row.parentElement.dataset.gs, pid = e.pointerId, n = row.children.length; let last = -1;
  const pick = ev => {
    const b = row.getBoundingClientRect(), q = Math.max(0, Math.min(n - 1, Math.floor((ev.clientX - b.left) / b.width * n))); if (q === last) return; last = q;
    [...row.children].forEach((c, k) => c.classList.toggle('on', k === q));
    if (id === 'lspan') { if (typeof laneSpanPick === 'function') laneSpanPick(q); } else if (id === 'bars') S.gBars = [1, 2, 4][q]; else if (id === 'clk') tr().div = +DIVS[q][0]; else if (id === 'hold') S.theme.hold = ['quick', 'med', 'slow'][q]; else genChange({ dataset: { gx: id }, value: q });
    if (typeof hapFeel === 'function') hapFeel('pick');
  };
  if (id === 'lspan' && typeof laneSpanBegin === 'function') laneSpanBegin();
  pick(e);
  const mv = ev => { if (ev.pointerId === pid) pick(ev); }, up = ev => { if (ev.pointerId !== pid) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (id === 'lspan') { renderDock(); if (typeof histPush === 'function') histPush(); } else if (id === 'clk') renderDock(); else if (id === 'hold') { applyTheme(); renderSheet(); } else renderPage(''); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);

/* ============================ GEN // VOICE (v206): Hum & Beatbox to Sequencer ============================
   Runs 100% locally in the browser (zero cloud/API):
   - HUM mode: YIN pitch tracker -> scale snap + octave shift -> 1/16 or 1/8 quantized melodic notes with legato merge
   - BOX mode: spectral-flux onset detector + 3-band ZCR/low-energy classifier -> KICK / SNARE / HAT drum hits
   Lives inside GEN alongside Pachinko & Cartesian; renders Alt A (Telemetry Pitch Radar + Ribbon + Mini Roll). */

const VC = {
  stream: null, ctx: null, src: null, an: null, buf: null, raf: 0,
  live: false, rec: false, countIn: 0, startBar: 0,
  mode: 'hum', bars: 2, snap: 1, oct: 0, scaleLock: true,
  note: 69, cents: 0, rms: 0, active: false, lastHit: '',
  ribbon: [], take: [], preview: [], prevRms: 0, lastOnsetMs: 0,
  msg: ''
};

// Pure-JS YIN monophonic pitch detector (70 Hz .. 950 Hz)
function voiceYin(buf, sr, gate = 0.018) {
  const N = buf.length, half = N >> 1;
  let sumSq = 0;
  for (let i = 0; i < N; i++) sumSq += buf[i] * buf[i];
  const rms = Math.sqrt(sumSq / N);
  if (rms < gate) return { hz: 0, midi: 0, cents: 0, rms, conf: 0 };
  const tauMin = Math.max(16, Math.floor(sr / 950));
  const tauMax = Math.min(half - 2, Math.ceil(sr / 70));
  const d = new Float32Array(tauMax + 1);
  let runSum = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let s = 0;
    for (let i = 0; i < half; i++) { const diff = buf[i] - buf[i + tau]; s += diff * diff; }
    runSum += s;
    d[tau] = runSum > 1e-12 ? (s * tau) / runSum : 1;
  }
  let bestTau = -1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (d[tau] < 0.18) {
      while (tau + 1 <= tauMax && d[tau + 1] < d[tau]) tau++;
      bestTau = tau;
      break;
    }
  }
  if (bestTau < tauMin) return { hz: 0, midi: 0, cents: 0, rms, conf: 0 };
  let tauF = bestTau;
  if (bestTau > tauMin && bestTau < tauMax) {
    const s0 = d[bestTau - 1], s1 = d[bestTau], s2 = d[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) tauF = bestTau + (s2 - s0) / denom;
  }
  const hz = sr / Math.max(1, tauF);
  const mf = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(mf), cents = Math.round((mf - midi) * 100);
  return { hz, midi, cents, rms, conf: 1 - d[bestTau] };
}

// 3-band spectral beatbox classifier: returns { lane: 0=HAT|1=SNR|2=KIK, pad: 0=KIK|1=SNR|2=HAT, rms }
function voiceClassifyHit(buf, sr) {
  const N = buf.length;
  let sumSq = 0, zc = 0, lp = 0, lpSq = 0;
  const alpha = Math.min(0.9, 2 * Math.PI * 260 / (sr || 48000));
  for (let i = 0; i < N; i++) {
    const x = buf[i];
    sumSq += x * x;
    if (i > 0 && ((buf[i - 1] < 0 && x >= 0) || (buf[i - 1] >= 0 && x < 0))) zc++;
    lp += alpha * (x - lp);
    lpSq += lp * lp;
  }
  const rms = Math.sqrt(sumSq / N);
  const zcr = zc / N;
  const lowRatio = sumSq > 1e-12 ? lpSq / sumSq : 0;
  if (zcr > 0.13) return { lane: 0, pad: 2, label: 'HAT', rms };
  if (lowRatio > 0.42) return { lane: 2, pad: 0, label: 'KIK', rms };
  return { lane: 1, pad: 1, label: 'SNR', rms };
}

function voiceSnapNote(midi, octShift = 0, lock = true) {
  let m = Math.max(24, Math.min(96, Math.round(midi) + octShift * 12));
  if (lock && typeof inScale === 'function' && !inScale(m)) {
    for (let d = 1; d <= 6; d++) {
      if (inScale(m + d)) { m += d; break; }
      if (inScale(m - d)) { m -= d; break; }
    }
  }
  return m;
}

// Quantize captured frames into clean clip notes ({ s, p, l, v }) or drum hits ({ s, pad, v })
function voiceQuantize(frames, opts = {}) {
  const mode = opts.mode || 'hum';
  const totalSteps = (opts.bars || 2) * 16;
  const snap = opts.snap || 1;
  const oct = opts.oct || 0;
  const lock = opts.scaleLock !== false;
  if (mode === 'beat') {
    const byKey = new Map();
    for (const f of frames) {
      const s = Math.max(0, Math.min(totalSteps - 1, Math.round(f.stepF / snap) * snap));
      const key = s + ':' + f.pad;
      const cur = byKey.get(key);
      const v = Math.max(.35, Math.min(1, f.vel || .85));
      if (!cur || v > cur.v) byKey.set(key, { s, pad: f.pad, lane: f.lane, v });
    }
    return [...byKey.values()].sort((a, b) => a.s - b.s || a.pad - b.pad);
  }
  // Melodic: bucket per quantized step, pick modal pitch, merge consecutive identical notes
  const buckets = new Map();
  for (const f of frames) {
    if (!f.midi) continue;
    const s = Math.max(0, Math.min(totalSteps - 1, Math.floor(f.stepF / snap) * snap));
    const p = voiceSnapNote(f.midi, oct, lock);
    if (!buckets.has(s)) buckets.set(s, []);
    buckets.get(s).push({ p, v: Math.max(.4, Math.min(1, f.vel || .8)) });
  }
  const stepNotes = [];
  for (let s = 0; s < totalSteps; s += snap) {
    const arr = buckets.get(s); if (!arr || !arr.length) continue;
    const counts = new Map(); let bestP = arr[0].p, bestC = 0, maxV = 0;
    for (const it of arr) {
      const c = (counts.get(it.p) || 0) + 1; counts.set(it.p, c);
      if (c > bestC) { bestC = c; bestP = it.p; }
      if (it.v > maxV) maxV = it.v;
    }
    stepNotes.push({ s, p: bestP, l: snap, v: maxV });
  }
  const merged = [];
  for (const n of stepNotes) {
    const prev = merged[merged.length - 1];
    if (prev && prev.p === n.p && prev.s + prev.l === n.s && prev.l < 8) {
      prev.l += n.l; prev.v = Math.max(prev.v, n.v);
    } else merged.push({ ...n });
  }
  return merged;
}

function voiceKeepToClip(t) {
  const k = curClipIdx(t), clip = clipOf(t, k, true);
  if (!clip) return 0;
  const totalSteps = VC.bars * 16;
  const out = voiceQuantize(VC.take, { mode: VC.mode, bars: VC.bars, snap: VC.snap, oct: VC.oct, scaleLock: VC.scaleLock });
  if (!out.length) { VC.msg = 'NOTHING RECORDED YET — TAP REC VOICE FIRST'; if (typeof renderPage === 'function') renderPage(''); return 0; }
  if (typeof histPush === 'function') histPush();
  clip.len = totalSteps;
  if (isDrum(t) || VC.mode === 'beat') {
    if (!clip.grid) clip.grid = Array.from({ length: 8 }, () => Array(totalSteps).fill(0));
    if (!clip.vel) clip.vel = Array.from({ length: 8 }, () => Array(totalSteps).fill(.85));
    for (let r = 0; r < 8; r++) {
      clip.grid[r] = Array(totalSteps).fill(0);
      clip.vel[r] = Array(totalSteps).fill(.85);
    }
    out.forEach(h => {
      const pad = Math.max(0, Math.min(7, h.pad ?? 0));
      if (h.s >= 0 && h.s < totalSteps) { clip.grid[pad][h.s] = 1; clip.vel[pad][h.s] = h.v; }
    });
  } else {
    clip.notes = out.map(n => ({ s: n.s, p: n.p, l: n.l, v: n.v }));
  }
  const g = genOf(t); if (g && g.type === 'voice') g.on = false;   // let clip.notes play directly
  VC.preview = out;
  VC.msg = `SAVED ${out.length} ${VC.mode === 'beat' ? 'HITS' : 'NOTES'} TO CLIP ${k + 1}`;
  if (typeof renderDock === 'function') renderDock();
  if (typeof renderPage === 'function') renderPage('');
  return out.length;
}

async function voiceEnsureMic() {
  if (VC.live && VC.an) return true;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    VC.msg = 'MIC NOT AVAILABLE IN THIS BROWSER'; renderPage(''); return false;
  }
  try {
    VC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    VC.ctx = gbAudioCtx();
    if (!VC.ctx) throw new Error('AudioContext unavailable');
    if (VC.ctx.state === 'suspended') await VC.ctx.resume();
    VC.src = VC.ctx.createMediaStreamSource(VC.stream);
    VC.an = VC.ctx.createAnalyser(); VC.an.fftSize = 2048;
    VC.src.connect(VC.an);
    VC.buf = new Float32Array(VC.an.fftSize);
    VC.live = true; VC.msg = '';
    voiceLoop();
    return true;
  } catch (e) {
    VC.msg = 'MIC PERMISSION DENIED'; renderPage(''); return false;
  }
}

function voiceStopMic() {
  VC.rec = false; VC.countIn = 0; VC.live = false;
  if (VC.raf) { cancelAnimationFrame(VC.raf); VC.raf = 0; }
  if (VC.src) { try { VC.src.disconnect(); } catch (e) {} VC.src = null; }
  if (VC.stream) { VC.stream.getTracks().forEach(tr => tr.stop()); VC.stream = null; }
  VC.an = null;
}

function voiceStepNow() {
  return Math.max(0, ((S.bar - VC.startBar) * 16) + Math.max(0, S.step) + (S.sub || 0) * 0.25);
}

function voiceLoop() {
  if (!VC.live || !VC.an) return;
  VC.an.getFloatTimeDomainData(VC.buf);
  const sr = VC.ctx ? VC.ctx.sampleRate : 48000;
  const now = performance.now();

  if (VC.mode === 'beat') {
    const cl = voiceClassifyHit(VC.buf, sr);
    VC.rms = cl.rms;
    const isOnset = cl.rms > 0.045 && cl.rms > VC.prevRms * 1.65 && (now - VC.lastOnsetMs > 95);
    VC.prevRms = VC.prevRms * 0.72 + cl.rms * 0.28;
    VC.ribbon.push({ amp: Math.min(1, cl.rms * 5), lane: isOnset ? cl.lane : -1 });
    if (VC.ribbon.length > 90) VC.ribbon.shift();
    if (isOnset) {
      VC.lastOnsetMs = now; VC.lastHit = cl.label; VC.active = true;
      if (VC.rec && VC.countIn <= 0) {
        const sf = voiceStepNow();
        if (sf < VC.bars * 16) {
          VC.take.push({ stepF: sf, pad: cl.pad, lane: cl.lane, vel: Math.min(1, .45 + cl.rms * 3.5) });
          VC.preview = voiceQuantize(VC.take, { mode: 'beat', bars: VC.bars, snap: VC.snap });
        }
      }
    } else if (now - VC.lastOnsetMs > 160) VC.active = false;
  } else {
    const r = voiceYin(VC.buf, sr);
    VC.rms = r.rms;
    if (r.midi > 0) {
      VC.note = voiceSnapNote(r.midi, VC.oct, VC.scaleLock);
      VC.cents = r.cents; VC.active = true;
      VC.ribbon.push({ midi: VC.note + r.cents / 100, active: true });
      if (VC.rec && VC.countIn <= 0) {
        const sf = voiceStepNow();
        if (sf < VC.bars * 16) {
          VC.take.push({ stepF: sf, midi: r.midi, vel: Math.min(1, .45 + r.rms * 3.8) });
          VC.preview = voiceQuantize(VC.take, { mode: 'hum', bars: VC.bars, snap: VC.snap, oct: VC.oct, scaleLock: VC.scaleLock });
        }
      }
    } else {
      VC.active = false;
      VC.ribbon.push({ midi: VC.note, active: false });
    }
    if (VC.ribbon.length > 90) VC.ribbon.shift();
  }

  // Handle count-in and auto-stop at end of bars
  if (VC.rec) {
    if (VC.countIn > 0) {
      const rem = (VC.startBar * 16) - (S.bar * 16 + Math.max(0, S.step));
      if (rem <= 0) VC.countIn = 0;
      else VC.countIn = Math.ceil(rem / 4);
    } else if (voiceStepNow() >= VC.bars * 16) {
      VC.rec = false;
      voiceKeepToClip(tr());
    }
  }

  voicePaintCanvases();
  VC.raf = requestAnimationFrame(voiceLoop);
}

function voiceNoteName(m) {
  const N = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return N[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
}

function voicePaintCanvases() {
  const rc = document.getElementById('vcRadar'), rb = document.getElementById('vcRib'), rl = document.getElementById('vcRoll');
  if (!rc || !rb || !rl) return;
  const st = getComputedStyle(document.documentElement);
  const ink = st.getPropertyValue('--ink').trim() || '#72e6b0';
  const ink2 = st.getPropertyValue('--ink2').trim() || '#9ba8a1';
  const recCol = '#ff5b5b';

  // Beat dots
  const bd = document.getElementById('vcBeats');
  if (bd) {
    const beat = S.playing ? Math.floor(Math.max(0, S.step) / 4) % 4 : -1;
    [...bd.children].forEach((el, i) => {
      el.className = 'vc-bdot' + (i === beat ? (VC.rec ? ' rec' : ' on') : '');
    });
  }

  // 1. Telemetry Pitch Radar
  const g1 = rc.getContext('2d'), w1 = rc.width, h1 = rc.height, cx = w1 / 2, cy = h1 / 2;
  g1.clearRect(0, 0, w1, h1);
  [w1 * .18, w1 * .31, w1 * .43].forEach((rad, i) => {
    g1.beginPath(); g1.arc(cx, cy, rad, 0, Math.PI * 2);
    g1.strokeStyle = i === 2 ? ink2 : '#1f2824'; g1.globalAlpha = i === 2 ? .32 : .6; g1.lineWidth = 1.5; g1.stroke();
  });
  g1.globalAlpha = 1;
  g1.beginPath(); g1.arc(cx, cy, w1 * .43, -Math.PI * .85, -Math.PI * .15);
  g1.strokeStyle = ink2; g1.globalAlpha = .45; g1.lineWidth = 4; g1.stroke(); g1.globalAlpha = 1;
  const ang = -Math.PI / 2 + (Math.max(-50, Math.min(50, VC.cents)) / 50) * (Math.PI * .35);
  if (VC.active) {
    g1.beginPath(); g1.moveTo(cx, cy); g1.lineTo(cx + Math.cos(ang) * w1 * .44, cy + Math.sin(ang) * w1 * .44);
    g1.strokeStyle = ink; g1.lineWidth = 2.5; g1.stroke();
    g1.beginPath(); g1.arc(cx + Math.cos(ang) * w1 * .43, cy + Math.sin(ang) * w1 * .43, 5, 0, Math.PI * 2);
    g1.fillStyle = '#fff'; g1.fill();
  }
  g1.beginPath(); g1.arc(cx, cy, w1 * .23, 0, Math.PI * 2);
  g1.fillStyle = '#050706'; g1.fill();
  g1.strokeStyle = VC.rec ? recCol : ink; g1.lineWidth = 1.8; g1.stroke();
  g1.fillStyle = VC.rec && VC.countIn > 0 ? recCol : ink;
  g1.font = '700 ' + Math.round(w1 * .18) + 'px Doto, monospace'; g1.textAlign = 'center'; g1.textBaseline = 'middle';
  const centerTxt = VC.rec && VC.countIn > 0 ? String(5 - VC.countIn) : (VC.mode === 'beat' ? (VC.lastHit || 'BOX') : (VC.active ? voiceNoteName(VC.note) : '--'));
  g1.fillText(centerTxt, cx, cy - 3);
  g1.fillStyle = ink2; g1.font = '500 ' + Math.round(w1 * .07) + 'px monospace';
  const subTxt = VC.rec && VC.countIn > 0 ? 'COUNT' : (VC.mode === 'beat' ? 'ONSET' : (VC.active ? (VC.cents >= 0 ? '+' : '') + VC.cents + '¢' : (VC.live ? 'LISTEN' : 'READY')));
  g1.fillText(subTxt, cx, cy + w1 * .14);

  // 2. Live Pitch / Spectral Ribbon
  const g2 = rb.getContext('2d'), w2 = rb.width, h2 = rb.height;
  g2.clearRect(0, 0, w2, h2);
  const lines = VC.mode === 'beat' ? 3 : 7;
  for (let r = 0; r < lines; r++) {
    const y = (r + .5) * (h2 / lines);
    g2.strokeStyle = '#18201c'; g2.lineWidth = 1; g2.beginPath(); g2.moveTo(0, y); g2.lineTo(w2, y); g2.stroke();
  }
  if (VC.ribbon.length > 1) {
    if (VC.mode === 'beat') {
      const bw = w2 / 90;
      VC.ribbon.forEach((pt, idx) => {
        const amp = Math.max(3, pt.amp * h2 * .44);
        g2.fillStyle = pt.lane === 2 ? ink : pt.lane === 1 ? '#f09c5a' : pt.lane === 0 ? '#9ed9ff' : '#2a342f';
        g2.fillRect(idx * bw, h2 / 2 - amp, Math.max(2, bw - 1), amp * 2);
      });
    } else {
      g2.beginPath(); let pen = false;
      const baseMidi = 48 + VC.oct * 12;
      VC.ribbon.forEach((pt, idx) => {
        const x = (idx / 89) * w2;
        const y = Math.max(8, Math.min(h2 - 8, h2 - ((pt.midi - baseMidi) / 24) * h2));
        if (pt.active) { if (!pen) g2.moveTo(x, y); else g2.lineTo(x, y); pen = true; } else pen = false;
      });
      g2.strokeStyle = ink; g2.lineWidth = 2.5; g2.stroke();
    }
  }

  // 3. Mini Quantized Piano Roll / Beatbox Lanes (shows 1 bar = 16 steps of active page)
  const g3 = rl.getContext('2d'), w3 = rl.width, h3 = rl.height;
  g3.clearRect(0, 0, w3, h3);
  const lblW = 46, gw = w3 - lblW, cw = gw / 16;
  const rows = VC.mode === 'beat' ? ['HAT', 'SNR', 'KIK'] : Array.from({ length: 7 }, (_, i) => voiceNoteName(60 + VC.oct * 12 - i * 2));
  const rh = h3 / rows.length;
  for (let r = 0; r < rows.length; r++) {
    const y = r * rh;
    g3.fillStyle = '#191918'; g3.fillRect(0, y, lblW - 2, rh - 1);
    g3.fillStyle = ink2; g3.font = '600 13px monospace'; g3.textAlign = 'center'; g3.textBaseline = 'middle';
    g3.fillText(rows[r], lblW / 2 - 1, y + rh / 2);
    for (let s = 0; s < 16; s++) {
      g3.fillStyle = s % 4 === 0 ? '#272724' : '#181816';
      g3.fillRect(lblW + s * cw, y, cw - 1, rh - 1);
    }
  }
  const pageBar = VC.rec && VC.countIn <= 0 ? Math.floor(voiceStepNow() / 16) : 0;
  const stepOff = pageBar * 16;
  if (VC.mode === 'beat') {
    const cols = ['#9ed9ff', '#f09c5a', ink];
    VC.preview.forEach(h => {
      const s = h.s - stepOff; if (s < 0 || s >= 16) return;
      const lane = h.lane !== undefined ? h.lane : (h.pad === 0 ? 2 : h.pad === 1 ? 1 : 0);
      g3.fillStyle = cols[lane] || ink;
      g3.fillRect(lblW + s * cw + 1, lane * rh + 1, cw - 3, rh - 3);
    });
  } else {
    const topMidi = 60 + VC.oct * 12, botMidi = topMidi - 12;
    VC.preview.forEach(n => {
      const s = n.s - stepOff; if (s < 0 || s >= 16) return;
      const visL = Math.min(n.l, 16 - s);
      const norm = Math.max(0, Math.min(1, (topMidi - n.p) / Math.max(1, topMidi - botMidi)));
      const r = Math.min(rows.length - 1, Math.round(norm * (rows.length - 1)));
      const x = lblW + s * cw, y = r * rh;
      g3.fillStyle = ink; g3.fillRect(x, y, cw - 1, rh - 1);
      if (visL > 1) { g3.fillStyle = ink; g3.globalAlpha = .38; g3.fillRect(x + cw - 1, y, (visL - 1) * cw, rh - 1); g3.globalAlpha = 1; }
      g3.strokeStyle = '#fff'; g3.lineWidth = 1.5; g3.strokeRect(x + 1, y + 1, visL * cw - 3, rh - 3);
    });
  }
  if (S.playing) {
    const px = lblW + (Math.max(0, S.step) + (S.sub || 0) * .25) * cw;
    g3.fillStyle = VC.rec ? recCol : ink; g3.fillRect(px - 1, 0, 2, h3);
  }
}

function voicePageHtml(t, g) {
  const k = curClipIdx(t), chip = (act, label, on, w) => `<button class="btn sm ${on ? 'on' : ''}" data-act="${act}" style="flex:${w || '1 1 22%'}">${label}</button>`;
  if (isDrum(t) && VC.mode !== 'beat' && !VC.userMode) VC.mode = 'beat';
  if (!isDrum(t) && VC.mode !== 'hum' && !VC.userMode) VC.mode = 'hum';
  const scaleName = (typeof SCALES !== 'undefined' && typeof ROOTS !== 'undefined') ? `${ROOTS[S.root || 0]} ${(SCALES[S.scale || 0] || [''])[0]}`.toUpperCase() : 'SCALE';
  const head = `<div class="ghead"><button class="gtitle" data-act="gx_clip" aria-label="Change generator mode"><b>Voice</b><i>${S.gClip ? '▴' : '▾'}</i></button><div class="vc-beats" id="vcBeats"><i class="vc-bdot"></i><i class="vc-bdot"></i><i class="vc-bdot"></i><i class="vc-bdot"></i></div><div class="smptog"><button class="btn sm ${VC.mode === 'hum' ? 'on' : ''}" data-act="vc_mode:hum">HUM</button><button class="btn sm ${VC.mode === 'beat' ? 'on' : ''}" data-act="vc_mode:beat">BOX</button></div></div>${S.gClip ? `<div class="gmdraw gclipdraw">
    <div class="chips" style="margin-bottom:6px">${chip('gx_type:marb', NMU('rnd'), false)}${chip('gx_type:cart', 'CARTESIAN', false)}${chip('gx_type:awake', 'AWAKE', false)}${chip('gx_type:voice', 'VOICE', true)}</div>
    <button class="opt" data-act="gx_del"><div class="opt-top"><b>BACK TO A NOTE CLIP</b></div><span>Removes Voice from clip ${k + 1}. Any saved notes stay.</span></button></div>` : ''}`;
  const recLbl = VC.rec ? (VC.countIn > 0 ? `COUNT ${5 - VC.countIn}...` : '■ STOP REC') : '● REC VOICE';
  const body = `<div class="vc-wrap">
    <div class="vc-top">
      <div class="vc-box"><canvas id="vcRadar" width="210" height="210"></canvas><i class="vc-scan"></i></div>
      <div class="vc-box"><canvas id="vcRib" width="380" height="210"></canvas><i class="vc-scan"></i></div>
    </div>
    <div class="vc-box vc-roll"><canvas id="vcRoll" width="600" height="216"></canvas><i class="vc-scan"></i></div>
    <div class="vc-chips">
      <button class="btn sm ${VC.scaleLock ? 'on' : ''}" data-act="vc_scale">${VC.scaleLock ? scaleName : 'CHROM'}</button>
      <button class="btn sm" data-act="vc_oct">OCT ${VC.oct >= 0 ? '+' + VC.oct : VC.oct}</button>
      <button class="btn sm" data-act="vc_snap">1/${VC.snap === 2 ? '8' : '16'}</button>
      <button class="btn sm" data-act="vc_bars">${VC.bars}B</button>
    </div>
    <div class="vc-acts">
      <button class="btn sm vc-rec ${VC.rec ? 'live' : ''}" data-act="vc_rec">${recLbl}</button>
      <button class="btn sm" data-act="vc_clear">RE-TAKE</button>
      <button class="btn sm vc-keep" data-act="vc_keep">KEEP → SEQ</button>
    </div>
    ${VC.msg ? `<div class="hint" style="margin:2px 0 0;color:var(--ink)">${VC.msg}</div>` : ''}
  </div>`;
  setTimeout(voicePaintCanvases, 0);
  return head + body;
}

async function voiceAct(act, x) {
  const t = tr();
  switch (act) {
    case 'vc_mode': VC.mode = x === 'beat' ? 'beat' : 'hum'; VC.userMode = true; VC.take = []; VC.preview = []; VC.ribbon = []; renderPage(''); return;
    case 'vc_scale': VC.scaleLock = !VC.scaleLock; VC.preview = voiceQuantize(VC.take, { mode: VC.mode, bars: VC.bars, snap: VC.snap, oct: VC.oct, scaleLock: VC.scaleLock }); renderPage(''); return;
    case 'vc_oct': VC.oct = VC.oct >= 2 ? -2 : VC.oct + 1; VC.preview = voiceQuantize(VC.take, { mode: VC.mode, bars: VC.bars, snap: VC.snap, oct: VC.oct, scaleLock: VC.scaleLock }); renderPage(''); return;
    case 'vc_snap': VC.snap = VC.snap === 1 ? 2 : 1; VC.preview = voiceQuantize(VC.take, { mode: VC.mode, bars: VC.bars, snap: VC.snap, oct: VC.oct, scaleLock: VC.scaleLock }); renderPage(''); return;
    case 'vc_bars': VC.bars = VC.bars === 1 ? 2 : VC.bars === 2 ? 4 : 1; renderPage(''); return;
    case 'vc_clear': VC.take = []; VC.preview = []; VC.ribbon = []; VC.msg = ''; renderPage(''); return;
    case 'vc_keep': voiceKeepToClip(t); return;
    case 'vc_rec': {
      if (VC.rec) { VC.rec = false; VC.countIn = 0; if (VC.take.length) voiceKeepToClip(t); else renderPage(''); return; }
      const ok = await voiceEnsureMic(); if (!ok) return;
      VC.take = []; VC.preview = []; VC.msg = '';
      if (!S.playing && typeof togglePlay === 'function') togglePlay();
      VC.startBar = S.bar + 1;   // 1-bar count-in before bar starts
      VC.countIn = 4; VC.rec = true;
      renderPage('');
      return;
    }
  }
}

/* ============================ perform page: scenes and the crossfader ============================
   SAVE A takes a snapshot of everything you can turn (every track's macros, filter, envelopes, volume, pan, channel EQ and effects, and the buses). Change things,
   SAVE B takes the second one. The crossfader then moves every value that differs from A to B, along the response curve you pick, and GO A / GO B
   sweep it for you over a number of bars. Values that are the same in both scenes are left alone, so the XY pads still work on top. */
const PF_CURVES = { lin: ['LINEAR', x => x], slow: ['SLOW START', x => x * x], fast: ['FAST START', x => Math.sqrt(x)], s: ['S-CURVE', x => x * x * (3 - 2 * x)], step: ['STEP', x => x >= .5 ? 1 : 0] };
/* Every scene row has its own A and B, curve, length and follow action: the clips are the sections, the fader is the movement inside one.
   Launching a scene whose A and B are saved builds it: on the bar its clips start the values jump to A, then sweep to B over its bars,
   following the sequencer clock. THEN NEXT SCENE launches the next scene on the bar the build ends, so a set can play itself. */
const PF_SCENES = 6;
const pfNew = () => ({ A: null, B: null, x: 0, curve: 'lin', bars: 4, follow: 'stay' });
function pfScenes() {
  const p = perfPads() && S.perf;
  if (!Array.isArray(p.scenes)) { p.scenes = Array.from({ length: PF_SCENES }, pfNew); if (p.sc) { p.scenes[Math.min(PF_SCENES - 1, S.scene || 0)] = Object.assign(pfNew(), p.sc, { bars: p.sc.bars || 2 }); delete p.sc; } }   // an older project's one pair goes to its current scene
  for (let i = 0; i < PF_SCENES; i++) if (!p.scenes[i]) p.scenes[i] = pfNew();
  return p.scenes;
}
const pfSc = () => pfScenes()[Math.max(0, Math.min(PF_SCENES - 1, S.scene || 0))];
const PF_GEN = ['oct', 'base', 'len', 'gsrc', 'xsrc'];
const PF_YE = [0, 1, 2, 4, 8];   // the Cartesian Y clock's choices, kept by position so a build steps through them   // the sequencer settings a scene keeps (with every knob in gen.m)
const PF = { build: null, pending: -1 };   // build: { s, start, len } in 64th notes; pending: a launched scene waiting for its first bar
const pfNow64 = () => ((S.bar || 0) * 16 + (S.step || 0)) * 4 + (S.sub || 0);
function pfSnap() {   // every knob-like number, by a key that says where it lives
  const o = {}, num = (k, v) => { if (typeof v === 'number' && isFinite(v)) o[k] = v; };
  tracks.forEach((t, i) => {
    Object.keys(t.vals || {}).forEach(k => num(`t${i}|v|${k}`, t.vals[k]));
    { const E = ENGINES[t.engine] || {}, def = (k, v) => { if (!(`t${i}|v|${k}` in o)) num(`t${i}|v|${k}`, v); };   // knobs never turned are at their defaults: in the snapshot too, so a clip can keep them
      if (E.drum) for (let pd = 0; pd < 8; pd++) (E.padKnobs ? E.padKnobs(pd) : t.engine === 'analogdrums' ? ['Tune', 'Decay', 'Tone', 'Attack', 'Drive'] : ['Tune', 'Decay', 'Tone', 'Drive']).forEach(n => def(`drums#${pd}:${n}`, E.padDef ? E.padDef(pd, n) : .5));
      else (E.params || []).concat(E.extra || []).forEach(n => def(`${t.engine}:${n}`, (E.defs || {})[n] ?? .5)); }
    ['cut', 'res', 'env', 'gain', 'drive'].forEach(k => num(`t${i}|f|${k}`, t.filt && t.filt[k]));
    ['a', 'd', 's', 'r'].forEach(k => { num(`t${i}|a|${k}`, t.aenv && t.aenv[k]); num(`t${i}|e|${k}`, t.fenv && t.fenv[k]); });
    num(`t${i}|m|vol`, t.mix.vol); num(`t${i}|m|pan`, t.mix.pan);
    ['l', 'm', 'h'].forEach(k => num(`t${i}|q|${k}`, t.mix.eq && t.mix.eq[k]));   // the channel EQ on the mixer strip
    (t.chain || []).forEach(e => Object.keys(e.v || {}).forEach(k => num(`t${i}|x${e.id}|${k}`, e.v[k])));
    { const g = typeof genLive === 'function' ? genLive(t) : null; if (g) { PF_GEN.forEach(k => num(`t${i}|g|${k}`, g[k])); Object.keys(g.m || {}).forEach(k => num(`t${i}|g|m.${k}`, g.m[k])); num(`t${i}|g|on`, g.on ? 1 : 0);   // the note sequencer's settings
      const c = g.cart; if (c) { num(`t${i}|g|c.xd`, c.xd); num(`t${i}|g|c.yd`, c.yd); num(`t${i}|g|c.ye`, PF_YE.indexOf(c.yevery)); (c.cells || []).forEach((cell, n) => { num(`t${i}|g|c.${n}.g`, cell.g ? 1 : 0); num(`t${i}|g|c.${n}.p`, cell.p); }); } } }   // and the Cartesian grid: each cell's gate and pitch, the clocks
  });
  S.buses.forEach((b, i) => { num(`b${i}|vol|`, b.vol); (b.chain || []).forEach(e => Object.keys(e.v || {}).forEach(k => num(`b${i}|x${e.id}|${k}`, e.v[k])));
    ['reverb', 'delay'].forEach(ty => { const box = b.shfx && b.shfx[ty]; if (box) Object.keys(box).forEach(k => num(`b${i}|sh.${ty}|${k}`, box[k])); }); });   // each bus's shared reverb and delay
  ['reverb', 'delay'].forEach(ty => { const box = S.shfx && S.shfx[ty]; if (box) Object.keys(box).forEach(k => num(`s|${ty}|${k}`, box[k])); });   // the main shared reverb and delay (size, time and so on)
  return o;
}
function pfSet(key, v) {
  pfWrite(key, v);
  if (typeof mcBypass === 'function' && /\|Mix$|\|Depth$/.test(key)) mcBypass();   // a scene can open or close a macro effect too
}
function pfWrite(key, v) {
  const [who, kind, name] = key.split('|'), n = +who.slice(1);
  if (who[0] === 't') {
    const t = tracks[n]; if (!t) return;
    if (kind === 'v') t.vals[name] = v; else if (kind === 'f') t.filt[name] = v; else if (kind === 'a') t.aenv[name] = v; else if (kind === 'e') t.fenv[name] = v; else if (kind === 'm') t.mix[name] = v; else if (kind === 'q') (t.mix.eq || (t.mix.eq = { l: .5, m: .5, h: .5 }))[name] = v;
    else if (kind === 'g' && name === 'on') { const g = genLive(t); if (g) g.on = v >= .5; }
    else if (kind === 'g' && name.startsWith('c.')) { const g = genLive(t), c = g && g.cart; if (!c) return; const [, a, b] = name.split('.');
      if (a === 'xd' || a === 'yd') c[a] = Math.round(v); else if (a === 'ye') c.yevery = PF_YE[Math.max(0, Math.min(PF_YE.length - 1, Math.round(v)))];
      else { const cell = c.cells[+a]; if (cell) { if (b === 'g') cell.g = v >= .5; else cell.p = v; } } }   // gates and clock directions switch halfway, pitches glide
    else if (kind === 'g') { const g = genLive(t); if (!g) return; if (name.startsWith('m.')) { const k = name.slice(2); g.m[k] = k === 'model' ? Math.round(v) : v; } else g[name] = name === 'base' ? 24 + Math.round((v - 24) / 12) * 12 : Math.round(v); }   // steps (range, lowest note, gate model) move in whole steps; knobs glide
    else { const e = t.chain.find(q => 'x' + q.id === kind); if (e) e.v[name] = v; }
  } else if (who === 's') { if (S.shfx && S.shfx[kind]) S.shfx[kind][name] = v; }
  else {
    const b = S.buses[n]; if (!b) return;
    if (kind === 'vol') b.vol = v; else if (kind.startsWith('sh.')) { const ty = kind.slice(3); b.shfx = b.shfx || { reverb: {}, delay: {} }; (b.shfx[ty] = b.shfx[ty] || {})[name] = v; }
    else { const e = b.chain.find(q => 'x' + q.id === kind); if (e) e.v[name] = v; }
  }
}
function pfRecall(sc) { if (!sc || !sc.A) return; for (const k in sc.A) pfSet(k, sc.A[k]); if (S.view === 'track' && typeof GEN_PAGE !== 'undefined' && S.page === GEN_PAGE) renderPage(''); }   // launching a scene puts back everything saved in its A, not only what B changes
/* How one value moves between A and B. Knobs glide. Modes (the gate model, which output plays, clock directions, on / off) jump at the
   halfway point rather than stepping through every mode in between. Cartesian cells that differ switch one at a time across the fade,
   each at its own point in a fixed scattered order, so a build brings them in gradually. */
const PF_SNAP = /\|g\|(m\.model|gsrc|xsrc|c\.xd|c\.yd|c\.ye|on)$/, PF_CELL = /\|g\|c\.(\d+)\.g$/;
const PF_CELL_AT = [3, 11, 6, 14, 1, 9, 4, 12, 7, 15, 2, 10, 5, 13, 0, 8].map(r => (r + .5) / 16);
function pfBlend(k, a, b, c) {
  const m = PF_CELL.exec(k); if (m) return c >= PF_CELL_AT[+m[1] % 16] ? b : a;
  if (PF_SNAP.test(k)) return c >= .5 ? b : a;
  return a + (b - a) * c;
}
function pfMorph(x, sc) {
  sc = sc || pfSc(); sc.x = x; if (!sc.A || !sc.B) return;
  const c = (PF_CURVES[sc.curve] || PF_CURVES.lin)[1](x);
  for (const k in sc.A) { const a = sc.A[k], b = sc.B[k]; if (b === undefined || a === b) continue; pfSet(k, pfBlend(k, a, b, c)); }
  pfPaintBar();
  if (typeof kRefreshSoon === 'function') kRefreshSoon();
}
let pfAnim = 0;
function pfSweep(to) {
  const sc = pfSc(); if (!sc.A || !sc.B) return; cancelAnimationFrame(pfAnim);
  const from = sc.x, dur = Math.max(.2, sc.bars * 4 * 60 / S.bpm) * Math.abs(to - from), t0 = performance.now();
  if (dur < .05) { pfMorph(to); return; }
  const step = now => { const k = Math.min(1, (now - t0) / 1000 / dur); pfMorph(from + (to - from) * k); if (k < 1) pfAnim = requestAnimationFrame(step); };
  pfAnim = requestAnimationFrame(step);
}
// ---- scene builds, on the sequencer clock ----
function pfLaunch(s) {   // a scene was launched: its build starts with its clips, on the next bar
  const sc = pfScenes()[s]; PF.pending = sc && sc.A ? s : -1;   // A alone is a scene's saved state; A and B also build
  if (PF.pending >= 0 && !S.playing) { PF.build = null; pfRecall(sc); pfMorph(0, sc); }   // stopped: show A now; the build starts when the music does
}
function pfBar() {   // called on every bar line, before queued clips start
  if (MC.drop) mcDropFire();   // the perform page's DROP lands here
  const b = PF.build;
  if (b && pfNow64() >= b.start + b.len) {   // a build has ended: hold B, and follow on if asked
    const sc = pfScenes()[b.s]; pfMorph(1, sc); PF.build = null;
    const nx = b.s + 1;
    if (sc.follow === 'next' && nx < PF_SCENES && tracks.some(t => t.clips[nx])) sceneLaunch(nx);   // the same launch as the scene button
  }
  if (PF.pending >= 0) { const s = PF.pending, sc = pfScenes()[s]; PF.pending = -1; cancelAnimationFrame(pfAnim); pfRecall(sc); if (sc.B) { PF.build = { s, start: pfNow64(), len: Math.max(1, sc.bars) * 64 }; pfMorph(0, sc); } else if (typeof kRefreshSoon === 'function') kRefreshSoon(); }
}
function pfTick() {   // every 64th note: move the running build along
  const b = PF.build; if (!b) return;
  const k = Math.max(0, Math.min(1, (pfNow64() - b.start) / b.len)), sc = pfScenes()[b.s];
  pfMorph(k, sc);
  document.querySelectorAll(`.scene[data-act="scene:${b.s}"]`).forEach(el => el.style.setProperty('--bp', (k * 100).toFixed(1) + '%'));
}
function pfStop() { PF.build = null; PF.pending = -1; document.querySelectorAll('.scene').forEach(el => el.style.removeProperty('--bp')); }
function pfBarHtml() {
  const sc = pfSc(), have = k => sc[k] ? Object.keys(sc[k]).length : 0, btn = (act, label, on, flex) => `<button class="btn sm ${on ? 'on' : ''}" data-act="${act}" style="flex:${flex || '1 1 0'}">${label}</button>`;
  const sel = (id, opts, cur) => `<select class="vsel" data-pfx="${id}" style="flex:1 1 0;min-width:0;height:26px;font-size:9px">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const both = sc.A && sc.B, end = k => `<button class="btn sm xfend ${both ? '' : 'nil'}" data-act="pf_go:${k === 'A' ? 0 : 1}" aria-label="Fade to ${k}">${k}</button>`;
  return `<div class="xfade" id="xf">
    <div class="xfmain">${end('A')}<div class="xfr ${both ? '' : 'nil'}" id="xfr"><i id="xft"></i></div>${end('B')}</div>
    <div class="rowline" style="gap:3px;margin:3px 0 0">${btn('pf_save:A', sc.A ? 'RESAVE A' : 'SAVE A', !!sc.A)}${btn('pf_save:B', sc.B ? 'RESAVE B' : 'SAVE B', !!sc.B)}</div>
    <div class="rowline" style="gap:3px;margin:3px 0 0">${sel('curve', Object.entries(PF_CURVES).map(([k, v]) => [k, v[0]]), sc.curve)}${sel('bars', [1, 2, 4, 8, 16].map(n => [n, n + (n === 1 ? ' BAR' : ' BARS')]), sc.bars)}${sel('follow', [['stay', 'THEN STAY'], ['next', 'THEN NEXT']], sc.follow)}</div>
    </div>`;
}
function pfPaintBar() { const t = document.getElementById('xft'); if (t) t.style.left = `calc(${pfSc().x * 100}% - ${pfSc().x * 26}px)`; }
function pfWrap() {   // the pads go in a column, so there is room for a bar under them
  const main = document.getElementById('main'), perf = document.getElementById('perf'); if (!main || !perf) return null;
  const wrap = document.createElement('div'); wrap.className = 'pfwrap'; main.insertBefore(wrap, perf); wrap.appendChild(perf); return wrap;
}
const pfRender = () => { if (S.view === 'perf') renderPerf(); else if (S.view === 'sess') renderSession(); };
function pfAct(act, x) {
  const sc = pfSc();
  if (act === 'pf_save') { sc[x] = pfSnap(); sc.x = x === 'A' ? 0 : 1; cancelAnimationFrame(pfAnim); pfRender(); return; }
  if (act === 'pf_go') { if (!sc.A || !sc.B) return; pfStop(); pfSweep(+x); return; }
}
// the same bar on the session page, at the very bottom (under the mixer and buses), where the hand rests
function pfSessionBar() {
  const sess = document.getElementById('sess'); if (!sess) return;
  sess.insertAdjacentHTML('beforeend', `<div class="pfsess">${pfBarHtml()}</div>`); pfPaintBar();
  if (PF.build) document.querySelectorAll(`.scene[data-act="scene:${PF.build.s}"]`).forEach(el => el.style.setProperty('--bp', (Math.min(1, (pfNow64() - PF.build.start) / PF.build.len) * 100).toFixed(1) + '%'));
  document.querySelectorAll(`#sess .scene[data-act="scene:${S.scene || 0}"]`).forEach(el => el.classList.add('sel'));   // the scene the A/B bar saves into
  pfScenes().forEach((sc, i) => { if (sc.A && sc.B) document.querySelectorAll(`.scene[data-act="scene:${i}"]`).forEach(el => el.classList.add('hasab')); });
}
HAS.ab = true;   // the A/B bar: on the session page, and on the perform page with plain pads
addEventListener('pointerdown', e => {   // the crossfader: drag along the bar
  const bar = e.target.closest && e.target.closest('#xfr'); if (!bar) return; e.preventDefault(); cancelAnimationFrame(pfAnim); pfStop();   // a hand on the fader takes over from any build
  const id = e.pointerId, r = bar.getBoundingClientRect(), at = ev => pfMorph(clamp01((ev.clientX - r.left) / r.width));
  at(e);
  const mv = ev => { if (ev.pointerId === id) at(ev); }, up = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.pfx) { const sc = pfSc(); sc[el.dataset.pfx] = el.dataset.pfx === 'bars' ? +el.value : el.value; pfRender(); } }, true);

/* ============================ clips remember knob turns ============================
   Each clip keeps its own track's knob values (clip.snap: the track's part of the scene snapshot, without the track number, so a clip
   moved to another track of the same engine keeps them). Turn a knob and it is written into that track's current clip (the one
   playing, or with the transport stopped the one in the selected scene row); when a clip starts, or you select another row while
   stopped, its values come back. The first turn on a track gives every clip of that track a copy of how things stood before it, so
   the other clips keep their sound. What a clip does not hold: the effects themselves (which effects, in what order: the track's),
   the buses and the shared reverb and delay (those stay with the scene, as before).
   SET > PERFORMANCE > TURNING A KNOB CHANGES: THIS CLIP (the default) or EVERY CLIP (on that track; a knob set to KEEP FOR THIS CLIP
   stays per clip). To send values to other clips afterwards: hold a knob still and let go, or hold a page tab (SRC, FILT, AMP, FX, GEN),
   for APPLY TO CLIPS, which lists the track's clips to tick off.
   A scene with A and B saved (a build) still takes knob turns into its A or B as before, and its sweep wins over the clips while it runs.
   How it sees a turn: the snapshot when a finger goes down against the one when it lifts. Not counted: the perform page (its pads,
   faders and crossfader are performance moves, saved with scenes their own way) and whatever a running build is sweeping. */
const scnMode = () => S.theme.scn === 'all' ? 'all' : 'scene';
const scnCur = () => PF.build ? PF.build.s : Math.max(0, Math.min(PF_SCENES - 1, S.scene || 0));
const scnKeep = () => { const p = S.perf || (S.perf = {}); return p.keep || (p.keep = {}); };
function scnWrite(keys, snap, everywhere) {
  const scs = pfScenes();
  if (everywhere) { keys.forEach(k => scs.forEach(sc => ['A', 'B'].forEach(side => { if (sc[side] && k in sc[side]) sc[side][k] = snap[k]; }))); return; }
  const sc = scs[scnCur()]; if (!sc.A) { sc.A = Object.assign({}, snap); return; }
  const side = sc.B && sc.x >= .5 ? 'B' : 'A'; keys.forEach(k => { sc[side][k] = snap[k]; });
}
function scnRecordScene(keys, snap) {
  if (!keys.length) return;
  if (scnMode() === 'scene') { scnWrite(keys, snap, false); return; }
  const keep = scnKeep(), mine = keys.filter(k => keep[k]), rest = keys.filter(k => !keep[k]);
  if (mine.length) scnWrite(mine, snap, false); if (rest.length) scnWrite(rest, snap, true);
}
const clipKeyRe = /^t(\d+)\|(.*)$/;
const clipCurOf = t => t.clips[curClipIdx(t)] || null;
function clipFreeze(i, ks, pre) {   // every clip of the track holds the values from before the turn, so only the current one changes
  const t = tracks[i], pf = 't' + i + '|';
  t.clips.forEach(c => {
    if (!c) return;
    if (!c.snap) { c.snap = {}; for (const k in pre) if (k.startsWith(pf)) c.snap[k.slice(pf.length)] = pre[k]; }
    ks.forEach(k => { if (!(k in c.snap) && pre[pf + k] !== undefined) c.snap[k] = pre[pf + k]; });
  });
}
function clipRecord(i, ks, snap, pre) { 
  const t = tracks[i]; if (!t) return; const cur = clipCurOf(t), pf = 't' + i + '|', all = scnMode() === 'all', keep = scnKeep();
  clipFreeze(i, ks, pre);
  ks.forEach(k => { const v = snap[pf + k]; if (v === undefined) return; t.clips.forEach(c => { if (c && (c === cur || (all && !keep[pf + k] && k in c.snap))) c.snap[k] = v; }); });
  clipSeen.set(t, cur);
}
function scnRecord(keys, snap, pre) {
  if (!keys.length) return;
  const sc = pfScenes()[scnCur()], build = !!(sc && sc.A && sc.B), byTrack = {}, rest = [];
  keys.forEach(k => { const m = clipKeyRe.exec(k); if (m && !build) (byTrack[m[1]] = byTrack[m[1]] || []).push(m[2]); else rest.push(k); });
  Object.keys(byTrack).forEach(i => clipRecord(+i, byTrack[i], snap, pre || snap));
  scnRecordScene(rest, snap);
}
// a clip that becomes current puts its values back (and a running build's sweep goes back on top)
const clipSeen = new Map();
function clipRecall() {
  let any = false, lpAny = false;
  tracks.forEach((t, i) => {
    const c = clipCurOf(t);
    if (clipSeen.get(t) === c) return;
    clipSeen.set(t, c);
    if (!c) return;
    if (c.snap) { for (const k in c.snap) pfSet('t' + i + '|' + k, c.snap[k]); any = true; }
    if (c.lpBars && t.smp) { t.smp.lpBars = c.lpBars; any = true; lpAny = true; }
    if (t.engine === 'looper' && t.smp && (c.warps || c.lpBars)) {
      t.smp.warps = c.warps ? c.warps.slice() : null;
      t.smp.warpId = t.smp.id;
      if (typeof smpBakeWarpSoon === 'function') smpBakeWarpSoon(t, 15);
      any = true; lpAny = true;
    }
  });
  if (!any) return;
  if (lpAny && typeof gbSyncLoopers === 'function') gbSyncLoopers();
  if (PF.build) pfTick();
  if (typeof kRefreshSoon === 'function') kRefreshSoon();
}
HAS.recall = true;
let scnBase = null, scnOwn = [];
document.addEventListener('pointerdown', e => {
  const t = e.target; scnBase = (t.closest && (t.closest('#perf, .perf, .xfr, canvas.xy, .pp, .mcrange, .mccurve') || S.view === 'perf')) ? null : pfSnap();
  scnOwn = tracks.slice();   // the tracks the snapshot is of: a project loaded (or a track added or deleted) before the turn is saved makes it void
}, true);
['pointerup', 'pointercancel'].forEach(type => addEventListener(type, () => {
  if (!scnBase) return; const a = scnBase, own = scnOwn; scnBase = null;
  setTimeout(() => {   // after the gesture's own handlers have run
    if (own.length !== tracks.length || own.some((t, i) => t !== tracks[i])) return;
    const b = pfSnap(), sc = PF.build ? pfScenes()[PF.build.s] : null;
    const moving = k => sc && sc.A && sc.B && sc.A[k] !== undefined && sc.B[k] !== undefined && sc.A[k] !== sc.B[k];   // a running build's own sweep is not a turn
    scnRecord(Object.keys(b).filter(k => (a[k] === undefined || Math.abs(a[k] - b[k]) > 1e-9) && !moving(k)), b, a);
  }, 0);
}, true));
// which saved values a knob drives: nudge it, see what moved, put it back
function scnKeysOf(r) {
  const v0 = kget(r), a = pfSnap(); kset(r, clamp01(v0 + (v0 < .5 ? .01 : -.01))); const b = pfSnap(); kset(r, v0);
  return Object.keys(b).filter(k => a[k] === undefined || Math.abs(a[k] - b[k]) > 1e-9);
}
// which page tab a clip value sits under (the mixer strip's volume, pan and EQ are MIX: there is no tab, but a knob can apply them)
function clipPageOf(k) {
  const [kind, name] = k.split('|');
  if (kind === 'v') return /:(Level|Pan|Volume)$/.test(name) ? 2 : 0;
  if (kind === 'f') return 1; if (kind === 'a' || kind === 'e') return 2; if (kind === 'g') return 5; if (kind === 'm' || kind === 'q') return -1;
  return kind[0] === 'x' ? 4 : -2;
}
function clipApplyKeys(i, page) { const pf = 't' + i + '|'; return Object.keys(pfSnap()).filter(k => k.startsWith(pf)).map(k => k.slice(pf.length)).filter(k => clipPageOf(k) === page); }
function clipApplyHtml(sd) {
  const t = tracks[sd.i]; if (!t) return ''; const cur = curClipIdx(t), off = sd.off || {};
  const rows = t.clips.map((c, r) => c && r !== cur ? r : -1).filter(r => r >= 0);
  let h = `<div class="lbl" style="margin-top:0">Apply ${sd.label} to clips</div><div class="hint" style="margin:0 0 6px">TRACK ${sd.i + 1}: ${t.clips[cur] ? 'THE VALUES IN SCENE ' + (cur + 1) + "'S CLIP, AS THEY ARE NOW" : 'THE VALUES AS THEY ARE NOW'}. UNTICK THE CLIPS TO LEAVE ALONE.</div>`;
  if (!rows.length) return h + '<div class="hint">THIS TRACK HAS NO OTHER CLIPS.</div>';
  h += '<div class="chips" style="flex-wrap:wrap;gap:4px">' + rows.map(r => `<button class="btn sm ${off[r] ? '' : 'on'}" data-act="scn_cx:${r}" style="flex:1 1 30%;--c:${t.color}">${off[r] ? 'SKIP' : 'APPLY'} · SCENE ${r + 1}</button>`).join('') + '</div>';
  const n = rows.filter(r => !off[r]).length;
  return h + `<button class="opt" data-act="scn_capply" ${n ? '' : 'disabled'} style="margin-top:8px"><b>APPLY TO ${n} CLIP${n === 1 ? '' : 'S'}</b><span>${sd.keys.length} value${sd.keys.length === 1 ? '' : 's'}; the other clips keep theirs</span></button>`;
}
function clipApplySheet(i, keys, label) { S.sheet = { kind: 'capply', i, keys, label, off: {} }; renderSheet(); }
document.addEventListener('pointerdown', e => {   // hold a page tab: apply that page's values to the track's other clips
  const b = e.target.closest && e.target.closest('#pstrip .pt[data-act^="page:"]'); if (!b) return;
  const page = +b.dataset.act.split(':')[1], i = S.track, x0 = e.clientX, y0 = e.clientY;
  const tm = holdTimer(b, () => { holdFired(); clipApplySheet(i, clipApplyKeys(i, page), PAGES[page] + ' page'); }, 550);
  const stop = ev => { if (ev.type === 'pointermove' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return; clearTimeout(tm); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); removeEventListener('pointermove', stop); };
  addEventListener('pointerup', stop); addEventListener('pointercancel', stop); addEventListener('pointermove', stop);
}, true);
function scnMenuHtml(sd) {
  const r = kreg[sd.id]; if (!r) return '';
  const keys = scnKeysOf(r), all = scnMode() === 'all', kept = keys.length && keys.every(k => scnKeep()[k]), name = String(r.key || r.label).toUpperCase();
  if (!keys.length) return `<div class="lbl" style="margin-top:0">${name}</div><div class="hint" style="margin:0">THIS KNOB IS NOT SAVED WITH CLIPS OR SCENES.</div>`;
  const trk = keys.every(k => clipKeyRe.test(k)) && new Set(keys.map(k => clipKeyRe.exec(k)[1])).size === 1;
  if (trk) return `<div class="lbl" style="margin-top:0">${name}</div><button class="opt" data-act="scn_kapply:${sd.id}"><b>APPLY TO CLIPS</b><span>Choose which of this track's clips take its value as it is now</span></button>`
    + (all ? `<button class="opt" data-act="scn_keep:${sd.id}"><b>${kept ? 'CHANGE IN EVERY CLIP' : 'KEEP FOR THIS CLIP'}</b><span>${kept ? 'Turning it will change it in every clip again, like the other knobs' : 'Each clip keeps its own value of this knob; the others still change everywhere'}</span></button>` : '');
  return `<div class="lbl" style="margin-top:0">${name}</div>` + (all
    ? `<button class="opt" data-act="scn_keep:${sd.id}"><b>${kept ? 'CHANGE IN EVERY SCENE' : 'KEEP FOR THIS SCENE'}</b><span>${kept ? 'Turning it will change it everywhere again, like the other knobs' : 'Each scene keeps its own value of this knob; the others still change everywhere'}</span></button>`
    : `<button class="opt" data-act="scn_all:${sd.id}"><b>APPLY TO ALL SCENES</b><span>Every scene takes this knob's value as it is now (A and B)</span></button>`);
}
function scnAct(act, x) {
  if (act === 'scn_cx') { const sd = S.sheet; if (sd && sd.kind === 'capply') { sd.off[x] = !sd.off[x]; renderSheet(); } return; }
  if (act === 'scn_capply') {
    const sd = S.sheet, t = sd && tracks[sd.i]; if (!t) return; const snap = pfSnap(), pf = 't' + sd.i + '|', cur = curClipIdx(t);
    clipFreeze(sd.i, sd.keys, snap);
    t.clips.forEach((c, r) => { if (!c || r === cur || sd.off[r]) return; sd.keys.forEach(k => { if (snap[pf + k] !== undefined) c.snap[k] = snap[pf + k]; }); });
    if (t.clips[cur]) sd.keys.forEach(k => { if (snap[pf + k] !== undefined) t.clips[cur].snap[k] = snap[pf + k]; });
    if (typeof histPush === 'function') histPush(); hapFeel('pick'); S.sheet = null; renderSheet(); return;
  }
  const r = kreg[x]; if (!r) { S.sheet = null; renderSheet(); return; }
  const keys = scnKeysOf(r), snap = pfSnap();
  if (act === 'scn_kapply') { const i = +clipKeyRe.exec(keys[0])[1]; clipApplySheet(i, keys.map(k => clipKeyRe.exec(k)[2]), String(r.key || r.label)); return; }
  if (act === 'scn_all') scnWrite(keys, snap, true);
  else if (act === 'scn_keep') { const keep = scnKeep(), on = !keys.every(k => keep[k]); keys.forEach(k => { if (on) keep[k] = true; else delete keep[k]; }); if (on) scnWrite(keys, snap, false); }
  if (typeof histPush === 'function') histPush(); hapFeel('pick'); S.sheet = null; renderSheet();
}

/* ============================ perform page: four bus pads with macros, and smart routing ============================
   Four XYZ pads, one per bus by default: A DRUMS, B BASS, C CHORDS, D MELODIC. Each axis (X, Y, Z) is a macro: a name and a list of targets.
   A target is a knob (by the keys scenes use, see pfSnap, or a pad id 'p:...'), a range (a at 0, b at 1), an invert switch and a curve.
   Tap a pad's name for the macro builder: pick the axis, add targets (LEARN by turning knobs, or from the list), set ranges, invert, curve.
   Pads keep their values in pad.v; the pad machinery (spring, hold, Z ramp, multi-touch) reaches them as targets 'ax:pad.axis'.
   The effects the default macros need are added to the end of each bus's chain (marked mk). One with a Mix knob is off while its Mix is 0,
   so it costs nothing until a pad opens it; Repeat stays on (it has to hear the music to catch a slice).
   Smart routing: a new track goes to the bus that fits it (drums A, bass B, chords C, the rest D), and moves again if its notes change what
   it is, until you route it by hand. */
const MC_ROLES = BUS_ROLE;
const MC_CURVES = { lin: ['LINEAR', x => x], exp: ['EXP', x => x * x, 'SLOW START'], log: ['LOG', x => Math.sqrt(x), 'FAST START'], s: ['S', x => x * x * (3 - 2 * x), 'EASE IN AND OUT'], vee: ['V', x => Math.abs(2 * x - 1), 'MOST AT BOTH ENDS'], gate: ['GATE', x => x > .05 ? 1 : 0, 'ON AS SOON AS IT MOVES'] };
const MC = { learn: null };
const mcLay = () => S.theme.pfl !== 'pads';

/* ---- reading and writing a target ---- */
function mcPut(k, v) {
  if (k.startsWith('p:')) { const p = mcTargetOld(k.slice(2)); if (p) p.set(v); return; }
  const [who, kind] = k.split('|'), n = +who.slice(1);
  if (kind === 'md') { tracks.forEach(t => { if ((t.mix.out || 0) === n + 1) t.mix.mdepth = v * 2; }); return; }   // MOD DEPTH of every track on the bus: 0 to 200%
  if (kind === 'sh') { const [ty, pn] = k.split('|')[2].split('.'), box = busSh(n); (box[ty] || (box[ty] = {}))[pn] = v; return; }   // the bus's own reverb or delay (what its sends feed)
  pfSet(k, v);
}
const mcAt = (x, v) => { const f = (MC_CURVES[x.curve] || MC_CURVES.lin)[1](x.inv ? 1 - v : v); return x.a + (x.b - x.a) * f; };
function mcApply(i, ax) {   // move every target of one pad axis to where the axis is
  const p = S.perf.pads[i], m = p && p.m && p.m[ax]; if (!m) return;
  const v = p.v[ax] ?? 0; m.t.forEach(x => mcPut(x.k, mcAt(x, v)));
  mcBypass();
}
function mcBypass() {
  const drum = tracks.findIndex(t => ENGINES[t.engine].drum || t.engine === 'breaks');
  S.buses.forEach(b => b.chain.forEach(e => {
    if (e.type === 'duck' && (e.mk === true || e.mk === 'mix')) { e.v.Source = Math.max(0, drum) / 7; e.on = drum >= 0 && (e.v.Depth || 0) > .001; return; }   // listens to the first drum/breaks track
    if (e.mk !== true) return;
    const hasMix = FXTYPES[e.type].p.some(q => q[0] === 'Mix'); e.on = !hasMix || (e.v.Mix ?? 0) > .001;
  }));
}

/* ---- the default bus mix chains + pads (one chain per bus; PERF drives the bus's real FX) ---- */
function mcDefaults(i) {   // bus i gets its role's mix FX, and pad i directly controls them
  const b = S.buses[i], tag = `b${i}|`;
  b.chain = b.chain.filter(e => !e.mk && !e.pfSlot);
  const fx = (type, v, opt) => {
    const prev = b.chain.find(e => e.type === type);   // reuse existing unit of this type; never stack duplicates
    if (prev) { Object.keys(v || {}).forEach(k => { if (prev.v[k] === undefined) prev.v[k] = v[k]; }); return `${tag}x${prev.id}|`; }
    if (b.chain.length >= 6) return null;
    const e = Object.assign({ id: b.fxid++, type, on: false, mk: true, v: Object.assign({}, v) }, opt || {});
    b.chain.push(e); return `${tag}x${e.id}|`;
  };
  const T = (pre, p, a, z, curve) => pre ? [{ k: pre + p, a, b: z, curve: curve || 'lin' }] : [];
  let dj, Y, Z;
  if (i === 0) {
    // Bus A DRUMS: Punch comp glue (ON), light OTT (ON), DJ filter, Stutter repeat, Drive smash
    const cp = fx('comp', { Amount: .35, Speed: .45, Mix: 1, Out: .5, Type: 0 }, { mk: 'mix', on: true });
    fx('ott', { Depth: .18, Low: 1, Mid: 1, High: 1, Time: .5, In: .5, Out: .5 }, { mk: 'mix', on: true });
    dj = fx('dj', { Sweep: .5, Reso: .15, Mix: 1 }, { mk: 'mix', on: true });
    const rp = fx('repeat', { Grid: .3, Repeat: 0, Decay: .2, Mix: 0 }, { mk: 'keep', on: true });
    const dr = fx('drive', { Amt: .3, Tone: .5, Mix: 0 });
    Y = { name: 'STUTTER', t: [...T(rp, 'Repeat', 0, 1, 'gate'), ...T(rp, 'Grid', .3, 1), ...T(rp, 'Mix', 0, 1, 'log'), ...T(rp, 'Decay', .1, .45)] };
    Z = { name: 'SMASH', t: [...T(dr, 'Mix', 0, 1, 'log'), ...T(dr, 'Amt', .3, .8), ...T(cp, 'Amount', .35, .8), { k: `${tag}vol|`, a: b.vol, b: b.vol * .78, curve: 'lin' }] };
  } else if (i === 1) {
    // Bus B BASS: OTT punch (ON), warm Drive (ON), sidechain Duck (ON when drums exist), DJ filter
    fx('ott', { Depth: .25, Low: 1, Mid: 1, High: 1, Time: .5, In: .5, Out: .5 }, { mk: 'mix', on: true });
    const dr = fx('drive', { Amt: .25, Tone: .45, Mix: .25 }, { mk: 'mix', on: true });
    const dk = fx('duck', { Source: 0, Pad: 0, Depth: .35, Release: .4, Sens: .6 }, { mk: 'mix', on: true });
    dj = fx('dj', { Sweep: .5, Reso: .15, Mix: 1 }, { mk: 'mix', on: true });
    Y = { name: 'DRIVE', t: [...T(dr, 'Mix', .25, 1, 'log'), ...T(dr, 'Amt', .25, .78), ...T(dr, 'Tone', .45, .65), { k: `${tag}vol|`, a: b.vol, b: b.vol * .82, curve: 'lin' }] };
    Z = { name: 'DUCK', t: T(dk, 'Depth', .35, .9) };
  } else if (i === 2) {
    // Bus C CHORDS: Low-cut EQ (ON), sidechain Duck (ON when drums exist), Reverb (ON), Width chorus, DJ filter
    const eq = fx('eq', { Low: .5, Mid: .5, High: .5, 'Mid Hz': .5, 'Low cut': .18 }, { mk: 'mix', on: true });
    fx('duck', { Source: 0, Pad: 0, Depth: .3, Release: .4, Sens: .6 }, { mk: 'mix', on: true });
    const rv = fx('reverb', { Mix: .22 }, { mk: 'mix', on: true }), ch = fx('chorus', { Rate: .3, Depth: .3, Mix: 0 }), sz = mcGetAny(`${tag}sh|reverb.Size`);
    dj = fx('dj', { Sweep: .5, Reso: .15, Mix: 1 }, { mk: 'mix', on: true });
    Y = { name: 'WASH', t: [...T(eq, 'Low cut', .18, .75), ...T(rv, 'Mix', .22, .6), { k: `${tag}sh|reverb.Size`, a: sz, b: Math.max(sz, .92), curve: 'lin' }] };
    Z = { name: 'WIDTH', t: [...T(ch, 'Mix', 0, .6), ...T(ch, 'Depth', .3, .8)] };
  } else {
    // Bus D MELODIC: Low-cut EQ (ON), light Delay (ON), light Reverb (ON), DJ filter
    fx('eq', { Low: .5, Mid: .5, High: .5, 'Mid Hz': .5, 'Low cut': .16 }, { mk: 'mix', on: true });
    const dl = fx('delay', { Mix: .15 }, { mk: 'mix', on: true });
    fx('reverb', { Mix: .18 }, { mk: 'mix', on: true });
    dj = fx('dj', { Sweep: .5, Reso: .15, Mix: 1 }, { mk: 'mix', on: true });
    const fb = mcGetAny(`${tag}sh|delay.Fdbk`), tn = mcGetAny(`${tag}sh|delay.Tone`);
    Y = { name: 'ECHO', t: [...T(dl, 'Mix', .15, .6, 'log'), { k: `${tag}sh|delay.Fdbk`, a: fb, b: Math.max(fb, .78), curve: 'lin' }, { k: `${tag}sh|delay.Tone`, a: tn, b: Math.min(tn, .35), curve: 'lin' }] };
    Z = { name: 'MOD DEPTH', t: [{ k: `${tag}md|`, a: .5, b: 1, curve: 'lin' }] };
  }
  const X = { name: 'FILTER', t: [...T(dj, 'Sweep', 0, 1), ...T(dj, 'Reso', .15, .45, 'vee')] };   // every pad: left low pass, middle open, right high pass; resonance rises towards either edge
  const p = S.perf.pads[i];
  Object.assign(p, { name: `${b.name} ${MC_ROLES[i]}`, bus: i, m: { x: X, y: Y, z: Z }, v: { x: .5, y: 0, z: 0 }, x: `ax:${i}.x`, y: `ax:${i}.y`, z: `ax:${i}.z`, px: .5, py: 0 });
  ['x', 'y', 'z'].forEach(a => mcApply(i, a));
}
function mcInit() {   // every project gets the four bus pads once (v109 and before could keep older custom pads)
  const pads = perfPads();
  if (typeof pfBusDedupe === 'function') pfBusDedupe(S.buses);
  if (!S.perf.v3) { S.perf.v3 = 1; S.perf.v4 = 1; S.perf.v2 = 1; if (!pads.every(p => p.bus !== undefined)) pads.forEach((p, i) => mcDefaults(i)); }
  if (!S.perf.v4) { S.perf.v4 = 1; [2, 3].forEach(i => { const p = pads[i]; if (p && p.m && p.m.y.name === ['', '', 'WASH', 'ECHO'][i] && S.buses[i].chain.some(e => e.mk && e.ins)) mcDefaults(i); }); }   // v110's WASH and ECHO used insert copies: rebuilt as sends into the bus's own reverb and delay
  if (S.perf.v2) return pads;
  const names = (tracks[0] ? paramList(tracks[0]) : []).map(p => p.k).filter(k => !/^BUS /.test(k));
  const dflt = pads.every((p, i) => p.x === (names[i * 2] ? 't0:' + names[i * 2] : '-') && p.y === (names[i * 2 + 1] ? 't0:' + names[i * 2 + 1] : '-') && p.z === '-');
  S.perf.v2 = 1;
  if (dflt) pads.forEach((p, i) => mcDefaults(i));
  else pads.forEach((p, i) => {
    const one = id => { const t = id && id !== '-' ? mcTargetOld(id) : null; return { name: t ? t.label : '-', t: t ? [{ k: 'p:' + id, a: 0, b: 1, curve: 'lin' }] : [] }; };
    const v = { x: p.px ?? .5, y: p.py ?? .5, z: 0 };
    Object.assign(p, { name: `PAD ${i + 1}`, m: { x: one(p.x), y: one(p.y), z: one(p.z) }, v, x: `ax:${i}.x`, y: `ax:${i}.y`, z: `ax:${i}.z` });
  });
  return pads;
}

/* ---- the pads reach their axes as targets ---- */
function mcTarget(id) {
  const r = /^ax:(\d)\.([xyz])$/.exec(id);
  const i = +r[1], ax = r[2], p = S.perf && S.perf.pads[i], m = p && p.m && p.m[ax];
  if (!m || !m.t.length) return null;
  return { label: `${ax.toUpperCase()} ${m.name}`, get: () => p.v[ax] ?? 0, set: v => { p.v[ax] = clamp01(v); mcApply(i, ax); }, def: ax === 'x' ? .5 : 0 };
}
function mcOptions(g) {   // the B layout's dropdowns can pick any pad's macro too
  const list = [];
  (S.perf && S.perf.pads || []).forEach((p, i) => p.m && ['x', 'y', 'z'].forEach(a => { if (p.m[a].t.length) list.push([`ax:${i}.${a}`, `${p.name} ${a.toUpperCase()} ${p.m[a].name}`]); }));
  return list.length ? [['PAD MACROS', list], ...g] : g;
}

/* ---- the perform page: layout-aware XY pads + KO-II Punch-In FX ---- */
function mcPads() {
  const lay = (S.perf && S.perf.layout) || '2x6', canSwap = lay === '2x6' || lay === '1x8';
  document.querySelectorAll('#perf .pcell').forEach(cell => {
    const h = cell.querySelector('.pfh'), pad = cell.querySelector('.pp'); if (!h || !pad) return;
    const i = +pad.dataset.pp, slot = +(cell.dataset.xyslot ?? 0), p = S.perf.pads[i]; if (!p || !p.m) return;
    const c = BUS_COL[p.bus ?? i] || 'var(--ink)';
    cell.style.setProperty('--c', c);
    h.classList.add('mch');
    const swapBtn = canSwap ? `<button class="btn sm pf-xyswap" data-act="pf_xyswap:${slot}" aria-label="Switch bus in XY slot ${slot + 1}" title="Switch bus">⇄</button>` : '';
    const isLatch = p.mode === 'hold';
    h.innerHTML = `<button class="mcpad" data-act="mc_pad:${i}" aria-label="Pad ${i + 1}: edit its macros"><b>${p.name}</b><span>&rsaquo;</span></button>${swapBtn}<button class="btn sm ${isLatch ? 'on' : ''}" data-act="pfmode:${i}" aria-label="Latch ${p.name}">LATCH</button>`;
    pad.classList.add('mcp');
    pad.insertAdjacentHTML('afterbegin', '<i class="mcxh"></i><i class="mcyh"></i><i class="mcg"></i><i class="mcz"></i>');
    pad.insertAdjacentHTML('beforeend', ['x', 'y', 'z'].map(a => `<span class="mcl ${a}" data-mcl="${a}"></span>`).join(''));
    mcLabels(i);
  });
}
HAS.macro = true;
/* ---- RESET & DROP: per-bus LATCH lives on each XY pad header, and Punch-In LATCH lives on the Punch-In bar.
   RESET: every XY pad and Punch-In back to rest now.
   DROP: hold the tension, then on the next bar every pad & Punch-In slams back to rest and the next scene launches with it. */
function mcRestPad(i) {
  const p = S.perf.pads[i]; if (!p || !p.m) return;
  delete PERF[i]; p.v = { x: .5, y: 0, z: 0 }; p.px = .5; p.py = 0;
  ['x', 'y', 'z'].forEach(a => mcApply(i, a));
}
function mcResetAll() {
  if (typeof pfPunchResetAll === 'function') pfPunchResetAll();
  S.perf.pads.forEach((p, i) => mcRestPad(i)); perfLive();
  if (S.view === 'perf') S.perf.pads.forEach((p, i) => perfPaint(i, .5, 0));
}
const mcNextScene = () => { const nx = (S.scene || 0) + 1; return nx < PF_SCENES && tracks.some(t => t.clips[nx]) ? nx : -1; };
function mcCtlHtml() {
  const nx = mcNextScene();
  return `<div class="mcctl" id="mcctl"><button class="btn" data-act="mc_rst">RESET ALL</button><button class="btn mcdrop ${MC.drop ? 'armed' : ''}" data-act="mc_dropgo">${MC.drop ? 'DROPPING ON THE BAR' : nx >= 0 ? `DROP &rarr; SCENE ${nx + 1}` : 'DROP'}</button></div>`;
}
function mcDropFire() {   // on the bar line, before the queued clips start
  MC.drop = false; mcResetAll();
  const el = document.getElementById('mcctl'); if (el) el.outerHTML = mcCtlHtml();
}
function mcDropArm() {
  if (MC.drop) {   // tap again: never mind
    MC.drop = false; tracks.forEach(t => { if (t.queue === MC.dropTo) t.queue = undefined; });
  } else {
    const nx = mcNextScene();
    if (nx >= 0) { tracks.forEach(t => { if (t.clips[nx]) t.queue = nx; }); S.scene = nx; pfLaunch(nx); MC.dropTo = nx; }
    if (!S.playing) { MC.drop = false; mcResetAll(); renderAll(); return; }   // stopped: it happens now
    MC.drop = true;
  }
  const el = document.getElementById('mcctl'); if (el) el.outerHTML = mcCtlHtml();
}

/* PF_PUNCH_START */
const PF_LAYOUTS = [
  { id: '2x6', lbl: '2×6', xy: 2, p: 6 },
  { id: '4xy', lbl: '4 XY', xy: 4, p: 0 },
  { id: '1x8', lbl: '1×8', xy: 1, p: 8 },
  { id: '12p', lbl: '12P', xy: 0, p: 12 },
];
const PF_PUNCH_FX = {
  stut4:    { id: 'stut4',    lbl: 'STUT 1/4',  cat: 'TIME',  col: '#e06b50', pfxMode: 1 },
  stut8:    { id: 'stut8',    lbl: 'STUT 1/8',  cat: 'TIME',  col: '#e06b50', pfxMode: 2 },
  stut16:   { id: 'stut16',   lbl: 'STUT 1/16', cat: 'TIME',  col: '#e06b50', pfxMode: 3 },
  ring:     { id: 'ring',     lbl: 'RING REP',  cat: 'TIME',  col: '#e08a50', pfxMode: 4 },
  riser:    { id: 'riser',    lbl: 'RISER REP', cat: 'TIME',  col: '#e08a50', pfxMode: 5 },
  tapestop: { id: 'tapestop', lbl: 'TAPE STOP', cat: 'KO-II', col: '#d9674f', pfxMode: 6 },
  reverse:  { id: 'reverse',  lbl: 'REVERSE',   cat: 'KO-II', col: '#c87ae0', pfxMode: 7 },
  gate:     { id: 'gate',     lbl: 'CHOP GATE', cat: 'KO-II', col: '#e0b050', pfxMode: 8 },
  hplift:   { id: 'hplift',   lbl: 'HP LIFT',   cat: 'FILT',  col: '#70c890', fxType: 'dj',     params: { Sweep: .80, Reso: .36, Mix: 1 } },
  lpdive:   { id: 'lpdive',   lbl: 'LP DIVE',   cat: 'FILT',  col: '#70c890', fxType: 'dj',     params: { Sweep: .20, Reso: .34, Mix: 1 } },
  lowkill:  { id: 'lowkill',  lbl: 'LOW KILL',  cat: 'FILT',  col: '#70c890', fxType: 'eq',     params: { Low: 0, 'Low cut': .58 }, altType: 'dj', altParams: { Sweep: .66, Reso: .12, Mix: 1 } },
  wash:     { id: 'wash',     lbl: 'WASH',      cat: 'SPACE', col: '#70a8e0', fxType: 'reverb', params: { Mix: .72, Size: .92, Damp: .28 }, sh: { Size: .92, Damp: .28 } },
  dub:      { id: 'dub',      lbl: 'DUB ECHO',  cat: 'SPACE', col: '#70a8e0', fxType: 'delay',  params: { Mix: .68, Fdbk: .84, Tone: .32, Sync: 1, Time: .38 }, sh: { Fdbk: .84, Tone: .32, Sync: 1, Time: .38 } },
  freeze:   { id: 'freeze',   lbl: 'FREEZE',    cat: 'SPACE', col: '#9a88e0', fxType: 'beads',  params: { Size: .75, Density: .85, Texture: .5, Mix: .88, Fdbk: .78, Reverb: .45 } },
  crush:    { id: 'crush',    lbl: 'CRUSH',     cat: 'GRIT',  col: '#e0b050', fxType: 'crush',  params: { Bits: .32, Rate: .28, Mix: .9 } },
  smash:    { id: 'smash',    lbl: 'SMASH',     cat: 'GRIT',  col: '#e0b050', fxType: 'drive',  params: { Amt: .82, Tone: .58, Mix: .92 } },
  mute:     { id: 'mute',     lbl: 'MUTE DROP', cat: 'DROP',  col: '#d9674f', fxType: 'vol',    params: {} },
};
const PF_PUNCH_DEF = [
  { fx: 'stut8',    tgt: 'all' },
  { fx: 'stut16',   tgt: 'all' },
  { fx: 'ring',     tgt: 'all' },
  { fx: 'tapestop', tgt: 'all' },
  { fx: 'hplift',   tgt: 'all' },
  { fx: 'dub',      tgt: 'all' },
  { fx: 'reverse',  tgt: 'all' },
  { fx: 'gate',     tgt: 'all' },
  { fx: 'stut4',    tgt: 'all' },
  { fx: 'riser',    tgt: 'all' },
  { fx: 'wash',     tgt: 'all' },
  { fx: 'mute',     tgt: 'all' },
];
const PF_PUNCH_LIVE = new Set();
const PF_PUNCH_SNAP = {};
const PF_UI = { edit: false, lastPfx: 0 };

function pfBusDedupe(buses) {   // ensure no bus stacks duplicate FX types (e.g. double OTT on Bus A) or retains stale pfSlot entries
  (buses || []).forEach(b => {
    if (!b || !Array.isArray(b.chain)) return;
    const clean = b.chain.filter(e => e && !e.pfSlot);
    const byType = new Map();
    clean.forEach(e => {
      const prev = byType.get(e.type);
      if (!prev) { byType.set(e.type, e); return; }
      if (prev.mk && !e.mk) byType.set(e.type, e);   // prefer user-customized unit over duplicate default
    });
    const keep = new Set(byType.values());
    b.chain = clean.filter(e => keep.has(e));
  });
}

function pfPunchInit() {
  perfPads();
  pfBusDedupe(S.buses);
  if (!PF_LAYOUTS.some(l => l.id === S.perf.layout)) S.perf.layout = '2x6';
  if (!Array.isArray(S.perf.xySlots) || S.perf.xySlots.length < 2) S.perf.xySlots = [0, 3];
  else S.perf.xySlots = S.perf.xySlots.slice(0, 2).map((n, idx) => (Number.isInteger(n) && n >= 0 && n < 4 ? n : [0, 3][idx]));
  if (typeof S.perf.punchLatch !== 'boolean') S.perf.punchLatch = false;
  if (S.perf.punchBus !== 'all' && !(Number.isInteger(S.perf.punchBus) && S.perf.punchBus >= 0 && S.perf.punchBus < 4)) S.perf.punchBus = 'all';
  if (!Array.isArray(S.perf.punch) || S.perf.punch.length < 12 || (S.perf.punchVer || 0) < 2) {
    S.perf.punchVer = 2;
    S.perf.punch = PF_PUNCH_DEF.map(d => Object.assign({}, d));
  }
}

function pfXyIndices(lay) {
  const l = lay || (S.perf && S.perf.layout) || '2x6';
  const slots = (S.perf && S.perf.xySlots) || [0, 3];
  if (l === '4xy') return [0, 1, 2, 3];
  if (l === '2x6') return [slots[0] ?? 0, slots[1] ?? 3];
  if (l === '1x8') return [slots[0] ?? 0];
  return [];
}

function pfPunchSnapBus(bi) {
  if (PF_PUNCH_SNAP[bi]) return PF_PUNCH_SNAP[bi];
  const b = S.buses[bi]; if (!b) return null;
  const sh = typeof busSh === 'function' ? busSh(bi) : b.shfx;
  return (PF_PUNCH_SNAP[bi] = {
    vol: undefined,
    shfx: sh ? JSON.parse(JSON.stringify(sh)) : null,
    chain: b.chain.map(e => ({ id: e.id, on: e.on, v: Object.assign({}, e.v) })),
  });
}

function pfPunchRestoreAllSnaps() {
  Object.keys(PF_PUNCH_SNAP).forEach(k => {
    const bi = +k, b = S.buses[bi], snap = PF_PUNCH_SNAP[bi]; if (!b || !snap) return;
    if (snap.vol !== undefined) b.vol = snap.vol;
    b.chain = b.chain.filter(e => !e.pfSlot);
    snap.chain.forEach(sc => {
      const e = b.chain.find(q => q.id === sc.id);
      if (e) { e.on = sc.on; e.v = Object.assign({}, sc.v); }
    });
    if (snap.shfx) {
      const sh = typeof busSh === 'function' ? busSh(bi) : b.shfx;
      if (sh) {
        sh.reverb = Object.assign({}, snap.shfx.reverb || {});
        sh.delay = Object.assign({}, snap.shfx.delay || {});
      }
    }
  });
}

function pfPunchApplyToBus(bi, def) {
  const b = S.buses[bi]; if (!b || !def || def.pfxMode) return;
  const snap = pfPunchSnapBus(bi);
  if (def.fxType === 'vol') { if (snap && snap.vol === undefined) snap.vol = b.vol; b.vol = 0; return; }
  let e = b.chain.find(q => q.type === def.fxType);
  let params = def.params;
  if (!e && def.altType) {
    const alt = b.chain.find(q => q.type === def.altType);
    if (alt) { e = alt; params = def.altParams || def.params; }
  }
  if (e) {
    e.on = true;
    Object.assign(e.v, params);
    if (def.sh && typeof FX_SENDABLE !== 'undefined' && FX_SENDABLE[e.type] && !e.ins) {
      const sh = typeof busSh === 'function' ? busSh(bi) : b.shfx;
      if (sh) sh[e.type] = Object.assign({}, sh[e.type] || {}, def.sh);
    }
    return;
  }
  if (b.chain.length < 6) {
    b.chain.push({ id: b.fxid++, type: def.fxType, on: true, pfSlot: true, ins: true, v: Object.assign({}, def.params) });
  }
}

function pfPunchSync() {
  pfPunchRestoreAllSnaps();
  let pfxMode = 0;
  if (PF_PUNCH_LIVE.size === 0) {
    Object.keys(PF_PUNCH_SNAP).forEach(k => delete PF_PUNCH_SNAP[k]);
    if (typeof mcBypass === 'function') mcBypass();
  } else {
    const list = (S.perf && S.perf.punch) || PF_PUNCH_DEF;
    const deckBus = S.perf && S.perf.punchBus !== undefined ? S.perf.punchBus : 'all';
    PF_PUNCH_LIVE.forEach(idx => {
      const slot = list[idx]; if (!slot) return;
      const def = PF_PUNCH_FX[slot.fx]; if (!def) return;
      if (def.pfxMode) { pfxMode = def.pfxMode; return; }   // AudioWorklet master KO-II / beat-repeat engine (zero bus FX slots!)
      const effTgt = slot.tgt === 'all' ? deckBus : slot.tgt;
      const targets = effTgt === 'all' ? [0, 1, 2, 3] : [effTgt];
      targets.forEach(bi => pfPunchApplyToBus(bi, def));
    });
  }
  if (pfxMode !== PF_UI.lastPfx || pfxMode > 0) {
    PF_UI.lastPfx = pfxMode;
    if (typeof gbSend === 'function') gbSend({ k: 'pfx', m: pfxMode, bpm: S.bpm || 122 });
  }
  if (typeof gbSync === 'function') gbSync();
  if (typeof document !== 'undefined') {
    document.querySelectorAll('#pfpunch .pfp').forEach(el => {
      el.classList.toggle('on', PF_PUNCH_LIVE.has(+el.dataset.pfp));
    });
  }
}

function pfPunchSet(idx, on) {
  const has = PF_PUNCH_LIVE.has(idx);
  if (on && !has) PF_PUNCH_LIVE.add(idx);
  else if (!on && has) PF_PUNCH_LIVE.delete(idx);
  else return;
  pfPunchSync();
}

function pfPunchResetAll() {
  if (!PF_PUNCH_LIVE.size && !Object.keys(PF_PUNCH_SNAP).length && !PF_UI.lastPfx) return;
  PF_PUNCH_LIVE.clear();
  pfPunchSync();
}
/* PF_PUNCH_END */

function pfLayoutBarHtml() {
  const lay = (S.perf && S.perf.layout) || '2x6';
  return `<div class="pflbar"><div class="seg-rail">${PF_LAYOUTS.map(l => `<button class="btn sm ${lay === l.id ? 'on' : ''}" data-act="pf_lay:${l.id}">${l.lbl}</button>`).join('')}</div><button class="btn sm pfed ${PF_UI.edit ? 'on' : ''}" data-act="pf_edit">${PF_UI.edit ? 'DONE' : 'EDIT'}</button></div>`;
}

function pfTgtLabel(tgt, def) {
  if (def && def.pfxMode) return 'MST';
  const eff = tgt === 'all' ? (S.perf && S.perf.punchBus !== undefined ? S.perf.punchBus : 'all') : tgt;
  if (eff === 'all') return 'ALL';
  const b = S.buses[eff];
  return b ? `${b.name} ${BUS_ROLE[eff]}` : 'ALL';
}

function pfPunchGridHtml() {
  const lay = (S.perf && S.perf.layout) || '2x6';
  const spec = PF_LAYOUTS.find(l => l.id === lay) || PF_LAYOUTS[0];
  if (!spec.p) return '';
  const cls = spec.p === 8 ? ' g8' : spec.p === 12 ? ' g12' : '';
  const list = (S.perf && S.perf.punch) || PF_PUNCH_DEF;
  const ed = PF_UI.edit ? ' editing' : '';
  const pBus = S.perf && S.perf.punchBus !== undefined ? S.perf.punchBus : 'all';
  const pLatch = !!(S.perf && S.perf.punchLatch);
  const buses = [['all', 'ALL', 'var(--ink)'], [0, 'A', BUS_COL[0]], [1, 'B', BUS_COL[1]], [2, 'C', BUS_COL[2]], [3, 'D', BUS_COL[3]]];
  const bar = `<div class="pfpbar"><div class="seg-rail">${buses.map(([v, l, c]) => `<button class="btn sm ${String(pBus) === String(v) ? 'on' : ''}" style="--bc:${c}" data-act="pf_pbus:${v}">${l}</button>`).join('')}</div><button class="btn sm pfpl ${pLatch ? 'on' : ''}" data-act="pf_platch">PUNCH LATCH</button></div>`;
  return bar + `<div class="pfpunch${cls}" id="pfpunch">${list.slice(0, spec.p).map((slot, i) => {
    const def = PF_PUNCH_FX[slot.fx] || PF_PUNCH_FX.stut8;
    const on = PF_PUNCH_LIVE.has(i) ? ' on' : '';
    const effTgt = def.pfxMode ? 'all' : (slot.tgt === 'all' ? pBus : slot.tgt);
    const tc = effTgt === 'all' ? def.col : (BUS_COL[effTgt] || def.col);
    return `<button class="pfp${on}${ed}" data-pfp="${i}" style="--pc:${tc}" aria-label="${def.lbl} (${pfTgtLabel(slot.tgt, def)})"><span class="pfp-top"><span class="pfp-cat">${def.cat}</span><span class="pfp-tgt">${pfTgtLabel(slot.tgt, def)}</span></span><span class="pfp-lbl">${def.lbl}</span></button>`;
  }).join('')}</div>`;
}

function pfPunchSheetHtml(sd) {
  pfPunchInit();
  const idx = sd.i ?? 0, slot = S.perf.punch[idx] || PF_PUNCH_DEF[idx];
  const curDef = PF_PUNCH_FX[slot.fx] || PF_PUNCH_FX.stut8;
  const tgts = [['all', 'DECK'], [0, 'A DRUMS'], [1, 'B BASS'], [2, 'C CHORDS'], [3, 'D MELODIC']];
  const cats = ['TIME', 'KO-II', 'FILT', 'SPACE', 'GRIT', 'DROP'];
  const catNames = { TIME: 'BEAT REPEAT & STUTTER', 'KO-II': 'KO-II TAPE & GATE', FILT: 'FILTER & EQ', SPACE: 'SPACE & THROW', GRIT: 'GRIT & DRIVE', DROP: 'DROP' };
  const fxList = Object.values(PF_PUNCH_FX);
  const tgtBlock = curDef.pfxMode
    ? `<div class="set-foot" style="margin:0 0 10px"><span>ROUTING</span><b>MASTER AUDIOWORKLET (ZERO BUS SLOTS)</b></div>`
    : `<div class="lbl" style="margin-top:0">TARGET BUS (DECK = FOLLOWS PUNCH BAR)</div><div class="seg-rail" style="margin-bottom:10px">${tgts.map(([v, l]) => `<button class="btn sm ${String(slot.tgt) === String(v) ? 'on' : ''}" data-act="pf_ptgt:${idx}:${v}">${l}</button>`).join('')}</div>`;
  return tgtBlock +
    cats.map(cat => {
      const items = fxList.filter(f => f.cat === cat);
      return `<div class="lbl">${catNames[cat]}</div><div class="gdraw-grid">${items.map(f => `<button class="btn sm ${slot.fx === f.id ? 'on' : ''}" style="--gc:${f.col};border-left:3px solid ${f.col} !important" data-act="pf_pset:${idx}:${f.id}"><span class="gt-lbl"><b>${f.lbl}</b></span>${slot.fx === f.id ? '<small>NOW</small>' : ''}</button>`).join('')}</div>`;
    }).join('') +
    `<button class="mcreset" data-act="pf_prst">RESET ALL PUNCH PADS TO KO-II DEFAULTS</button>`;
}

if (typeof addEventListener === 'function') {
  addEventListener('pointerdown', e => {
    const el = e.target && e.target.closest && e.target.closest('#pfpunch .pfp');
    if (!el) return;
    e.preventDefault();
    const idx = +el.dataset.pfp;
    if (PF_UI.edit) { S.sheet = { kind: 'punch', i: idx }; renderSheet(); return; }
    if (typeof buzz === 'function') buzz(10);
    if (S.perf && S.perf.punchLatch) { pfPunchSet(idx, !PF_PUNCH_LIVE.has(idx)); return; }
    const pid = e.pointerId;
    pfPunchSet(idx, true);
    const up = ev => {
      if (ev.pointerId !== pid) return;
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      pfPunchSet(idx, false);
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }, true);
}
if (typeof LOADED !== 'undefined') LOADED.push(() => { pfPunchResetAll(); pfBusDedupe(S.buses); });

function mcLabels(i) {   // each axis's name and value, on the pad
  const p = S.perf.pads[i], pad = document.querySelector(`#perf .pp[data-pp="${i}"]`); if (!pad || !p || !p.m) return;
  pad.style.setProperty('--mx', ((p.v.x ?? .5) * 100) + '%'); pad.style.setProperty('--my', ((1 - (p.v.y ?? 0)) * 100) + '%'); pad.style.setProperty('--mz', (p.v.z ?? 0).toFixed(3));
  pad.classList.toggle('mczon', (p.v.z ?? 0) > .01);
  ['x', 'y', 'z'].forEach(a => { const el = pad.querySelector(`.mcl.${a}`); if (!el) return; const m = p.m[a]; el.hidden = !m.t.length; el.innerHTML = `<i>${a.toUpperCase()}</i> ${m.name} <b>${Math.round((p.v[a] ?? 0) * 100)}</b>`; });
}

/* ---- labels ---- */
function mcKeyParts(k) {   // [where it lives, what it is]
  if (k.startsWith('p:')) { const l = mcKeyLabel(k), m = /^(T\d+|BUS \S+)\s+(.*)$/.exec(l); return m ? [m[1], m[2]] : ['', l]; }
  const [who, kind, name] = k.split('|'), n = +who.slice(1);
  if (who[0] === 'b') {
    const b = S.buses[n], bn = b ? `BUS ${b.name}` : 'BUS';
    if (kind === 'vol') return [bn, 'VOLUME']; if (kind === 'md') return [bn + ' TRACKS', 'MOD DEPTH'];
    if (kind === 'sh') { const [ty, pn] = name.split('.'); return [`${bn} ${FXTYPES[ty].label} (WHAT SENDS FEED)`.toUpperCase(), pn.toUpperCase()]; }
    const e = b && b.chain.find(q => 'x' + q.id === kind); if (!e) return ['', k]; const L = FXTYPES[e.type].label;
    return [`${bn} ${L}${FX_SENDABLE[e.type] && !e.ins ? ' SEND' : ''}`.toUpperCase(), name.toUpperCase() === L.toUpperCase() ? 'ON' : (FX_SENDABLE[e.type] && !e.ins && name === 'Mix' ? 'SEND LEVEL' : name.toUpperCase())];
  }
  const l = mcKeyLabel(k), m = /^(T\d+)\s+(.*)$/.exec(l); return m ? [m[1] + ' ' + (tracks[n] ? tracks[n].name : ''), m[2]] : ['', l];
}
function mcKeyLabel(k) {
  if (k.startsWith('p:')) { const p = mcTargetOld(k.slice(2)); return p ? p.label : k; }
  const [who, kind, name] = k.split('|'), n = +who.slice(1);
  if (who[0] === 'b') {
    const b = S.buses[n]; if (!b) return k;
    if (kind === 'vol') return `BUS ${b.name} VOLUME`;
    if (kind === 'md') return `BUS ${b.name} MOD DEPTH`;
    if (kind === 'sh') { const [ty, pn] = name.split('.'); return `${b.name}: BUS ${FXTYPES[ty].label} ${pn}`.toUpperCase(); }
    const e = b.chain.find(q => 'x' + q.id === kind); if (!e) return k; const L = FXTYPES[e.type].label;
    return `${b.name}: ` + (name.toUpperCase() === L.toUpperCase() ? L + ' ON' : `${L} ${name}`).toUpperCase();
  }
  const t = tracks[n]; if (!t) return k;
  const nm = kind === 'v' ? labelOf(name.split(':').pop()) : kind === 'f' ? { cut: 'CUTOFF', res: 'RESO', env: 'FILTER ENV', gain: 'FILTER GAIN', drive: 'FILTER DRIVE' }[name] || name
    : kind === 'a' ? 'AMP ' + name.toUpperCase() : kind === 'e' ? 'FILT ENV ' + name.toUpperCase() : kind === 'm' ? name.toUpperCase()
    : kind[0] === 'x' ? (() => { const e = t.chain.find(q => 'x' + q.id === kind); return e ? `${FXTYPES[e.type].label} ${name}` : name; })() : name;
  return `T${n + 1} ${String(nm).toUpperCase()}`;
}
const mcPct = (k, v) => /\|md\|$/.test(k) ? Math.round(v * 200) + '%' : Math.round(v * 100);

/* ---- the macro builder: one scroll, X then Y then Z ----
   Range: drag across the bar from where it should start to where it should end (right to left runs it backwards).
   Curve: swipe sideways across the drawing to step through the shapes. Names are text boxes. */
const MC_CURVE_LIST = Object.keys(MC_CURVES);
function mcCurveSvg(k, inv) {   // like a wavetable scan, standing up: the chosen curve bright in the middle, the ones above and below layered behind
  const cur = Math.max(0, MC_CURVE_LIST.indexOf(k)), path = (key, dx, dy) => { const f = MC_CURVES[key][1], pts = [];
    for (let n = 0; n <= 40; n++) { const x = n / 40, y = f(inv ? 1 - x : x); pts.push(`${(14 + dx + x * 72).toFixed(1)},${(52 + dy - y * 30).toFixed(1)}`); } return pts.join(' '); };
  let out = '';
  for (let d = 2; d >= 1; d--) [cur - d, cur + d].forEach(n => { if (n < 0 || n >= MC_CURVE_LIST.length) return;
    const side = n < cur ? -1 : 1, op = d === 1 ? .35 : .15;
    out += `<polyline points="${path(MC_CURVE_LIST[n], -side * 4 * d, side * 9 * d)}" fill="none" stroke="currentColor" stroke-opacity="${op}" stroke-width="1" vector-effect="non-scaling-stroke"/>`; });
  out += `<polyline points="${path(MC_CURVE_LIST[cur], 0, 0)}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  return `<svg viewBox="0 0 100 72" preserveAspectRatio="none">${out}</svg>`;
}
function mcTargetHtml(ax, x, q) {   // the parameter big, where it lives small; the range bar and the curve side by side
  const lo = Math.min(x.a, x.b), hi = Math.max(x.a, x.b), back = x.b < x.a, cv = MC_CURVES[x.curve || 'lin'] || MC_CURVES.lin, [where, what] = mcKeyParts(x.k);
  return `<div class="mctg"><div class="mctgh"><div class="grow"><b>${what}</b><small>${where}</small></div><button class="mcinv ${x.inv ? 'on' : ''}" data-act="mc_inv:${ax}:${q}" aria-label="Invert">INVERT</button><button class="mcdel" data-act="mc_drop:${ax}:${q}" aria-label="Remove this target">&times;</button></div>
<div class="mcrow2"><div class="mcrange" data-mcq="${ax}.${q}" aria-label="Range: drag from where it starts to where it ends"><i style="left:${lo * 100}%;width:${(hi - lo) * 100}%"></i><span>${mcPct(x.k, x.a)} ${back ? '&larr;' : '&rarr;'} ${mcPct(x.k, x.b)}</span></div><div class="mccurve" data-mcc="${ax}.${q}" aria-label="Curve: swipe up or down, or tap, to change">${mcCurveSvg(x.curve || 'lin', x.inv)}<span>${cv[0]}</span></div></div></div>`;
}
function mcPickList(all, bus) {   // by default: the macros of the tracks on this pad's bus. ALL: every track's level, pan, sound, filter and effects, every bus
  if (!all) return tracks.map((t, i) => [t, i]).filter(([t]) => (t.mix.out || 0) === bus + 1)
    .map(([t, i]) => [`T${i + 1} ${t.name}`, paramList(t).filter(p => !/^BUS /.test(p.k)).slice(0, 8).map(p => [`p:t${i}:${p.k}`, labelOf(p.k).toUpperCase()])]);
  const groups = [], fxItems = (chain, pre) => (chain || []).flatMap(e => FXTYPES[e.type].p.filter(([pn]) => pn !== 'In filt').map(([pn]) => [`${pre}|x${e.id}|${pn}`, `${FXTYPES[e.type].label} ${pn}`.toUpperCase()]));
  tracks.forEach((t, i) => {
    const own = paramList(t).filter(p => !/^BUS /.test(p.k)).map(p => [`p:t${i}:${p.k}`, labelOf(p.k).toUpperCase()]);
    const flt = own.some(([, l]) => l === 'CUTOFF') ? [] : [[`t${i}|f|cut`, 'CUTOFF'], [`t${i}|f|res`, 'RESO']];
    groups.push([`T${i + 1} ${t.name}`, [[`p:t${i}#vol`, 'VOLUME'], [`p:t${i}#pan`, 'PAN'], ...flt, ...own, ...fxItems(t.chain, `t${i}`)]]);
  });
  S.buses.forEach((b, i) => groups.push([`BUS ${b.name} ${BUS_ROLE[i]}`, [[`b${i}|vol|`, 'VOLUME'], ...fxItems(b.chain, `b${i}`)]]));
  return groups;
}
function mcGetAny(k) {   // where a target is now, 0..1
  if (k.startsWith('p:')) { const p = mcTargetOld(k.slice(2)); return p ? p.get() : 0; }
  if (/^b\d\|sh\|/.test(k)) { const n = +k[1], [ty, pn] = k.split('|')[2].split('.'), box = busSh(n), d = FXTYPES[ty].p.find(q => q[0] === pn); return (box[ty] && box[ty][pn]) ?? (d ? d[2] : .5); }
  const v = pfSnap()[k]; if (v !== undefined) return v;
  const [who, kind, name] = k.split('|'), o = who[0] === 'b' ? S.buses[+who.slice(1)] : tracks[+who.slice(1)], e = o && (o.chain || []).find(q => 'x' + q.id === kind);
  const d = e && FXTYPES[e.type].p.find(q => q[0] === name); return d ? d[2] : 0;
}
function macSheetHtml() {
  const sd = S.sheet, p = S.perf.pads[sd.i]; if (!p || !p.m) return '';
  const c = BUS_COL[p.bus ?? sd.i] || 'var(--ink)';
  if (sd.pick) {   // the list: tick as many as you like, then ADD
    const sel = sd.sel || [], m = p.m[sd.pick], have = new Set(m.t.map(x => x.k));
    return `<div class="mchead"><span class="mcname big" style="--c:var(--ink);border:0">ADD TO ${sd.pick.toUpperCase()}: ${m.name === '-' ? '' : m.name}</span></div>
${(() => { const bus = p.bus ?? sd.i, g = mcPickList(sd.all, bus); return (g.length ? g : [[`NO TRACKS ON BUS ${S.buses[bus] ? S.buses[bus].name : ''} YET`, []]]).map(([gn, list]) => `<div class="mcpkg">${gn}</div>${list.map(([k, l]) => `<button class="mcpk ${sel.includes(k) ? 'on' : ''} ${have.has(k) ? 'has' : ''}" data-mcpk="${k}" ${have.has(k) ? 'disabled' : ''}><i></i>${l}</button>`).join('')}`).join(''); })()}
<button class="mcall" data-act="mc_all">${sd.all ? 'SHOW ONLY THIS BUS\'S TRACK MACROS' : 'SHOW EVERYTHING: ALL TRACKS, FILTERS, EFFECTS, BUSES'}</button>
<div class="mcpkbar"><button class="btn sm on" data-act="mc_pickok" ${sel.length ? '' : 'disabled'}>ADD ${sel.length || ''}</button></div>`;
  }
  const axis = a => { const m = p.m[a]; return `<div class="mcax"><div class="rowline" style="margin:0;gap:6px"><span class="mcaxl">${a.toUpperCase()}</span><input class="mcname" data-mcname="${a}" value="${m.name === '-' ? '' : m.name}" placeholder="NAME" maxlength="12" aria-label="${a.toUpperCase()} name">${a === 'z' ? '<span class="mcsub">RISES WHILE HELD</span>' : ''}</div>
${m.t.map((x, q) => mcTargetHtml(a, x, q)).join('')}
<div class="mcadd"><button class="btn sm" data-act="mc_pick:${a}">+ ADD</button><button class="btn sm" data-act="mc_learn:${a}">LEARN</button></div></div>`; };
  return `<div class="mchead"><input class="mcname big" data-mcname="pad" value="${p.name}" maxlength="12" aria-label="Pad name" style="--c:${c}"></div>
${['x', 'y', 'z'].map(axis).join('')}
<button class="mcreset" data-act="mc_reset">RESET THIS PAD TO ${S.buses[sd.i] ? S.buses[sd.i].name + ' ' : ''}${MC_ROLES[sd.i]}</button>`;
}
const mcCur = () => { const sd = S.sheet; if (!sd || sd.kind !== 'macro') return null; const p = S.perf.pads[sd.i]; return p && p.m ? { p, i: sd.i } : null; };
const mcTg = (c, ax, q) => c && c.p.m[ax] && c.p.m[ax].t[+q];
function mcRowRefresh(ax, q) {   // redraw one target's range and curve without rebuilding the sheet under the finger
  const c = mcCur(), x = mcTg(c, ax, q); if (!x) return;
  const r = document.querySelector(`#sheet .mcrange[data-mcq="${ax}.${q}"]`), cv = document.querySelector(`#sheet .mccurve[data-mcc="${ax}.${q}"]`);
  if (r) { const lo = Math.min(x.a, x.b), hi = Math.max(x.a, x.b), i = r.querySelector('i'); i.style.left = lo * 100 + '%'; i.style.width = (hi - lo) * 100 + '%'; r.querySelector('span').innerHTML = `${mcPct(x.k, x.a)} ${x.b < x.a ? '&larr;' : '&rarr;'} ${mcPct(x.k, x.b)}`; }
  if (cv) cv.innerHTML = mcCurveSvg(x.curve || 'lin', x.inv) + `<span>${(MC_CURVES[x.curve || 'lin'] || MC_CURVES.lin)[0]}</span>`;
}
addEventListener('pointerdown', e => {
  const r = e.target.closest && e.target.closest('#sheet .mcrange'), cv = !r && e.target.closest && e.target.closest('#sheet .mccurve');
  if (!r && !cv) return;
  e.preventDefault();
  const c = mcCur(), [ax, q] = (r ? r.dataset.mcq : cv.dataset.mcc).split('.'), x = mcTg(c, ax, q); if (!x) return;
  const id = e.pointerId, box = (r || cv).getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, at = ev => clamp01((ev.clientX - box.left) / box.width);
  let moved = false;
  const start = at(e), i0 = Math.max(0, MC_CURVE_LIST.indexOf(x.curve || 'lin'));
  const mv = ev => {
    if (ev.pointerId !== id) return;
    if (Math.abs(ev.clientX - x0) > 4 || Math.abs(ev.clientY - y0) > 4) moved = true; if (!moved) return;
    if (r) { x.a = start; x.b = at(ev); mcPut(x.k, x.b); }   // you hear where your finger is
    else { const n = Math.max(0, Math.min(MC_CURVE_LIST.length - 1, i0 + Math.round((ev.clientY - y0) / 26))); x.curve = MC_CURVE_LIST[n]; }   // down steps forward, up steps back
    mcRowRefresh(ax, q);
  };
  const up = ev => {
    if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    if (!moved && cv) { x.curve = MC_CURVE_LIST[(MC_CURVE_LIST.indexOf(x.curve || 'lin') + 1) % MC_CURVE_LIST.length]; mcRowRefresh(ax, q); moved = true; }   // a tap steps to the next shape
    if (moved) { mcApply(c.i, ax); if (typeof histPush === 'function') histPush(); }
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || el.dataset.mcname === undefined) return;
  const c = mcCur(); if (!c) return; const k = el.dataset.mcname, nm = el.value.toUpperCase().slice(0, 12);
  if (k === 'pad') c.p.name = nm || c.p.name; else c.p.m[k].name = nm || '-';
  const h = document.querySelector(`#perf .pp[data-pp="${c.i}"]`); if (h) mcLabels(c.i);
  const b = document.querySelector(`#perf [data-act="mc_pad:${c.i}"] b`); if (b && k === 'pad') b.textContent = c.p.name;
}, true);
document.addEventListener('click', e => {   // ticking rows in the list
  const el = e.target.closest && e.target.closest('#sheet .mcpk'); if (!el || el.disabled) return;
  const sd = S.sheet, k = el.dataset.mcpk; sd.sel = sd.sel || [];
  const at = sd.sel.indexOf(k); if (at >= 0) sd.sel.splice(at, 1); else sd.sel.push(k);
  el.classList.toggle('on', at < 0);
  const ok = document.querySelector('#sheet [data-act="mc_pickok"]'); if (ok) { ok.disabled = !sd.sel.length; ok.textContent = 'ADD ' + (sd.sel.length || ''); }
}, true);
function mcLearnBar() {
  let el = document.getElementById('mclearn');
  if (!MC.learn) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'mclearn'; document.body.appendChild(el); }
  const p = S.perf.pads[MC.learn.i];
  el.innerHTML = `<span>LEARNING ${p.name} ${MC.learn.ax.toUpperCase()}: TURN ANY KNOBS</span><button class="btn sm" data-act="mc_learnx">CANCEL</button><button class="btn sm on" data-act="mc_done">DONE</button>`;
}
function mcLearnEnd(keep) {
  const L = MC.learn; MC.learn = null; mcLearnBar(); if (!L) return;
  const p = S.perf.pads[L.i], m = p && p.m[L.ax], now = pfSnap(), was = m ? m.t.length : 0;
  Object.keys(now).forEach(k => {
    const a = L.snap[k], z = now[k]; if (a === undefined || Math.abs(z - a) < .005) return;
    pfSet(k, a);   // the knob goes back
    if (keep && m) { const old = m.t.find(x => x.k === k); if (old) Object.assign(old, { a, b: z }); else m.t.push({ k, a, b: z, curve: 'lin' }); }
  });
  if (m && !was && m.t.length) m.name = mcKeyLabel(m.t[0].k).replace(/^T\d+ |^[A-D]: /, '').slice(0, 12);   // an empty axis takes the name of its first knob
  if (m) mcApply(L.i, L.ax);
  S.view = 'perf'; S.sheet = keep && m ? { kind: 'macro', i: L.i } : null; renderAll(); if (typeof histPush === 'function') histPush();
}
const mcSheetScroll = top => { const d = document.querySelector('#sheet > div'); if (!d) return 0; if (top !== undefined) d.scrollTop = top; return d.scrollTop; };
function macAct(act, x, y) {
  const c = mcCur();
  switch (act) {
    case 'mc_pad': mcInit(); S.sheet = { kind: 'macro', i: +x }; renderSheet(); return;
    case 'mc_drop': if (mcTg(c, x, y)) { c.p.m[x].t.splice(+y, 1); renderSheet(); renderPerf(); } return;
    case 'mc_inv': { const t = mcTg(c, x, y); if (t) { t.inv = !t.inv; mcApply(c.i, x); renderSheet(); } return; }
    case 'mc_cvu': case 'mc_cvd': { const t = mcTg(c, x, y); if (t) { const n = Math.max(0, Math.min(MC_CURVE_LIST.length - 1, MC_CURVE_LIST.indexOf(t.curve || 'lin') + (act === 'mc_cvd' ? 1 : -1))); t.curve = MC_CURVE_LIST[n]; mcApply(c.i, x); mcRowRefresh(x, y); } return; }
    case 'mc_pick': if (c) { const top = mcSheetScroll(); S.sheet.pick = x; S.sheet.sel = []; S.sheet.top = top; renderSheet(); mcSheetScroll(0); } return;
    case 'mc_all': if (c && S.sheet.pick) { S.sheet.all = !S.sheet.all; renderSheet(); } return;
    case 'mc_pickx': if (c) { const top = S.sheet.top; delete S.sheet.pick; delete S.sheet.sel; renderSheet(); mcSheetScroll(top); } return;
    case 'mc_pickok': if (c && S.sheet.pick) { const m = c.p.m[S.sheet.pick], top = S.sheet.top, was = m.t.length;
      (S.sheet.sel || []).forEach(k => { const a0 = mcGetAny(k); m.t.push({ k, a: a0, b: a0 < .5 ? Math.min(1, a0 + .5) : Math.max(0, a0 - .5), curve: 'lin' }); });
      if (!was && m.t.length) m.name = mcKeyLabel(m.t[0].k).replace(/^T\d+ |^[A-D]: /, '').slice(0, 12);
      delete S.sheet.pick; delete S.sheet.sel; renderSheet(); renderPerf(); mcSheetScroll(top); if (typeof histPush === 'function') histPush(); } return;
    case 'mc_reset': if (c && confirm('Reset ' + c.p.name + ' to its default macros?')) { mcDefaults(c.i); renderSheet(); renderPerf(); if (typeof histPush === 'function') histPush(); } return;
    case 'mc_learn': if (c && c.p.m[x]) { MC.learn = { i: c.i, ax: x, snap: pfSnap() }; S.sheet = null; S.view = 'track'; renderAll(); mcLearnBar(); } return;
    case 'mc_done': mcLearnEnd(true); return;
    case 'mc_latch': { const all = S.perf.pads.every(p => p.mode === 'hold'); S.perf.pads.forEach(p => { p.mode = all ? 'spring' : 'hold'; }); if (all) pfPunchResetAll(); renderPerf(); return; }
    case 'mc_rst': MC.drop = false; mcResetAll(); renderPerf(); return;
    case 'mc_dropgo': mcDropArm(); return;
    case 'mc_sess': S.view = 'sess'; renderAll(); return;
    case 'mc_perf': if (S.view === 'perf') S.view = MC.prev && MC.prev !== 'perf' ? MC.prev : 'sess'; else { MC.prev = S.view; S.view = 'perf'; } S.sheet = null; renderAll(); return;   // PERF: there and back
    case 'mc_learnx': mcLearnEnd(false); return;
    case 'mc_aroute': S.theme.aroute = x; try { localStorage.setItem('gb-theme', JSON.stringify(S.theme)); } catch (e) { /* ignore */ } if (x !== 'off') tracks.forEach(t => { if (t.mix.auto) mcRouteOne(t); }); renderAll(); return;
    case 'pf_lay': { pfPunchInit(); if (PF_LAYOUTS.some(l => l.id === x)) { S.perf.layout = x; renderPerf(); if (typeof histPush === 'function') histPush(); } return; }
    case 'pf_edit': { PF_UI.edit = !PF_UI.edit; if (PF_UI.edit) pfPunchResetAll(); renderPerf(); return; }
    case 'pf_xyswap': {
      pfPunchInit();
      const slot = +x, cur = S.perf.xySlots[slot] ?? 0, other = S.perf.layout === '2x6' ? S.perf.xySlots[1 - slot] : -1;
      let next = (cur + 1) % 4;
      if (next === other) next = (next + 1) % 4;
      S.perf.xySlots[slot] = next;
      renderPerf(); if (typeof histPush === 'function') histPush(); return;
    }
    case 'pf_platch': {
      pfPunchInit();
      S.perf.punchLatch = !S.perf.punchLatch;
      if (!S.perf.punchLatch) pfPunchResetAll();
      renderPerf(); return;
    }
    case 'pf_pbus': {
      pfPunchInit();
      const tgt = x === 'all' ? 'all' : +x;
      if (tgt === 'all' || (tgt >= 0 && tgt < 4)) { S.perf.punchBus = tgt; pfPunchSync(); renderPerf(); }
      return;
    }
    case 'pf_pset': {
      pfPunchInit();
      const idx = +x;
      if (S.perf.punch[idx] && PF_PUNCH_FX[y]) { S.perf.punch[idx].fx = y; pfPunchSync(); renderSheet(); renderPerf(); if (typeof histPush === 'function') histPush(); }
      return;
    }
    case 'pf_ptgt': {
      pfPunchInit();
      const idx = +x, tgt = y === 'all' ? 'all' : +y;
      if (S.perf.punch[idx] && (tgt === 'all' || (tgt >= 0 && tgt < 4))) { S.perf.punch[idx].tgt = tgt; pfPunchSync(); renderSheet(); renderPerf(); if (typeof histPush === 'function') histPush(); }
      return;
    }
    case 'pf_prst': {
      pfPunchInit();
      pfPunchResetAll();
      S.perf.punch = PF_PUNCH_DEF.map(d => Object.assign({}, d));
      S.sheet = null; renderSheet(); renderPerf(); if (typeof histPush === 'function') histPush(); return;
    }
  }
}

/* ---- smart routing ---- */
function mcRole(t) {   // 0 drums, 1 bass, 2 chords, 3 melodic
  if (ENGINES[t.engine].drum || t.engine === 'breaks') return 0;
  if (t.engine === 'wub') return 1;
  const notes = []; (t.clips || []).forEach(c => c && (c.notes || []).forEach(n => notes.push(n)));
  if (notes.length >= 2) {
    const ps = notes.map(n => n.p).sort((a, b) => a - b); if (ps[Math.floor(ps.length / 2)] < 48) return 1;   // most notes below C3
    const at = {}; notes.forEach(n => { at[n.s] = (at[n.s] || 0) + 1; }); const st = Object.values(at);
    if (st.filter(n => n >= 3).length / st.length > .5) return 2;   // mostly three or more notes at once
  }
  return 3;
}
function mcRouteOne(t) {
  const want = mcRole(t) + 1; if ((t.mix.out || 0) === want) return false;
  const i = tracks.indexOf(t); if (i < 0) return false;
  if (want === 1 || want === 2) t.chain = (t.chain || []).filter(e => !(e.def && (e.type === 'delay' || e.type === 'reverb') && (e.v.Mix ?? .1) <= .11));   // drums and bass routed automatically stay dry
  routeTo(i, want); t.mix.auto = 1; mcBypass(); return true;
}
function mcRouteNew(t) { if (S.theme.aroute !== 'off') { t.mix.auto = 1; mcRouteOne(t); } }
let mcRouteT = 0;
EDITED.push(() => {
  if (S.theme.aroute === 'off') return;
  clearTimeout(mcRouteT); mcRouteT = setTimeout(() => { let moved = false; tracks.slice().forEach(t => { if (t.mix.auto) moved = mcRouteOne(t) || moved; }); if (moved) renderAll(); }, 600);   // after an edit settles, auto-routed tracks follow what they now play
});
/* Projects made before smart routing: a track still on the master that nobody routed by hand goes to its bus once, the first time the project
   loads. A track already on a bus counts as routed by hand. */
function mcRouteOld() {
  if (S.theme.aroute === 'off') return;
  let moved = false;
  tracks.slice().forEach(t => { if (t.mix.auto !== undefined) return; if ((t.mix.out || 0) === 0) { t.mix.auto = 1; moved = mcRouteOne(t) || moved; } else t.mix.auto = 0; });
  if (moved && typeof renderAll === 'function') renderAll();
}
LOADED.push(mcRouteOld);
mcRouteOld();

/* REC: hold it to capture what you just played (CAP's old job), a tap still arms recording */
let mcRecT = 0;
function mcToast(msg) {   // a short note at the top that fades on its own
  let el = document.getElementById('mctoast'); if (!el) { el = document.createElement('div'); el.id = 'mctoast'; document.body.appendChild(el); }
  el.textContent = msg; el.classList.add('on'); clearTimeout(mcToast.t); mcToast.t = setTimeout(() => el.classList.remove('on'), 1800);
}
addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('#tport [data-act="rec"]'); if (!b) return;
  clearTimeout(mcRecT);
  mcRecT = setTimeout(() => { S.noClick = true; if (navigator.vibrate) navigator.vibrate(12); if (typeof capCount === 'function' && capCount()) capStart(); else mcToast('NOTHING TO CAPTURE YET: PLAY SOMETHING FIRST'); }, 450);   // the hold always counts as a hold, so it never also toggles REC
}, true);
['pointerup', 'pointercancel'].forEach(ev => addEventListener(ev, () => clearTimeout(mcRecT), true));   // only lifting the finger cancels it (redraws under a still finger must not)


/* TONNETZ: a PLAY mode where chords live on a triangle lattice. Each dot is a note: one step right is a fifth up, one step up and
   to the right a major third, up and to the left a minor third. Each triangle is a chord: pointing up, major; pointing down, minor.
   Neighbouring triangles share two notes, so sliding a finger across an edge changes just one note (the classic P, L and R moves);
   each chord reached is struck in full. A second finger adds sevenths and other notes (below). Each edge is a ridge: the finger ticks as it climbs to the edge (haptics where the phone allows),
   and the chord changes, with a flash of the edge, once it is a little way over. The strip above the lattice strums the chord across three
   octaves. With REC armed and the sequencer running, everything played records into the clip. */
const TZ = { held: [], tri: null, last: null, flash: null, label: null, strumAt: -1, center: 60, id: null, ext: null, extHeld: [], on: new Map(), mel: null, path: null, rec: null, pi: -1, cnt: 0, ai: 0, clock: null, G: null };
/* A SECOND FINGER adds to the chord the first finger holds: on another triangle, that triangle's notes the chord lacks (a neighbouring
   triangle makes a seventh chord: C and Em make Cmaj7, C and Am make Am7 or C6); on a dot, just that note (C and the Bb dot make C7).
   It can slide too; lifting it goes back to the triad. */
const TZ_MOVE = { 0: 'P', 9: 'R', 4: 'L' };   // minor root minus major root: same root (parallel), relative, leading-tone
function tzGeom(w, h) {
  const s = Math.max(40, Math.min(130, w / 4.2, (h - 10) / (3 * Math.sqrt(3) / 2))), rh = s * Math.sqrt(3) / 2, rows = Math.max(3, Math.floor((h - 10) / rh));   // about four across a phone, but never fewer than three rows: smaller triangles when the pane is short
  return { s, rh, rows, ox: -s * .25, oy: (h - rows * rh) / 2, w, h };
}
const tzPc = (i, j) => (((S.root + 7 * i + 4 * j) % 12) + 12) % 12;
const tzXY = (G, i, j) => [G.ox + (i + j * .5) * G.s, G.h - G.oy - j * G.rh];
// the triangle under a point, and how deep inside it the point is (in pixels from its nearest edge)
function tzHit(G, x, y) {
  const j = (G.h - G.oy - y) / G.rh, i = (x - G.ox) / G.s - j * .5, fi = Math.floor(i), fj = Math.floor(j), u = i - fi, v = j - fj;
  if (fj < 0 || fj >= G.rows) return null;
  const up = u + v < 1, depth = (up ? Math.min(u, v, 1 - u - v) : Math.min(1 - u, 1 - v, u + v - 1)) * G.rh;
  return { i: fi, j: fj, up, depth, key: fi + ',' + fj + (up ? 'u' : 'd') };
}
// the chord of a triangle: up (i,j) is major on the note at (i,j); down is minor on the note at (i,j+1)
function tzChord(t) { return t.up ? { root: tzPc(t.i, t.j), minor: false } : { root: tzPc(t.i, t.j + 1), minor: true }; }
const tzName = c => NOTE[c.root] + (c.minor ? 'm' : '');
function tzCorners(G, t) { return t.up ? [[t.i, t.j], [t.i + 1, t.j], [t.i, t.j + 1]] : [[t.i + 1, t.j], [t.i, t.j + 1], [t.i + 1, t.j + 1]]; }
// voice the chord close to the last one (smart inversions): each note goes to the octave nearest the middle of what was playing
function tzVoice(c) {
  const pcs = [c.root, (c.root + (c.minor ? 3 : 4)) % 12, (c.root + 7) % 12], lo = 12 * (S.octave + 1) + 7, hi = lo + 24;
  const out = pcs.map(pc => { let best = 0, bd = 1e9; for (let n = lo; n < hi; n++) if (n % 12 === pc && Math.abs(n - TZ.center) < bd) { bd = Math.abs(n - TZ.center); best = n; } return best; }).sort((a, b) => a - b);
  TZ.center = out.reduce((a, b) => a + b, 0) / out.length * .7 + (12 * (S.octave + 1) + 12) * .3;   // drift back towards home so a long walk never climbs off the keyboard
  return out;
}
const tzPcs = c => [c.root, (c.root + (c.minor ? 3 : 4)) % 12, (c.root + 7) % 12];
// the second finger's notes over the chord: each above the chord's lowest note, within an octave of it
function tzExtNotes() {
  if (!TZ.ext || !TZ.held.length) return [];
  const have = TZ.held.map(n => n % 12), lo = Math.min(...TZ.held);
  return TZ.ext.pcs.filter(pc => !have.includes(pc)).map(pc => lo + ((pc - lo % 12) + 12) % 12).sort((a, b) => a - b);
}
function tzExtSet() { const next = tzExtNotes(); TZ.extHeld.filter(n => !next.includes(n)).forEach(tzOff); if (!tzArp()) next.filter(n => !TZ.extHeld.includes(n)).forEach(n => tzOn(n)); TZ.extHeld = next; }
// what a second finger at (x, y) adds: the dot it is on (within a third of a side), else its triangle
function tzExtAt(G, x, y) {
  const j = Math.round((G.h - G.oy - y) / G.rh), i = Math.round((x - G.ox) / G.s - j * .5), [dx, dy] = tzXY(G, i, j);
  if (Math.hypot(dx - x, dy - y) < G.s * .28) return { key: 'd' + i + ',' + j, pcs: [tzPc(i, j)], dot: [i, j] };
  const t = tzHit(G, x, y); return t ? { key: t.key, pcs: tzPcs(tzChord(t)), tri: t } : null;
}
function tzExtDown(e, cv) {
  e.preventDefault(); const r = cv.getBoundingClientRect(), G = tzGeom(r.width, r.height), id = e.pointerId;
  const put = (x, y) => { const a = tzExtAt(G, x - r.left, y - r.top); if ((a && a.key) === (TZ.ext && TZ.ext.key)) return; TZ.ext = a; tzExtSet(); hapFeel('note'); tzDraw(cv); };
  put(e.clientX, e.clientY);
  const mv = ev => { if (ev.pointerId === id) put(ev.clientX, ev.clientY); };
  const up = ev => { if (ev.pointerId !== id) return; TZ.ext = null; tzExtSet(); tzDraw(cv); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function tzOn(p, v) { if (TZ.on.has(p)) return; const ti = Math.min(7, S.track); TZ.on.set(p, ti); if (GB.ready) gbSend({ k: 'note', t: ti, n: p, v: v || .85, g: -1 }); else if (typeof toneBlip === 'function') toneBlip(p, .8); if (S.rec && S.playing) recordNote(p); if (typeof liveRow === 'function') liveRow(p, true); }
function tzOff(p) { if (!TZ.on.has(p)) return; const ti = TZ.on.get(p); TZ.on.delete(p); if (GB.ready) gbSend({ k: 'off', t: ti, n: p }); recordRelease(p); if (typeof liveRow === 'function') liveRow(p, false); }
function tzSet(c) {   // every new chord is struck in full (shared notes too), so a slide sounds every chord, whatever the sound's decay
  const next = c ? tzVoice(c) : [];
  TZ.extHeld.forEach(tzOff); TZ.extHeld = [];
  TZ.held.forEach(tzOff); if (!tzArp()) next.forEach(n => tzOn(n));   // with ARP on the chord is held silently and the arpeggio plays it
  const prev = TZ.last; TZ.held = next; if (c) TZ.last = c;
  tzMelody(c, prev);
  if (!c) TZ.ext = null; else tzExtSet();   // a second finger still down keeps adding its notes to each new chord
}
function tzEdgeDist(G, t, k, px, py) {   // pixels from a point to edge k of a triangle, positive on the inside
  const c = tzCorners(G, t).map(([i, j]) => tzXY(G, i, j)), cx = (c[0][0] + c[1][0] + c[2][0]) / 3, cy = (c[0][1] + c[1][1] + c[2][1]) / 3, [ax, ay] = c[k], [bx, by] = c[(k + 1) % 3], len = Math.hypot(bx - ax, by - ay);
  return Math.sign(((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / len) * ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / len;
}
const tzEdgeKey = (a, b) => [a, b].map(q => q.join(',')).sort().join('|');
function tzDown(e, cv) {
  if (TZ.tri && TZ.id !== null && TZ.id !== e.pointerId) return tzExtDown(e, cv);   // a second finger: it adds to the chord
  e.preventDefault(); const r = cv.getBoundingClientRect(), G = tzGeom(r.width, r.height), id = e.pointerId;
  const t0 = tzHit(G, e.clientX - r.left, e.clientY - r.top); if (!t0) return;
  if (tzPathOn()) { TZ.rec = [{ c: tzChord(t0), t: t0 }]; TZ.pi = -1; }   // PATH: this slide becomes the new loop
  TZ.tri = t0; TZ.id = id; TZ.ai = 0; if (tzArp()) tzClockOn(); TZ.center = TZ.held.length ? TZ.center : 12 * (S.octave + 1) + 12; tzSet(tzChord(t0)); tzDraw(cv);
  const R = Math.min(5, G.rh * .06), ridge = S.theme.htick === 'ridge'; let arm = {};   // R: how far past an edge before the chord changes (small, so it never lags)
  // each edge of the current triangle is armed; one just crossed arms itself once the finger is 1.5 R away from it
  tzCorners(G, t0).forEach((c, k, L) => { arm[tzEdgeKey(c, L[(k + 1) % 3])] = true; });
  // move to triangle t: the edge flash, the move's name, re-arm its edges, the new chord
  const commit = (t, px, py) => {
    const a = tzChord(TZ.tri), b = tzChord(t), maj = a.minor ? b : a, mn = a.minor ? a : b;
    const shared = tzCorners(G, TZ.tri).filter(([i, j]) => tzCorners(G, t).some(([k, l]) => k === i && l === j));
    TZ.flash = shared.length === 2 ? { e: shared, at: performance.now() } : null;
    TZ.label = { text: a.minor !== b.minor ? (TZ_MOVE[(mn.root - maj.root + 12) % 12] || '') : '', at: performance.now(), x: px, y: py };
    TZ.tri = t; arm = {}; tzCorners(G, t).forEach((c, k, L) => { const ek = tzEdgeKey(c, L[(k + 1) % 3]); arm[ek] = !(shared.length === 2 && ek === tzEdgeKey(shared[0], shared[1])); });
    if (S.theme.htick === 'swell') hapClick(); else if (S.theme.htick === 'bubble') hapPop(); else if (!ridge) hapFeel('note');   // ON ENTERING (the default): a tick with the new chord; SWELL: the click that resolves the tension
    tzSet(b); if (TZ.rec) TZ.rec.push({ c: b, t });   // its other edges are armed; the one just crossed arms once the finger moves away from it, so going back ticks too
  };
  let cand = null, lx = e.clientX - r.left, ly = e.clientY - r.top;
  const step = (px, py) => {
    // the ridge: a tick as the finger climbs to within R of an edge of its triangle, once per approach
    { const L = tzCorners(G, TZ.tri);
      for (let k = 0; k < 3; k++) { const ek = tzEdgeKey(L[k], L[(k + 1) % 3]), d = tzEdgeDist(G, TZ.tri, k, px, py);
        if (d >= 1.5 * R) arm[ek] = true; else if (arm[ek] && d < R) { arm[ek] = false; if (ridge) hapFeel('note'); } } }   // TICK ON THE RIDGE (SET): as the finger nears the edge
    if (S.theme.htick === 'swell') { const inr = G.rh / 3, Z = inr; let d = 1e9; for (let k = 0; k < 3; k++) d = Math.min(d, tzEdgeDist(G, TZ.tri, k, px, py)); hapSwell((Z - d) / (Z + R)); }   // builds towards the nearest edge, peaks on arrival
    if (S.theme.htick === 'bubble') { const inr = G.rh / 3, L = tzCorners(G, TZ.tri); let d = 1e9; for (let k = 0; k < 3; k++) if (arm[tzEdgeKey(L[k], L[(k + 1) % 3])] !== false) d = Math.min(d, tzEdgeDist(G, TZ.tri, k, px, py)); hapBubble(1 - d / inr); }   // the middle of the triangle (0) to its nearest edge ahead (1): the edge it came in by does not count
    const t = tzHit(G, px, py); if (!t) return;
    if (t.key === TZ.tri.key) { cand = null; return; }   // back where it was: nothing crossed
    if (cand && cand.key !== t.key) { commit(cand, px, py); cand = null; if (t.key === TZ.tri.key) return; }   // it went right through the last triangle without settling: that chord still plays
    cand = t;
    const shared = tzCorners(G, TZ.tri).filter(([i, j]) => tzCorners(G, t).some(([k, l]) => k === i && l === j));
    if (shared.length === 2) {   // the ridge: the finger has to go a little past the edge it is crossing before the chord changes
      const [p, q] = shared.map(([i, j]) => tzXY(G, i, j)), dx = q[0] - p[0], dy = q[1] - p[1];
      if (Math.abs((px - p[0]) * dy - (py - p[1]) * dx) / Math.hypot(dx, dy) < (S.theme.htick === 'bubble' ? hk().sw : R)) return;   // BUBBLE: the chord changes the moment the finger crosses, with the pop
    }
    commit(t, px, py); cand = null;
  };
  const mv = ev => {
    if (ev.pointerId !== id) return;
    const px = ev.clientX - r.left, py = ev.clientY - r.top, n = Math.max(1, Math.ceil(Math.hypot(px - lx, py - ly) / 4));
    for (let k = 1; k <= n; k++) step(lx + (px - lx) * k / n, ly + (py - ly) * k / n);   // fill in between touch samples, so a quick flick cannot skip a triangle
    lx = px; ly = py;   // the regular redraw shows it: drawing the lattice on every touch sample made slides lag on phones
  };
  const up = ev => { if (ev.pointerId !== id) return; tzSet(null); TZ.tri = null; TZ.id = null; if (TZ.rec) { TZ.path = TZ.rec; TZ.rec = null; tzPathStart(); } tzDraw(cv); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
/* PATH (the button by STRUM): a slide on the lattice becomes a loop of the chords it crossed, which keeps playing after the finger lifts,
   one chord per BEAT, HALF BAR or BAR (in time with the transport, or on its own clock when it is stopped). A new slide draws a new loop;
   PATH off stops it. MELODY plays the note that moves between chords (each P, L or R move changes one note) as a line above the chords:
   the chords write their own tune. FLIP mirrors the loop around the key (negative harmony: major chords turn minor and back). ARP
   plays the chord (and a second finger's notes) as 16ths going UP, UP AND DOWN, or at RANDOM, instead of holding it. With REC armed and
   the transport running, all of it records into the clip. */
const TZ_RATES = [4, 8, 16], TZ_ARPS = ['off', 'up', 'updn', 'rnd'];
const tzPathOn = () => S.theme.tzpath === 'on';
const tzArp = () => tzPathOn() && TZ_ARPS.includes(S.theme.tzarp) && S.theme.tzarp !== 'off';
const tzRate = () => TZ_RATES.includes(+S.theme.tzrate) ? +S.theme.tzrate : 8;
// the moving voice: the note the new chord has that the last did not, in the octave just above the chord
function tzMelody(c, prev) {
  const off = () => { if (TZ.mel !== null) { tzOff(TZ.mel); TZ.mel = null; } };
  if (!c || !tzPathOn() || S.theme.tzvoice === 'off') return off();
  const np = tzPcs(c), pp = prev ? tzPcs(prev) : [], mv = np.filter(x => !pp.includes(x));
  if (!mv.length && TZ.mel !== null) return;   // the same chord again: the line holds
  const near = TZ.mel !== null ? TZ.mel : Math.max(...TZ.held) + 5;
  const cand = (mv.length ? mv : [np[1]]).flatMap(pc => { let n = Math.max(...TZ.held) + 3; while (n % 12 !== pc) n++; return [n]; });   // one place each, in the octave just above the chord, so the line never climbs away
  const n = cand.reduce((a, b) => Math.abs(b - near) < Math.abs(a - near) ? b : a);
  if (n === TZ.mel) return; off(); tzOn(n, .95); TZ.mel = n;
}
function tzPathPlay() { const st = TZ.path[TZ.pi]; TZ.tri = st.t; tzSet(st.c); const cv = document.getElementById('tzc'); if (cv) tzDraw(cv); }
function tzPathStart() { if (!TZ.path || !TZ.path.length) return; TZ.trk = S.track; TZ.pi = 0; TZ.cnt = 0; TZ.center = 12 * (S.octave + 1) + 12; tzPathPlay(); tzClockOn(); tzFlipBtn(); }
const tzFlipBtn = () => { const f = document.querySelector('[data-act="tz_flip"]'); if (f) f.disabled = !TZ.path; };
function tzStop() { TZ.path = null; TZ.rec = null; TZ.pi = -1; if (TZ.id === null) { tzSet(null); TZ.tri = null; } tzClockOff(); tzFlipBtn(); const cv = document.getElementById('tzc'); if (cv) tzDraw(cv); }
// the arpeggio's next note: the held chord and a second finger's notes, low to high
function tzArpStep() {
  const pool = TZ.held.concat(TZ.extHeld).sort((a, b) => a - b), n = pool.length; if (!n) return;
  const k = TZ.ai++, m = S.theme.tzarp, i = m === 'up' ? k % n : m === 'updn' ? (n < 2 ? 0 : (q => q < n ? q : 2 * n - 2 - q)(k % (2 * n - 2))) : Math.floor(Math.random() * n);
  const p = pool[i], ti = Math.min(7, S.track);
  if (GB.ready) gbSend({ k: 'note', t: ti, n: p, v: .8, g: Math.round(.8 * 60 / S.bpm / 4 * 48000) }); else if (typeof toneBlip === 'function') toneBlip(p, .4);
  if (S.rec && S.playing) recordNote(p);
}
// every 16th: the loop moves on at its rate, and the arpeggio plays
function tzPulse() {
  if (TZ.path && (S.pm !== 'tonnetz' || S.track !== TZ.trk || !tzPathOn())) { tzStop(); return; }   // left the Tonnetz or the track: the loop stops
  if (TZ.path && TZ.id === null) {
    const r = tzRate(), turn = S.playing ? S.step % r === 0 : ++TZ.cnt >= r;
    if (turn) { TZ.cnt = 0; TZ.pi = (TZ.pi + 1) % TZ.path.length; tzPathPlay(); }
  }
  if (tzArp() && (TZ.path || TZ.id !== null)) tzArpStep();
  if (!S.playing && !TZ.path && TZ.id === null) tzClockOff();
}
// its own clock while the transport is stopped; the transport's 16ths take over while it runs
function tzClockOn() { if (TZ.clock || S.playing) return; TZ.clock = setInterval(() => { if (S.playing) { tzClockOff(); return; } tzPulse(); }, 60000 / S.bpm / 4); }
function tzClockOff() { if (TZ.clock) { clearInterval(TZ.clock); TZ.clock = null; } }
// the triangle of a chord nearest a point (FLIP moves each chord of the loop to its mirror image's nearest triangle)
function tzTriFor(G, c, near) {
  let best = null, bd = 1e9; const cols = Math.ceil(G.w / G.s) + 2;
  for (let j = 0; j < G.rows; j++) for (let i = -Math.ceil(j / 2) - 1; i < cols - Math.floor(j / 2); i++) for (const up of [true, false]) {
    const t = { i, j, up, key: i + ',' + j + (up ? 'u' : 'd') }, ch = tzChord(t); if (ch.root !== c.root || ch.minor !== c.minor) continue;
    const cs = tzCorners(G, t).map(([a, b]) => tzXY(G, a, b)), x = (cs[0][0] + cs[1][0] + cs[2][0]) / 3, y = (cs[0][1] + cs[1][1] + cs[2][1]) / 3;
    if (x < 0 || x > G.w) continue; const d = Math.hypot(x - near[0], y - near[1]); if (d < bd) { bd = d; best = t; }
  }
  return best;
}
function tzAct(act) {
  if (act === 'tz_path') { S.theme.tzpath = tzPathOn() ? 'off' : 'on'; if (!tzPathOn()) { tzStop(); TZ.mel !== null && (tzOff(TZ.mel), TZ.mel = null); } }
  else if (act === 'tz_rate') S.theme.tzrate = TZ_RATES[(TZ_RATES.indexOf(tzRate()) + 1) % TZ_RATES.length];
  else if (act === 'tz_voice') { S.theme.tzvoice = S.theme.tzvoice === 'off' ? 'on' : 'off'; if (S.theme.tzvoice === 'off' && TZ.mel !== null) { tzOff(TZ.mel); TZ.mel = null; } }
  else if (act === 'tz_arp') {
    const was = tzArp(); S.theme.tzarp = TZ_ARPS[(Math.max(0, TZ_ARPS.indexOf(S.theme.tzarp || 'off')) + 1) % TZ_ARPS.length];
    if (was !== tzArp()) { TZ.held.concat(TZ.extHeld).forEach(n => tzArp() ? tzOff(n) : tzOn(n)); if (tzArp() && TZ.path) tzClockOn(); }   // block chord to arpeggio and back, without a gap
  }
  else if (act === 'tz_flip' && TZ.path && TZ.G) {
    TZ.path = TZ.path.map(st => { const c = { root: ((2 * S.root - st.c.root) % 12 + 12) % 12, minor: !st.c.minor }, cs = tzCorners(TZ.G, st.t).map(([a, b]) => tzXY(TZ.G, a, b)); return { c, t: tzTriFor(TZ.G, c, [(cs[0][0] + cs[1][0] + cs[2][0]) / 3, (cs[0][1] + cs[1][1] + cs[2][1]) / 3]) || st.t }; });
    if (TZ.id === null && TZ.pi >= 0) tzPathPlay();
  }
  if (typeof applyTheme === 'function') applyTheme(); renderDock();
}
// the strum strip: the held chord (or the last one) spread over three octaves, one string per note; crossing a string plucks it
function tzStrings() { const c = TZ.last || { root: S.root, minor: true }, pcs = tzPcs(c).concat(TZ.ext ? TZ.ext.pcs : []), lo = 12 * (S.octave + 1), out = []; for (let n = lo; n < lo + 36; n++) if (pcs.includes(n % 12)) out.push(n); return out; }
function tzStrumDown(e, cv) {
  e.preventDefault(); const r = cv.getBoundingClientRect(), id = e.pointerId, strs = tzStrings(), at = x => Math.max(0, Math.min(strs.length - 1, Math.floor((x - r.left) / r.width * strs.length)));
  const pluck = k => { const p = strs[k]; if (GB.ready) gbSend({ k: 'note', t: Math.min(7, S.track), n: p, v: .8, g: .7 * 48000 | 0 }); else if (typeof toneBlip === 'function') toneBlip(p, .5); if (S.rec && S.playing) recordNote(p); hapFeel('note'); TZ.strumAt = k; tzDrawStrum(cv); };
  let k0 = at(e.clientX); pluck(k0);
  const mv = ev => { if (ev.pointerId !== id) return; const k = at(ev.clientX); if (k === k0) return; const d = k > k0 ? 1 : -1; for (let q = k0 + d; q !== k + d; q += d) pluck(q); k0 = k; };   // a fast swipe still plucks every string it passed
  const up = ev => { if (ev.pointerId !== id) return; TZ.strumAt = -1; tzDrawStrum(cv); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function tzDraw(cv) {
  const s = setupCanvas(cv); if (!s) return; const { g, w, h } = s, G = tzGeom(w, h), col = tr().color || SK.ink, now = performance.now(); TZ.G = G;
  const cols = Math.ceil(w / G.s) + 2;
  g.font = "9px 'Michroma', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let j = 0; j < G.rows; j++) for (let i = -Math.ceil(j / 2) - 1; i < cols - Math.floor(j / 2); i++) for (const up of [true, false]) {
    const t = { i, j, up }, cs = tzCorners(G, t).map(([a, b]) => tzXY(G, a, b)), c = tzChord(t), on = TZ.tri && TZ.tri.i === i && TZ.tri.j === j && TZ.tri.up === up;
    if (cs.every(([x]) => x < -2 || x > w + 2)) continue;
    g.beginPath(); g.moveTo(cs[0][0], cs[0][1]); g.lineTo(cs[1][0], cs[1][1]); g.lineTo(cs[2][0], cs[2][1]); g.closePath();
    g.fillStyle = on ? col : up ? SK.ink3 : SK.ledoff; g.globalAlpha = on ? .85 : up ? .16 : .3; g.fill(); g.globalAlpha = 1;
    g.strokeStyle = SK.ink3; g.lineWidth = 1; g.stroke();
    const cx = (cs[0][0] + cs[1][0] + cs[2][0]) / 3, cy = (cs[0][1] + cs[1][1] + cs[2][1]) / 3;
    g.fillStyle = on ? SK.ink : SK.ink2; g.globalAlpha = on ? 1 : .75; g.fillText(tzName(c), cx, cy); g.globalAlpha = 1;
  }
  // PATH: the loop (or the slide being drawn) as a line through its triangles
  const pl = TZ.rec || (tzPathOn() && TZ.path);
  if (pl && pl.length > 1) {
    const ctr = t => { const cs = tzCorners(G, t).map(([a, b]) => tzXY(G, a, b)); return [(cs[0][0] + cs[1][0] + cs[2][0]) / 3, (cs[0][1] + cs[1][1] + cs[2][1]) / 3]; };
    g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = .55; g.setLineDash([5, 4]); g.beginPath();
    pl.forEach((st, k) => { const [x, y] = ctr(st.t); if (k) g.lineTo(x, y); else g.moveTo(x, y); }); if (!TZ.rec) g.closePath(); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  // the second finger: its triangle outlined, or its dot ringed
  if (TZ.ext && TZ.tri) {
    g.strokeStyle = col; g.lineWidth = 2.5;
    if (TZ.ext.tri) { const cs = tzCorners(G, TZ.ext.tri).map(([a, b]) => tzXY(G, a, b)); g.beginPath(); g.moveTo(cs[0][0], cs[0][1]); g.lineTo(cs[1][0], cs[1][1]); g.lineTo(cs[2][0], cs[2][1]); g.closePath(); g.stroke(); }
    else { const [x, y] = tzXY(G, TZ.ext.dot[0], TZ.ext.dot[1]); g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.stroke(); }
  }
  // the notes on the dots; the held ones lit
  const heldPc = TZ.held.concat(TZ.extHeld).map(p => p % 12);
  for (let j = 0; j <= G.rows; j++) for (let i = -Math.ceil(j / 2) - 1; i < cols - Math.floor(j / 2); i++) {
    const [x, y] = tzXY(G, i, j); if (x < -10 || x > w + 10) continue; const pc = tzPc(i, j), lit = TZ.tri && tzCorners(G, TZ.tri).some(([a, b]) => a === i && b === j);
    g.fillStyle = lit ? SK.ink : heldPc.includes(pc) ? SK.ink2 : SK.ink3; g.beginPath(); g.arc(x, y, lit ? 4 : 2.5, 0, Math.PI * 2); g.fill();
    g.globalAlpha = .6; g.font = "8px 'Michroma', sans-serif"; g.fillText(NOTE[pc], x, y - 9); g.globalAlpha = 1; g.font = "9px 'Michroma', sans-serif";
  }
  // the ridge just crossed, and the move's name
  if (TZ.flash && now - TZ.flash.at < 220) { const [[a, b], [c, d]] = TZ.flash.e, p = tzXY(G, a, b), q = tzXY(G, c, d); g.strokeStyle = SK.ink; g.globalAlpha = 1 - (now - TZ.flash.at) / 220; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); g.globalAlpha = 1; }
  if (TZ.label && TZ.label.text && now - TZ.label.at < 600) { g.fillStyle = SK.ink; g.globalAlpha = 1 - (now - TZ.label.at) / 600; g.font = "14px 'Michroma', sans-serif"; g.fillText(TZ.label.text, TZ.label.x, TZ.label.y - 26); g.globalAlpha = 1; }
}
function tzDrawStrum(cv) {
  const s = setupCanvas(cv); if (!s) return; const { g, w, h } = s, strs = tzStrings(), sw = w / strs.length, col = tr().color || SK.ink;
  g.font = "8px 'Michroma', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'bottom';
  strs.forEach((p, k) => { const x = (k + .5) * sw, on = k === TZ.strumAt; g.strokeStyle = on ? col : SK.ink3; g.lineWidth = on ? 3 : 1 + (strs.length - k) / strs.length; g.beginPath(); g.moveTo(x, 4); g.lineTo(x, h - 12); g.stroke(); g.fillStyle = SK.ink2; g.fillText(NOTE[p % 12], x, h - 1); });
}
function tonnetzHtml() {
  const alone = Object.values(S.panes || {}).filter(Boolean).length <= 1;   // the strip only when PLAY has the dock to itself: with other panes open the lattice needs the room
  const arpL = { off: 'ARP', up: 'ARP UP', updn: 'ARP UP-DN', rnd: 'ARP RND' }[S.theme.tzarp || 'off'] || 'ARP', rateL = { 4: 'BEAT', 8: 'HALF BAR', 16: 'BAR' }[tzRate()];
  const opts = tzPathOn() ? `<div style="display:flex;gap:4px;flex:none"><button class="btn sm grow" data-act="tz_rate" aria-label="How long each chord of the loop plays: a beat, half a bar or a bar">${rateL}</button><button class="btn sm grow ${S.theme.tzvoice === 'off' ? '' : 'on'}" data-act="tz_voice" aria-label="Melody: the note that moves between chords, played as a line above them">MELODY</button><button class="btn sm grow ${tzArp() ? 'on' : ''}" data-act="tz_arp" aria-label="Arpeggio: off, up, up and down, random">${arpL}</button><button class="btn sm grow" data-act="tz_flip" aria-label="Flip the loop around the key: major chords turn minor and minor turn major (negative harmony)" ${TZ.path ? '' : 'disabled'}>FLIP</button></div>` : '';
  return `<div class="tonz" id="tz">${opts}${S.theme.strum !== 'off' && alone ? '<canvas id="tzs" aria-label="Strum strip: drag across to strum the chord"></canvas>' : ''}<canvas id="tzc" aria-label="Tonnetz: touch a triangle for its chord, slide across an edge to change one note"></canvas></div>`;   // the strip sits above the lattice; SET > PERFORMANCE can hide it
}

/* ---- v224: HEX (Hexagonal Lattice) play surface ----
   Two isomorphic layouts (toggled via HARM / WICKI):
   - Harmonic Table (flat-top): straight up = +7 (5th), up-right = +4 (Maj 3rd), down-right = -3 (Min 3rd).
   - Wicki-Hayden (pointy-top): right = +2 (whole tone), up-right = +7 (5th), up-left = +5 (4th), 2 rows up = +12 (octave).
   Multi-touch chords + drag-across-hexes strumming with Groovebox BUBBLE/TICK haptics and SCALE/ALL lock. */
const HEX = { touches: new Map(), counts: new Map(), flashes: [] };
function hexLayout(w, h) {
  const sc = SCALES[S.scale] || SCALES.Minor, allPlay = S.theme.glay === 'chrom' || sc.length >= 12;
  const wicki = S.theme.hlay === 'wicki';
  const pad = 4, R = Math.max(24, Math.min(44, Math.min((w - pad * 2) / 11.2, (h - pad * 2) / 6.6)));
  const s3 = Math.sqrt(3);
  const dx = wicki ? R * s3 : R * 1.5, dy = wicki ? R * 1.5 : R * s3;
  const rx = wicki ? R * s3 * 0.5 : R, ry = wicki ? R : R * s3 * 0.5;
  const nCols = Math.max(1, Math.floor((w - pad * 2 - rx * 2) / dx) + 1);
  const nRows = Math.max(1, Math.floor((h - pad * 2 - ry * 2) / dy) + 1);
  const cx = w * 0.5 + (nCols % 2 === 0 ? dx * 0.5 : 0), cy = h * 0.5 + (nRows % 2 === 0 ? dy * 0.5 : 0);
  const rBase = Math.ceil(h / (2 * dy)) + 1, qBase = Math.ceil(w / (2 * dx)) + 1;
  const qMax = wicki ? qBase + Math.ceil(rBase * 0.5) + 1 : qBase;
  const rMax = wicki ? rBase : rBase + Math.ceil(qBase * 0.5) + 1;
  const hexes = [];
  for (let q = -qMax; q <= qMax; q++) {
    for (let r = -rMax; r <= rMax; r++) {
      const x = wicki ? cx + (q + r * 0.5) * dx : cx + q * dx;
      const y = wicki ? cy + r * dy : cy + (r + q * 0.5) * dy;
      if (x - rx < pad || x + rx > w - pad || y - ry < pad || y + ry > h - pad) continue;
      const midi = 12 * (S.octave + 1) + S.root + (wicki ? q * 2 - r * 5 : -r * 7 - q * 3);
      if (midi < 24 || midi > 108) continue;
      const rel = ((midi - S.root) % 12 + 12) % 12;
      const inScale = sc.includes(rel);
      hexes.push({ q, r, x, y, R, midi, inScale, isRoot: rel === 0, playable: allPlay || inScale, key: q + ',' + r });
    }
  }
  if (hexes.length) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const hx of hexes) { if (hx.x < x0) x0 = hx.x; if (hx.x > x1) x1 = hx.x; if (hx.y < y0) y0 = hx.y; if (hx.y > y1) y1 = hx.y; }
    const ox = w * 0.5 - (x0 + x1) * 0.5, oy = h * 0.5 - (y0 + y1) * 0.5;
    for (const hx of hexes) { hx.x += ox; hx.y += oy; }
  }
  return { R, pointy: wicki, hexes };
}
function hexHit(L, x, y) {
  let best = null, bd = 1e9;
  for (const hx of L.hexes) { const d = Math.hypot(x - hx.x, y - hx.y); if (d < bd) { bd = d; best = hx; } }
  return best && bd <= L.R * 1.05 ? { hx: best, bd } : null;
}
function hexNoteOn(p, vel) {
  const ti = Math.min(7, S.track), prev = HEX.counts.get(p) || 0;
  HEX.counts.set(p, prev + 1);
  if (GB.ready) gbSend({ k: 'note', t: ti, n: p, v: vel || 0.84, g: -1 });
  else if (typeof toneBlip === 'function') toneBlip(p, 0.7);
  if (S.rec && S.playing) recordNote(p);
  if (typeof liveRow === 'function') liveRow(p, true);
  return ti;
}
function hexNoteOff(p, ti) {
  const n = (HEX.counts.get(p) || 1) - 1;
  if (n > 0) { HEX.counts.set(p, n); return; }
  HEX.counts.delete(p);
  if (GB.ready) gbSend({ k: 'off', t: ti, n: p });
  recordRelease(p);
  if (typeof liveRow === 'function') liveRow(p, false);
}
function hexDown(e, cv) {
  e.preventDefault();
  const id = e.pointerId, r = cv.getBoundingClientRect(), L = hexLayout(r.width, r.height);
  const x0 = e.clientX, y0 = e.clientY, trkIdx = S.track;
  const hit0 = hexHit(L, e.clientX - r.left, e.clientY - r.top);
  const start = hit0 && hit0.hx.playable ? hit0.hx : null;
  let cur = null;
  if (start) {
    const vel = Math.max(0.66, Math.min(0.96, 0.8 + (start.y - (e.clientY - r.top)) / (L.R * 4)));
    const ti = hexNoteOn(start.midi, vel);
    hapFeel('note');
    HEX.flashes.push({ x: start.x, y: start.y, at: performance.now() });
    cur = { key: start.key, midi: start.midi, ti, x: start.x, y: start.y };
    HEX.touches.set(id, cur);
  }
  if (exprCfgOf(tr()).rel !== 'hold') exprSet(trkIdx, 0);
  hexDraw(cv);
  const mv = ev => {
    if (ev.pointerId !== id) return;
    const exv = exprCalc(tr(), 'hex', ev.clientX - x0, ev.clientY - y0);
    exprSet(trkIdx, exv);
    const rc = cv.getBoundingClientRect(), x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    const LL = hexLayout(rc.width, rc.height), h = hexHit(LL, x, y);
    if (!h) { if (Math.abs(exv) > 0.01) hexDraw(cv); return; }
    const { hx, bd } = h;
    if (cur && hx.key === cur.key) {
      if (S.theme.htick === 'bubble') hapBubble(Math.min(1, bd / (LL.R * 0.866)));
      if (Math.abs(exv) > 0.01) hexDraw(cv);
      return;
    }
    if (!hx.playable) { if (Math.abs(exv) > 0.01) hexDraw(cv); return; }
    if (cur) hexNoteOff(cur.midi, cur.ti);
    const vel = Math.max(0.66, Math.min(0.96, 0.8 + (hx.y - y) / (LL.R * 4)));
    const ti = hexNoteOn(hx.midi, vel);
    if (S.theme.htick === 'bubble') hapPop();
    else if (S.theme.htick === 'swell') hapClick();
    else hapFeel('note');
    HEX.flashes.push({ x: hx.x, y: hx.y, at: performance.now() });
    cur = { key: hx.key, midi: hx.midi, ti, x: hx.x, y: hx.y };
    HEX.touches.set(id, cur);
    hexDraw(cv);
  };
  const up = ev => {
    if (ev.pointerId !== id) return;
    if (cur) hexNoteOff(cur.midi, cur.ti);
    HEX.touches.delete(id);
    if (HEX.touches.size === 0) exprRelease(tracks[trkIdx] || tr(), trkIdx);
    hexDraw(cv);
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function hexDraw(cv) {
  const s = setupCanvas(cv); if (!s) return;
  const { g, w, h } = s, L = hexLayout(w, h), col = tr().color || SK.ink, now = performance.now();
  const activeKeys = new Set([...HEX.touches.values()].map(t => t.key));
  const exMag = Math.abs(typeof exprVal === 'function' ? exprVal(tr()) : 0);
  const fsz = Math.max(10, Math.min(14, Math.round(L.R * 0.31))), aOff = L.pointy ? -Math.PI / 6 : 0;
  g.font = `${fsz}px 'Michroma', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const hx of L.hexes) {
    const on = activeKeys.has(hx.key);
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k + aOff, px = hx.x + (hx.R - 1.2) * Math.cos(a), py = hx.y + (hx.R - 1.2) * Math.sin(a);
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = on ? col : hx.isRoot ? col : hx.inScale ? SK.ink3 : SK.ledoff;
    g.globalAlpha = on ? 0.88 : hx.isRoot ? 0.28 : hx.inScale ? 0.16 : 0.08;
    g.fill();
    g.globalAlpha = on ? 1 : hx.playable ? 0.8 : 0.25;
    g.strokeStyle = on || hx.isRoot ? col : SK.ink3;
    g.lineWidth = on ? 2 : 1;
    g.stroke();
    if (on && exMag > 0.02) {
      g.strokeStyle = '#e8a855'; g.lineWidth = 2.5; g.globalAlpha = 0.9;
      g.beginPath(); g.arc(hx.x, hx.y, hx.R * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * exMag); g.stroke();
    }
    g.fillStyle = on ? '#000' : hx.isRoot ? SK.ink : hx.inScale ? SK.ink2 : SK.ink3;
    g.globalAlpha = on ? 1 : hx.playable ? 0.85 : 0.3;
    g.fillText(NOTE[((hx.midi % 12) + 12) % 12] + (Math.floor(hx.midi / 12) - 1), hx.x, hx.y);
    g.globalAlpha = 1;
  }
  HEX.flashes = HEX.flashes.filter(fl => now - fl.at < 220);
  for (const fl of HEX.flashes) {
    const p = (now - fl.at) / 220;
    g.strokeStyle = col; g.lineWidth = 2 * (1 - p); g.globalAlpha = 0.8 * (1 - p);
    g.beginPath(); g.arc(fl.x, fl.y, L.R * (0.45 + p * 0.65), 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
  }
  if (HEX.flashes.length) requestAnimationFrame(() => { if (document.getElementById('hxc') === cv) hexDraw(cv); });
}
function hexHtml() {
  const desc = S.theme.hlay === 'wicki'
    ? 'Hex Wicki-Hayden lattice: right is a whole tone, up-right a fifth, up-left a fourth. Drag across hexes to strum.'
    : 'Hex Harmonic Table: up is a fifth, up-right a major third, down-right a minor third. Drag across hexes to strum.';
  return `<div class="tonz" id="hx"><canvas id="hxc" aria-label="${desc}"></canvas></div>`;
}

/* HAPTIC LAB (SET > PERFORMANCE > TUNE BUBBLE): a strip of pads to slide across and a slider for every part of the BUBBLE haptics.
   Changes apply at once and are kept as the app's BUBBLE (S.theme.hk), so the sweet spot found here is the one the keys, pads, chord
   pads and Tonnetz use. Opening it switches the haptic tick to BUBBLE. */
const HK_UI = [
  ['start', 'TENSION STARTS', 0, .8, .05, v => v === 0 ? 'AT THE MIDDLE' : Math.round(v * 100) + '% OUT'],
  ['curve', 'BUILD (CURVE)', .5, 4, .1, v => v < 1 ? 'FAST, THEN EASES' : v === 1 ? 'EVEN' : 'SLOW, THEN STEEP'],
  ['pmin', 'SOFTEST PULSE', 4, 40, 1, v => v + ' MS'],
  ['pmax', 'STRONGEST PULSE', 10, 80, 1, v => v + ' MS'],
  ['gap0', 'SPACE AT FIRST', 20, 160, 5, v => v + ' MS'],
  ['gap1', 'SPACE AT THE EDGE', 5, 80, 1, v => v + ' MS'],
  ['sil', 'SILENCE BEFORE THE POP', 0, 120, 5, v => v + ' MS'],
  ['pop', 'POP', 5, 80, 1, v => v + ' MS'],
  ['quiet', 'QUIET AFTER THE POP', 0, 400, 10, v => v + ' MS'],
  ['sw', 'NEW NOTE STARTS', 0, 14, 1, v => v + ' PX PAST THE LINE'],
];
const HL_NOTES = [60, 62, 64, 65, 67, 69, 71, 72];
const hkText = () => { const k = hk(); return HK_UI.map(([n, , , , , f]) => `${n} ${k[n]}`).join(' · '); };
function hlabHtml() {
  const k = hk();
  return `<div class="lbl" style="margin-top:0">Haptic lab: BUBBLE</div><div class="hint" style="margin:0 0 6px">SLIDE ACROSS THE PADS, NUDGE THE SLIDERS. CHANGES APPLY AT ONCE AND ARE KEPT AS YOUR BUBBLE.</div>
  <div class="padgrid hlstrip" id="hlstrip" style="grid-template-rows:1fr;height:64px"><div class="padrow">${HL_NOTES.map(p => `<div class="pad inscale" data-hl="${p}">${NOTE[p % 12]}</div>`).join('')}</div></div>
  ${HK_UI.map(([n, label, lo, hi, step, f]) => `<div class="hkrow"><span class="hkl">${label}</span><input type="range" id="hk-${n}" data-hk="${n}" min="${lo}" max="${hi}" step="${step}" value="${k[n]}" aria-label="${label}"><span class="hkv" id="hkv-${n}">${f(k[n])}</span></div>`).join('')}
  <div class="chips" style="margin-top:6px"><button class="btn sm" data-act="hk_reset">RESET</button></div>
  <div class="hint" id="hkval" style="margin:6px 0 0;text-transform:none;user-select:text">${hkText()}</div>`;
}
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || el.dataset.hk === undefined) return;
  const n = el.dataset.hk, row = HK_UI.find(r => r[0] === n); S.theme.hk = Object.assign({}, S.theme.hk || {}, { [n]: +el.value });
  const v = document.getElementById('hkv-' + n); if (v) v.textContent = row[5](+el.value); const all = document.getElementById('hkval'); if (all) all.textContent = hkText();
  if (typeof applyTheme === 'function') applyTheme();
});
// the strip plays like the keys: a slide plays every pad it crosses, with the BUBBLE between them
document.addEventListener('pointerdown', e => {
  const pad = e.target.closest && e.target.closest('#hlstrip [data-hl]'); if (!pad) return;
  e.preventDefault(); e.stopPropagation(); const id = e.pointerId; let cur = pad; const rg = ridgeTrack(e.clientX, e.clientY);
  cur.classList.add('down'); blip(+cur.dataset.hl, .5);
  const mv = ev => {
    if (ev.pointerId !== id) return;
    const el = document.elementFromPoint(ev.clientX, ev.clientY), k = el && el.closest && el.closest('#hlstrip [data-hl]');
    if (!ridgeStep(rg, cur, k, ev.clientX, ev.clientY)) return;
    cur.classList.remove('down'); cur = k; k.classList.add('down'); blip(+k.dataset.hl, .5);
  };
  const up = ev => { if (ev.pointerId !== id) return; cur.classList.remove('down'); removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); };
  addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
}, true);

/* HAPTIC LAB for taps (SET > LOOK AND FEEL > HAPTIC LAB): one slider per kind of tick, how long it buzzes (0 = off). Moving a slider plays
   the tick at that strength, so you feel each step. When: the tick comes as the finger lands or as it lifts. */
const HAP_UI = [['note', 'NOTES'], ['move', 'TRACKS, PAGES, TOOLS'], ['pick', 'MOD CELLS AND STEPS'], ['play', 'PLAY, REC, MUTE'], ['launch', 'CLIPS AND SCENES'], ['hold', 'HOLD AND DRAG'], ['del', 'DELETE']];
let haplabAt = 0;
const hapLbl = v => +v ? v + ' MS' : 'OFF';
function haplabHtml() {
  const w = S.theme.hwhen === 'lift' ? 'lift' : 'press';
  return `<div class="lbl" style="margin-top:0">Haptic lab</div>
  ${HAP_UI.map(([k, l]) => `<div class="hkrow"><span class="hkl">${l}</span><input type="range" data-hms="${k}" min="0" max="60" step="1" value="${hapMs(k)}" aria-label="${l}"><span class="hkv" id="hmv-${k}">${hapLbl(hapMs(k))}</span></div>`).join('')}
  <div class="lbl">Tick</div><div class="chips"><button class="btn sm ${w === 'press' ? 'on' : ''}" data-act="hwhen:press">ON PRESS</button><button class="btn sm ${w === 'lift' ? 'on' : ''}" data-act="hwhen:lift">ON LIFT</button><button class="btn sm" data-act="hap_reset">RESET</button></div>`;
}
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || el.dataset.hms === undefined) return;
  const k = el.dataset.hms; S.theme.hms = Object.assign({}, S.theme.hms || {}, { [k]: +el.value });
  const v = document.getElementById('hmv-' + k); if (v) v.textContent = hapLbl(+el.value);
  const now = performance.now(); if (now - (haplabAt || 0) > 60) { haplabAt = now; hapFeel(k); } if (typeof applyTheme === 'function') applyTheme();
});

/* DRUMGEN_V2_START */
/* ============================ drum generators: GROOVE v2 + GRIDS (topographic drum map) ============================
   A drum track's clip can hold a drummer (the GEN page, +).
   GROOVE: a drummer layered on top of your clip's own steps (Style writes the A+B backbone; knobs add Fills, Variation, Ghosts,
   Rolls, Open hats, Drops, Feel, and Shuffle).
   GRIDS: Mutable Instruments Grids-inspired 5x5 bilinear topographic drum map — drag X/Y across 25 classic drum grooves and dial
   Kick, Snare, Hats density, Chaos, and Shuffle.
   Both render live #000 OLED visualizers, ghost cells on SEQ's #dgrid, and support instant deterministic PRINT TO SEQ.
   Pads: 0 kick, 1 snare, 2 clap, 3 closed hat, 4 open hat, 5 tom, 6 rim, 7 perc. */
const DRUMGEN = {};   // type -> { name, defs, step(t, g, st, bar, w) -> [[pad, vel, d?], ...], page(t, g, K) }
const GROOVE_STYLES = ['GARAGE', 'HOUSE', 'BREAKS', 'HALFTIME'];
const GROOVE_MAP = [
  {   // GARAGE: 2-step kick on 1 and skip before 4, snare+clap on 2 and 4, open hats on offbeats
    0: 'A.........A.....', 1: '....A.......A...', 2: '....B.......B...', 3: 'B...B...B...B...', 4: '..B...B...B...B.',
    6: '.......C......D.', 7: '.D.......C...D..', kick: '.......C.....D.D', hat: '.C.C.C.C.C.C.C.C', ghost: [11, 15, 6, 9, 2], swing: .55,
  },
  {   // HOUSE: four on the floor, clap on 2 and 4, open hats on offbeats
    0: 'A...A...A...A...', 2: '....A.......A...', 4: '..A...A...A...A.', 3: 'B...B...B...B...', 1: '............C...',
    7: '...C.......C.D..', kick: '...............D', hat: '.C.C.C.C.C.C.C.C', ghost: [7, 15, 10], swing: .15,
  },
  {   // BREAKS: breakbeat kick on 1 and the and of 3, snare on 2 and 4, eighth hats
    0: 'A.B.......A.....', 1: '....A.......A...', 3: 'A.A.A.A.A.A.A.A.', 4: '..............C.', 6: '..............D.',
    kick: '.......C...C....', snare: '.......C.C.....D', hat: '.D.D.D.D.D.D.D.D', ghost: [6, 9, 14, 3, 11], swing: .25,
  },
  {   // HALFTIME: kick on 1, snare on beat 3, room in between (dubstep, trap)
    0: 'A.........B.....', 1: '........A.......', 3: 'B.B.B.B.B.B.B.B.', 4: '..............C.', 6: '......D......D..',
    kick: '.......D........', hat: '.C.C.C.C.C.C.C.C', ghost: [3, 13, 11, 15], swing: .2,
  },
];
const GROOVE_TIER = { A: 255, B: 190, C: 120, D: 60 };
const GROOVE_EXTRA = { kick: 0, snare: 1, hat: 3 };
function grooveRows(map) {
  const rows = {}; for (const k in map) { const pad = GROOVE_EXTRA[k] ?? (/^\d$/.test(k) ? +k : -1); if (pad < 0) continue; const r = rows[pad] || (rows[pad] = Array(16).fill(0)); [...map[k]].forEach((c, i) => { r[i] = Math.max(r[i], GROOVE_TIER[c] || 0); }); }
  return rows;
}
const GROOVE_ROWS = GROOVE_MAP.map(grooveRows);
const dgRand = (seed, n) => { let x = (Math.imul(seed | 0, 2654435761) ^ Math.imul(n | 0, 40503)) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };
const grooveStyle = m => Math.max(0, Math.min(GROOVE_STYLES.length - 1, Math.round(m.style)));
const GROOVE_PHRASE = [2, 4, 8];
const grooveCi = g => { for (const t of tracks) { const k = t.clips.findIndex(c => c && c.gen === g); if (k >= 0) return [t, k]; } return [null, -1]; };
function grooveWrite(clip, si) {
  const rows = GROOVE_ROWS[si], L = clipLen(clip);
  clip.hits = clip.hits.map(() => Array(L).fill(false)); clip.hv = {}; clip.hm = {}; clip.hc = {};
  for (const pad in rows) { const r = rows[pad]; if (!clip.hits[pad]) continue;
    for (let i = 0; i < L; i++) { const w = r[i % 16]; if (w < GROOVE_TIER.B) continue; clip.hits[pad][i] = true;
      const hat = pad === '3' || pad === '4', v = w >= 255 ? .95 : .8; clip.hv[pad + ':' + i] = +(hat ? v * (i % 4 === 0 ? .9 : .72) : v).toFixed(2); } }
}
const grooveEmpty = clip => !clip.hits.some(r => r && r.some(Boolean));
function grooveEnsure(t, g) {
  if (g.type !== 'groove' || g.w) return; const k = t.clips.findIndex(c => c && c.gen === g); if (k < 0) return;
  g.m = Object.assign({}, DRUMGEN.groove.defs, g.m); if (grooveEmpty(t.clips[k])) grooveWrite(t.clips[k], grooveStyle(g.m)); g.w = 1;
}
function grooveMod(g, pad, st, bar) {
  const m = g.m, P = GROOVE_PHRASE[Math.max(0, Math.min(2, Math.round(m.phrase)))] || 4, last = bar % P === P - 1, R = n => dgRand(g.seed, bar * 977 + n);
  const fillOn = last && R(1) < m.fill, fillFrom = m.fill > .6 ? 8 : 12;
  if (fillOn && st >= fillFrom && (pad === 1 || pad === 2 || pad === 5)) return { skip: true };
  if (last && R(2) < m.drop) { const from = m.drop > .6 ? 8 : 12; if (st >= from && (pad === 0 || (m.drop > .8 && (pad === 3 || pad === 4)))) return { skip: true }; }
  if (pad === 3 && st % 4 === 2 && R(10 + st) < m.open * .6) return { skip: true, open: true };
  const f = m.feel, late = st % 2 ? m.shuffle * .55 : 0;
  return { mt: late + (f ? (R(30 + st * 8 + pad) - .5) * f * .16 : 0), dv: f ? (R(60 + st * 8 + pad) - .5) * f * .3 : 0 };
}

/* ---- GRIDS: 5x5 topographic drum map (25 classic patterns, 3 lanes [BD, SD, HH], hex 0..f -> 0..255 weight) ---- */
const GRIDS_HEX = s => [...s].map(c => parseInt(c, 16) * 17);
const GRIDS_RAW = [
  // Row 0: Four-on-the-floor (Minimal -> Deep House -> Classic House -> Acid -> Techno)
  ['f000c000f000c000', '0000e0000000e000', '60a060a060a060a0'],
  ['f000d000f000d020', '0000f0000000f004', '82d482d482d482d4'],
  ['f002e000f002e040', '0000f0020000f006', 'a4f4a4f4a4f4a4f6'],
  ['f020e010f020e060', '0000f0200010f030', 'c6f8c6f8c6f8c6fa'],
  ['f040f020f040f080', '0020f0000020f040', 'f8faf8faf8faf8fc'],
  // Row 1: Funk / Electro / 2-Step / UKG / Broken Techno
  ['f0040080c0040040', '0000f0020020f004', 'a4c4a4c4a4c4a4c6'],
  ['f0080040c0200060', '0000f0000000f020', 'c2a4c2a4c2a4c2e6'],
  ['f000004000c00020', '0000f0000000f000', '84d484d484d484d8'],
  ['f004002000d00240', '0000f0040200f024', 'a4e6a4e6a4e6a4f8'],
  ['f02000a000c04020', '0000f0200040f010', 'c6e4c6e4c6e4c6f8'],
  // Row 2: Boom-Bap -> Breaks -> Funky Drummer -> Amen -> Jungle
  ['f0000020a0400000', '0000f0020000f002', 'a284a284a284a286'],
  ['f060000000c00000', '0000f0040400f002', 'c4a4c4a4c4a4c4a6'],
  ['f040008000c00400', '0000f0060600f024', 'd6b6d6b6d6b6d6c8'],
  ['f0a0000000c04000', '0000f0080800f048', 'e6c6e6c6e6c6e6ea'],
  ['f080004000d00060', '0000f00a0a00f06a', 'f8d8f8d8f8d8f8fa'],
  // Row 3: Dub / Halftime / Trap / Footwork / Drum & Bass
  ['f000000000800000', '00000000f0000000', '80a080a080a080a0'],
  ['f000004000a00020', '00000000f0040020', 'a4c4a4c4a4c4c8e8'],
  ['f000006000a00040', '00000000f0000040', 'd8d8f8d8d8f8fafa'],
  ['f00800c000800c00', '00000040f0000080', 'c4e4c4e4c4e4c4e6'],
  ['f000000000e00020', '0000f0000000f006', 'e6f6e6f6e6f6e6fa'],
  // Row 4: Afro/Clave -> Polyrhythm -> Industrial -> Syncopated -> IDM Glitch
  ['f00600c000600040', '0000a00800c00060', 'a6c4a6c4a6c4a6c6'],
  ['f008008000c00800', '004000c00400c020', 'c2a6c2a6c2a6c2a8'],
  ['f040c020f020c060', '0080f0040080f040', 'e4c4e4c4e4c4e4f8'],
  ['f02008c00400a040', '0040e0200840e020', 'd4b8d4b8d4b8d4fa'],
  ['f04802a00620c048', '0260d0480480d064', 'f4c8e6a8f4c8e6fa'],
];
const GRIDS_NODES = GRIDS_RAW.map(r => r.map(GRIDS_HEX));
const GRIDS_LABELS = [[.12, .12, 'HOUSE'], [.88, .12, 'TECHNO'], [.5, .5, 'BREAKS'], [.14, .86, 'HALFTIME'], [.88, .86, 'IDM']];
function gridsRead(x, y, ch, st) {
  const fx = clamp01(x) * 4, fy = clamp01(y) * 4;
  const x0 = Math.min(3, Math.floor(fx)), y0 = Math.min(3, Math.floor(fy));
  const tx = fx - x0, ty = fy - y0;
  const n00 = GRIDS_NODES[y0 * 5 + x0][ch][st], n10 = GRIDS_NODES[y0 * 5 + x0 + 1][ch][st];
  const n01 = GRIDS_NODES[(y0 + 1) * 5 + x0][ch][st], n11 = GRIDS_NODES[(y0 + 1) * 5 + x0 + 1][ch][st];
  return (n00 * (1 - tx) + n10 * tx) * (1 - ty) + (n01 * (1 - tx) + n11 * tx) * ty;
}

function dgRefreshVisuals(t, g) {
  if (g.type === 'groove') { const cv = document.getElementById('grvcv'); if (cv) drawGrooveCanvas(cv, g, t); }
  else if (g.type === 'grids') { const cv = document.getElementById('grdxy'); if (cv) drawGridsCanvas(cv, g, t); }
  if (S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid();
}

DRUMGEN.groove = {
  name: 'GROOVE', layer: true, defs: { style: 0, phrase: 1, fill: .45, vary: .15, ghost: .25, roll: .2, open: 0, drop: 0, feel: .2, shuffle: .55 },
  step(t, g, st, bar, w) {
    const m = g.m, si = grooveStyle(m), map = GROOVE_MAP[si], rows = GROOVE_ROWS[si], out = [], R = n => dgRand(g.seed, bar * 977 + n);
    w = w || (pad => (rows[pad] && rows[pad][st] >= GROOVE_TIER.B ? 1 : 0));
    const P = GROOVE_PHRASE[Math.max(0, Math.min(2, Math.round(m.phrase)))] || 4, last = bar % P === P - 1;
    const fill = last && R(1) < m.fill, fillFrom = m.fill > .6 ? 8 : 12;
    if (fill && st >= fillFrom) {
      const k = st - fillFrom, n = 16 - fillFrom, up = .5 + .45 * k / (n - 1), shape = Math.floor(R(3) * 3);
      if (shape === 0) out.push([1, up]);
      else if (shape === 1) out.push([k % 3 === 2 ? 1 : 5, up]);
      else { if (k % 2 === 0) out.push([1, up]); else out.push([5, up * .8]); if (k === n - 1) out.push([2, .9]); }
      return out;
    }
    for (const pad in rows) { const v = rows[pad][st]; if (!v || v >= GROOVE_TIER.B || w(+pad)) continue; if (R(100 + st * 8 + +pad) < m.vary * (v >= 120 ? .6 : .3)) out.push([+pad, v >= 120 ? .62 : .5]); }
    const gn = Math.round(m.ghost * map.ghost.length), gi = map.ghost.indexOf(st);
    if (gi >= 0 && gi < gn && !w(1) && !out.some(h => h[0] === 1)) out.push([1, .2 + .08 * R(200 + st)]);
    if (w(3) && R(300 + st) < m.roll * (st >= 12 ? .7 : .25)) { const tri = m.roll > .7 && R(301 + st) < .5; (tri ? [1 / 3, 2 / 3] : [.5]).forEach(d => out.push([3, .45, d])); }
    if (w(3) && grooveMod(g, 3, st, bar).open) out.push([4, .72]);
    return out;
  },
  page(t, g, K) {
    grooveEnsure(t, g); const m = g.m, si = grooveStyle(m), ph = Math.round(m.phrase), showGrid = !S.dockOpen;
    if (showGrid) requestAnimationFrame(() => { const cv = document.getElementById('grvcv'); if (cv) drawGrooveCanvas(cv, g, t); });
    return `<div class="grv-rails"><div class="seg-rail grv-sty">${GROOVE_STYLES.map((n, i) => `<button class="btn sm ${i === si ? 'on' : ''}" data-act="gx_style:${i}">${n}</button>`).join('')}</div><div class="grv-phr-row"><span class="grv-plbl">PHRASE</span><div class="seg-rail grv-phr">${GROOVE_PHRASE.map((n, i) => `<button class="btn sm ${i === ph ? 'on' : ''}" data-act="gx_fevery:${i}">${n} BARS</button>`).join('')}</div></div></div>
    ${showGrid ? '<div class="grvbox"><canvas id="grvcv" class="grvcv" aria-label="GROOVE live phrase and hit monitor"></canvas></div>' : ''}
    <div class="knobs" style="padding-top:3px;grid-template-columns:repeat(4,1fr)">${K('Fill', 'fill', 'T:grFill')}${K('Variation', 'vary', 'T:grVary')}${K('Ghosts', 'ghost', 'T:grGhost')}${K('Rolls', 'roll', 'T:grRoll')}</div>
    <div class="knobs" style="padding-top:2px;grid-template-columns:repeat(4,1fr)">${K('Open', 'open', 'T:grOpen')}${K('Drops', 'drop', 'T:grDrop')}${K('Feel', 'feel', 'T:grFeel')}${K('Shuffle', 'shuffle', 'T:grShuf')}</div>`;
  },
};

DRUMGEN.grids = {
  name: 'GRIDS', layer: false, defs: { x: .25, y: .35, bd: .55, sd: .5, hh: .65, chaos: .12, shuffle: .15 },
  step(t, g, st, bar) {
    const m = g.m, out = [], R = n => dgRand(g.seed, bar * 977 + n), ch = m.chaos || 0;
    const dens = [m.bd ?? .55, m.sd ?? .5, m.hh ?? .65];
    const pads = [0, 1, 3];
    for (let lane = 0; lane < 3; lane++) {
      const d = dens[lane]; if (d <= .01) continue;
      const base = gridsRead(m.x ?? .25, m.y ?? .35, lane, st);
      const jitter = ch ? (R(50 + st * 4 + lane) - .5) * ch * 110 : 0;
      const lvl = Math.max(0, Math.min(255, base + jitter));
      const thresh = (1 - d) * 245;
      if (lvl > thresh) {
        const vel = +(Math.max(.28, Math.min(1, .36 + (lvl - thresh) / Math.max(40, 255 - thresh) * .64))).toFixed(2);
        const pad = lane === 2 && st % 4 === 2 && lvl > 215 && d > .6 ? 4 : pads[lane];
        out.push([pad, vel]);
      }
    }
    return out;
  },
  page(t, g, K) {
    requestAnimationFrame(() => { const cv = document.getElementById('grdxy'); if (cv) drawGridsCanvas(cv, g, t); });
    return `<div class="grdbox"><canvas id="grdxy" class="grdxy" aria-label="GRIDS 2D topographic drum map — drag X and Y"></canvas></div>
    <div class="knobs" style="padding-top:4px;grid-template-columns:repeat(3,1fr)">${K('Kick', 'bd', 'T:gdKick')}${K('Snare', 'sd', 'T:gdSnare')}${K('Hats', 'hh', 'T:gdHats')}</div>
    <div class="knobs" style="padding-top:2px;grid-template-columns:repeat(3,1fr)">${K('Chaos', 'chaos', 'T:paJit')}${K('Shuffle', 'shuffle', 'T:grShuf')}<div class="knob gdicew"><span class="kl">ROLL</span><button class="gdice" data-act="gx_dice" aria-label="Jump to random map groove"><canvas class="gdice-cv" width="48" height="48" data-die="${(g.seed || 1) % 6}"></canvas></button><div class="kbar" style="opacity:.28"><u style="width:100%"></u></div></div></div>`;
  },
};

/* ---- Live OLED visualizers for GROOVE and GRIDS ---- */
function drawGrooveCanvas(cv, g, t) {
  const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d'); ctx.save(); ctx.scale(dpr, dpr);
  const w = r.width, h = r.height, col = (t && t.color) || '#f0913d';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  const m = Object.assign({}, DRUMGEN.groove.defs, g.m);
  const P = GROOVE_PHRASE[Math.max(0, Math.min(2, Math.round(m.phrase)))] || 4;
  const bar = S.bar || 0, barInP = bar % P, last = barInP === P - 1, R = n => dgRand(g.seed || 1, bar * 977 + n);
  const fillOn = last && R(1) < m.fill, dropOn = last && R(2) < m.drop;
  const live = S.playing && g.on && typeof genPlaying === 'function' && genPlaying(t) === g;
  const curSt = live ? (S.step % 16) : -1;

  // Top telemetry header: phrase bar pips + FILL / DROP badges
  const topH = 17;
  ctx.font = '700 8.5px monospace'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillText(`BAR ${barInP + 1}/${P}`, 7, topH / 2 + 1);
  const pipX0 = 56, pipW = Math.min(14, (w - 150) / P - 3);
  for (let i = 0; i < P; i++) {
    ctx.fillStyle = i === barInP ? (last && (fillOn || dropOn) ? '#ffaa33' : col) : 'rgba(255,255,255,.15)';
    ctx.fillRect(pipX0 + i * (pipW + 3), 6, pipW, 5);
  }
  // Status badges on right
  let bx = w - 6;
  const drawBadge = (txt, active, clr) => {
    const bw = txt.length * 5.6 + 8; bx -= bw;
    ctx.fillStyle = active ? clr : 'rgba(255,255,255,.07)';
    ctx.fillRect(bx, 3.5, bw, 11);
    ctx.fillStyle = active ? '#000' : 'rgba(255,255,255,.28)';
    ctx.fillText(txt, bx + 4, 9.5);
    bx -= 4;
  };
  drawBadge('DROP', dropOn, '#ff5555');
  drawBadge('FILL', fillOn, '#ffaa33');
  ctx.strokeStyle = 'rgba(255,255,255,.1)'; ctx.beginPath(); ctx.moveTo(0, topH); ctx.lineTo(w, topH); ctx.stroke();

  // 4-lane 16-step matrix: BD (0), SD (1/2/5), HH (3/4), EX (6/7)
  const clip = t && t.clips && t.clips.find(c => c && c.gen === g);
  const prev = drumGenPreview(g, clip, bar);
  const lblW = 20, gx = lblW + 2, gw = w - gx - 6, gy = topH + 4, gh = h - gy - 4;
  const lanes = [['BD', [0]], ['SD', [1, 2, 5]], ['HH', [3, 4]], ['EX', [6, 7]]];
  const rowH = gh / 4, cw = gw / 16;
  lanes.forEach(([nm, pads], ri) => {
    const ry = gy + ri * rowH;
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = '700 7.5px monospace'; ctx.fillText(nm, 5, ry + rowH / 2 + .5);
    for (let st = 0; st < 16; st++) {
      const cx = gx + st * cw, ch = Math.max(3, rowH - 3);
      const hasClip = clip && pads.some(p => clip.hits[p] && clip.hits[p][st]);
      let gv = 0, skipped = false;
      for (const p of pads) { const v = prev.get(p + ':' + st); if (v === -1) skipped = true; else if (v > gv) gv = v; }
      ctx.fillStyle = st % 4 === 0 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.03)';
      ctx.fillRect(cx + 1, ry + 1, cw - 2, ch);
      if (hasClip && !skipped) {
        ctx.fillStyle = col; ctx.globalAlpha = .9; ctx.fillRect(cx + 1, ry + 1, cw - 2, ch); ctx.globalAlpha = 1;
      } else if (hasClip && skipped) {
        ctx.strokeStyle = 'rgba(255,85,85,.6)'; ctx.lineWidth = 1; ctx.strokeRect(cx + 1.5, ry + 1.5, cw - 3, ch - 1);
      }
      if (gv > 0) {
        ctx.fillStyle = fillOn && st >= (m.fill > .6 ? 8 : 12) ? '#ffaa33' : '#fff';
        ctx.globalAlpha = .35 + gv * .65;
        ctx.fillRect(cx + 2, ry + 2, Math.max(2, cw - 4), Math.max(2, ch - 2));
        ctx.globalAlpha = 1;
      }
    }
  });
  if (curSt >= 0) {
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fillRect(gx + curSt * cw, gy, cw, gh);
    ctx.fillStyle = '#fff'; ctx.fillRect(gx + curSt * cw, gy - 2, cw, 2);
  }
  ctx.restore();
}

function drawGridsCanvas(cv, g, t) {
  const r = cv.getBoundingClientRect(); if (!r.width || !r.height) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d'); ctx.save(); ctx.scale(dpr, dpr);
  const w = r.width, h = r.height, col = (t && t.color) || '#f0913d';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  const m = Object.assign({}, DRUMGEN.grids.defs, g.m), mx = clamp01(m.x ?? .25), my = clamp01(m.y ?? .35);
  const stripH = 26, mapH = Math.max(32, h - stripH);

  // Subtle 5x5 topographic grid + node dots
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const gx = (i / 4) * w, gy = (i / 4) * mapH;
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, mapH); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
  }
  for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 5; gx++) {
    const px = 8 + (gx / 4) * (w - 16), py = 8 + (gy / 4) * (mapH - 16);
    const dist = Math.hypot(gx / 4 - mx, gy / 4 - my), near = Math.max(0, 1 - dist * 1.6);
    ctx.fillStyle = near > .2 ? col : 'rgba(255,255,255,.22)';
    ctx.globalAlpha = .25 + near * .75;
    ctx.beginPath(); ctx.arc(px, py, 1.4 + near * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Genre landmark labels
  ctx.font = '700 7.5px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  GRIDS_LABELS.forEach(([lx, ly, txt]) => {
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.fillText(txt, lx * w, ly * mapH);
  });

  // Glowing X/Y crosshair reticle
  const rx = 8 + mx * (w - 16), ry = 8 + my * (mapH - 16);
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx, mapH); ctx.moveTo(0, ry); ctx.lineTo(w, ry); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(rx, ry, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '700 8px monospace';
  ctx.fillText(`X:${Math.round(mx * 100)} Y:${Math.round(my * 100)}`, w - 6, 9);

  // Bottom 3-row live BD/SD/HH 16-step strip
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.moveTo(0, mapH); ctx.lineTo(w, mapH); ctx.stroke();
  const bar = S.bar || 0, prev = drumGenPreview(g, null, bar);
  const live = S.playing && g.on && typeof genPlaying === 'function' && genPlaying(t) === g;
  const curSt = live ? (S.step % 16) : -1;
  const lblW = 20, sx = lblW + 2, sw = w - sx - 6, cw = sw / 16, rowH = (stripH - 4) / 3;
  ctx.textAlign = 'left';
  [['BD', [0]], ['SD', [1]], ['HH', [3, 4]]].forEach(([nm, pads], ri) => {
    const y0 = mapH + 2 + ri * rowH;
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = '700 7px monospace'; ctx.fillText(nm, 5, y0 + rowH / 2 + .5);
    for (let st = 0; st < 16; st++) {
      let gv = 0; for (const p of pads) { const v = prev.get(p + ':' + st); if (v > gv) gv = v; }
      ctx.fillStyle = gv > 0 ? (ri === 0 ? col : ri === 1 ? '#fff' : '#8fd3ff') : (st % 4 === 0 ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.04)');
      ctx.globalAlpha = gv > 0 ? (.35 + gv * .65) : 1;
      ctx.fillRect(sx + st * cw + 1, y0 + 1, Math.max(2, cw - 2), Math.max(2, rowH - 2));
    }
  });
  ctx.globalAlpha = 1;
  if (curSt >= 0) { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(sx + curSt * cw, mapH + 1, cw, stripH - 2); }
  ctx.restore();
}

function drumGenPaint(t, g) {
  if (g.type === 'groove') { const cv = document.getElementById('grvcv'); if (cv) drawGrooveCanvas(cv, g, t); }
  else if (g.type === 'grids') { const cv = document.getElementById('grdxy'); if (cv) drawGridsCanvas(cv, g, t); }
}

/* ---- Preview map for SEQ #dgrid ghost cells & OLED strips ---- */
function drumGenPreview(g, clip, bar) {
  const out = new Map();
  if (!g || !DRUMGEN[g.type]) return out;
  const D = DRUMGEN[g.type], m = Object.assign({}, D.defs, g.m), g0 = Object.assign({}, g, { m, seed: g.seed || 1 });
  const b = bar || 0;
  for (let st = 0; st < 16; st++) {
    const w = D.layer && clip ? (pad => (clip.hits[pad] && clip.hits[pad][st % clipLen(clip)] ? 1 : 0)) : undefined;
    if (D.layer && clip) {
      for (let p = 0; p < 8; p++) {
        if (clip.hits[p] && clip.hits[p][st % clipLen(clip)]) {
          const md = grooveMod(g0, p, st, b);
          if (md && md.skip) out.set(p + ':' + st, -1);
        }
      }
    }
    const hits = D.step(null, g0, st, b, w);
    hits.forEach(([pad, vel]) => {
      const k = pad + ':' + st, cur = out.get(k);
      if (cur === undefined || cur < 0 || vel > cur) out.set(k, vel);
    });
  }
  return out;
}

/* ---- Deterministic PRINT TO SEQ: bakes N bars of GROOVE or GRIDS into a regular drumClip ---- */
function drumGenBake(g, srcClip, bars) {
  const D = DRUMGEN[g.type], nBars = Math.max(1, Math.min(4, bars || 1)), L = nBars * 16;
  const clip = { hits: Array.from({ length: PADS.length }, () => Array(L).fill(false)), hv: {}, hm: {}, hr: {}, hc: {}, notes: [], auto: {} };
  if (!D) return clip;
  const m = Object.assign({}, D.defs, g.m), g0 = Object.assign({}, g, { m, seed: g.seed || 1 });
  const srcL = srcClip ? clipLen(srcClip) : 16;
  for (let bar = 0; bar < nBars; bar++) {
    for (let st = 0; st < 16; st++) {
      const absS = bar * 16 + st, ci = absS % srcL;
      const late = st % 2 && m.shuffle !== undefined ? m.shuffle * .55 : 0;
      if (D.layer && srcClip) {
        for (let p = 0; p < PADS.length; p++) {
          if (!srcClip.hits[p] || !srcClip.hits[p][ci]) continue;
          const md = grooveMod(g0, p, st, bar);
          if (md && md.skip) continue;
          clip.hits[p][absS] = true;
          const baseV = srcClip.hv && srcClip.hv[p + ':' + ci] !== undefined ? srcClip.hv[p + ':' + ci] : .85;
          clip.hv[p + ':' + absS] = +Math.max(.1, Math.min(1, baseV + (md ? md.dv || 0 : 0))).toFixed(2);
          const mt = (srcClip.hm && srcClip.hm[p + ':' + ci] || 0) + (md ? md.mt || 0 : 0);
          if (Math.abs(mt) > .02) clip.hm[p + ':' + absS] = +Math.max(-.5, Math.min(.5, mt)).toFixed(2);
        }
      }
      const w = D.layer && srcClip ? (pad => (srcClip.hits[pad] && srcClip.hits[pad][ci] ? 1 : 0)) : undefined;
      const hits = D.step(null, g0, st, bar, w);
      let rollCount = 0;
      hits.forEach(([pad, vel, d]) => {
        if (pad < 0 || pad >= PADS.length) return;
        if (d > 0) { rollCount++; clip.hits[pad][absS] = true; clip.hr[pad + ':' + absS] = Math.min(4, rollCount + 1); return; }
        clip.hits[pad][absS] = true;
        clip.hv[pad + ':' + absS] = +Math.max(.1, Math.min(1, vel)).toFixed(2);
        if (late > .02) clip.hm[pad + ':' + absS] = +Math.min(.5, late).toFixed(2);
      });
    }
  }
  return clip;
}

function drumGenStep(t, i, g) {
  const D = DRUMGEN[g.type]; if (!D) return;
  g.m = Object.assign({}, D.defs, g.m); if (!g.seed) g.seed = genSeed(); if (D.layer) grooveEnsure(t, g);
  const st = S.step % 16, bar = S.bar || 0, clip = D.layer && t.clips[t.play];
  const ci = clip ? ((((S.bar || 0) * 16 + S.step - (t.start || 0)) % clipLen(clip)) + clipLen(clip)) % clipLen(clip) : 0;
  const hits = D.step(t, g, st, bar, clip ? pad => (clip.hits[pad] && clip.hits[pad][ci] ? 1 : 0) : undefined), late = st % 2 && g.m.shuffle !== undefined ? g.m.shuffle * .55 : 0;
  hits.forEach(([pad, v, d]) => { GB.mt = late + (d || 0); try { gbPad(t, pad, v); } finally { GB.mt = 0; } });
  (g._hits || (g._hits = []))[st] = hits.map(h => h[0]);
}
function grooveFireMod(t, pad) { const g = typeof genPlaying === 'function' && genPlaying(t); if (!g || !DRUMGEN[g.type] || !DRUMGEN[g.type].layer) return null; g.m = Object.assign({}, DRUMGEN[g.type].defs, g.m); if (!g.seed) g.seed = genSeed(); return grooveMod(g, pad, S.step % 16, S.bar || 0); }

function drumPageGen(t) {
  const g = genOf(t), k = curClipIdx(t), types = Object.keys(DRUMGEN), chip = (act, label, on, w) => `<button class="btn sm ${on ? 'on' : ''}" data-act="${act}" style="flex:${w || '1 1 22%'}">${label}</button>`;
  if (!g || !DRUMGEN[g.type]) return `<div class="lbl" style="margin-top:0">Drummer: clip ${k + 1}</div><div class="hint" style="margin:2px 0 8px">TURN CLIP ${k + 1} INTO A DRUMMER: GROOVE LAYERS FILLS &amp; GHOSTS ON YOUR BEAT; GRIDS MORPHS A 2D MAP OF 25 DRUM PATTERNS.</div><div class="chips">${types.map(ty => `<button class="btn" style="flex:1" data-act="gx_add:${ty}">${DRUMGEN[ty].name}</button>`).join('')}<button class="btn" style="flex:1" data-act="gx_add:voice">BEATBOX</button></div>`;
  g.m = Object.assign({}, DRUMGEN[g.type].defs, g.m);
  const modeNm = g.type === 'grids' ? 'Grids' : 'Groove';
  const pb = S.gBars || 2, dockOpen = !!S.dockOpen, cfgOpen = !dockOpen || !!S.gCfg, hasFree = sessFreeRow(t, k) >= 0;
  const head = `<div class="ghead"><button class="gtitle ${g.on ? '' : 'off'}" data-act="gx_clip" aria-label="Change drummer mode"><b>${modeNm}</b><i>${S.gClip ? '▴' : '▾'}</i></button><div class="ghead-r">${g.type === 'groove' ? `<button class="btn sm" data-act="gx_dice" aria-label="Roll new variation">DICE</button>` : ''}${chip('gx_on:' + (g.on ? 0 : 1), g.on ? 'ON' : 'OFF', g.on, '0 0 42px')}${dockOpen ? chip('gx_cfg', cfgOpen ? 'PRINT ▴' : 'PRINT ▾', !!S.gCfg, '0 0 auto') : ''}</div></div>${S.gClip ? `<div class="gmdraw gclipdraw">
    <div class="chips" style="margin-bottom:6px">${types.map(ty => chip('gx_type:' + ty, DRUMGEN[ty].name, g.type === ty)).join('')}${chip('gx_type:voice', 'BEATBOX', false)}</div>
    <button class="opt" data-act="gx_del"><div class="opt-top"><b>BACK TO A DRUM CLIP</b></div><span>Removes the drummer from clip ${k + 1}. Your clip steps stay.</span></button></div>` : ''}${g.printed !== undefined && g.printed !== null ? `<div class="hint" style="margin:2px 0 0">LAST PRINT IS IN CLIP ${g.printed + 1}</div>` : ''}`;
  const K = (n, key, gl) => knob(n, () => g.m[key], v => { g.m[key] = v; dgRefreshVisuals(t, g); }, { glyph: gl, def: DRUMGEN[g.type].defs[key], key: 'Gen ' + n.toLowerCase(), size: 48 });
  const step = (id, label, opts, cur) => `<div class="gstep" data-gs="${id}"><span>${label}</span><div class="gsc" style="--n:${opts.length}">${opts.map((o, q) => `<b class="${q === cur ? 'on' : ''}" data-q="${q}">${o}</b>`).join('')}</div></div>`;
  const foot = cfgOpen ? `<div class="gmdraw grv-foot" style="margin-top:5px"><div class="gsteps">${step('bars', 'PRINT BARS', ['1', '2', '4'], Math.max(0, [1, 2, 4].indexOf(pb)))}</div><div class="rowline" style="margin-top:5px"><button class="btn sm grow" data-act="gx_print:${pb}" ${hasFree ? '' : 'disabled'}>PRINT ${pb} BAR${pb > 1 ? 'S' : ''} TO SEQ</button></div></div>` : '';
  return head + DRUMGEN[g.type].page(t, g, K) + foot;
}
HAS.drummers = true;
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || el.dataset.dg === undefined) return; const g = genOf(tr()); if (!g) return;
  g.m[el.dataset.dg] = +el.value;
  if (typeof histPush === 'function') histPush(); renderPage('');
});
/* GRIDS 2D X/Y topographic map drag handler */
addEventListener('pointerdown', e => {
  const cv = e.target && e.target.id === 'grdxy' ? e.target : null; if (!cv) return;
  e.preventDefault(); e.stopPropagation();
  const t = tr(), g = genOf(t); if (!g || g.type !== 'grids') return;
  g.m = Object.assign({}, DRUMGEN.grids.defs, g.m);
  const id = e.pointerId;
  const setXY = ev => {
    const rb = cv.getBoundingClientRect(), stripH = 26, mapH = Math.max(24, rb.height - stripH);
    g.m.x = +clamp01((ev.clientX - rb.left - 8) / Math.max(1, rb.width - 16)).toFixed(3);
    g.m.y = +clamp01((ev.clientY - rb.top - 8) / Math.max(1, mapH - 16)).toFixed(3);
    drawGridsCanvas(cv, g, t);
    if (S.panes && S.panes.seq && typeof paintDgrid === 'function') paintDgrid();
  };
  setXY(e);
  if (typeof hapFeel === 'function') hapFeel('pick');
  const mv = ev => { if (ev.pointerId === id) setXY(ev); };
  const up = ev => { if (ev.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (typeof histPush === 'function') histPush(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}, true);
function drummerParams(t, l) {
  const g = genPlaying(t) || genOf(t); if (!g || !DRUMGEN[g.type]) return;
  const names = { dens: 'Density', ghost: 'Ghosts', shuffle: 'Shuffle', fill: 'Fill', vary: 'Variation', roll: 'Rolls', open: 'Open', drop: 'Drops', feel: 'Feel', x: 'Map X', y: 'Map Y', bd: 'Kick', sd: 'Snare', hh: 'Hats', chaos: 'Chaos' };
  Object.keys(DRUMGEN[g.type].defs).filter(k => names[k]).forEach(key => l.push({ k: 'Gen ' + names[key].toLowerCase(), def: DRUMGEN[g.type].defs[key], get: () => (g.m[key] ?? DRUMGEN[g.type].defs[key]), set: v => { g.m[key] = v; } }));
}
function grooveAct(act, x) {
  const t = tr(), g = genOf(t); if (!g || g.type !== 'groove') return; g.m = Object.assign({}, DRUMGEN.groove.defs, g.m);
  if (act === 'gx_fevery') g.m.phrase = +x;
  else { g.m.style = +x; g.m.shuffle = GROOVE_MAP[grooveStyle(g.m)].swing; const c = t.clips.find(c => c && c.gen === g); if (c) grooveWrite(c, +x); g.w = 1; if (S.panes.seq) renderSeqOnly() || renderDock(); }
  if (typeof histPush === 'function') histPush(); renderPage('');
}
/* DRUMGEN_V2_END */

/* ============================ cats: three little pixel cats that dance on the beat (SET > CATS, all off to start) ============================
   Two orange cats and a snowshoe. Header buddy: a cat in the header where the CPU number sits (it pants when the CPU runs hot).
   Rain screen: after a while without a touch, falling numbers at the tempo with all three dancing; a tap wakes it.
   One cat per bus: on the rain screen each cat dances only while its bus (A, B, C) is playing. Peeks: now and then while playing,
   a cat peeks up from the bottom corner of the screen. */
const CAT_ROWS = [
  '..k..........k..',
  '..kk........kk..',
  '..kok......kok..',
  '..kook....kook..',
  '..koookkkkoook..',
  '.kooooooooooook.',
  '.koeeooooooeeok.',
  '.koexoooooexook.',
  '.koooooppoooook.',
  '..kooowwwwoook..',
  '...kkoooooookk..',
  '..kooooooooook..',
  '.kooooooooooook.',
  '.kooooooooooook.',
  '.kowwoooooowwok.',
  '..kkkkkkkkkkkk..',
];
const CAT_KINDS = [
  { name: 'ORANGE 1', o: '#f0913d', d: '#b4531a', w: '#fff1dc', e: '#b9e05a', p: '#f29aa0', marks: [[6, 4], [7, 5], [8, 5], [9, 4], [5, 5], [10, 5], [3, 11], [3, 12], [12, 11], [12, 12], [2, 13], [13, 13]] },
  { name: 'ORANGE 2', o: '#f5a24d', d: '#c76a24', w: '#fff6e8', e: '#f2c94c', p: '#f7a8ae', marks: [[7, 4], [8, 4]], chest: true },
  { name: 'SNOWSHOE', o: '#efe2c8', d: '#5a4030', w: '#ffffff', e: '#6fb6ff', p: '#e7a0a0', point: true,
    marks: [[3, 2], [12, 2], [3, 3], [4, 3], [11, 3], [12, 3], [6, 7], [7, 7], [8, 7], [9, 7], [6, 8], [9, 8], [5, 8], [10, 8], [7, 6], [8, 6]] },
];
const catOpt = k => (S.theme || {})[k] || 'off';
const catBeat = () => (S.bar * 16 + S.step + S.sub / 4) / 4 + (S.playing ? 0 : 0);   // beats, from the sequencer's own clock
function catPose(b, dancing, i) {   // a bob on every beat, the head tilting every other beat, an ear on the one, the tail on the off-beat
  if (!dancing) { const n = performance.now() + (i || 0) * 900; return { blink: (n % 2600) < 160 && Math.floor(n / 2600) % 3 === 0 }; }
  const ph = b % 1, n = Math.floor(b) + (i || 0);
  return { bob: ph < .18 ? 1 : 0, tilt: n % 2 ? 1 : -1, ear: Math.floor(b) % 4 === 0 && ph < .3, tail: Math.floor(b * 2) % 2 ? 1 : -1, paw: n % 4 === 2 && ph < .5, blink: n % 7 === 3 && ph > .6 };
}
function catDraw(g, ci, x, y, s, P) {
  const C = CAT_KINDS[ci], ink = catOpt('catStyle') === 'ink', IN = (typeof SK !== 'undefined' && SK.ink) || '#9fe8c8';
  const col = ch => ink ? ({ k: IN, o: null, d: 'rgba(159,232,200,.35)', w: 'rgba(159,232,200,.6)', e: IN, x: '#000', p: 'rgba(159,232,200,.6)', m: '#000' })[ch]
    : ({ k: '#120c08', o: C.o, d: C.d, w: C.w, e: C.e, x: '#120c08', p: C.p, m: '#5a1d1d' })[ch];
  const marks = new Set(C.marks.map(([a, b]) => a + ',' + b)); P = P || {};
  const px = (cx, cy, ch) => { const c = col(ch); if (!c) return; g.fillStyle = c; g.fillRect(Math.round(x + cx * s), Math.round(y + cy * s), Math.ceil(s), Math.ceil(s)); };
  for (let r = 0; r < 16; r++) {
    const head = r < 10, dx = head ? (P.tilt || 0) : 0, dy = (P.bob || 0) * (head ? 1 : r > 12 ? 0 : .5);
    for (let c = 0; c < 16; c++) {
      let ch = CAT_ROWS[r][c]; if (ch === '.') continue;
      if (r === 0 && P.ear && c < 8) continue;   // the left ear flicks flat
      if (ch === 'o' && marks.has(c + ',' + r)) ch = 'd';
      if (ch === 'o' && C.chest && r >= 11 && r <= 13 && c >= 6 && c <= 9) ch = 'w';
      if ((ch === 'e' || ch === 'x') && P.blink) ch = r === 7 ? 'k' : 'o';
      if (P.pant && r === 9 && (c === 7 || c === 8)) ch = 'm';   // too hot: the mouth opens
      if (r === 14 && ch === 'w' && P.paw && c > 8) { px(c, r + dy - 1, ch); continue; }
      px(c + dx, r + dy, ch);
    }
  }
  const fur = ink ? 'rgba(159,232,200,.6)' : (C.point ? C.d : C.o), tip = ink ? IN : C.d, sw = P.tail || 0;
  [[14, 13], [15, 12], [15 + sw, 11], [15 + sw * 2, 10], [15 + sw * 2, 9]].forEach(([a, b], i, arr) => { g.fillStyle = i === arr.length - 1 ? tip : fur; g.fillRect(Math.round(x + a * s), Math.round(y + b * s), Math.ceil(s), Math.ceil(s)); });
}
function catCtx(cv, w, h) {   // a crisp canvas at the screen's pixel density
  if (!cv) return null; const d = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext && cv.getContext('2d'); if (!g) return null; g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h); return g;
}

/* header buddy: the CPU number's place in the header (the level meter stays) */
function catHeader() {
  if (catOpt('catHead') !== 'on') return;
  const cpu = document.getElementById('cpu'), cv = document.createElement('canvas'); cv.className = 'cathead'; cv.id = 'cathead'; cv.setAttribute('aria-label', 'Cat');
  if (cpu) cpu.replaceWith(cv); else { const t1 = document.querySelector('#hdr .t1'); if (t1) t1.after(cv); }
  catLoop();
}
HAS.cats = true;

/* rain screen */
const CAT_RAIN = { cols: [], last: performance.now(), on: false, glyphs: '0123456789ABCDEF#b♪♫'.split('') };
function catIdle() { CAT_RAIN.last = performance.now(); if (CAT_RAIN.on) catRainOff(); }
addEventListener('pointerdown', e => { if (CAT_RAIN.on) { e.preventDefault(); e.stopPropagation(); catRainOff(); S.noClick = true; setTimeout(() => { S.noClick = false; }, 400); } CAT_RAIN.last = performance.now(); }, true);   // the tap that wakes it does nothing else
addEventListener('keydown', catIdle, true);
function catRainOn() {
  if (CAT_RAIN.on) return; CAT_RAIN.on = true;
  let el = document.getElementById('catrain'); if (!el) { el = document.createElement('canvas'); el.id = 'catrain'; el.setAttribute('aria-label', 'Screensaver, tap to wake'); document.body.appendChild(el); }
  el.hidden = false; CAT_RAIN.cols = []; catLoop();
}
function catRainOff() { CAT_RAIN.on = false; const el = document.getElementById('catrain'); if (el) el.hidden = true; }
function catBusPlaying(b) {   // a track sent to bus b (A = 0) is playing a clip and can be heard
  const solo = tracks.some(t => t.mix.solo);
  return S.playing && tracks.some(t => (t.mix.out || 0) === b + 1 && t.play >= 0 && (solo ? t.mix.solo : !t.mix.mute));
}
function catRainPaint(b) {
  const el = document.getElementById('catrain'); if (!el) return; const W = innerWidth, H = innerHeight, g = catCtx(el, W, H); if (!g) return;
  g.fillStyle = '#030605'; g.fillRect(0, 0, W, H);
  const n = Math.ceil(W / 14); if (CAT_RAIN.cols.length !== n) CAT_RAIN.cols = Array.from({ length: n }, (_, i) => ({ x: 7 + i * 14, y: Math.random() * H, sp: .5 + Math.random() * 1.2 }));
  const rate = S.playing ? S.bpm / 120 : .25, IN = '#9fe8c8';
  g.font = '14px VT323, monospace'; g.textAlign = 'center';
  CAT_RAIN.cols.forEach((r, i) => {
    r.y += r.sp * rate * 2; if (r.y > H + 140) { r.y = -20; r.sp = .5 + Math.random() * 1.2; }
    for (let k = 0; k < 11; k++) { const y = r.y - k * 14; if (y < -14 || y > H + 14) continue; g.fillStyle = k === 0 ? '#e9fff4' : IN; g.globalAlpha = k === 0 ? 1 : Math.max(0, .65 - k * .06); g.fillText(CAT_RAIN.glyphs[(i * 7 + k * 3 + Math.floor(r.y / 14)) % CAT_RAIN.glyphs.length], r.x, y); }
  });
  g.globalAlpha = 1;
  const s = Math.max(3, Math.min(6, Math.floor(W / 80))), cw = 18 * s, gap = Math.max(8, (W - 3 * cw) / 4), y = H * .55;
  g.fillStyle = 'rgba(3,6,5,.6)'; g.fillRect(gap / 2, y - s * 3, W - gap, 22 * s);
  const bus = catOpt('catBus') === 'on';
  [0, 1, 2].forEach(ci => { const dance = bus ? catBusPlaying(ci) : S.playing; catDraw(g, ci, gap + ci * (cw + gap), y, s, catPose(b, dance, ci)); if (bus) { g.fillStyle = BUS_COL[ci]; g.font = '10px Michroma, Arial'; g.fillText('BUS ' + 'ABC'[ci], gap + ci * (cw + gap) + 8 * s, y + 18 * s); } });
  g.fillStyle = '#6fae95'; g.font = '10px Michroma, Arial'; g.textAlign = 'center'; g.fillText('TAP TO WAKE', W / 2, H - 24 - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sab')) || 0));
}

/* peeks: a cat slides up from a bottom corner for a couple of seconds, now and then while playing */
const CAT_PEEK = { next: performance.now() + 60000, t0: 0, ci: 0, side: 0 };
function catPeekPaint(b) {
  let el = document.getElementById('catpeek');
  const now = performance.now();
  if (!CAT_PEEK.t0 && S.playing && now > CAT_PEEK.next && !CAT_RAIN.on) { CAT_PEEK.t0 = now; CAT_PEEK.ci = Math.floor(Math.random() * 3); CAT_PEEK.side = Math.random() < .5 ? 0 : 1; }
  if (!CAT_PEEK.t0) { if (el) el.hidden = true; return; }
  const age = (now - CAT_PEEK.t0) / 1000, dur = 3.2;
  if (age > dur) { CAT_PEEK.t0 = 0; CAT_PEEK.next = now + 90000 + Math.random() * 120000; if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('canvas'); el.id = 'catpeek'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
  el.hidden = false; el.style.left = CAT_PEEK.side ? '' : '6px'; el.style.right = CAT_PEEK.side ? '6px' : '';
  const s = 3, w = 20 * s, h = 17 * s, g = catCtx(el, w, h); if (!g) return; el.style.width = w + 'px'; el.style.height = h + 'px';
  const up = Math.min(1, age / .5, (dur - age) / .5);   // rise, look around, sink
  const P = catPose(b, S.playing, CAT_PEEK.ci); P.bob = 0; P.tilt = Math.floor(age * 1.6) % 2 ? 1 : -1;
  catDraw(g, CAT_PEEK.ci, 2 * s, h - up * 11 * s, s, P);
}

/* one loop for everything a cat shows; it stops itself when nothing needs it */
function catLoop() {
  if (catLoop.raf) return;
  const step = () => {
    catLoop.raf = 0;
    const head = catOpt('catHead') === 'on' && document.getElementById('cathead'), rain = catOpt('catRain'), peek = catOpt('catPeek') === 'on';
    const idle = rain !== 'off' ? (+rain || 60) * 1000 : 0;
    if (idle && !CAT_RAIN.on && performance.now() - CAT_RAIN.last > idle && !document.hidden) catRainOn();
    if (rain === 'off' && CAT_RAIN.on) catRainOff();
    const b = catBeat();
    if (head) { const g = catCtx(head, 22, 22); if (g) { const P = catPose(b, S.playing, 0); P.pant = typeof GB !== 'undefined' && GB.cpu > .7; catDraw(g, 0, 1, 2, 1.1, P); head.title = 'CPU ' + cpuText(); } }
    if (CAT_RAIN.on) catRainPaint(b);
    if (peek) catPeekPaint(b); else { const el = document.getElementById('catpeek'); if (el) el.hidden = true; }
    if (head || rain !== 'off' || peek) catLoop.raf = requestAnimationFrame(step);
  };
  catLoop.raf = requestAnimationFrame(step);
}
setTimeout(catLoop, 1500);

/* SET > CATS */
function catsSetHtml(opt) {
  const T = S.theme, o = (k, v, l, def) => opt(`cats:${k}:${v}`, l, (T[k] || def) === v);
  return `<div class="lbl">Header buddy</div><div class="chips">${o('catHead', 'off', 'OFF', 'off')}${o('catHead', 'on', 'ON', 'off')}</div>
<div class="lbl">Rain screen</div><div class="chips">${o('catRain', 'off', 'OFF', 'off')}${o('catRain', '30', '30 S', 'off')}${o('catRain', '60', '1 MIN', 'off')}${o('catRain', '120', '2 MIN', 'off')}</div>
<div class="lbl">One cat per bus</div><div class="chips">${o('catBus', 'off', 'OFF', 'off')}${o('catBus', 'on', 'ON', 'off')}</div>
<div class="lbl">Peeks</div><div class="chips">${o('catPeek', 'off', 'OFF', 'off')}${o('catPeek', 'on', 'ON', 'off')}</div>
<div class="lbl">Cats drawn in</div><div class="chips">${o('catStyle', 'color', 'COLOUR', 'color')}${o('catStyle', 'ink', 'SCREEN INK', 'color')}</div>
<div class="rowline" style="margin-top:8px"><button class="btn sm grow" data-act="cats:try:rain">SHOW THE RAIN SCREEN NOW</button></div>`;
}
function catsAct(k, v) {
  if (k === 'try') { CAT_RAIN.last = performance.now(); setTimeout(catRainOn, 350); return; }   // after the finger lifts, or the same tap would wake it
  if (!['catHead', 'catRain', 'catBus', 'catPeek', 'catStyle'].includes(k)) return;
  S.theme[k] = v; applyTheme(); renderAll(); catLoop();
}

