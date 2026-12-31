/* ============================ in-app menus ============================
   Every dropdown on the page folds its choices open right under itself instead of opening the phone's own picker: chips in the app's
   style, the current one lit, groups under their names. Tap a chip to pick (it folds away), tap the menu again to fold it without
   picking. Where the menu sits in a part of the screen that cannot grow, the choices come up as a sheet from the bottom instead. The <select> stays where it was and keeps its value, so a
   pick sets it and fires the same change event the native menu would, and every handler works as before. A select marked
   data-native keeps the system picker; the keyboard still opens the native one. */
const gmenu = { el: null, sel: null, down: null, inline: false };
function gmenuLabel(s) {
  if (s.getAttribute('aria-label')) return s.getAttribute('aria-label');
  const l = s.closest('label'); if (!l) return '';
  return [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
}
const ADD_ICONS = {
  SIN: '<path d="M2 7q4.5-9 9 0t9 0"/>', TRI: '<path d="M2 7l4.5-5 9 10 4.5-5"/>', SAW: '<path d="M2 12l9-10v10l9-10v10"/>', SQR: '<path d="M2 12V2h9v10h9V2"/>', 'S&H': '<path d="M2 9h4V3h4v9h4V6h4v3h2"/>',
  PACHINKO: '<circle cx="11" cy="2.5" r="1.3" fill="currentColor"/><circle cx="7" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7" r="1.3" fill="currentColor"/><circle cx="4" cy="11.5" r="1.3"/><circle cx="11" cy="11.5" r="1.3"/><circle cx="18" cy="11.5" r="1.3"/>',
  SWELL: '<path d="M2 12L8 2q2 9 12 10"/><line x1="2" y1="12" x2="20" y2="12" opacity=".35"/>',
  CHAOS: '<path d="M11 7C8 1 2 2 3 7s6 5 8 0 7-7 8-1-5 8-8 1"/>',
  EXPR: '<path d="M11 2v10M8 5l3-3 3 3M8 9l3 3 3-3"/><circle cx="11" cy="7" r="1.6" fill="currentColor"/>',
  CARTESIAN: '<path d="M4 2h14M4 7h14M4 12h14M4 2v10M11 2v10M18 2v10" opacity=".55"/><circle cx="11" cy="7" r="2" fill="currentColor"/>',
  AWAKE: '<path d="M2 4h3M7 4h3M12 4h3M17 4h3M2 10h4M9 10h4M16 10h4"/>',
  VOICE: '<rect x="8.5" y="1" width="5" height="8" rx="2.5"/><path d="M6 7c0 6 10 6 10 0M11 11.5V13"/>',
  BEATBOX: '<rect x="8.5" y="1" width="5" height="8" rx="2.5"/><path d="M6 7c0 6 10 6 10 0M11 11.5V13"/>',
  GROOVE: '<path d="M3 12V3M8 12V8M13 12V5M18 12V9"/>',
  GRIDS: '<path d="M4 2h14v10H4zM4 7h14M11 2v10"/>' };
function gmTileIcon(ctx, raw) {
  const s = (raw || '').toUpperCase(), c = (ctx || '').toUpperCase();
  const svg = d => `<svg class="gt-ico" viewBox="0 0 22 14" aria-hidden="true">${d}</svg>`;
  // modulator shapes, then the modulators and generators that can be added
  if (ADD_ICONS[s]) return /SHAPE/.test(c) ? svg(ADD_ICONS[s]).replace('gt-ico', 'gt-ico gt-wave') : svg(ADD_ICONS[s]);
  // Drums (Kick, Snare, Clap, Hats, Tom, Rim, Cym)
  if (/KICK|BASS DRUM|\bBD\b/.test(s)) return svg('<circle cx="11" cy="7" r="5"/><circle cx="11" cy="7" r="1.6" fill="currentColor"/><line x1="11" y1="12" x2="11" y2="14"/>');
  if (/SNARE|\bSD\b/.test(s)) return svg('<rect x="4" y="3" width="14" height="8" rx="1.5"/><line x1="4" y1="6.5" x2="18" y2="6.5"/><line x1="7" y1="11" x2="15" y2="13"/>');
  if (/CLAP|\bCP\b/.test(s)) return svg('<path d="M5 10l4-6 3 4 5-5"/><path d="M9 11l3-3 4 3"/>');
  if (/HI-HAT|HAT|\bCH\b|\bOH\b/.test(s)) return svg(s.includes('OH') || s.includes('OPEN') ? '<path d="M3 6l8-3 8 3-8 2z"/><path d="M3 10l8 2 8-2"/><line x1="11" y1="2" x2="11" y2="13"/>' : '<path d="M3 7l8-2.5L19 7l-8 2.5z"/><line x1="11" y1="2" x2="11" y2="12"/>');
  if (/TOM|\bLT\b|\bMT\b|\bHT\b/.test(s)) return svg('<ellipse cx="11" cy="5" rx="6" ry="2.5"/><path d="M5 5v5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5"/>');
  if (/RIM|CLAVE|WOOD/.test(s)) return svg('<circle cx="11" cy="8" r="4.5"/><line x1="3" y1="3" x2="17" y2="10"/>');
  if (/CYM|CRASH|RIDE|SHAK|PERC/.test(s)) return svg('<path d="M2 8q9-4 18 0"/><line x1="11" y1="3" x2="11" y2="13"/><circle cx="6" cy="4" r=".8" fill="currentColor"/><circle cx="16" cy="4" r=".8" fill="currentColor"/>');
  // Wub types
  if (s === 'GROWL') return svg('<path d="M2 11L5 3l3 7 3-8 3 8 3-6 3 7"/>');
  if (s === 'DUB') return svg('<path d="M2 8q4.5-6 9 0t9 0"/><line x1="2" y1="12" x2="20" y2="12" opacity=".45"/>');
  if (s === 'REESE') return svg('<path d="M2 10l5-7v7l5-7v7l5-7v7"/><path d="M4 11l5-7v7l5-7v7" opacity=".45"/>');
  if (s === 'TALK') return svg('<path d="M2 11h3V5h2v6h3V3h2v8h3V6h2v5h3"/>');
  if (s === 'HOLLOW') return svg('<path d="M2 10q4-7 7 0h4q3-7 7 0"/>');
  if (s === 'NEURO') return svg('<path d="M2 10l3-7 2 5 3-6 2 7 3-6 2 5 3-5"/>');
  // Resonator models
  if (s === 'MODAL') return svg('<circle cx="11" cy="7" r="5.5"/><circle cx="11" cy="7" r="2.8"/><circle cx="11" cy="7" r=".9" fill="currentColor"/>');
  if (s === 'SYMPATHETIC' || s === 'SYMP CHORD') return svg('<path d="M2 4q9-2 18 0"/><path d="M2 7q9 3 18 0"/><path d="M2 10q9-2 18 0"/>');
  if (s === 'STRING' || s === 'STRING VERB' || s === 'STRING MACHINE') return svg('<path d="M2 7q4.5-5 9 0t9 0"/><line x1="2" y1="7" x2="20" y2="7" opacity=".35"/>');
  if (s === 'FM VOICE' || s.includes('FM')) return svg('<circle cx="8" cy="7" r="4"/><circle cx="14" cy="7" r="4"/>');
  // Macro (Plaits) modes
  if (s.includes('VIRTUAL ANALOG') || s.includes('VA +')) return svg('<path d="M2 10l6-7v7l6-7v7h6"/>');
  if (s.includes('WAVESHAP')) return svg('<path d="M2 11C6 11 7 3 11 3s5 8 9 8"/><path d="M7 11c2-5 6-5 8 0" opacity=".45"/>');
  if (s.includes('GRAIN') || s.includes('FORMANT')) return svg('<circle cx="5" cy="9" r="1.4" fill="currentColor"/><circle cx="9" cy="5" r="1.8" fill="currentColor"/><circle cx="14" cy="8" r="1.4" fill="currentColor"/><circle cx="18" cy="4" r="1.2" fill="currentColor"/>');
  if (s.includes('ADDITIVE')) return svg('<line x1="4" y1="12" x2="4" y2="3"/><line x1="8" y1="12" x2="8" y2="5"/><line x1="12" y1="12" x2="12" y2="7"/><line x1="16" y1="12" x2="16" y2="9"/><line x1="20" y1="12" x2="20" y2="10"/>');
  if (s.includes('WAVETABLE') || s.includes('TERRAIN')) return svg('<path d="M2 5q4-3 9 0t9 0"/><path d="M2 9q4-3 9 0t9 0" opacity=".55"/>');
  if (s.includes('CHORD')) return svg('<circle cx="6" cy="10" r="1.7" fill="currentColor"/><circle cx="11" cy="7" r="1.7" fill="currentColor"/><circle cx="16" cy="4" r="1.7" fill="currentColor"/>');
  if (s.includes('SPEECH')) return svg('<path d="M3 7h2l1.5-4 2 8 2-6 2 5 1.5-3h5"/>');
  if (s.includes('PHASE')) return svg('<path d="M2 11L7 3l4 8 4-8 5 8"/>');
  if (s.includes('CHIPTUNE')) return svg('<path d="M2 10h3V4h4v6h4V4h4v6h3"/>');
  if (s.includes('SWARM') || s.includes('PARTICLE')) return svg('<circle cx="4" cy="5" r="1" fill="currentColor"/><circle cx="8" cy="10" r="1" fill="currentColor"/><circle cx="11" cy="4" r="1.3" fill="currentColor"/><circle cx="15" cy="8" r="1" fill="currentColor"/><circle cx="18" cy="5" r="1.2" fill="currentColor"/><circle cx="13" cy="11" r="1" fill="currentColor"/>');
  if (s.includes('NOISE')) return svg('<path d="M2 7l2-4 2 7 2-6 2 8 2-7 2 5 2-6 2 5 2-3"/>');
  // Filter modes
  if (s.includes('LOW PASS') || s === 'LP') return svg('<path d="M2 4h9l5 7h4"/>');
  if (s.includes('HIGH PASS') || s === 'HP') return svg('<path d="M2 11h4l5-7h9"/>');
  if (s.includes('BAND PASS') || s === 'BP') return svg('<path d="M2 11h4l5-7 5 7h4"/>');
  if (s.includes('NOTCH')) return svg('<path d="M2 4h5l4 7 4-7h5"/>');
  // Play modes
  if (c.includes('PLAY') && s === 'GRID') return svg('<rect x="3" y="2" width="4" height="4"/><rect x="9" y="2" width="4" height="4"/><rect x="15" y="2" width="4" height="4"/><rect x="3" y="8" width="4" height="4"/><rect x="9" y="8" width="4" height="4"/><rect x="15" y="8" width="4" height="4"/>');
  if (c.includes('PLAY') && s === 'KEYS') return svg('<rect x="3" y="2" width="16" height="10"/><line x1="7" y1="2" x2="7" y2="12"/><line x1="11" y1="2" x2="11" y2="12"/><line x1="15" y1="2" x2="15" y2="12"/><rect x="5.5" y="2" width="3" height="5" fill="currentColor"/><rect x="13.5" y="2" width="3" height="5" fill="currentColor"/>');
  if (c.includes('PLAY') && s === 'TONNETZ') return svg('<polygon points="11,2 19,12 3,12"/>');
  if (c.includes('PLAY') && s === 'HEX') return svg('<polygon points="11.8,7 10.2,9.8 7,9.8 5.4,7 7,4.2 10.2,4.2"/><polygon points="16.6,4.2 15,7 11.8,7 10.2,4.2 11.8,1.4 15,1.4"/><polygon points="16.6,9.8 15,12.6 11.8,12.6 10.2,9.8 11.8,7 15,7"/>');
  return '';
}
function gmenuOpen(s) {
  gmenuClose(); gmenu.sel = s;
  const isFlat = !s.matches(GM_PARAM) && !gm2(s) && !s.querySelector('optgroup');
  const flatOpts = isFlat ? [...s.children].filter(c => c.tagName === 'OPTION' && !c.hidden) : [];
  const name = (gmenuLabel(s) || 'SELECT').toUpperCase();
  const hasDesc = flatOpts.some(o => o.dataset && o.dataset.desc);
  const popRow = o => {
    const on = o.selected || 'cur' in o.dataset;
    const ico = gmTileIcon(name, o.textContent);
    const d = o.dataset && o.dataset.desc ? `<small>${o.dataset.desc}</small>` : '';
    const inner = hasDesc ? `<span class="gt-txt"><b>${o.textContent}</b>${d}</span>` : `<b>${o.textContent}</b>`;
    return `<button class="btn sm ${on ? 'on' : ''}" data-gm="${o.index}" ${o.disabled ? 'disabled' : ''}><span class="gt-lbl">${ico}${inner}</span></button>`;
  };
  const chip = o => `<button class="btn ${o.selected || 'cur' in o.dataset ? 'on' : ''}" data-gm="${o.index}" ${o.disabled ? 'disabled' : ''}>${o.textContent}</button>`;
  let body = '', loose = [];
  const flush = () => { if (loose.length) { body += `<div class="gmgrid">${loose.map(chip).join('')}</div>`; loose = []; } };
  if (isFlat) {
    body = `<div class="gdraw-grid${hasDesc ? ' single' : ''}">${flatOpts.map(popRow).join('')}</div>`;
  } else {
    [...s.children].forEach(c => {
      if (c.tagName === 'OPTGROUP') { flush(); body += `<div class="lbl">${c.label}</div><div class="gmgrid">${[...c.children].map(chip).join('')}</div>`; }
      else if (c.tagName === 'OPTION' && !c.hidden) loose.push(c);
    });
    flush();
  }
  if (s.matches(GM_PARAM)) body = gmParamBody(s);
  else if (gm2(s)) body = gm2Body(s);
  // v209: Universal Hardware Bezel Bottom Drawer across all engines (Quick: B 44px 2-col tiles, FM wave accordion, Params: B grouped list)
  const el = document.createElement('div');
  el.className = 'sheet gmenu' + (isFlat ? ' gdraw' : ''); el.id = 'gmenu';
  el.innerHTML = `<div><div class="shhead"><div class="shcrumb"><span>PICK //</span><b>${name}</b></div><button class="btn sm shx" data-gmclose>CLOSE</button></div>${body}</div>`;
  document.body.appendChild(el); gmenu.el = el; gmParamPaint(el); gmBalance(el); sheetIn(el);
  if (gm2(s)) { const G = [...s.querySelectorAll('optgroup')]; gm2Go(G.findIndex(g => [...g.children].some(gm2On)), true); }
  const on = el.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
}
/* v170.3: a long menu in many groups (the FM patches) shows its group names; tapping one opens its choices in a drawer under its
   row (tap it again to fold it), so the whole menu stays in view. It opens with the current pick's group open. */
const gm2 = s => !s.matches(GM_PARAM) && s.querySelectorAll('optgroup').length >= 4 && s.options.length >= 24;
const gm2On = o => o.selected || 'cur' in o.dataset;   // a preset menu's heading option is the selected one; its pick is marked data-cur
function gm2Body(s) {
  const G = [...s.querySelectorAll('optgroup')];
  return `<div class="gmgrid gm2g">${G.map((g, i) => { const cur = [...g.children].find(gm2On); return `<button class="btn ${cur ? 'on' : ''}" data-gmg="${i}"><b>${g.label}</b>${cur ? `<span>${cur.textContent}</span>` : ''}</button>`; }).join('')}</div>`;
}
function gm2Go(gi, still) {   // open group gi's drawer under its row (closing any other); the open one again folds it
  const s = gmenu.sel, el = gmenu.el; if (!s || !el) return;
  const grid = el.querySelector('.gm2g'); if (!grid) return;
  const old = grid.querySelector('.gm2d'), was = old ? +old.dataset.g : -1;
  grid.querySelectorAll('[data-gmg]').forEach(b => b.classList.remove('open'));
  if (old) { if (still) old.remove(); else drawOut(old, () => old.remove()); }
  if (gi === was || gi < 0) { gmenu.grp = -1; return; }
  const G = [...s.querySelectorAll('optgroup')], g = G[gi], btn = grid.querySelector(`[data-gmg="${gi}"]`); if (!g || !btn) return;
  gmenu.grp = gi; btn.classList.add('open');
  const kids = [...grid.querySelectorAll('[data-gmg]')], top = btn.offsetTop; let last = btn;
  kids.forEach(b => { if (b.offsetTop === top) last = b; });
  const d = document.createElement('div'); d.className = 'gm2d'; d.dataset.g = gi;
  // a menu can draw each choice (the FM patches: one cycle of the wave): gmChipArt gives the picture, gmChipPaint draws it
  const art = o => typeof gmChipArt === 'function' ? gmChipArt(s, o) : '';
  d.innerHTML = `<div class="gmgrid">${[...g.children].map(o => { const a = art(o); return `<button class="btn ${gm2On(o) ? 'on' : ''} ${a ? 'gmw' : ''}" data-gm="${o.index}" ${o.disabled ? 'disabled' : ''}>${a}<span>${o.textContent}</span></button>`; }).join('')}</div>`;
  last.after(d); gmBalance(d); if (typeof gmChipPaint === 'function') gmChipPaint(d);
  if (!still) drawIn(d);
  if (d.scrollIntoView) d.scrollIntoView({ block: 'nearest' });
}
/* v170.2: even rows. A grid of chips never ends on one lonely chip stretched across the row: six choices sit 3 + 3, seven 4 + 3 */
function gmBalance(root) {
  (root.querySelectorAll ? root.querySelectorAll('.gmgrid:not(.gmps), #sheet .chips') : []).forEach(g => {
    const kids = [...g.children].filter(k => !k.classList.contains('gm2d')); if (kids.length < 2 || kids.some(k => k.style && k.style.flex) || kids.some(k => !k.classList.contains('btn') && !k.classList.contains('gm2d'))) return;
    const w = g.clientWidth; if (!w) return;
    const max = g.classList.contains('chips') ? 4 : Math.max(1, Math.floor((w + 4) / 88)), n = kids.length; if (n <= max || n % max === 0) { g.style.gridTemplateColumns = ''; g.style.display = ''; return; }
    const rows = Math.ceil(n / max), cols = Math.ceil(n / rows);
    g.style.display = 'grid'; g.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  });
}
HAS.balance = true;
// the drawer goes after the row the menu sits in, so it pushes what is below down rather than covering it
function gmenuInline(s, body) {
  if (s.closest('.sheet, #sheet')) return false;   // a menu inside a sheet: a sheet of its own on top reads better there
  const row = s.closest('.srchead2') || s.closest('.rowline, .chips, .dr1, .dr2, .shapes, .lanebar') || s.parentElement; if (!row || !row.parentElement) return false;
  const el = document.createElement('div'); el.className = 'gmdraw'; el.id = 'gmenu'; el.innerHTML = body;
  row.after(el);
  const r = el.getBoundingClientRect();
  for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {   // somewhere that cannot grow: clipped, so use the sheet
    const cs = getComputedStyle(a), ar = a.getBoundingClientRect();
    if (((cs.overflowY === 'hidden' || cs.overflow === 'hidden') && r.bottom > ar.bottom + 1) || ((cs.overflowX === 'hidden' || cs.overflow === 'hidden') && r.right > ar.right + 1)) { el.remove(); return false; }
  }
  if (r.width > 0 && r.right > window.innerWidth + 1) { el.remove(); return false; }
  const box = el.parentElement.getBoundingClientRect();   // its container did not grow to hold it (a fixed-height pane): it would cover what is below
  if (r.height > 0 && box.height > 0 && r.bottom > box.bottom + 1) { el.remove(); return false; }
  if (r.height === 0 && r.width === 0 && el.offsetParent === null && document.body.getBoundingClientRect().height > 0) { el.remove(); return false; }
  gmenu.el = el; gmenu.inline = true; s.classList.add('gmopen');
  if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  return true;
}
// soft: the user folded it (tapped the menu again, the backdrop, Escape), so it folds away; otherwise it goes at once
function gmenuClose(soft) {
  if (soft && gmenu.el) { const el = gmenu.el; if (gmenu.inline) drawOut(el, () => el.remove()); else if (el.classList.contains('gpop')) el.remove(); else { el.remove(); sheetOut(el.cloneNode(true)); } }
  else if (gmenu.el) gmenu.el.remove();
  if (gmenu.sel) gmenu.sel.classList.remove('gmopen'); gmenu.el = null; gmenu.sel = null; gmenu.inline = false; }
function gmenuPick(i) {
  const s = gmenu.sel; gmenuClose(); if (!s || !s.isConnected || s.selectedIndex === i) return;
  s.selectedIndex = i;
  s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true }));
}
// Any other list over 16 choices without groups keeps the system menu: a wall of unsorted chips reads worse than it.
const gmenuSel = e => { const s = e.target && e.target.closest && e.target.closest('select'); return s && !s.disabled && !s.multiple && !('native' in s.dataset) && (s.matches(GM_PARAM) || s.options.length <= 16 || !!s.querySelector('optgroup')) ? s : null; };

/* ---- the parameter picker ----
   The menus that pick a parameter (what XYZ, a perform pad, an automation lane or a mod row controls) are long lists of names. Here
   they open sorted by where the parameter lives (SOURCE, FILTER, MIX, FX, BUS FX, SEQUENCER; KIT and PADS on drums), each a small chip
   with its knob's glyph over a short name. A perform pad's menu keeps its own groups (one per track). */
const GM_PARAM = 'select[data-xy], select[data-pf], #lanesel, select[data-lanechg], select[data-modaddrow]';
const GM_SECS = ['SOURCE', 'FILTER', 'MIX', 'SEQUENCER', 'KIT', 'PADS', 'MORE'];   // effects get a section each, after MIX
const GM_FILT = ['Cutoff', 'Reso', 'Env amt', 'F drive', 'Key trk', 'Gain'], GM_MIX = ['Level', 'Pan', 'Volume', 'Pluck', 'Velocity'];
function gmParamKey(s, o) {   // which parameter an option means, and on which track
  if (o.dataset.k) return { k: o.dataset.k, t: tr() };
  if (s.matches('select[data-pf]')) {
    let m = /^t(\d+):(.+)$/.exec(o.value); if (m) return { k: m[2], t: tracks[+m[1]] };
    m = /^t(\d+)#(vol|pan)$/.exec(o.value); if (m) return { k: m[2] === 'vol' ? 'Volume' : 'Pan', t: tracks[+m[1]], lbl: m[2] === 'vol' ? 'VOLUME' : 'PAN' };
    if (/^b\d+#vol$/.test(o.value)) return { k: 'Volume', t: null, lbl: o.textContent };
    m = /^b:(.+)$/.exec(o.value); if (m) return { k: m[1], t: tracks[0] };
    return null;
  }
  return o.value ? { k: o.value, t: tr() } : null;
}
function gmParamSec(t, k) {
  if (!t) return 'MIX';
  const E = ENGINES[t.engine] || {};
  if (/^Gen /.test(k)) return 'SEQUENCER';
  const fx = typeof fxParams === 'function' ? fxParams(t).find(p => p.k === k) : null;
  if (fx) return 'FX:' + fx.fx;   // a section per effect, named after it
  if (GM_FILT.includes(k)) return 'FILTER';
  if (GM_MIX.includes(k)) return 'MIX';
  if (PADS.some(pn => k.startsWith(pn + ' '))) return 'PADS';
  if (/^(Kit |Hat decay)/.test(k)) return 'KIT';
  if ((E.params || []).includes(k) || (E.extra || []).includes(k)) return 'SOURCE';
  return 'MORE';
}
function gmParamShort(info) {   // in an effect's own section its knob name is enough
  const fx = typeof fxParams === 'function' && info.t ? fxParams(info.t).find(p => p.k === info.k) : null;
  return fx ? fx.pn : labelOf(info.k).replace(/^Gen /, '');
}
function gmParamGlyph(t, k) {
  const p = t && typeof paramList === 'function' ? paramList(t).find(q => q.k === k) : null;
  return (p && p.glyph) || GLYPH[k] || GLYPH[k.split(' ').pop()] || 'Amt';
}
function gmParamBody(s) {
  const chip = (o, info) => `<button class="btn gmp ${o.selected ? 'on' : ''}" data-gm="${o.index}"><canvas data-gl="${info ? gmParamGlyph(info.t, info.k) : ''}"></canvas><span>${info ? (info.lbl || gmParamShort(info)) : (o.value === '-' ? 'NONE' : o.textContent)}</span></button>`;
  const opts = [...s.options].filter(o => !o.hidden && o.value !== '' || s.matches('#lanesel'));
  if (s.matches('select[data-pf]')) {   // its own groups: one per track
    let h = ''; const none = opts.filter(o => o.parentElement === s);
    if (none.length) h += `<div class="gmgrid gmps">${none.map(o => chip(o, null)).join('')}</div>`;
    [...s.querySelectorAll('optgroup')].forEach(g => { h += `<div class="lbl">${g.label}</div><div class="gmgrid gmps">${[...g.children].map(o => chip(o, gmParamKey(s, o))).join('')}</div>`; });
    return h;
  }
  // the buses: by default only the track's own (a track on the master sees none); a button shows the others
  const own = (tr().mix.out ? 'BUS ' + 'ABCD'[tr().mix.out - 1] + ' ' : null), other = k => /^BUS [A-D] /.test(k) && !(own && k.startsWith(own));
  let hid = 0;
  const by = {}; opts.forEach(o => { const info = gmParamKey(s, o); if (!info) return; if (!gmenu.allBus && !o.selected && other(info.k)) { hid++; return; } const sec = gmParamSec(info.t, info.k); (by[sec] = by[sec] || []).push([o, info]); });
  const order = [...GM_SECS.slice(0, 3), ...Object.keys(by).filter(k => k.startsWith('FX:')), ...GM_SECS.slice(3)];
  const secs = order.filter(sec => by[sec]);
  const more = hid || gmenu.allBus ? `<div class="gmgrid" style="margin-top:8px"><button class="btn gmall" data-gmall>${gmenu.allBus ? 'HIDE THE OTHER BUSES' : `SHOW THE OTHER BUSES (${hid})`}</button></div>` : '';
  return secs.map(sec => `<div class="lbl">${sec.replace(/^FX:/, '')}</div><div class="gmgrid gmps">${by[sec].map(([o, info]) => chip(o, info)).join('')}</div>`).join('') + more;
}
function gmParamPaint(root) {   // the glyphs, still, at a little past the middle
  root.querySelectorAll('canvas[data-gl]').forEach(c => {
    const name = c.dataset.gl; if (!name) return;
    const d = window.devicePixelRatio || 1, sz = 22; c.width = sz * d; c.height = sz * d;
    const on = c.closest('.on'), col = on ? '#000' : (SK.ink || '#cfe');
    if (name.startsWith('T:') && typeof window.drawTelGlyph === 'function') {
      const fin = on ? 'vector' : ((typeof S !== 'undefined' && S.theme && S.theme.gfin) || 'scanline');
      try { window.drawTelGlyph(c, name.slice(2), .62, col, fin, false); } catch (e) { /* a glyph must never break the menu */ }
      return;
    }
    if (typeof gl !== 'function') return;
    const g = c.getContext && c.getContext('2d'); if (!g) return;
    g.setTransform(d * sz / 36, 0, 0, d * sz / 36, 0, 0);
    try { gl(g, name, .62, col); } catch (e) { /* a glyph must never break the menu */ }
  });
}
// stop the system picker: on a phone it opens from the touch, on a desktop from the mouse press
document.addEventListener('touchstart', e => { if (gmenuSel(e)) e.preventDefault(); }, { capture: true, passive: false });
document.addEventListener('mousedown', e => { if (gmenuSel(e)) e.preventDefault(); }, true);
document.addEventListener('pointerdown', e => { const s = gmenuSel(e); if (!s) return; e.preventDefault(); gmenu.down = { s, x: e.clientX, y: e.clientY }; }, true);
document.addEventListener('pointerup', e => {
  const d = gmenu.down; gmenu.down = null;
  if (d && gmenuSel(e) === d.s && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) { e.preventDefault(); if (gmenu.sel === d.s && gmenu.el && gmenu.el.isConnected) gmenuClose(true); else gmenuOpen(d.s); return; }
  if (!gmenu.el || !gmenu.el.contains(e.target)) return;
  { const gg = e.target.closest('[data-gmg]'); if (gg) { gm2Go(+gg.dataset.gmg); return; } }
  if (e.target.closest('[data-gmall]')) { gmenu.allBus = !gmenu.allBus; const s = gmenu.sel; gmenuOpen(s); return; }
  { const gs = e.target.closest('[data-gmsec]'); if (gs) { gmenu.pSec = gs.dataset.gmsec; const s = gmenu.sel; gmenuOpen(s); return; } }
  if (e.target.closest('[data-gmclose]')) { gmenuClose(true); return; }
  const b = e.target.closest('[data-gm]');
  if (b) { if (!b.disabled) gmenuPick(+b.dataset.gm); }
  else if (e.target === gmenu.el) gmenuClose(true);   // the dimmed area outside the sheet
}, true);
document.addEventListener('click', e => { if (gmenu.el && gmenu.el.contains(e.target)) e.stopPropagation(); }, true);   // the sheet's taps are handled above
document.addEventListener('keydown', e => { if (e.key === 'Escape' && gmenu.el) gmenuClose(true); });

/* ---- how things open: one motion and one tick for every drawer, menu and sheet ----
   A drawer grows open from nothing (its height, padding and margins with it, so what is below slides down rather than jumping) and
   shrinks away the same way, a sheet rises from the bottom and sinks back, a dock pane fades in. Opening is a little slower than closing
   (180 ms against 130 ms), easing out so it lands softly. It plays only at the moment something opens or closes, never when the page
   redraws around an open drawer. With the phone set to reduce motion, things just appear. */
const MO_IN = { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }, MO_OUT = { duration: 130, easing: 'cubic-bezier(.4,0,1,1)' };
const moOk = el => !!(el && el.animate && el.isConnected) && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
/* ---- taps you can feel (v164.4) ----
   A light tick when you switch tracks, pages and tools, on PLAY and REC, and when
   launching a clip or scene. Menus and sheets are quiet (v171.5). A firmer one before anything is deleted. Knob turns and scrolling stay quiet.
   Android buzzes from the tap. An iPhone only ticks for a real tap on a switch, so on an iPhone each of these buttons carries an
   invisible switch over itself: the finger lands on the switch (the phone ticks as it lifts) and the tap still reaches the button. */
const HAP_KIND = {
  move: ['track', 'track-open', 'page', 'dock', 'dockmode', 'view', 'railtoggle', 'busview', 'pmodes', 'seqlanes', 'modpg', 'lane-open', 'xyhold'],
  play: ['play', 'rec', 'mute', 'solo', 'perfgo', 'mc_perf'],
  launch: ['clip', 'scene', 'gx_dice', 'brkrelay'],
  del: ['deltrack', 'clipdel', 'scndel', 'pj-del', 'kitdel', 'fx-del', 'preset-del', 'lane-del', 'brkudel', 'pj-vdel', 'modrm'],
};
const HAP_OF = {}; for (const k in HAP_KIND) HAP_KIND[k].forEach(a => { HAP_OF[a] = k; });
function hapKind(b) {   // inside a sheet or a menu only deleting, playing and launching tick
  const k = HAP_OF[(b.dataset.act || '').split(':')[0]] || '';
  return k !== 'del' && k !== 'play' && k !== 'launch' && b.closest && b.closest('.sheet') ? '' : k;
}
// the tick comes as the finger lands (ON PRESS, the default, like the keys) or as it lifts (ON LIFT, with the tap itself)
let hapPressed = null;
document.addEventListener('pointerdown', e => {
  hapPressed = null; if (!navigator.vibrate || !e.isTrusted) return;
  // the mod matrix's cells (no data-act: they are dragged) tick as the finger lands, whatever ON PRESS / ON LIFT says
  if (e.target.closest && e.target.closest('.mcell')) { hapFeel('pick'); return; }
  if (S.theme && S.theme.hwhen === 'lift') return;
  const b = e.target.closest && e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const k = hapKind(b); if (!k) return; hapPressed = b; hapFeel(k);
}, true);
document.addEventListener('click', e => {
  if (!navigator.vibrate || !e.isTrusted) return; const b = e.target.closest && e.target.closest('[data-act]'); if (!b || b.disabled) return;
  if (hapPressed === b) { hapPressed = null; return; } hapPressed = null;
  const k = hapKind(b); if (k) hapFeel(k);
}, true);
function hapOverlay(root) {   // iPhone: put the invisible switch on every button that should tick
  if (navigator.vibrate || typeof isIOS !== 'function' || !isIOS() || (S.theme && S.theme.hap === 'off')) return;
  (root.querySelectorAll ? root.querySelectorAll('[data-act]') : []).forEach(b => {
    if (b.querySelector(':scope > input.hapov') || !hapKind(b) || !hapMs(hapKind(b)) || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.className = 'hapov'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); b.appendChild(i);
  });
}
if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
  let hapQ = false;
  new MutationObserver(() => { if (hapQ) return; hapQ = true; queueMicrotask(() => { hapQ = false; hapOverlay(document.body); }); }).observe(document.documentElement, { childList: true, subtree: true });
}
function moFold(el) {   // the drawer's open size, and nothing
  const cs = getComputedStyle(el), o = {}, z = {};
  ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom', 'borderTopWidth', 'borderBottomWidth'].forEach(k => { o[k] = k === 'height' ? el.offsetHeight - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + 'px' : cs[k]; z[k] = '0px'; });
  if (cs.boxSizing === 'border-box') o.height = el.offsetHeight + 'px';
  return [Object.assign(z, { opacity: 0 }), Object.assign(o, { opacity: 1 })];
}
function drawIn(el) {
  if (!moOk(el)) return;
  const [z, o] = moFold(el), ov = el.style.overflow; el.style.overflow = 'hidden';
  el.animate([z, o], MO_IN).onfinish = () => { el.style.overflow = ov; };
}
function drawOut(el, done) {
  if (!moOk(el) || el._moOut) { if (!el || !el._moOut) done(); return; }
  el._moOut = true; const [z, o] = moFold(el); el.style.overflow = 'hidden'; el.style.pointerEvents = 'none';
  const a = el.animate([o, z], Object.assign({ fill: 'forwards' }, MO_OUT)); a.onfinish = a.oncancel = () => done();
}
function sheetIn(sh) {   // the backdrop fades, the panel rises
  if (!moOk(sh)) return;
  sh.animate([{ opacity: 0 }, { opacity: 1 }], MO_IN);
  const p = sh.firstElementChild; if (p) p.animate([{ transform: 'translateY(28px)' }, { transform: 'none' }], MO_IN);
}
function sheetOut(g) {   // g: a copy of the sheet as it was; the real one is already gone, the copy sinks away and is removed, so nothing waits on it
  if (!g.firstElementChild) return;
  g.removeAttribute('id'); g.hidden = false; g.style.pointerEvents = 'none'; g.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  document.body.appendChild(g); if (!moOk(g)) { g.remove(); return; }
  g.animate([{ opacity: 1 }, { opacity: 0 }], Object.assign({ fill: 'forwards' }, MO_OUT)).onfinish = () => g.remove();
  if (g.firstElementChild) g.firstElementChild.animate([{ transform: 'none' }, { transform: 'translateY(28px)' }], Object.assign({ fill: 'forwards' }, MO_OUT));
  setTimeout(() => g.remove(), 400);
}
// the main sheet (#sheet): rise when it opens, sink when it closes, tick on both; a sheet changing what it shows just changes
function sheetMotion() {   // call before the sheet is drawn; call what it returns afterwards
  const sh = document.getElementById('sheet'), was = sh && !sh.hidden, ghost = was && !S.sheet && moOk(sh) ? sh.cloneNode(true) : null;
  return () => {
    const now = sh && !sh.hidden;
    if (!was && now) { sh.style.backgroundColor = ''; sh.getAnimations && sh.getAnimations().forEach(a => a.cancel()); sheetIn(sh); }
    else if (was && !now && !moQuietOut) { if (ghost) sheetOut(ghost); }
  };
}
HAS.motion = true;
// a dock pane fades in when it is opened
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-act^="dockmode:"], [data-act="dock"], [data-act="pat"], [data-act="gx_clip"]'); if (!b) return;
  const k = b.dataset.act.split(':')[1];
  setTimeout(() => { const p = k && document.querySelector('.pane.p-' + k); if (moOk(p)) p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], MO_IN); }, 0);
}, true);

/* ---- swipe a sheet down to close it ----
   Any sheet that comes up from the bottom (SETTINGS and PROJECTS among them) follows a finger pulled down from it, as
   long as what is under the finger is scrolled to its top. Let go past a third of its height, or flick it, and it closes; otherwise it
   springs back. A drag never counts as a tap on the button it started on. */
const sw = { st: null };
var moQuietOut = false;   // closing after a swipe: the sheet has already left, so no second sinking copy
function swScrolled(t, panel) { for (let e = t; e && e !== panel.parentElement; e = e.parentElement) if (e.scrollTop > 0) return true; return false; }
function swStart(t, x, y) {
  const sh = t.closest && t.closest('.sheet'); if (!sh || sh.classList.contains('top') || !sh.id || t === sh) return;
  const panel = sh.firstElementChild; if (!panel || !panel.contains(t)) return;
  sw.st = { sh, panel, x0: x, y0: y, on: false, dy: 0, v: 0, t: performance.now(), y, scrolled: y - panel.getBoundingClientRect().top > 36 && swScrolled(t, panel) };   // the strip along the top (the grab bar) always pulls
}
function swMove(x, y, e) {
  const d = sw.st; if (!d) return;
  const dx = x - d.x0, dy = y - d.y0;
  if (!d.on) {
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8 || dy < -8 || d.scrolled) { sw.st = null; return; }
    if (dy < 10) return;
    d.on = true; d.panel.style.transition = 'none';
  }
  if (e && e.cancelable) e.preventDefault();
  const now = performance.now(); d.v = .7 * d.v + .3 * (y - d.y) / Math.max(1, now - d.t); d.t = now; d.y = y;
  d.dy = Math.max(0, dy - 10); d.panel.style.transform = `translateY(${d.dy}px)`;
  d.sh.style.backgroundColor = `rgba(0,0,0,${(.85 * (1 - Math.min(1, d.dy / d.panel.offsetHeight))).toFixed(2)})`;
}
function swEnd() {
  const d = sw.st; sw.st = null; if (!d || !d.on) return;
  const kill = e => { e.stopPropagation(); e.preventDefault(); };   // the drag's own click
  document.addEventListener('click', kill, true); setTimeout(() => document.removeEventListener('click', kill, true), 350);
  const h = d.panel.offsetHeight, go = d.dy > Math.min(140, h / 3) || d.v > .55;
  const done = () => { d.panel.style.transform = ''; d.panel.style.transition = ''; d.sh.style.backgroundColor = ''; };
  if (!go) {
    if (d.panel.animate) d.panel.animate([{ transform: `translateY(${d.dy}px)` }, { transform: 'none' }], MO_IN);
    done(); return;
  }
  let fade = null;
  const close = () => {
    if (fade) fade.cancel();
    if (d.sh.id === 'gmenu') gmenuClose();
    else { moQuietOut = true; S.sheet = null; renderSheet(); moQuietOut = false; }
    done();
  };
  if (!moOk(d.panel)) { close(); return; }
  d.panel.animate([{ transform: `translateY(${d.dy}px)` }, { transform: `translateY(${h + 20}px)` }], Object.assign({ fill: 'forwards' }, MO_OUT)).onfinish = close;
  fade = d.sh.animate([{ opacity: 1 }, { opacity: 0 }], Object.assign({ fill: 'forwards' }, MO_OUT));
}
document.addEventListener('touchstart', e => { if (e.touches.length === 1) swStart(e.target, e.touches[0].clientX, e.touches[0].clientY); else sw.st = null; }, { passive: true });
document.addEventListener('touchmove', e => { if (sw.st && e.touches.length === 1) swMove(e.touches[0].clientX, e.touches[0].clientY, e); }, { passive: false });
document.addEventListener('touchend', swEnd); document.addEventListener('touchcancel', () => { const d = sw.st; if (d && d.on) { d.dy = 0; d.v = 0; } swEnd(); });
// a mouse can pull it too
document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) swStart(e.target, e.clientX, e.clientY); });
document.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && sw.st) swMove(e.clientX, e.clientY, e); });
document.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') swEnd(); });


/* ============================ KITS: the Drum Sampler plays your own kits (v163) ============================
   A kit file (.gbkits) holds any number of kits of up to 16 pads, each a mono sample with its name and choke group. It is made on a
   computer (tools/ableton_kits.py turns the Drum Racks in your Ableton Live sets into one) and opened here once: the kits are kept in the
   browser's database on this device, like your projects, and never go anywhere else. Nothing in this file ships any sounds.
   A Drum Sampler track playing a kit has 16 pads (banks A and B); the sound is made by the kit player in the audio thread (glue.js). */
const KITS = { list: [], ready: false, mem: new Map(), memMeta: new Map(), pcm: new Map(), db: null };

function kitDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (KITS.db) return KITS.db;
  KITS.db = new Promise(res => {
    try {
      const r = indexedDB.open('gb-kits', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' }); if (!d.objectStoreNames.contains('pcm')) d.createObjectStore('pcm'); };
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  return KITS.db;
}
function kitTx(store, mode, fn) {
  return kitDb().then(d => new Promise(res => {
    if (!d) { res(fn(null)); return; }
    const tx = d.transaction(store, mode), st = tx.objectStore(store); let out; const r = fn(st); if (r && 'onsuccess' in r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => res(out); tx.onerror = tx.onabort = () => { if (mode === 'readwrite') pfNotStored('A KIT'); res(undefined); };
  }));
}
async function kitBoot() {
  const all = await kitTx('meta', 'readonly', st => st ? st.getAll() : null);
  KITS.list = (all || [...KITS.memMeta.values()]).sort((a, b) => a.name.localeCompare(b.name));
  KITS.ready = true;
  if (typeof renderAll === 'function' && tracks.some(t => t.kit)) renderAll();
}
async function kitPcm(id) {   // a kit's pads as 16-bit samples, read once and kept
  if (KITS.pcm.has(id)) return KITS.pcm.get(id);
  const p = await kitTx('pcm', 'readonly', st => st ? st.get(id) : null) || KITS.mem.get(id) || null;
  if (p) KITS.pcm.set(id, p);
  return p;
}
async function kitSave(meta, pcm) {
  KITS.pcm.set(meta.id, pcm);
  if (await kitDb()) { await kitTx('meta', 'readwrite', st => st.put(meta)); await kitTx('pcm', 'readwrite', st => st.put(pcm, meta.id)); }
  else { KITS.memMeta.set(meta.id, meta); KITS.mem.set(meta.id, pcm); }
  KITS.list = KITS.list.filter(k => k.id !== meta.id).concat([meta]).sort((a, b) => a.name.localeCompare(b.name));
}
async function kitDelete(id) {
  if (await kitDb()) { await kitTx('meta', 'readwrite', st => st.delete(id)); await kitTx('pcm', 'readwrite', st => st.delete(id)); }
  KITS.memMeta.delete(id); KITS.mem.delete(id); KITS.pcm.delete(id); KITS.list = KITS.list.filter(k => k.id !== id);
}
// read a .gbkits file: "GBKITS1\n", the JSON's length (4 bytes), the JSON, then every pad's audio (16-bit mono)
async function kitImportBuf(buf) {
  const u8 = new Uint8Array(buf), magic = 'GBKITS1\n';
  for (let i = 0; i < 8; i++) if (u8[i] !== magic.charCodeAt(i)) throw new Error('not a kit file');
  const n = new DataView(buf, 8, 4).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(12, 12 + n)), pjCleanNames), base = 12 + n;
  let added = 0;
  for (const k of head.kits || []) {
    const name = String(k.name || 'KIT').toUpperCase().slice(0, 28), from = String(k.from || '');
    const old = KITS.list.find(m => m.name === name && m.from === from), id = old ? old.id : 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const pads = [], pcm = { rate: head.rate || 32000, pads: [] };
    for (let i = 0; i < 16; i++) {
      const p = k.pads && k.pads[i];
      if (!p || !p.n) { pads.push(null); pcm.pads.push(null); continue; }
      pads.push({ name: String(p.name || 'PAD ' + (i + 1)).toUpperCase().slice(0, 24), choke: p.choke | 0 });
      pcm.pads.push(buf.slice(base + p.at * 2, base + (p.at + p.n) * 2));   // a copy of its own, so the file can go
    }
    await kitSave({ id, name, from, pads }, pcm); added++;
  }
  return added;
}
function kitPickFile() {
  const inp = document.createElement('input'); inp.type = 'file';   // no accept filter: phones grey out file types they do not know
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    try { const n = await kitImportBuf(await f.arrayBuffer()); if (typeof mcToast === 'function') mcToast(`${n} KIT${n === 1 ? '' : 'S'} ADDED`); }
    catch (e) { if (typeof mcToast === 'function') mcToast("THAT ISN'T A KIT FILE (.GBKITS)"); }
    renderAll();
  };
  inp.click();
}

// which kit a track plays (null: one of the Drum Sampler's own)
function kitOf(t) { return t && t.engine === 'drums' && t.kit ? KITS.list.find(k => k.id === t.kit) || null : null; }
function isKit(t) { return !!(t && t.engine === 'drums' && t.kit && (!KITS.ready || kitOf(t))); }
function kitLabel(t) { const k = kitOf(t); return k ? k.name : t && t.kit && !KITS.ready ? 'LOADING' : ''; }
function kitPadName(t, i) { const k = kitOf(t); return k ? (k.pads[i] ? k.pads[i].name : 'EMPTY ' + (i + 1)) : ''; }
// a short name for the step grid's row labels: the kind of drum when the name says it, else its first letters
const KIT_SHORT = [[/hi-?hat closed|closed hat|\bch\b/i, 'CH'], [/hi-?hat open|open hat|\boh\b/i, 'OH'], [/hi-?hat|\bhat/i, 'HAT'], [/kick|\bbd\b/i, 'KCK'], [/snare|\bsd\b/i, 'SNR'], [/clap/i, 'CLP'], [/snap/i, 'SNP'], [/rim/i, 'RIM'], [/tom/i, 'TOM'], [/crash/i, 'CRS'], [/ride/i, 'RDE'], [/cymbal/i, 'CYM'], [/conga/i, 'CNG'], [/bongo/i, 'BNG'], [/shaker/i, 'SHK'], [/cowbell/i, 'CWB'], [/clave/i, 'CLV'], [/perc/i, 'PRC'], [/\bfx\b/i, 'FX'], [/bass/i, 'BAS'], [/stab/i, 'STB']];
function kitPadShort(t, i) {
  const k = kitOf(t); if (!k) return ''; const p = k.pads[i]; if (!p) return '-';
  const kind = q => { const m = q && KIT_SHORT.find(([re]) => re.test(q.name)); return m ? m[1] : null; }, me = kind(p);
  if (!me) return p.name.replace(/[^A-Z0-9]/g, '').slice(0, 3);
  const same = k.pads.map((q, j) => kind(q) === me ? j : -1).filter(j => j >= 0);
  return same.length > 1 ? me + (same.indexOf(i) + 1) : me;
}
// a kit track's clips have 16 rows
function kitRows(t) {
  if (!isKit(t)) return;
  t.clips.forEach(c => { if (!c || !c.hits) return; const L = c.hits[0] ? c.hits[0].length : clipLen(c); while (c.hits.length < 16) c.hits.push(Array(L).fill(false)); });
}
function kitUse(t, id) {   // pick a kit: its pads start where they were made (every knob in the middle)
  t.kit = id || null;
  if (id) { for (let pd = 0; pd < 16; pd++) ['Tune', 'Decay', 'Tone', 'Drive'].forEach(n => { delete t.vals['drums#' + pd + ':' + n]; }); kitRows(t); }
  else { S.kbank = 0; if (S.pad > 7) S.pad = 0; }
  if (typeof histPush === 'function') histPush();
}

// the engine side: like the Drum Synth, a source the main engine takes in (engine 8)
function gbKpSync(t, i, tm, putK) {
  kitRows(t);
  if (GB.eng[i] !== 8) { GB.eng[i] = 8; gbSend({ k: 'eng', t: i, e: 8 }); }
  if (GB.cache['kpon' + i] !== 1) { GB.cache['kpon' + i] = 1; gbSend({ k: 'kpon', t: i, on: 1 }); GB.cache['kpl' + i] = undefined; Object.keys(GB.cache).forEach(c => { if (c.indexOf('kq' + i + '.') === 0) delete GB.cache[c]; }); }
  const want = t.kit;
  if (GB.cache['kpl' + i] !== want && KITS.ready) {
    GB.cache['kpl' + i] = want; const meta = kitOf(t);
    kitPcm(want).then(p => {
      if (!p || !meta || t.kit !== want || tracks.indexOf(t) !== i) return;
      p.pads.forEach((a, pad) => { const d = a ? Float32Array.from(new Int16Array(a), v => v / 32768) : null; gbSend({ k: 'kpload', t: i, p: pad, d, r: p.rate, ch: meta.pads[pad] ? meta.pads[pad].choke : 0 }); });
    });
  }
  for (let pad = 0; pad < 16; pad++) ['Tune', 'Decay', 'Tone', 'Drive'].forEach((nm, w) => {
    const v = clamp01((t.vals['drums#' + pad + ':' + nm] ?? .5) + modOf(t, padNm(t, pad) + ' ' + nm, tm) + (typeof drumKitMod === 'function' ? drumKitMod(t, pad, nm, tm) : 0));
    putK('kq' + i + '.' + pad + '.' + w, { k: 'kpp', t: i, p: pad, w, v }, v);
  });
}
function gbKpOff(i) { if (GB.cache['kpon' + i] === 1) { GB.cache['kpon' + i] = 0; GB.cache['kpl' + i] = undefined; gbSend({ k: 'kpon', t: i, on: 0 }); } }

// KITS: a drawer from the bottom. The Drum Sampler's own kits, then yours; the file actions sit apart at the foot
function kitsHtml(t) {
  const E = ENGINES.drums, cur = t.kit || null;
  const ico = '<svg class="gt-ico" viewBox="0 0 22 14" aria-hidden="true"><rect x="3" y="2.5" width="6.5" height="4"/><rect x="12.5" y="2.5" width="6.5" height="4"/><rect x="3" y="8" width="6.5" height="4"/><rect x="12.5" y="8" width="6.5" height="4"/></svg>';
  const own = E.pick[1].map((n, i) => {
    const on = !cur && selIdx(t, 'Kit') === i;
    return `<button class="btn sm ${on ? 'on' : ''}" data-act="kituse:@${i}"><span class="gt-lbl">${ico}<b>${n.toUpperCase()}</b></span></button>`;
  }).join('');
  const mine = KITS.list.map(k => {
    const on = cur === k.id;
    return `<button class="btn sm ${on ? 'on' : ''}" data-act="kituse:${k.id}" title="${smpEscK(k.from)}"><span class="gt-lbl">${ico}<b>${smpEscK(k.name.toUpperCase())}</b></span></button>`;
  }).join('');
  return `<div class="bwact"><button class="btn sm" ${cur ? '' : 'style="grid-column:1/-1"'} data-act="kitfile">+ OPEN KIT FILE</button>${cur ? `<button class="btn sm on" data-act="kitdel">DELETE KIT</button>` : ''}</div><div class="lbl" style="margin-top:0">FACTORY KITS</div><div class="gdraw-grid">${own}</div>${mine ? `<div class="lbl">YOUR KITS</div><div class="gdraw-grid">${mine}</div>` : ''}`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-act]'); if (!b || S.noClick) return;
  const [a, ...rest] = b.dataset.act.split(':'), x = rest.join(':'), t = tr();
  if (a === 'kits') { e.stopImmediatePropagation(); if (typeof PRE_UI !== 'undefined') { PRE_UI.tab = 'mode'; PRE_UI.scope = 'eng'; PRE_UI.q = ''; PRE_UI.saving = false; } S.sheet = S.sheet && S.sheet.kind === 'kits' ? null : { kind: 'kits' }; renderSheet(); }
  else if (a === 'kituse') { e.stopImmediatePropagation(); if (x[0] === '@') { t.sel['drums:Kit'] = +x.slice(1); kitUse(t, null); } else kitUse(t, x); renderAll(); if (S.sheet && S.sheet.kind === 'kits') renderSheet(); }
  else if (a === 'kitfile') { e.stopImmediatePropagation(); kitPickFile(); }
  else if (a === 'kitdel') {
    e.stopImmediatePropagation(); const k = kitOf(t); if (!k) return;
    if (!confirm(`Delete the kit ${k.name} from this device? Projects that use it go back to the Drum Sampler's own kit.`)) return;
    kitDelete(k.id).then(() => { tracks.forEach(q => { if (q.kit === k.id) kitUse(q, null); }); renderAll(); });
  }
}, true);
KITS.boot = kitBoot();

// v168: a project file (and BACK UP ALL) carries the kits its tracks play, so it opens with them on another phone
if (typeof PF_PACK !== 'undefined') PF_PACK.push({
  key: 'kits',
  async pack(projs, missing = []) {
    const ids = new Set(); projs.forEach(p => (p.tracks || []).forEach(t => { if (t && t.engine === 'drums' && t.kit) ids.add(t.kit); }));
    const out = {};
    for (const id of ids) { const meta = KITS.list.find(k => k.id === id), pcm = meta && await kitPcm(id); if (!pcm) missing.push('KIT ' + (meta ? meta.name : id)); else out[id] = { meta, rate: pcm.rate, pads: pcm.pads.map(b => b ? b64Of(new Uint8Array(b)) : null) }; }
    return out;
  },
  unpack(kits) {
    Object.entries(kits).forEach(([id, k]) => {
      if (!k || !k.meta || KITS.list.some(m => m.id === id)) return;
      const meta = Object.assign({}, k.meta, { id }), pcm = { rate: k.rate || 32000, pads: (k.pads || []).map(s => s ? b64To(s).buffer : null) };
      KITS.list = KITS.list.concat([meta]).sort((a, b) => a.name.localeCompare(b.name)); kitSave(meta, pcm);
    });
  },
});

/* ============================ YOUR BREAKS: your own drum breaks in the Breaks engine (v164) ============================
   A breaks file (.gbbreaks) holds any number of loops, each with its name, folder (usually its tempo), tempo and length in bars, as
   compressed audio. It is made on a computer (tools/breaks_pack.py packs a folder of breaks) and opened here once: the breaks are kept
   in the browser's database on this device and never go anywhere else. Nothing in this file ships any sounds.
   The setup sheet's break list becomes a browser: folders across the top, the breaks of one folder below, with their Clean / Comp /
   Vintage versions side by side. Picking one loads it into the break slot and plays it once to hear it. */
var BRKU = { list: [], ready: false, db: null, mem: new Map(), memMeta: new Map() };

function brkuDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (BRKU.db) return BRKU.db;
  BRKU.db = new Promise(res => {
    try {
      const r = indexedDB.open('gb-breaks', 1);
      r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' }); if (!d.objectStoreNames.contains('aud')) d.createObjectStore('aud'); };
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  return BRKU.db;
}
function brkuTx(stores, mode, fn) {
  return brkuDb().then(d => new Promise(res => {
    if (!d) { res(fn(null)); return; }
    const tx = d.transaction(stores, mode); let out; const r = fn(tx); if (r && 'onsuccess' in r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => res(out); tx.onerror = tx.onabort = () => { if (mode === 'readwrite') pfNotStored('A BREAK'); res(undefined); };
  }));
}
const brkuSort = (a, b) => (a.folder.localeCompare(b.folder, undefined, { numeric: true })) || a.name.localeCompare(b.name) || a.variant.localeCompare(b.variant);
async function brkuBoot() {
  const all = await brkuTx('meta', 'readonly', tx => tx ? tx.objectStore('meta').getAll() : null);
  BRKU.list = (all || [...BRKU.memMeta.values()]).sort(brkuSort); BRKU.ready = true;
}
const brkuHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
// read a .gbbreaks file: "GBBRKS1\n", the JSON's length (4 bytes), the JSON, then every break's audio (an .m4a each)
async function brkuImportBuf(buf) {
  const u8 = new Uint8Array(buf), magic = 'GBBRKS1\n';
  for (let i = 0; i < 8; i++) if (u8[i] !== magic.charCodeAt(i)) throw new Error('not a breaks file');
  const n = new DataView(buf, 8, 4).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(12, 12 + n)), pjCleanNames), base = 12 + n;
  const rows = (head.breaks || []).filter(b => b && b.n > 0 && base + b.at + b.n <= buf.byteLength && b.bpm > 20).map(b => {
    const m = { name: String(b.name || 'BREAK').toUpperCase().slice(0, 28), folder: String(b.folder || Math.round(b.bpm)).toUpperCase().slice(0, 24), variant: String(b.variant || '').toUpperCase().slice(0, 10), bpm: +b.bpm, bars: Math.max(1, Math.min(32, Math.round(b.bars) || 1)), secs: +b.secs || 0 };
    m.id = 'u-' + brkuHash(m.folder + '|' + m.name + '|' + m.variant + '|' + b.n);
    return [m, buf.slice(base + b.at, base + b.at + b.n)];
  });
  const ok = await brkuTx(['meta', 'aud'], 'readwrite', tx => { if (!tx) return null; rows.forEach(([m, a]) => { tx.objectStore('meta').put(m); tx.objectStore('aud').put(a, m.id); }); return null; });
  if (!(await brkuDb())) rows.forEach(([m, a]) => { BRKU.memMeta.set(m.id, m); BRKU.mem.set(m.id, a); });
  void ok;
  const ids = new Set(rows.map(r => r[0].id));
  BRKU.list = BRKU.list.filter(m => !ids.has(m.id)).concat(rows.map(r => r[0])).sort(brkuSort);
  return rows.length;
}
async function brkuAudio(id) { return (await brkuTx('aud', 'readonly', tx => tx ? tx.objectStore('aud').get(id) : null)) || BRKU.mem.get(id) || null; }
async function brkuRemoveAll() {
  await brkuTx(['meta', 'aud'], 'readwrite', tx => { if (tx) { tx.objectStore('meta').clear(); tx.objectStore('aud').clear(); } return null; });
  BRKU.mem.clear(); BRKU.memMeta.clear(); BRKU.list = [];
}
const BRKU_SHORT = { CLEAN: 'CLN', COMP: 'CMP', VINTAGE: 'VNT' };
const brkuLabel = m => m.name + (m.variant ? ' ' + (BRKU_SHORT[m.variant] || m.variant.slice(0, 3)) : '');

/* the library a slot can pick from: the built-in breaks, then yours */
function brkuMine() { return ((BRKU && BRKU.list) || []).map(m => ({ id: m.id, name: brkuLabel(m), bpm: m.bpm, bars: m.bars, secs: m.secs, folder: m.folder, variant: m.variant, base: m.name })); }
async function brkuReel(id) {
  {
    const m = BRKU.list.find(x => x.id === id), a = await brkuAudio(id); if (!m || !a) return null;
    let data = await smpDecode(a); const want = m.secs > 0 ? Math.round(m.secs * SMP_RATE) : data.length;
    if (want && Math.abs(want - data.length) < SMP_RATE * .5 && want !== data.length) { const d = new Float32Array(want); d.set(data.subarray(0, want)); data = d; }   // the exact loop length, so it stays on the beat
    smpLevel(data); const r = { name: brkuLabel(m), data, peaks: null }; REELS.set(id, r); return r;
  }
}

/* hear a break once when it is picked (stops when another is picked, or on a second tap) */
let BRKU_AUD = null;
function brkuAudition(id) {
  if (BRKU_AUD) { try { BRKU_AUD.src.stop(); } catch (e) { /* already done */ } const was = BRKU_AUD.id; BRKU_AUD = null; if (was === id) return; }
  if (S.playing || !GB.ac) return;
  smpGet(id).then(r => {
    if (!r || S.playing) return; const ac = GB.ac, b = ac.createBuffer(1, r.data.length, SMP_RATE); b.getChannelData(0).set(r.data);
    const src = ac.createBufferSource(), g = ac.createGain(); g.gain.value = .8; src.buffer = b; src.connect(g); g.connect(ac.destination); src.start();
    BRKU_AUD = { id, src }; src.onended = () => { if (BRKU_AUD && BRKU_AUD.src === src) BRKU_AUD = null; };
  }).catch(() => {});
}

/* lay the break out on the sequence again: straight (slice 1, 2, 3...) or shuffled (some slices swapped, some repeated) */
function brkRelay(t, shuffle) {
  const o = brkOf(t), slot = Math.min(S.brkSlot || 0, 7), clip = clipOf(t, curClipIdx(t), true); if (!o.slots[slot] || !clip) return;
  const lo = brkNote(o, slot, 0), hi = brkNote(o, slot, o.slices - 1), step = 16 / o.slices, len = Math.max(1, Math.round(step));
  clip.notes = clip.notes.filter(n => n.p < lo || n.p > hi);
  let prev = 0;
  for (let i = 0; i < o.slices; i++) {
    let sl = i;
    if (shuffle && i > 0) { const r = Math.random(); if (r < .14) sl = prev; else if (r < .5) sl = Math.floor(Math.random() * o.slices); }
    const s = Math.round(i * step);
    if (shuffle && sl === prev && i > 0 && step >= 1 && Math.random() < .5) { const h = Math.max(1, Math.floor(len / 2)); clip.notes.push({ s, p: brkNote(o, slot, sl), l: h, k: {} }); if (len > 1) clip.notes.push({ s: s + h, p: brkNote(o, slot, sl), l: len - h, k: {} }); }
    else clip.notes.push({ s, p: brkNote(o, slot, sl), l: len, k: {} });
    prev = sl;
  }
  clip.notes.sort((a, b) => a.s - b.s);
}

function brkuAct(act, x) {   // the actions for your own breaks; false for any other (sampler.js: brkAct)
  const t = tr();
  switch (act) {
    case 'brkcut': brkOf(t).cut = x; renderSheet(); renderPage(''); return true;
    case 'brkrelay': brkRelay(t, x === '1'); renderPage(''); if (typeof renderDock === 'function') renderDock(); return true;
    case 'brkufile': {
      const inp = document.getElementById('brkuinput'); if (!inp) return true;
      inp.onchange = () => { const f = inp.files[0]; if (!f) return; SMP_MSG = 'OPENING ' + f.name.toUpperCase() + '...'; renderSheet(); f.arrayBuffer().then(brkuImportBuf).then(n => { SMP_MSG = n + ' BREAKS ADDED'; S.brkFold = undefined; renderSheet(); }).catch(() => { SMP_MSG = 'THAT IS NOT A BREAKS FILE'; renderSheet(); }); };
      inp.click(); return true;
    }
    case 'brkudel': if (confirm('Remove all ' + BRKU.list.length + ' of your breaks from this device? Slots that use them go quiet until you open the file again.')) brkuRemoveAll().then(() => { S.brkFold = undefined; renderSheet(); }); return true;
  }
  return false;
}

if (typeof window !== 'undefined') brkuBoot();

// v168: a project file (and BACK UP ALL) carries the breaks of yours it plays
if (typeof PF_PACK !== 'undefined') PF_PACK.push({
  key: 'breaks',
  async pack(projs, missing = []) {
    const txt = JSON.stringify(projs), ids = new Set([...txt.matchAll(/"(u-[0-9a-z]+)"/g)].map(m => m[1])), out = {};
    for (const id of ids) { const meta = BRKU.list.find(m => m.id === id), a = meta && await brkuAudio(id); if (!a) missing.push('BREAK ' + (meta ? meta.name : id)); else out[id] = { meta, aud: b64Of(new Uint8Array(a)) }; }
    return out;
  },
  unpack(brks) {
    const rows = Object.entries(brks).filter(([id, b]) => b && b.meta && !BRKU.list.some(m => m.id === id)).map(([id, b]) => [Object.assign({}, b.meta, { id }), b64To(b.aud).buffer]);
    if (!rows.length) return;
    rows.forEach(([m, a]) => { BRKU.memMeta.set(m.id, m); BRKU.mem.set(m.id, a); });
    BRKU.list = BRKU.list.concat(rows.map(r => r[0])).sort(brkuSort);
    brkuTx(['meta', 'aud'], 'readwrite', tx => { if (!tx) return null; rows.forEach(([m, a]) => { tx.objectStore('meta').put(m); tx.objectStore('aud').put(a, m.id); }); return null; });
  },
});

/* FM (v170): the twelve macros of the FM lab, mapped onto the four-operator engine (src/fm4.h, engine 9).
   Two pairs: OP 1 -> OP 2 is the character (its pitch is HARMONICS), OP 3 -> OP 4 the body (BODY sets its pitch). ALGO steps through
   the eight classic layouts and fades the connections between them, so every setting is a position and any two can morph.
   The recipes and the macro names are in mock-base.html (FM4_LIB, FM4_KEYS). */
const F4_HL = [.25, 1 / 3, .5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14];
const F4_HLN = ['2 SUB', 'SUB 12TH', 'SUB', 'ROOT', 'OCTAVE', 'FIFTH +8', '2 OCT', 'THIRD +2', 'FIFTH +2', 'BLUE 7TH', '3 OCT', 'NINTH', 'THIRD +3', 'FIFTH +3', 'TINE'];
const F4_BI = [-24, -12, 0, 7, 12, 19, 24, 31, 36];
const F4_BIN = ['2 SUB', 'SUB', 'ROOT', 'FIFTH', 'OCTAVE', '12TH', '2 OCT', '2 OCT +5', '3 OCT'];
/* ALGO: the eight classic four-operator layouts, in order. Each step holds still, and between two steps the connections fade, so
   it never clicks from one to the next. ALGM[k][op] lists what modulates op; CARM marks the carriers (bit per op). */
const F4_ALGN = ['STACK', '2>1>1', 'PAIR+1', 'STACK+1', 'PAIRS', '1 INTO 3', 'PAIR+2', 'ORGAN'];
const F4_ALGM = [[[], [0], [1], [2]], [[], [], [0, 1], [2]], [[], [], [1], [0, 2]], [[], [0], [], [1, 2]], [[], [0], [], [2]], [[], [0], [0], [0]], [[], [0], [], []], [[], [], [], []]];
const F4_CARM = [8, 8, 8, 8, 10, 14, 14, 15];
const F4_CLASSIC = F4_ALGM.map((src, k) => { const mat = {}; src.forEach((ss, t) => ss.forEach(j => { mat[t * 4 + j] = 1; })); return { mat, car: [0, 1, 2, 3].map(q => (F4_CARM[k] >> q) & 1) }; });
const f4lerp = (a, b, t) => a + (b - a) * t;
const f4c01 = x => Math.max(0, Math.min(1, x));
/* a stepped macro: each step holds still over the middle of its stretch (so a normal turn lands on it), and glides to the next step
   between; hold the knob first (fine) to stop anywhere in the glide */
function f4ladder(v, n) { const p = f4c01(v) * (n - 1), i = Math.min(n - 2, Math.floor(p)), f = p - i, g = f < .2 ? 0 : f > .8 ? 1 : (f - .2) / .6; return { i, g, at: g === 0 ? i : g === 1 ? i + 1 : -1, near: Math.round(p) }; }
const f4harm = v => { const L = f4ladder(v, F4_HL.length); return F4_HL[L.i] * Math.pow(F4_HL[L.i + 1] / F4_HL[L.i], L.g); };
const f4body = v => { const L = f4ladder(v, F4_BI.length); return f4lerp(F4_BI[L.i], F4_BI[L.i + 1], L.g); };
const f4long = (m, ae) => (ae ? ae.a > .25 : false) || m.Motion > .72;
/* MOVEMENT, one knob in three stretches: a slow drift of the brightness, then tremolo, then a fast growl */
function f4move(v) {
  if (v < .02) return { wob: 0, wobR: 1, tr: 0, trR: 5, kind: 'OFF' };
  const drift = v < .33 ? v / .33 : Math.max(0, 1 - (v - .33) / .04), tw = v < .33 ? Math.max(0, (v - .29) / .04) : v < .66 ? 1 : Math.max(0, 1 - (v - .66) / .04), gw = f4c01((v - .62) / .04);
  const growl = gw > drift, wob = growl ? gw * (.4 + .6 * f4c01((v - .66) / .34)) : drift * .6, wobR = growl ? 3 * Math.pow(6, f4c01((v - .66) / .34)) : .15 * Math.pow(3, Math.min(1, v / .33));
  const tr = tw * (.1 + .6 * f4c01((v - .33) / .33)), trR = 4 + 2.5 * f4c01((v - .33) / .33);
  return { wob, wobR, tr, trR, kind: v < .31 ? 'DRIFT' : v < .64 ? 'TREM' : 'GROWL' };
}
/* WARP: one amount, and the type picked beside the patch */
function f4warp(type, w) {
  const f = { pd: 0, pr: 0, fo: 0, ha: 0, sy: 0, cr: 0 };
  [() => { f.pd = w; }, () => { f.pr = w; }, () => { f.sy = w; }, () => { f.fo = w; }, () => { f.ha = w; }, () => { f.cr = w; }, () => { f.sy = w; f.fo = w * .7; }, () => { f.pd = w; f.fo = w * .6; }][type % 8]();
  return f;
}
function f4modEnv(m) { return m < .5 ? { a: 0, d: .06 * Math.pow(40, m / .5), s: .12 + .6 * (m / .5), r: .3 } : { a: Math.pow((m - .5) / .5, 2) * 2.5, d: 2.5, s: .75 + .2 * ((m - .5) / .5), r: .6 }; }
function f4ampEnv(x) { return { a: x > .85 ? Math.pow((x - .85) / .15, 2) * 1.5 : .002, d: .06 * Math.pow(60, Math.min(x, .6) / .6), s: x < .6 ? 0 : Math.min(1, (x - .6) / .25), r: .05 + x * 1.5 }; }
function f4swoop(v) { const d = (v - .5) * 2, a = Math.abs(d); if (a < .03) return { sw: 0, swT: .05 }; const st = a * a * 46 + a * 2; return { sw: d > 0 ? st : -st, swT: .03 + a * a * .35 }; }
const f4fmtHz = v => v < .03 ? 0 : 300 * Math.pow(2600 / 300, (v - .03) / .97);
function f4algo(v) { const L = f4ladder(v, 8), A = F4_CLASSIC[L.i], B = F4_CLASSIC[L.i + 1], f = L.g;
  return { mat: Array.from({ length: 16 }, (_, x) => f4lerp(A.mat[x] || 0, B.mat[x] || 0, f)), role: [0, 1, 2, 3].map(k => f4lerp(A.car[k], B.car[k], f)) }; }
/* the macros (by name, 0 to 1) and the warp type -> the engine's raw settings */
function f4engine(m, wtype, ttype, ae) {
  // ae: the AMP page's envelope in seconds (v170.4); ttype: TRANSIENT's type (HIT, DROP, SCOOP, HIT+DROP)
  ae = ae || { a: .002, d: .8, s: .7, r: .3 }; ttype = ttype || 0;
  const { mat, role } = f4algo(m.Algo);
  const twoLayers = (role[0] + role[1]) > .1 && (role[2] + role[3]) > .1;
  const gA = .2 + .8 * Math.min(1, 2 * m.Blend), gB = .2 + .8 * Math.min(1, 2 * (1 - m.Blend));
  let car = role.map((c, k) => c * (twoLayers ? (k < 2 ? gA : gB) : 1)); const mx = Math.max(...car); if (mx > 0) car = car.map(c => c / mx);
  const hr = f4harm(m.Harmonics), br = Math.pow(2, f4body(m.Body) / 12), cl = m.Clang;
  // DETUNE: its first third is a beat in Hz (the same speed on every key); past it, width in cents
  const beat = Math.pow(Math.min(1, m.Detune / .3), 2) * 1.6, dc = m.Detune > .3 ? Math.pow((m.Detune - .3) / .7, 2) * 25 : 0;
  const ratio = [hr * (1 + cl * .414), 1, Math.max(1, br) * (1 + cl * .76), br];
  const cents = [m.Detune > .85 ? (m.Detune - .85) * 160 : 0, -dc, dc * .5, dc], hz = [0, -beat / 2, 0, beat / 2];
  const B15 = Math.pow(m.Bright, 1.5), idx = [B15 * 1.5, B15 * .8, B15, 0], lvl = [.7 / Math.sqrt(Math.max(1, ratio[0])), .8, .7, br < 1 ? .9 : .8];
  let me = f4modEnv(m.Motion);
  // a swell of brightness cannot outlast a short note: on plucks MOTION's swell fits inside the note
  if (ae.s < .05 && me.a > 0) me = { ...me, a: Math.min(me.a, ae.d * .6) };
  // TRANSIENT: a burst of extra modulation; past 60% a fixed-pitch click joins; on long sounds it is a breath
  const hit = ttype === 0 || ttype === 3, T = hit ? (ttype === 3 ? m.Transient * .8 : m.Transient) : 0, long = f4long(m, ae); let tb = [0, 0, 0, 0], tbT = 0, ck = 0, ckHz = 3000, ckT = 0, ckN = 0;
  if (T > .02) {
    if (long) { ck = T * .2; ckN = 1; ckT = .04 + T * .1; tb = [T * .15, 0, T * .15, 0]; tbT = .06; }
    else { tb = [T * .5, 0, T * .9, 0]; tbT = .02 + T * .13; if (T > .6) { ck = (T - .6) / .4 * .55; ckHz = 2400 * (1 + cl); ckT = .012 + cl * .03; } }
  }
  const W = f4warp(wtype, m.Warp), wamt = [.6, 1, 0, 1], mv = f4move(m.Movement), sw = f4swoop(ttype === 0 ? .5 : ttype === 2 ? .5 - m.Transient / 2 : .5 + m.Transient / (ttype === 3 ? 2.5 : 2)), fh = f4fmtHz(m.Formant);
  const p = new Array(104).fill(0);
  mat.forEach((x, i) => { p[i] = x; }); car.forEach((x, k) => { p[16 + k] = x; });
  // VIBRATO waits for long notes to settle and starts at once on short ones
  [m.Bite, m.Vibrato * m.Vibrato * .6, 5.2 + m.Vibrato * 1.5, ae.s < .05 ? 0 : .12 + .4 * Math.min(1, ae.s), mv.wob, mv.wobR, sw.sw, sw.swT, mv.tr, mv.trR,
   tbT, ckT, ck, ckHz, ckN, fh ? .42 : 0, fh || 800, .6, .5, .35].forEach((x, i) => { p[20 + i] = x; });
  for (let k = 0; k < 4; k++) {
    const t = role[k], e = { a: f4lerp(me.a, ae.a, t), d: f4lerp(me.d, ae.d, t), s: f4lerp(me.s, ae.s, t), r: f4lerp(me.r, ae.r, t) };
    [ratio[k] * Math.pow(2, cents[k] / 1200), hz[k], tb[k], lvl[k], idx[k], e.a, e.d, e.s, e.r, W.pd * wamt[k], W.pr * wamt[k], W.fo * wamt[k], W.ha * wamt[k], W.sy * wamt[k], W.cr * wamt[k]]
      .forEach((x, i) => { p[40 + k * 16 + i] = x; });
  }
  return p;
}
const f4macros = (t, tm) => Object.fromEntries(FM4_KEYS.map(k => [k, f4c01(val(t, k) + (tm === undefined ? 0 : modOf(t, k, tm)))]));
function gbFm4Sync(t, i, tm, putK) {
  // v170 had LAYERS (four points); it became ALGO (all eight layouts): land on the same layout
  if (t.vals['fm4:Layers'] !== undefined) { if (t.vals['fm4:Algo'] === undefined) t.vals['fm4:Algo'] = [0, 4, 5, 7][Math.round(t.vals['fm4:Layers'] * 3)] / 7; delete t.vals['fm4:Layers']; }
  if (GB.eng[i] !== 9) { GB.eng[i] = 9; gbSend({ k: 'eng', t: i, e: 9 }); Object.keys(GB.cache).forEach(k => { if (k.indexOf('f4' + i + '.') === 0) delete GB.cache[k]; }); }
  // v170.3 had LENGTH and SWOOP: LENGTH becomes the AMP page's envelope, SWOOP a TRANSIENT type
  if (t.vals['fm4:Length'] !== undefined || t.vals['fm4:Swoop'] !== undefined) {
    const R = ['', '', 0, FM4_RKEYS.map(k => t.vals['fm4:' + k] !== undefined ? t.vals['fm4:' + k] : k === 'Swoop' ? .5 : FM4_DEF[k] !== undefined ? FM4_DEF[k] : .5)];
    if (t.vals['fm4:Length'] !== undefined) Object.assign(t.aenv, fm4LenEnv(t.vals['fm4:Length']));
    const [ty, T] = fm4Trans(R); t.sel['fm4:TType'] = ty; t.vals['fm4:Transient'] = T; delete t.vals['fm4:Length']; delete t.vals['fm4:Swoop'];
  }
  const A = t.aenv, ae = { a: Math.max(.002, msOf(A.a) / 1000), d: Math.max(.01, msOf(A.d) / 1000), s: A.s, r: Math.max(.02, msOf(A.r) / 1000) };
  f4engine(f4macros(t, tm), t.sel['fm4:Warp'] || 0, t.sel['fm4:TType'] || 0, ae).forEach((v, id) => putK('f4' + i + '.' + id, { k: 'f4p', t: i, id, v }, v));
}

/* what each macro reads as */
const f4pc = v => Math.round(v * 100);
const f4off = (v, s) => v < .02 ? 'OFF' : s;
const F4_FMT = {
  Harmonics: v => { const L = f4ladder(v, F4_HL.length); return L.at >= 0 ? F4_HLN[L.at] : '~' + f4harm(v).toFixed(2); },
  Body: v => { const L = f4ladder(v, F4_BI.length); if (L.at >= 0) return F4_BIN[L.at]; const s = f4body(v), r = Math.round(s), c = Math.round((s - r) * 100); return (r > 0 ? '+' : '') + r + (c >= 0 ? '+' : '') + c + 'CT'; },
  Bright: v => String(f4pc(v)),
  Motion: v => v < .45 ? 'PLUCK ' + f4pc((.5 - v) * 2) : v > .55 ? 'SWELL ' + f4pc((v - .5) * 2) : 'STEADY',
  Bite: v => f4off(v, String(f4pc(v))),
  Detune: v => v < .02 ? 'OFF' : v <= .3 ? (Math.pow(v / .3, 2) * 1.6).toFixed(2) + 'HZ' : 'WIDE ' + f4pc((v - .3) / .7),
  Transient: v => { const t = tr(), ty = t ? t.sel['fm4:TType'] || 0 : 0; if (v < .02) return 'OFF';
    if (ty === 1 || ty === 2) return Math.round(Math.abs(f4swoop(.5 + v / 2).sw)) + 'ST';
    return (t && f4long(f4macros(t), { a: msOf(t.aenv.a) / 1000 }) ? 'BREATH ' : v > .6 ? 'CLICK ' : 'THUNK ') + f4pc(v); },
  Algo: v => { const L = f4ladder(v, 8); return L.at >= 0 ? (L.at + 1) + ' ' + F4_ALGN[L.at] : (L.i + 1) + '>' + (L.i + 2); },
  Vibrato: v => f4off(v, String(f4pc(v))),
  Movement: v => { const m = f4move(v); return m.kind === 'OFF' ? 'OFF' : m.kind + ' ' + (m.kind === 'TREM' ? m.trR : m.wobR).toFixed(1) + 'HZ'; },
  Warp: v => f4off(v, String(f4pc(v))),
  Clang: v => v < .03 ? 'PURE' : String(f4pc(v)),
  Blend: v => v < .45 ? 'BODY ' + f4pc(1 - v) : v > .55 ? 'CHAR ' + f4pc(v) : 'BOTH',
  Formant: v => v < .03 ? 'OFF' : Math.round(f4fmtHz(v)) + 'HZ',
};
{
  window.f4Params = function (t, l) {
    if (!isF4(t)) return;
    l.forEach(q => { if (F4_FMT[q.k]) { q.fmt = F4_FMT[q.k]; q.glyph = 'F4:' + q.k; } });
    // HARMONICS and BODY turn in steps (the named ratios and intervals); hold the knob first to stop between them
    l.forEach(q => { const n = q.k === 'Harmonics' ? F4_HL.length : q.k === 'Body' ? F4_BI.length : 0; if (n) q.step = v => Math.round(v * (n - 1)) / (n - 1); });
    // WARP's name is its type: tap it to pick another
    const w = l.find(q => q.k === 'Warp'); if (w) { w.labelHtml = `<span class="f4wl" data-f4k="Warp" role="button" aria-label="Warp type">${FM4_WARPS[t.sel['fm4:Warp'] || 0]} ▾</span>`; w.glyph = 'F4:Warp'; }
    // TRANSIENT's name is its type too: a hit (thunk, click), a pitch drop or scoop into the note, or both
    const tt = l.find(q => q.k === 'Transient'); if (tt) tt.labelHtml = `<span class="f4wl" data-f4k="Transient" role="button" aria-label="Transient type">${FM4_TTYPES[t.sel['fm4:TType'] || 0]} ▾</span>`;
  };
}

/* each macro draws what it does (36 x 36, in the knob's colour) */
{
  GLYPH_SETS['F4:'] = function (g, type, f, c) {
    const key = type.split(':')[1], TP = Math.PI * 2;
    const sk = (w, a = 1) => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.stroke(); g.globalAlpha = 1; };
    const ln = (x1, y1, x2, y2, w, a) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); sk(w, a); };
    const rc = (x, y, w, h, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, w, h); g.globalAlpha = 1; };
    const plot = (fn, x, y, w, h, lw, a, n = 60) => { g.beginPath(); for (let i = 0; i <= n; i++) { const p = i / n, v = Math.max(-1, Math.min(1, fn(p))), px = x + p * w, py = y + h / 2 - v * h / 2; if (i) g.lineTo(px, py); else g.moveTo(px, py); } sk(lw, a); };
    const env = (fn, lw = 2) => plot(p => fn(p) * 2 - 1, 3, 5, 30, 27, lw, 1, 50);
    const X = h => 3 + Math.log2(h / .25) / Math.log2(64) * 30;   // a log axis from a quarter to 16 harmonics
    switch (key) {
      case 'Harmonics': {   // the partials an FM pair makes at this ratio: on the harmonic series (bold) or off it (faint)
        const r = f4harm(f); for (let h = 1; h <= 16; h *= 2) ln(X(h), 33, X(h), 35, 1, .4);
        for (let k = -6; k <= 6; k++) { const fr = Math.abs(1 + k * r); if (fr < .25 || fr > 16) continue; const hh = 26 * Math.pow(.62, Math.abs(k)), on = Math.abs(fr - Math.round(fr)) < .03; rc(X(fr) - 1, 32 - hh, 2, hh, on ? 1 : .45); }
        break;
      }
      case 'Bright': for (let h = 1; h <= 12; h++) { const a = h === 1 ? 1 : Math.pow(f, 1.5) * Math.pow(.8, h - 2); rc(2 + (h - 1) * 2.8, 33 - 28 * a, 1.8, 28 * a + .01); } break;
      case 'Motion': { const e = f4modEnv(f), T = 3; env(p => { const t = p * T; return t < e.a ? t / Math.max(.001, e.a) : e.s + (1 - e.s) * Math.exp(-(t - e.a) / Math.max(.01, e.d) * 4.6); }); break; }
      case 'Length': { const e = f4ampEnv(f), T = 4, hold = 2.6; env(p => { const t = p * T; if (t < e.a) return t / Math.max(.001, e.a); const v = e.s + (1 - e.s) * Math.exp(-(Math.min(t, hold) - e.a) / Math.max(.01, e.d) * 4.6); return t < hold ? v : v * Math.exp(-(t - hold) / e.r * 4.6); }); ln(3 + hold / T * 30, 4, 3 + hold / T * 30, 32, 1, .3); break; }
      case 'Bite': { const fb = f * 1.6; let y1 = 0, y2 = 0, ph = 0; const pts = []; for (let i = 0; i <= 80; i++) { ph = i / 80 * 2; const s = Math.sin(TP * ph + fb * (y1 + y2) * .5 * TP * .35); y2 = y1; y1 = s; pts.push(s); } plot(p => pts[Math.round(p * 80)] * .9, 3, 5, 30, 26, 1.8); break; }
      case 'Detune': { const d = Math.pow(f, 1.5) * 9; plot(p => Math.sin(TP * p * 2) * .5, 3, 5, 30, 26, 1.4, .5); plot(p => Math.sin(TP * (p * 2 + d * p * .08)) * .9, 3, 5, 30, 26, 2); break; }
      case 'Transient': { const t = tr(), ty = type.split(':')[2] !== undefined ? +type.split(':')[2] : t ? t.sel['fm4:TType'] || 0 : 0, k = f;
        if (ty !== 0) {   // the pitch through the note's start: falling (DROP) or rising (SCOOP) into it; HIT+DROP adds the hit's spike
          const dir = ty === 2 ? -1 : 1; ln(3, 19, 33, 19, 1, .3); plot(p => dir * k * Math.exp(-p / .18) * .95, 3, 4, 30, 30, 2);
          if (ty === 3) for (let i = 0; i < 3; i++) ln(5 + i * 2, 32, 5 + i * 2, 32 - k * 12, 1, .7);
          break;
        }
        env(p => Math.min(1, .45 * Math.exp(-p * 1.2) + k * Math.exp(-p / .05)), 2); if (k > .6) for (let i = 0; i < 4; i++) ln(5 + i * 2, 4, 5 + i * 2, 4 + (k - .6) * 30, 1, .7); break; }
      case 'Algo': {   // the operators as boxes (1 and 2 on the left, 3 and 4 on the right): lines are connections, filled boxes are heard
        const { mat, role } = f4algo(f), P = [[9, 9], [9, 27], [27, 9], [27, 27]];
        for (let k = 0; k < 4; k++) for (let j = 0; j < k; j++) { const w = mat[k * 4 + j]; if (w > .03) ln(P[j][0], P[j][1] + 3, P[k][0], P[k][1] - 3, .8 + 1.6 * w, .3 + .7 * w); }
        P.forEach(([x, y], k) => { g.beginPath(); g.rect(x - 6, y - 3, 12, 6); sk(1.2); if (role[k] > .02) rc(x - 6, y - 3, 12, 6, role[k]); });
        break;
      }
      case 'Body': { const s = f4body(f), r = Math.pow(2, s / 12); plot(p => Math.sin(TP * p * 2) * .55, 3, 2, 30, 15, 1.4, .5); plot(p => Math.sin(TP * p * 2 * r) * .8, 3, 18, 30, 16, 2, 1, 120); break; }
      case 'Vibrato': { const d = f * f; plot(p => Math.sin(TP * p * 3.5) * d * Math.min(1, Math.max(0, (p - .2) / .25)), 3, 5, 30, 26, 2); ln(3, 18, 9, 18, 2); break; }
      case 'Movement': { const m = f4move(f), cyc = m.kind === 'DRIFT' ? 1 : m.kind === 'TREM' ? 3 : 7; if (m.kind === 'TREM') plot(p => (1 - m.tr * .5 * (1 + Math.sin(TP * cyc * p))) * Math.sin(TP * p * 14), 3, 5, 30, 26, 1.4, 1, 140); else plot(p => Math.sin(TP * cyc * p) * Math.min(1, m.wob), 3, 5, 30, 26, 2, 1, 80); if (m.kind === 'OFF') ln(3, 18, 33, 18, 2); break; }
      case 'Warp': { const t = tr(), ty = type.split(':')[2], o = f4warp(ty !== undefined ? +ty : t ? t.sel['fm4:Warp'] || 0 : 0, f), fr = x => x - Math.floor(x);
        plot(p0 => { let q = p0; if (o.sy > 0) q = fr(q * (1 + o.sy * 4)); if (o.cr > 0) { const n = Math.max(2, Math.round(2 + (1 - o.cr) * (1 - o.cr) * 40)); q = Math.floor(q * n) / n; } if (o.pd > 0) { const d = .5 - .48 * o.pd; q = q < d ? q / d * .5 : .5 + (q - d) / (1 - d) * .5; }
          let s = Math.sin(TP * q); if (o.pr > 0) { const b = Math.min(1, o.pr * 3), k = 1 + o.pr * 9; s = (1 - b) * s + b * (1 - q) * Math.sin(TP * q * k); } if (o.fo > 0) { const b = Math.min(1, o.fo * 3); s = (1 - b) * s + b * Math.sin(Math.PI / 2 * (1 + o.fo * 5) * s); } if (o.ha > 0 && s < 0) s *= 1 - 2 * o.ha; return s * .9; }, 3, 5, 30, 26, 1.8, 1, 120); break; }
      case 'Formant': {   // the harmonics with a vowel-like bump where the formant sits (off: flat)
        const fh = f4fmtHz(f), X = h => 3 + Math.log2(h) / Math.log2(24) * 30, pk = fh ? Math.log2(fh / 110) : -9;
        for (let h = 1; h <= 24; h++) { const d = Math.log2(h) - pk, a = .25 * Math.pow(.9, h) + (fh ? .75 * Math.exp(-d * d * 3) : 0); rc(X(h) - .8, 33 - 28 * Math.min(1, a + .05), 1.6, 28 * Math.min(1, a + .05)); }
        break;
      }
      default: return gl(g, 'Amt', f, c);
    }
  };
}
/* the page drew its first screen before this file loaded: redraw it if an FM track is showing */
try { if (typeof tracks !== 'undefined' && tracks[S.track] && isF4(tracks[S.track])) renderPage(''); } catch (e) { /* the page may not be up yet */ }

/* the warp type sheet: the eight types, each drawing its wave */
function f4WarpSheet() {   // WARP's or TRANSIENT's types (S.sheet.which), each drawn
  const t = tr(), k = (S.sheet && S.sheet.which) || 'Warp', L = k === 'Warp' ? FM4_WARPS : FM4_TTYPES, cur = t ? t.sel[k === 'Warp' ? 'fm4:Warp' : 'fm4:TType'] || 0 : 0;
  return `<div class="lbl" style="margin-top:0">${k === 'Warp' ? 'Warp type' : 'Transient type'}</div><div class="chips f4wsh">${L.map((n, i) => `<button class="btn sm ${i === cur ? 'on' : ''}" data-act="f4warp:${i}" style="flex:1 1 22%"><canvas data-f4w="${i}" width="84" height="84" style="width:42px;height:42px"></canvas><span>${n}</span></button>`).join('')}</div>`;
}
function f4PaintWarps() {   // the little drawings on that sheet's buttons
  const which = (S.sheet && S.sheet.which) || 'Warp', pref = which === 'Warp' ? 'fmWarp:' : 'fmTrans:';
  document.querySelectorAll('canvas[data-f4w]').forEach(c => {
    const on = !!c.closest('.on'), col = on ? '#000' : (typeof SK !== 'undefined' && SK.ink) || '#cfe';
    if (typeof window.drawTelGlyph === 'function') {
      try { window.drawTelGlyph(c, pref + c.dataset.f4w, .7, col, on ? 'vector' : ((typeof S !== 'undefined' && S.theme && S.theme.gfin) || 'scanline'), false); } catch (e) { /* safe */ }
    } else {
      const g = c.getContext('2d'); if (!g) return; g.setTransform(2, 0, 0, 2, 0, 0);
      try { gl(g, 'F4:' + which + ':' + c.dataset.f4w, .7, col); } catch (e) { /* a glyph must never break the sheet */ }
    }
  });
}
HAS.warps = true;
/* a tap on WARP's name opens the sheet instead of turning the knob */
addEventListener('pointerdown', e => {
  const l = e.target.closest && e.target.closest('.f4wl'); if (!l) return;
  e.stopPropagation(); e.preventDefault(); S.sheet = { kind: 'f4warp', which: l.dataset.f4k || 'Warp' }; renderSheet();
}, true);

/* v170.4: the patch drawer shows each recipe as one cycle of its wave, worked out like the engine does it (the operators at full level,
   with their connections and feedback; the warps are left out) */
const F4_CYC = {};
function f4cycle(j) {
  if (F4_CYC[j]) return F4_CYC[j];
  const R = FM4_LIB[j], m = Object.fromEntries(FM4_RKEYS.map((k, i) => [k, R[3][i]])), [ty, T] = fm4Trans(R); m.Transient = T;
  const p = f4engine(m, R[2], ty), N = 96, y = [0, 0, 0, 0], ph = [0, 0, 0, 0], out = []; let fb1 = 0, fb2 = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
    let mix = 0;
    for (let k = 0; k < 4; k++) {
      const o = 40 + k * 16; let mm = 0; for (let q = 0; q < k; q++) mm += p[k * 4 + q] * y[q];
      if (k === 0 && p[20] > 0) mm += p[20] * .35 * (fb1 + fb2);
      ph[k] = (ph[k] + p[o] / N) % 1; const sn = Math.sin(2 * Math.PI * (ph[k] + mm));
      y[k] = sn * p[o + 4]; if (p[16 + k] > 0) mix += sn * p[o + 3] * p[16 + k]; if (k === 0) { fb2 = fb1; fb1 = sn; }
    }
    if (pass) out.push(mix);
  }
  const mx = Math.max(1e-6, ...out.map(Math.abs));
  return (F4_CYC[j] = out.map(v => v / mx));
}
function gmChipArt(s, o) {
  return s.matches && s.matches('select[data-preset]') && typeof tr === 'function' && tr() && isFmAny(tr()) && +o.value < FM4_LIB.length
    ? `<canvas data-f4c="${+o.value}" width="104" height="44" style="width:52px;height:22px"></canvas>` : '';
}
function gmChipPaint(root) {
  root.querySelectorAll('canvas[data-f4c]').forEach(c => {
    const g = c.getContext && c.getContext('2d'); if (!g) return;
    const w = f4cycle(+c.dataset.f4c), W = c.width, H = c.height, inRow = !!c.closest('.bwr'), on = !!c.closest('.on');
    g.clearRect(0, 0, W, H); g.beginPath(); w.forEach((v, i) => { const x = i / (w.length - 1) * (W - 4) + 2, yy = H / 2 - v * (H / 2 - 3); if (i) g.lineTo(x, yy); else g.moveTo(x, yy); });
    g.strokeStyle = on ? (inRow ? '#fff' : '#000') : ((typeof SK !== 'undefined' && SK.ink) || '#cfe'); g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke();
  });
}

/* ============================ CHOP (v171, reworked in v183): building breaks by hand ============================
   The Breaks track's SRC page, top to bottom:
   - THE BREAKS: three strips at once, cut into slices (8THS or 16THS). Slide along one to highlight a run; the highlight stays.
     Pull the highlight down onto a bar to place it (it can be pulled down in the same motion). While you carry it, the bar shows
     exactly the steps it will take; near a bar's end it slides back so all of it fits.
   - THE BARS: you start with one, and an empty one under it to drop onto. A drop punches in over what is there. Drag a block to move
     it, onto another block to swap the two, off the bars to remove it. Tap a block to hear and select it.
     The bar numbers pick what plays: tap one to loop that bar, slide down them for 1 and 2, 2 and 3..., tap it again for all.
     Pull the highlighted numbers sideways onto another bar to copy them there, or off the bars to clear them.
   - THE EFFECTS of the selected block: five chips (REV, PITCH, REPEAT, TAPE, CRUSH; filled = on) and one AMOUNT and one CHANCE slider for the chip picked.
     A break has its own colour: its waveform on the strip and in every block taken from it; a white dot on a block says it has effects. No macros on this page.
   A block is an ordinary note of the clip (the roll and the step sequencer still show it) with its effects in n.bo; they go to the
   engine with the note (GB.bo, glue.js), rolled for their chance each time it plays. Ticks: picking up, each step it snaps to, letting go.
   Waveforms are drawn solid and follow SET > DISPLAY (dots or not), like every other drawing. */
const CHOP_OPS = {
  rev: { name: 'REV', def: 1 },
  pitch: { name: 'PITCH', def: 0, vals: [-12, -7, -5, -2, 2, 5, 7, 12] },
  rep: { name: 'REPEAT', def: .5, vals: [2, 3, 4, 6, 8] },
  tape: { name: 'TAPE', def: .7 },
  crush: { name: 'CRUSH', def: .6 },
};
const CHOP_ORDER = ['rev', 'pitch', 'rep', 'tape', 'crush'];
const chopPick = (vals, a) => vals[Math.round(clamp01(a) * (vals.length - 1))];
function chopOpText(o) {
  const D = CHOP_OPS[o.k]; let v = '';
  if (o.k === 'pitch') { const s = chopPick(D.vals, o.a); v = (s > 0 ? '+' : '') + s; }
  else if (o.k === 'rep') v = 'x' + chopPick(D.vals, o.a);
  else if (o.k !== 'rev') v = String(Math.round(o.a * 100));
  return D.name + (v ? ' ' + v : '') + (o.c < .995 ? ' ' + Math.round(o.c * 100) + '%' : '');
}
const chopOf = t => t.chop || (t.chop = { view: 'gen' });
// v171.3: CHOP is the Breaks page (the old page with its big break and KNOBS is gone)
const isChop = t => !!t && isBrk(t);
const chopSlices = t => brkOf(t).slices;
const chopStepsPer = t => 16 / chopSlices(t);
const chopTick = () => { if (typeof hapFeel === 'function') hapFeel('pick'); };
/* the bars that loop, when some are picked: { s, l } in steps; otherwise null and they all play (glue.js asks this for every step it plays) */
function chopLoop(t, L) {
  const C = isChop(t) && chopOf(t); if (!C || !C.loop) return null; const st = C.loop.a * 16; return st < L ? { s: st, l: Math.min(C.loop.n * 16, L - st) } : null;
}
/* the operations of a block, as the engine takes them: [reverse, semitones, repeats, tape, crush, slices], each rolled for its chance */
function chopRoll(bo, sure) {
  const out = [0, 0, 1, 0, 0, bo.n || 1];
  (bo.ops || []).forEach(o => {
    if (!sure && o.c < 1 && Math.random() >= o.c) return;
    if (o.k === 'rev') out[0] = 1; else if (o.k === 'pitch') out[1] = chopPick(CHOP_OPS.pitch.vals, o.a); else if (o.k === 'rep') out[2] = chopPick(CHOP_OPS.rep.vals, o.a);
    else if (o.k === 'tape') out[3] = .25 + .75 * o.a; else if (o.k === 'crush') out[4] = .15 + .85 * o.a;
  });
  return out;
}
function chopHear(t, ch) {   // play a run of slices now, with all its operations
  const o = brkOf(t); GB.bo = chopRoll(ch, true);
  try { gbNote(t, brkNote(o, ch.b, ch.s), (ch.n || 1) * chopStepsPer(t) * gbSteps() * .95, .9); } finally { GB.bo = null; }
}
/* a note on the bar, as a run of slices with its operations */
function chopOfNote(t, n) {
  const o = brkOf(t), k = n.p - BRK_BASE, per = brkPer(o);
  return { b: Math.floor(k / per), s: k % per, n: n.bo ? n.bo.n : Math.max(1, Math.round(n.l / chopStepsPer(t))), ops: n.bo ? n.bo.ops : [] };
}
const chopClip = t => clipOf(t, curClipIdx(t), true);
const chopBar = t => Math.min(3, chopOf(t).bar || 0);   // the bar touched last
const chopNotes = t => { const c = t.clips[curClipIdx(t)]; return c ? c.notes : []; };
const chopSelNote = t => { const C = chopOf(t); return C.sel == null ? null : chopNotes(t).find(n => n.s === C.sel) || null; };
const chopSpan = (t, l) => Math.max(1, Math.ceil(l / chopStepsPer(t)));
const chopAt = (t, st, skip) => chopNotes(t).find(n => n !== skip && st >= n.s && st < n.s + n.l);
const chopSort = t => chopClip(t).notes.sort((a, b) => a.s - b.s);
const chopCopy = n => ({ ...n, k: { ...(n.k || {}) }, bo: n.bo ? { n: n.bo.n, ops: n.bo.ops.map(o => ({ ...o })) } : undefined });
/* v171.2: cut a block in two at a step; the right piece reads on from the matching slice, so the two together sound as before */
function chopCut(t, n, st) {
  if (st <= n.s || st >= n.s + n.l) return null;
  const o = brkOf(t), c = chopOfNote(t, n), off = Math.floor((st - n.s) / chopStepsPer(t)), rt = chopCopy(n);
  rt.s = st; rt.l = n.s + n.l - st; rt.p = brkNote(o, c.b, Math.min(o.slices - 1, c.s + off));
  n.l = st - n.s; chopBo(t, n).n = chopSpan(t, n.l); chopBo(t, rt).n = chopSpan(t, rt.l);
  chopClip(t).notes.push(rt); return rt;
}
/* empty the steps a..b-1: blocks reaching in are cut at the edges, what is inside goes */
function chopFree(t, a, b, keep) {
  chopNotes(t).slice().forEach(n => { if (n !== keep && n.s < a && n.s + n.l > a) chopCut(t, n, a); });
  chopNotes(t).slice().forEach(n => { if (n !== keep && n.s < b && n.s + n.l > b) chopCut(t, n, b); });
  const clip = chopClip(t); clip.notes = clip.notes.filter(n => n === keep || n.s < a || n.s >= b);
}
/* a run of slices onto a bar, at a step: it punches in over whatever is there */
function chopPlace(t, ch, step, bar = chopBar(t)) {
  const clip = chopClip(t), b0 = bar * 16, s = b0 + Math.max(0, Math.min(15, step));
  if (clipLen(clip) < b0 + 16) clip.len = b0 + 16;
  const L = Math.max(1, Math.min(Math.round((ch.n || 1) * chopStepsPer(t)), b0 + 16 - s));
  chopFree(t, s, s + L);
  const o = brkOf(t), n = { s, p: brkNote(o, ch.b, ch.s), l: L, k: {}, bo: { n: Math.min(ch.n || 1, chopSpan(t, L)), ops: (ch.ops || []).map(x => ({ ...x })) } };
  chopClip(t).notes.push(n); chopSort(t); const C = chopOf(t); C.sel = s; C.bar = t.pg = bar; return n;
}
/* the clip is as long as the bars in use (and the ones looping) */
function chopFit(t) {
  const C = chopOf(t), used = chopNotes(t).reduce((m, n) => Math.max(m, Math.ceil((n.s + n.l) / 16)), 1);
  chopClip(t).len = 16 * Math.max(used, C.loop ? C.loop.a + C.loop.n : 1);
}
/* where something carried over a bar would land: a new run keeps its whole length (it slides back from the bar's end);
   a block goes onto another block (the two swap) or into free room up to the next one */
function chopPlan(t, d, at) {
  if (!d.note) { const l = Math.min(16, Math.round(d.n * chopStepsPer(t))), g = Math.round(chopGrid(t) * chopStepsPer(t)) || 1; return { bar: at.b, st: Math.min(16 - l, Math.floor(at.st / g) * g), l }; }
  const s = at.b * 16 + at.st, o = chopAt(t, s, d.note); if (o) return { bar: at.b, st: o.s - at.b * 16, l: o.l, swap: o };
  const g = Math.round(chopGrid(t) * chopStepsPer(t)) || 1, want = at.b * 16 + Math.floor(at.st / g) * g, st = chopAt(t, want, d.note) ? s : want;
  const next = chopNotes(t).reduce((m, n) => n !== d.note && n.s > st && n.s < m ? n.s : m, at.b * 16 + 16);
  return { bar: at.b, st: st - at.b * 16, l: Math.min(d.note.l, next - st) };
}
function chopDrop(t, d, P) {
  const n = d.note, C = chopOf(t);
  if (P.swap) { const o = P.swap, p = n.p, bo = n.bo; n.p = o.p; n.bo = o.bo; o.p = p; o.bo = bo; [n, o].forEach(m => chopBo(t, m).n = chopSpan(t, m.l)); C.sel = o.s; }
  else { n.s = P.bar * 16 + P.st; n.l = P.l; chopBo(t, n).n = chopSpan(t, n.l); C.sel = n.s; }
  C.bar = t.pg = P.bar; chopSort(t); chopFit(t);
}
/* bars in use, bars shown (one empty one more to drop onto), and which bars the loop takes */
const chopUsed = t => chopNotes(t).reduce((m, n) => Math.max(m, Math.ceil((n.s + n.l) / 16)), 1);
const chopReal = t => { const C = chopOf(t); return Math.min(4, Math.max(chopUsed(t), C.loop ? C.loop.a + C.loop.n : 1)); };
const chopRows = t => Math.min(4, chopReal(t) + 1);
const chopInLoop = (t, b) => { const C = chopOf(t); return C.loop ? b >= C.loop.a && b < C.loop.a + C.loop.n : b < chopReal(t); };
function chopSetLoop(t, a, n) { const C = chopOf(t), r = chopReal(t); a = Math.max(0, Math.min(3, a)); n = Math.max(1, Math.min(4 - a, n)); C.loop = a === 0 && n >= r ? null : { a, n }; if (C.loop) C.bar = t.pg = a; chopFit(t); }
/* bars a..a+n-1 copied over bars to.. (what was there goes), or emptied */
function chopCopyBars(t, a, n, to) {
  to = Math.max(0, Math.min(4 - n, to)); if (to === a) return;
  const add = chopNotes(t).filter(m => m.s >= a * 16 && m.s < (a + n) * 16).map(m => { const c = chopCopy(m); c.l = Math.min(c.l, (a + n) * 16 - m.s); c.s += (to - a) * 16; return c; });
  chopFree(t, to * 16, (to + n) * 16); chopClip(t).notes.push(...add); chopSort(t); const C = chopOf(t); C.bar = t.pg = to; C.sel = null; chopFit(t);
}
function chopClearBars(t, a, n) { chopFree(t, a * 16, (a + n) * 16); chopOf(t).sel = null; chopFit(t); }
/* one effect of a block: how much ('a') or what chance ('c'), 0..1; on = false takes it off */
function chopFx(t, n, k, part, v) {
  const bo = chopBo(t, n); let o = bo.ops.find(q => q.k === k);
  if (part === 'off') { bo.ops = bo.ops.filter(q => q.k !== k); return null; }
  if (!o) { o = { k, a: CHOP_OPS[k].def, c: 1 }; bo.ops.push(o); bo.ops.sort((p, q) => CHOP_ORDER.indexOf(p.k) - CHOP_ORDER.indexOf(q.k)); }
  if (part === 'a') o.a = clamp01(v); else if (part === 'c') o.c = Math.round(clamp01(v) * 20) / 20;
  return o;
}
const chopBo = (t, n) => n.bo || (n.bo = { n: chopSpan(t, n.l), ops: [] });

/* ---- the page ---- */
const chopLoaded = t => brkOf(t).slots.map((sl, i) => sl ? i : -1).filter(i => i >= 0);
const chopGrid = t => chopSlices(t) > 8 && chopOf(t).q === 2 ? 2 : 1;   // how many slices a slide takes at a time: sixteenths, or eighths (SET > breaks)
const chopFxText = (k, o) => !o ? '' : k === 'rev' ? '' : k === 'pitch' || k === 'rep' ? chopOpText({ ...o, c: 1 }).split(' ')[1] : String(Math.round(o.a * 100));
/* each break has its own colour, in its strip and in every block taken from it: shades of the master colour, so they are told apart by
   lightness and a little warmer or redder, not by new hues */
const chopShades = {};
function chopCol(slot) {
  const ink = chopInk().ink; if (!chopShades[ink]) {
    const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#d98a6f'; c.fillStyle = ink; const v = c.fillStyle, m = /^#(..)(..)(..)$/.exec(v), r = m ? parseInt(m[1], 16) / 255 : .85, g = m ? parseInt(m[2], 16) / 255 : .54, b = m ? parseInt(m[3], 16) / 255 : .44;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    chopShades[ink] = [[14, .11], [-10, 0], [12, -.14], [0, -.26]].map(([dh, dl]) => `hsl(${Math.round((h + dh + 360) % 360)} ${Math.round(Math.min(1, sat) * 100)}% ${Math.round(Math.max(.12, Math.min(.85, l + dl)) * 100)}%)`);
  }
  return chopShades[ink][slot % 4];
}
function chopFxHtml(t) {
  const C = chopOf(t), n = chopSelNote(t), ops = n && n.bo ? n.bo.ops : [], k = C.fxk || 'rev', o = ops.find(q => q.k === k);
  const sl = (part, text, v, cls) => `<div class="chsl ${o ? '' : 'off'} ${cls || ''}" data-chsl="${part}"><i style="width:${o ? Math.round(v * 100) : 0}%"></i><span>${text}</span></div>`;
  return `<div class="chfx ${n ? '' : 'none'}"><div class="chfxc">${CHOP_ORDER.map(q => `<button class="btn sm ${ops.some(x => x.k === q) ? 'on' : ''} ${q === k ? 'cur' : ''}" data-chop="fx:${q}">${CHOP_OPS[q].name}</button>`).join('')}</div>${sl('a', 'AMOUNT' + (o ? '  ' + chopFxText(k, o) : ''), o ? o.a : 0, k === 'rev' ? 'ghost' : '')}${sl('c', 'CHANCE' + (o ? '  ' + Math.round(o.c * 100) + '%' : ''), o ? o.c : 0)}</div>`;
}
/* ---- v219: Breakbeat Generator (deterministic seed) + 4-Bar Overlapping FX Sequencer ---- */
const BG_STYLES = ['STRAIGHT', 'JUNGLE', '2-STEP', 'HALFTIME', 'BRKCORE'];
const BG_CHUNKS = [['4', '1/4'], ['2', '1/8'], ['1', '1/16'], ['mix', 'MIX']];
const BG_FX_META = [
  { k: 'rev',   name: 'REV',   col: '#f08a72' },
  { k: 'pitch', name: 'PITCH', col: '#6eb8ff' },
  { k: 'rep',   name: 'REP',   col: '#72e09d' },
  { k: 'tape',  name: 'TAPE',  col: '#e8a84a' },
  { k: 'crush', name: 'CRUSH', col: '#c78bff' }
];
const BG_COLS = ['#72e09d', '#e8a84a', '#6eb8ff', '#e06b8b'];
function brkGenOf(t) {
  const C = chopOf(t);
  if (!C.gen) {
    C.gen = {
      seed: 4, weights: [80, 45, 25, 0], style: 'JUNGLE', chop: 35, chunk: 'mix',
      fill: 60, fillCadence: 4, bars: 4, curBar: 0, soloBar: false, fxAllBars: false, curFx: 'rep',
      fx: { rev: Array(64).fill(false), pitch: Array(64).fill(false), rep: Array(64).fill(false), tape: Array(64).fill(false), crush: Array(64).fill(false) },
      fxP: { rev: { a: 1, c: 1 }, pitch: { a: .75, c: 1 }, rep: { a: .7, c: 1 }, tape: { a: .7, c: 1 }, crush: { a: .65, c: 1 } },
      steps: null
    };
  }
  return C.gen;
}
function bgRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function bgStyleSlice(style, s, r) {
  if (style === 'STRAIGHT') return s;
  if (style === 'JUNGLE') return s === 0 || s === 10 ? 0 : s === 4 ? 4 : s === 12 ? 12 : (s === 7 || s === 9) ? 7 : s;
  if (style === '2-STEP') return (s === 0 || s === 10) ? 0 : (s === 4 || s === 12) ? 4 : s === 8 ? 2 : s;
  if (style === 'HALFTIME') return s === 0 ? 0 : s === 8 ? 4 : (s === 4 || s === 12) ? 2 : s;
  return Math.floor(r() * 16);
}
function bgIsAnchor(style, s) {
  if (style === 'BRKCORE') return false;
  if (style === 'HALFTIME') return s === 0 || s === 8;
  if (style === '2-STEP' || style === 'JUNGLE') return s === 0 || s === 4 || s === 10 || s === 12;
  return s === 0 || s === 4 || s === 8 || s === 12;
}
function brkGenBuild(t) {
  const G = brkGenOf(t), loaded = chopLoaded(t).slice(0, 4);
  const avail = loaded.length ? loaded : [0];
  const r = bgRng(G.seed * 7919 + 1337), chopP = G.chop / 100, fillP = G.fill / 100;
  const pickB = () => {
    let sum = 0; avail.forEach(i => { sum += (G.weights[i] || 0); });
    if (sum <= 0) return avail[0];
    let x = r() * sum;
    for (const i of avail) { x -= (G.weights[i] || 0); if (x <= 0) return i; }
    return avail[0];
  };
  const out = new Array(64);
  for (let bar = 0; bar < 4; bar++) {
    const isFillBar = (bar + 1) % (G.fillCadence || 4) === 0;
    let s = 0;
    while (s < 16) {
      const inFill = isFillBar && s >= 12 && fillP > 0;
      const chunkLen = inFill ? 1 : G.chunk === '4' ? 4 : G.chunk === '2' ? 2 : G.chunk === '1' ? 1 : (s % 4 === 0 && r() < .65 ? 4 : 2);
      const b = pickB(), doChop = r() < chopP;
      const baseSlice = doChop ? Math.floor(r() * 16) : bgStyleSlice(G.style, s, r);
      for (let k = 0; k < chunkLen && s + k < 16; k++) {
        const st = s + k, anch = bgIsAnchor(G.style, st);
        let sl = (anch && chopP < .72) ? bgStyleSlice(G.style, st, r) : (baseSlice + k) % 16;
        let autoRep = false, autoRev = false, isFill = false;
        if (inFill && r() < fillP) {
          isFill = true; sl = [4, 12, 7, 14][Math.floor(r() * 4)];
          if (st >= 14 && r() < fillP) autoRep = true;
          if (st === 15 && r() < fillP * .7) autoRev = true;
        }
        out[bar * 16 + st] = { b, slice: sl, autoRep, autoRev, isFill };
      }
      s += chunkLen;
    }
  }
  G.steps = out;
}
function brkGenBake(t, skipBuild) {
  const C = chopOf(t), G = brkGenOf(t), o = brkOf(t);
  if (!skipBuild || !G.steps) brkGenBuild(t);
  const clip = chopClip(t), total = (G.bars || 4) * 16, S16 = o.slices || 16;
  const notes = [];
  for (let s = 0; s < total; s++) {
    const st = G.steps[s] || { b: 0, slice: s % 16 };
    const sl = Math.floor((st.slice % 16) * S16 / 16) % S16;
    const ops = [];
    CHOP_ORDER.forEach(k => {
      const p = G.fxP[k] || { a: CHOP_OPS[k].def, c: 1 };
      const on = (G.fx[k] && G.fx[k][s]) || (k === 'rep' && st.autoRep) || (k === 'rev' && st.autoRev);
      if (on) ops.push({ k, a: p.a, c: p.c });
    });
    notes.push({ s, p: brkNote(o, st.b, sl), l: 1, k: {}, bo: { n: 1, ops } });
  }
  clip.notes = notes; clip.len = total;
  C.loop = G.soloBar ? { a: G.curBar, n: 1 } : null;
  C.bar = t.pg = G.curBar;
}
function brkGenHtml(t) {
  const G = brkGenOf(t), o = brkOf(t);
  if (!G.steps) brkGenBake(t, false);
  const loaded = chopLoaded(t).slice(0, 4);
  const b0 = G.curBar * 16;
  const slbar = (key, label, val, col, off, dot) =>
    `<div class="bg-slbar ${off ? 'off' : ''}" data-bgsl="${key}" style="--sc:${col || 'var(--ink)'}"><i style="width:${off ? 0 : Math.max(0, Math.min(100, val))}%"></i><span>${dot ? '<em></em>' : ''}${label}</span><b>${off ? '--' : val + '%'}</b></div>`;
  const barTabs = [0, 1, 2, 3].map(b => {
    const off = b >= G.bars, cur = G.curBar === b, s0 = b * 16;
    const mini = Array.from({ length: 16 }, (_, s) => `<i style="background:${BG_COLS[(G.steps[s0 + s] || { b: 0 }).b % 4]}"></i>`).join('');
    const dots = BG_FX_META.filter(f => G.fx[f.k].slice(s0, s0 + 16).some(Boolean)).map(f => `<i style="background:${f.col}"></i>`).join('');
    return `<button class="bg-btab ${cur ? 'cur' : ''} ${off ? 'off' : ''}" data-bg="bar:${b}" data-bgbar="${b}"><div class="bg-btab-top"><b>B${b + 1}</b><div class="bg-dots">${dots}</div></div><div class="bg-mini">${mini}</div></button>`;
  }).join('');
  const brow = Array.from({ length: 16 }, (_, s) => {
    const st = G.steps[b0 + s] || { b: 0, slice: s };
    return `<button class="bg-bcell ${st.isFill ? 'fl' : ''}" style="--bc:${BG_COLS[st.b % 4]}" data-bg="step:${s}" data-bgstep="${s}"><b>${s + 1}</b><span>${st.slice + 1}</span></button>`;
  }).join('');
  const fxCount = BG_FX_META.reduce((acc, f) => acc + G.fx[f.k].slice(b0, b0 + 16).filter(Boolean).length, 0);
  const tab = G.uiTab === 'fx' ? 'fx' : 'gen';
  let body = '';
  if (tab === 'gen') {
    const wts = [0, 1, 2, 3].map(i => {
      const sl = o.slots[i], nm = sl ? String(sl.name || ('BRK ' + (i + 1))).replace(/\.[^.]+$/, '').toUpperCase().slice(0, 9) : 'EMPTY ' + (i + 1);
      return slbar('w:' + i, nm, G.weights[i], BG_COLS[i], !sl, true);
    }).join('');
    const BG_STYLE_SH = { STRAIGHT: 'STRT', JUNGLE: 'JNGL', '2-STEP': '2-STP', HALFTIME: 'HALF', BRKCORE: 'CORE' };
    const styles = BG_STYLES.map(st => `<button class="btn ${G.style === st ? 'on' : ''}" data-bg="style:${st}">${BG_STYLE_SH[st] || st}</button>`).join('');
    const chunks = BG_CHUNKS.map(([k, l]) => `<button class="btn ${G.chunk === k ? 'on' : ''}" data-bg="chunk:${k}">${l}</button>`).join('');
    const cads = [2, 4].map(n => `<button class="btn ${G.fillCadence === n ? 'on' : ''}" data-bg="cad:${n}">${n}B</button>`).join('');
    body = `<div class="bg-panel">
        <div class="bg-hd"><span>BREAK MIX (${loaded.length}/4 LOADED)</span><span>SLIDE · 0% OFF</span></div>
        <div class="bg-wts">${wts}</div>
      </div>
      <div class="bg-panel">
        <div class="bg-hd"><span>GROOVE STYLE</span><b>${G.style}</b></div>
        <div class="seg-rail">${styles}</div>
        <div class="bg-sls">
          ${slbar('chop', 'CHOP', G.chop, 'var(--ink)', false, false)}
          ${slbar('fill', 'FILLS', G.fill, 'var(--ink)', false, false)}
        </div>
        <div class="bg-sls">
          <div><div class="bg-hd" style="margin-bottom:4px"><span>CHUNK</span></div><div class="seg-rail">${chunks}</div></div>
          <div><div class="bg-hd" style="margin-bottom:4px"><span>FILL EVERY</span></div><div class="seg-rail">${cads}</div></div>
        </div>
      </div>`;
  } else {
    const fxLanes = BG_FX_META.map(f => {
      const cur = G.curFx === f.k;
      const cells = Array.from({ length: 16 }, (_, s) => `<div class="bg-st ${G.fx[f.k][b0 + s] ? 'on' : ''}" style="--fc:${f.col}" data-bgfxst="${f.k}:${s}"></div>`).join('');
      return `<div class="bg-fxlane"><button class="bg-fxtag ${cur ? 'cur' : ''}" style="--fc:${f.col}" data-bg="fxcur:${f.k}">${f.name}</button><div class="bg-fxst" data-bgfxrow="${f.k}">${cells}</div></div>`;
    }).join('');
    const curFx = BG_FX_META.find(x => x.k === G.curFx) || BG_FX_META[2];
    const curFxP = G.fxP[G.curFx] || { a: .7, c: 1 };
    body = `<div class="bg-panel">
        <div class="bg-hd"><span>FX LANES · BAR ${G.curBar + 1}</span><div class="bg-seed"><button class="btn sm ${G.fxAllBars ? 'on' : ''}" data-bg="fxscope">${G.fxAllBars ? 'ALL BARS' : 'THIS BAR'}</button><button class="btn sm" data-bg="fxclr">CLR</button></div></div>
        <div class="bg-fxlanes" id="bgFxLanes">${fxLanes}</div>
        <div class="bg-sls">
          ${slbar('fxa', curFx.name + ' AMT', Math.round(curFxP.a * 100), curFx.col, false, false)}
          ${slbar('fxc', curFx.name + ' CHANCE', Math.round(curFxP.c * 100), curFx.col, false, false)}
        </div>
      </div>`;
  }
  return `<div class="bg-wrap" id="bggen">
    <div class="bg-top">
      <div class="bg-seed"><button class="btn sm" data-bg="seed:-1">◀</button><span class="bg-seed-val">SEED #${String(G.seed).padStart(2, '0')}</span><button class="btn sm" data-bg="seed:1">▶</button></div>
      <div class="bg-seed"><button class="btn sm on" data-bg="new">NEW</button><button class="btn sm" data-bg="mut">MUTATE</button></div>
    </div>
    <div class="bg-panel">
      <div class="bg-hd"><span>BARS · TAP STEP TO SWAP</span><div class="bg-seed">${[1, 2, 4].map(n => `<button class="btn sm ${G.bars === n ? 'on' : ''}" data-bg="bars:${n}">${n}B</button>`).join('')}<button class="btn sm ${G.soloBar ? 'on' : ''}" data-bg="solo">SOLO</button></div></div>
      <div class="bg-bars">${barTabs}</div>
      <div class="bg-brow" id="bgBrkRow">${brow}</div>
    </div>
    <div class="bg-tabs">
      <button class="btn ${tab === 'gen' ? 'on' : ''}" data-bg="tab:gen">PATTERN &amp; MIX</button>
      <button class="btn ${tab === 'fx' ? 'on' : ''}" data-bg="tab:fx">FX SEQUENCER${fxCount ? ' · ' + fxCount : ''}</button>
    </div>
    ${body}
  </div>`;
}
function brkGenPaintPlayhead() {
  const root = document.getElementById('bggen'); if (!root) return;
  const t = tr(); if (!t || !isBrk(t)) return;
  const G = brkGenOf(t);
  let pBar = -1, pStep = -1;
  if (S.playing && t.play >= 0) {
    const lr = chopLoop(t, clipLen(t.clips[t.play] || {})), g0 = S.bar * 16 + S.step - (t.start || 0);
    const pos = lr ? lr.s + (((g0 - lr.s) % lr.l) + lr.l) % lr.l : playPos();
    pBar = Math.floor(pos / 16); pStep = pos % 16;
  }
  root.querySelectorAll('[data-bgbar]').forEach(el => el.classList.toggle('pl', +el.dataset.bgbar === pBar));
  root.querySelectorAll('[data-bgstep]').forEach(el => el.classList.toggle('ph', pBar === G.curBar && +el.dataset.bgstep === pStep));
  root.querySelectorAll('[data-bgfxst]').forEach(el => { const st = +el.dataset.bgfxst.split(':')[1]; el.classList.toggle('ph', pBar === G.curBar && st === pStep); });
}
function chopPageSrc(t) {
  const E = ENGINES.breaks, isGen = (S.theme.brkui || 'gen') !== 'chop';
  const hdr = `<div class="rowline smpbar"><button class="engbtn" data-act="sheet:engine" aria-label="Change engine"><b>${E.label}</b></button><span class="grow"></span><button class="btn sm" data-act="sheet:breaks" aria-label="Open breaks library and settings">BREAKS \u25BE</button></div>`;
  if (isGen) return `<div class="smpx chopx" id="chop">${hdr}${brkGenHtml(t)}</div>`;
  const slots = chopLoaded(t).slice(0, 4);
  const strips = slots.map(i => `<div class="chsrc"><canvas data-chsrc="${i}" aria-label="Break ${i + 1}: slide along it to highlight slices, pull down onto a bar"></canvas></div>`).join('');
  const rows = chopRows(t), ghost = chopReal(t) < 4 ? chopReal(t) : -1;
  const bars = Array.from({ length: rows }, (_, b) => `<div class="chrow ${b === ghost ? 'ghost' : ''}"><div class="chbn ${b !== ghost && chopInLoop(t, b) ? 'on' : ''}" ${b === ghost ? '' : `data-bn="${b}"`} aria-label="${b === ghost ? 'Add a bar' : 'Bar ' + (b + 1) + ': tap to loop it, slide for more, pull sideways to copy'}">${b === ghost ? '+' : b + 1}</div><canvas class="chbar" data-bar="${b}" aria-label="Bar ${b + 1}"></canvas></div>`).join('');
  return `<div class="smpx chopx" id="chop">${hdr}
    <div class="chsrcs">${strips}</div>
    <div class="chrows">${bars}</div>
    ${chopFxHtml(t)}</div>`;
}
/* ---- drawing: solid shapes, then SET > DISPLAY's dots over them (dotify), as every other drawing ---- */
const chopInk = () => { const st = getComputedStyle(document.documentElement); return { ink: st.getPropertyValue('--ink').trim() || '#cfe', ink2: st.getPropertyValue('--ink2').trim() || '#9ab', dim: st.getPropertyValue('--ink3').trim() || '#456' }; };
const chopFont = sz => document.body.classList.contains('look2') ? Math.max(9, sz - 1) + 'px Michroma, sans-serif' : Math.max(10, sz) + 'px monospace';
const chopDot = cv => { if (typeof dotify === 'function') dotify(cv); };
function chopWave(g, x, y, w, h, t, ch, col) {   // a run of slices as it will sound: reversed, repeated, tape-slowed, crushed, higher or lower
  const o = brkOf(t), sl = o.slots[ch.b], r = sl && REELS.get(sl.id);
  if (!r) { if (sl) smpWant(sl.id); g.fillStyle = col; g.fillRect(x + 2, y + h / 2, w - 4, 1); return; }
  const mk = brkMarks(o, sl, r), S16 = o.slices, a = mk[Math.min(ch.s, S16)], e = mk[Math.min(S16, ch.s + (ch.n || 1))] || a + 1, ops = ch.ops || [], has = k => ops.find(q => q.k === k);
  const reps = has('rep') ? chopPick(CHOP_OPS.rep.vals, has('rep').a) : 1, tape = has('tape') ? .25 + .75 * has('tape').a : 0, crush = has('crush') ? .15 + .85 * has('crush').a : 0;
  const lift = has('pitch') ? -chopPick(CHOP_OPS.pitch.vals, has('pitch').a) / 12 * h * .18 : 0, cols = Math.max(4, Math.floor(w)), mid = y + h / 2 + lift, amp = h * .42;
  g.fillStyle = col;
  for (let c = 0; c < cols; c++) {
    let u = c / cols; const fade = tape ? Math.max(0, 1 - tape * u) : 1;
    u = (u * reps) % 1; if (has('rev')) u = 1 - u;
    const f0 = Math.floor(a + u * (e - a)), f1 = Math.min(r.data.length - 1, f0 + Math.max(1, Math.floor((e - a) / cols / reps))); let pk = 0;
    for (let i = f0; i <= f1; i += Math.max(1, Math.floor((f1 - f0) / 12))) pk = Math.max(pk, Math.abs(r.data[i] || 0));
    let v = Math.min(1, pk * 1.3) * fade; if (crush) { const q = 2 + Math.round((1 - crush) * 6); v = Math.round(v * q) / q; }
    const hh = Math.max(.5, v * amp); g.fillRect(x + c, mid - hh, 1, hh * 2);
  }
}
function chopDrawSrc(cv) {   // one break strip: its slices, the run being taken, where it is playing
  const t = tr(), s = setupCanvas(cv); if (!s || !isChop(t)) return; const { g, w, h } = s, { ink, ink2, dim } = chopInk(), slot = +cv.dataset.chsrc, o = brkOf(t), sl = o.slots[slot], r = sl && REELS.get(sl.id);
  if (!r) { if (sl) smpWant(sl.id); return; }
  const n = r.data.length, [ws, wl] = brkWin(sl, n), a0 = wl ? ws : 0, span = wl || n, mk = brkMarks(o, sl, r), S16 = o.slices, run = chopOf(t).run, d = run && run.b === slot ? run : null;
  const lo = d ? d.s : -1, hi = d ? d.s + d.n - 1 : -1, mid = h / 2, amp = h * .44;
  for (let c = 0; c < w; c++) {
    const f = Math.floor(a0 + c / w * span), f1 = Math.floor(a0 + (c + 1) / w * span); let pk = 0;
    for (let i = f; i < f1; i += Math.max(1, Math.floor((f1 - f) / 24))) pk = Math.max(pk, Math.abs(r.data[i] || 0));
    const si = brkSliceAt(mk, f), hh = Math.max(.5, Math.min(1, pk * 1.2) * amp);
    g.fillStyle = si >= lo && si <= hi ? '#fff' : chopCol(slot); g.globalAlpha = si % 2 ? .62 : 1; g.fillRect(c, mid - hh, 1, hh * 2);
  }
  g.globalAlpha = 1; const mx = i => Math.min(w - 1, Math.round((mk[i] - a0) / span * w));
  g.fillStyle = dim; for (let i = 1; i < S16; i++) g.fillRect(mx(i), 0, 1, h);
  if (GB.ready && GB.bb === slot && GB.bp > 0 && S.playing) { const fx = (GB.bp * n - a0) / span; if (fx >= 0 && fx <= 1) { g.fillStyle = '#fff'; g.fillRect(Math.round(fx * w), 0, 2, h); } }
  chopDot(cv);
  if (d) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(mx(lo) + 1, 1, (hi + 1 < S16 ? mx(hi + 1) : w) - mx(lo) - 2, h - 2); }
  // the slice numbers while sliding, or the break's short name at rest, drawn after the dots so they stay sharp
  if (CHOP.drag && CHOP.drag.kind === 'src' && CHOP.drag.slot === slot) {
    g.font = chopFont(9); g.textAlign = 'left'; for (let i = 0; i < S16; i++) { g.fillStyle = i >= lo && i <= hi ? '#fff' : ink2; g.fillText(String(i + 1), mx(i) + 2, 10); }
    return;
  }
  if (sl && sl.name) {
    g.font = chopFont(8); g.textAlign = 'left';
    const lbl = (slot + 1) + ' ' + sl.name, tw = Math.min(w - 10, g.measureText(lbl).width + 8);
    g.fillStyle = 'rgba(0,0,0,.86)'; g.fillRect(3, 2, tw, 13);
    g.fillStyle = ink2; g.fillText(lbl, 7, 11, w - 12);
  }
}
function chopPaintBar(cv) {
  const t = tr(); if (!isChop(t)) return; const s = setupCanvas(cv); if (!s) return;
  const { g, w, h } = s, { ink, ink2, dim } = chopInk(), bar = +cv.dataset.bar, b0 = bar * 16, sw = w / 16, sel = chopSelNote(t), D = CHOP.drag, P = D && D.plan && D.plan.bar === bar ? D.plan : null;
  g.fillStyle = dim; for (let i = 0; i <= 16; i++) g.fillRect(Math.round(i * sw), 0, i % 4 ? 1 : 2, h);
  const here = chopNotes(t).filter(n => n.s >= b0 && n.s < b0 + 16);
  here.forEach(n => {
    const st = n.s - b0, ch = chopOfNote(t, n), x = st * sw, bw = Math.min(16 - st, n.l) * sw, on = n === sel, fx = n.bo && n.bo.ops.length;
    g.fillStyle = '#000'; g.fillRect(x + 1, 1, bw - 2, h - 2);
    if (fx) { g.fillStyle = ink; g.globalAlpha = .14; g.fillRect(x + 1.5, 2.5, bw - 3, h - 5); g.globalAlpha = 1; }
    g.strokeStyle = on ? '#fff' : chopCol(ch.b); g.lineWidth = on ? 2 : 1; g.strokeRect(x + 1.5, 2.5, bw - 3, h - 5);
    chopWave(g, x + 3, 4, bw - 6, h - 8, t, ch, chopCol(ch.b));
  });
  if (S.playing && t.play >= 0) { const lr = chopLoop(t, clipLen(t.clips[t.play] || {})), g0 = S.bar * 16 + S.step - (t.start || 0), p = (lr ? lr.s + (((g0 - lr.s) % lr.l) + lr.l) % lr.l : playPos()) - b0; if (p >= 0 && p < 16) { g.fillStyle = '#fff'; g.fillRect(Math.round((p + S.sub / 4) * sw), 0, 2, h); } }
  chopDot(cv);
  here.forEach(n => {
    const x = (n.s - b0) * sw, bw = Math.min(16 - (n.s - b0), n.l) * sw;
    if (n.bo && n.bo.ops.length) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + bw - 9, 9, 4, 0, 7); g.fill(); }
  });
  // carrying bars: the rows they would land on (or the ones that would be cleared)
  if (D && D.kind === 'bn' && (D.pl || D.clr)) { const R = D.clr ? { to: D.src.a, n: D.src.n } : D.pl; if (bar >= R.to && bar < R.to + R.n) { g.fillStyle = '#fff'; g.globalAlpha = .22; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 3; if (D.clr) g.setLineDash([6, 4]); g.strokeRect(1.5, 1.5, w - 3, h - 3); g.setLineDash([]); if (bar === R.to) { g.fillStyle = '#fff'; g.font = chopFont(10); g.textAlign = 'left'; g.fillText(D.clr ? 'CLEAR' : 'COPY', 8, 16); } } }
  // the steps a drop would take: what you are carrying, drawn where it would land
  if (P) { const x = P.st * sw, bw = P.l * sw; g.fillStyle = '#fff'; g.globalAlpha = .28; g.fillRect(x, 0, bw, h); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(x + 1.5, 1.5, bw - 3, h - 3);
    if (P.swap) { g.fillStyle = '#fff'; g.font = chopFont(9); g.textAlign = 'center'; g.fillText('SWAP', x + bw / 2, h / 2 + 4); } else chopWave(g, x + 3, 4, bw - 6, h - 8, t, D.note ? chopOfNote(t, D.note) : { b: D.slot, s: D.s, n: D.n, ops: [] }, '#fff'); }
}
function chopPaint() { if (!isChop(tr())) return; brkGenPaintPlayhead(); document.querySelectorAll('canvas[data-chsrc]').forEach(chopDrawSrc); document.querySelectorAll('canvas.chbar').forEach(chopPaintBar); }
// keep the playheads moving while it plays (and the drawings fresh while dragging)
{
  const loop = () => { if (!document.hidden && document.getElementById('chop') && (S.playing || CHOP.drag)) chopPaint(); requestAnimationFrame(loop); };
  if (typeof requestAnimationFrame === 'function' && typeof document !== 'undefined') requestAnimationFrame(loop);
}
// CHOP takes the whole page: opening it folds the tools under the page away (PLAY, SEQ... still open from their tabs)
function chopAfterPage() {
  const t = tr(), on = isChop(t) && S.page === 0 && S.view !== 'mixer';
    if (on) { requestAnimationFrame(chopPaint); if (S.chopIn !== t) { S.chopIn = t; if (S.dockOpen) requestAnimationFrame(() => { S.dockOpen = false; renderAll(); }); } }
    else S.chopIn = null;
}
HAS.chop = true;

/* ---- touch ---- */
const CHOP = { drag: null, ghost: null };
/* what you carry is as wide as the steps it takes, its left edge on the step under your finger */
function chopGhost(t, d, x, y, del) {
  let gh = CHOP.ghost; const bar = document.querySelector('canvas.chbar'), sw = bar ? bar.getBoundingClientRect().width / 16 : 20, ch = d.note ? chopOfNote(t, d.note) : { b: d.slot, s: d.s, n: d.n, ops: [] };
  if (!gh) { gh = CHOP.ghost = document.createElement('div'); gh.className = 'chghost'; gh.innerHTML = '<canvas></canvas><span></span>'; document.body.appendChild(gh); }
  const l = d.plan ? d.plan.l : d.note ? d.note.l : Math.min(16, Math.round(d.n * chopStepsPer(t))), wide = Math.max(24, l * sw);
  gh.style.width = wide + 'px'; gh.style.transform = `translate(${x - sw * chopGrid(t) / 2}px, ${y - 66}px)`; gh.classList.toggle('del', !!del);
  const key = JSON.stringify([ch, l]);
  if (gh.dataset.k !== key) { gh.dataset.k = key; const s = setupCanvas(gh.querySelector('canvas')); if (s) { s.g.clearRect(0, 0, s.w, s.h); chopWave(s.g, 0, 0, s.w, s.h, t, ch, '#000'); }
    const per = l / 2; gh.querySelector('span').textContent = del ? 'DELETE' : l % 2 ? l + '/16' : per + '/8'; }
}
function chopUnghost() { if (CHOP.ghost) { CHOP.ghost.remove(); CHOP.ghost = null; } }
function chopSliceAt(t, cv, x) {
  const o = brkOf(t), slot = +cv.dataset.chsrc, sl = o.slots[slot], r = sl && REELS.get(sl.id); if (!r) return 0;
  const b = cv.getBoundingClientRect(), [ws, wl] = brkWin(sl, r.data.length), a0 = wl ? ws : 0, span = wl || r.data.length, f = a0 + Math.max(0, Math.min(1, (x - b.left) / b.width)) * span;
  return brkSliceAt(brkMarks(o, sl, r), f);
}
/* the bar and step under a point, or null off the bars */
function chopStepAt(x, y) {
  let best = null;
  document.querySelectorAll('canvas.chbar').forEach(cv => { const b = cv.getBoundingClientRect(), gap = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0; if (x >= b.left - 14 && x <= b.right + 14 && gap <= 10 && (!best || gap < best.gap)) best = { gap, b: +cv.dataset.bar, st: Math.max(0, Math.min(15, Math.floor((x - b.left) / b.width * 16))) }; });
  return best;
}
/* the bar row under a point (the empty one too), or null off the bars */
function chopRowAt(x, y) { const a = chopStepAt(x, y); return a ? a.b : null; }
function chopBarsMove(t, d, x, y) {
  const C = chopOf(t), real = chopReal(t);
  if (!d.mode) d.mode = Math.abs(x - d.x) > Math.abs(y - d.y) ? 'carry' : 'slide';
  const nums = [...document.querySelectorAll('[data-bn]')].map(el => el.getBoundingClientRect());
  if (d.mode === 'slide') {
    let b = nums.findIndex(r => y < r.bottom); if (b < 0) b = nums.length - 1; b = Math.max(0, Math.min(real - 1, b));
    const a = Math.min(d.a, b), n = Math.abs(b - d.a) + 1; if (!C.loop || C.loop.a !== a || C.loop.n !== n) { chopSetLoop(t, a, n); document.querySelectorAll('[data-bn]').forEach(el => el.classList.toggle('on', chopInLoop(t, +el.dataset.bn))); chopTick(); }
    return;
  }
  d.src = d.held && C.loop ? { a: C.loop.a, n: C.loop.n } : { a: d.a, n: 1 };
  const row = chopRowAt(x, y), to = row == null ? null : Math.max(0, Math.min(4 - d.src.n, row)); d.clr = row == null; d.pl = !d.clr && to !== d.src.a ? { to, n: d.src.n } : null;
  const key = d.clr ? 'c' : d.pl ? d.pl.to : '-'; if (key !== d.key) { d.key = key; chopTick(); }
  chopGhostText(x, y, d.clr ? 'CLEAR' : d.pl ? 'COPY ' + (d.src.n > 1 ? d.src.n + ' BARS' : 'BAR') : '', d.clr); chopPaint();
}
function chopGhostText(x, y, text, del) {
  let gh = CHOP.ghost; if (!gh) { gh = CHOP.ghost = document.createElement('div'); gh.className = 'chghost txt'; gh.innerHTML = '<span></span>'; document.body.appendChild(gh); }
  gh.style.transform = `translate(${x - 40}px, ${y - 56}px)`; gh.classList.toggle('del', !!del); gh.style.visibility = text ? '' : 'hidden'; gh.firstChild.textContent = text;
}
function chopCarry(t, d, x, y) {
  const at = chopStepAt(x, y), P = at ? chopPlan(t, d, at) : null, key = P ? P.bar + ':' + P.st : '';
  if (key !== d.key) { d.key = key; if (P) chopTick(); }
  d.plan = P; chopGhost(t, d, x, y, !P && !!d.note); chopPaint();
}
addEventListener('pointerdown', e => {
  const t = tr(); if (!t || !isChop(t) || !e.target.closest || !e.target.closest('#chop')) return;
  const x = e.clientX, y = e.clientY, C = chopOf(t);
  const src = e.target.closest('canvas[data-chsrc]'), bar = e.target.closest('canvas.chbar'), sl = e.target.closest('[data-chsl]'), bn = e.target.closest('[data-bn]');
  if (src) {
    e.preventDefault(); const slot = +src.dataset.chsrc, q = chopGrid(t), at = chopSliceAt(t, src, x), s = Math.floor(at / q) * q, held = !!C.run && C.run.b === slot && at >= C.run.s && at < C.run.s + C.run.n;
    CHOP.drag = { kind: 'src', slot, at: s, x, y, cv: src, held, mode: null };
    if (S.brkSlot !== slot) { S.brkSlot = slot; if (typeof renderDock === 'function' && S.dockOpen) renderDock(); }
    if (!held) { C.run = { b: slot, s, n: q }; chopHear(t, { ...C.run, ops: [] }); chopTick(); chopPaint(); }
    // with REC armed and playing, a tap is recorded like a key
    if (S.rec && S.playing) { const note = brkNote(brkOf(t), slot, s); recordNote(note); const off = () => { removeEventListener('pointerup', off); recordRelease(note); }; addEventListener('pointerup', off); }
  } else if (bn) {
    e.preventDefault(); const b = +bn.dataset.bn, L = C.loop; CHOP.drag = { kind: 'bn', a: b, x, y, mode: null, held: !!L && b >= L.a && b < L.a + L.n, was: L ? { ...L } : null }; chopTick();
  } else if (sl) {
    e.preventDefault(); const n = chopSelNote(t); if (!n) return; CHOP.drag = { kind: 'sl', el: sl, k: C.fxk || 'rev', part: sl.dataset.chsl }; chopSlider(t, CHOP.drag, x);
  } else if (bar) {
    e.preventDefault(); const b = bar.getBoundingClientRect(), bi = +bar.dataset.bar, st = bi * 16 + Math.max(0, Math.min(15, Math.floor((x - b.left) / b.width * 16))), n = chopAt(t, st);
    C.bar = t.pg = bi;
    if (!n) { C.sel = null; chopFit(t); renderPage(''); return; }
    CHOP.drag = { kind: 'blk', note: n, x, y, moved: false }; chopTick();
  }
}, true);
function chopSlider(t, d, x) {
  const n = chopSelNote(t); if (!n) return; const b = d.el.getBoundingClientRect(), v = clamp01((x - b.left) / b.width);
  const was = n.bo && n.bo.ops.find(q => q.k === d.k), before = was ? chopFxText(d.k, was) + was.c : '';
  const o = chopFx(t, n, d.k, d.part, v); if (chopFxText(d.k, o) + o.c !== before && (d.part === 'c' || d.k === 'pitch' || d.k === 'rep')) chopTick();
  // redraw in place: a full render would drop the slider being dragged
  const box = d.el.closest('.chfx'); box.querySelector(`[data-chop="fx:${d.k}"]`).classList.add('on');
  box.querySelectorAll('[data-chsl]').forEach(el => { const a = el.dataset.chsl === 'a'; el.classList.remove('off'); el.querySelector('i').style.width = Math.round((a ? o.a : o.c) * 100) + '%'; el.querySelector('span').textContent = a ? 'AMOUNT  ' + chopFxText(d.k, o) : 'CHANCE  ' + Math.round(o.c * 100) + '%'; });
  chopPaint();
}
addEventListener('pointermove', e => {
  const d = CHOP.drag; if (!d) return; const t = tr(), x = e.clientX, y = e.clientY, C = chopOf(t);
  if (d.kind === 'sl') return chopSlider(t, d, x);
  const dx = x - d.x, dy = y - d.y; if (!d.moved && Math.hypot(dx, dy) < 8) return; d.moved = true;
  if (d.kind === 'bn') return chopBarsMove(t, d, x, y);
  if (d.kind === 'blk') return chopCarry(t, d, x, y);
  const r = d.cv.getBoundingClientRect(), q = chopGrid(t);
  if (!d.mode) d.mode = Math.abs(dx) >= Math.abs(dy) ? 'slide' : 'carry';
  if (d.mode === 'slide' && (y > r.bottom + 14 || y < r.top - 14)) d.mode = 'carry';   // pulled off mid-slide: take what is highlighted
  if (d.mode === 'slide') { const j = Math.floor(chopSliceAt(t, d.cv, x) / q) * q, run = { b: d.slot, s: Math.min(d.at, j), n: Math.abs(j - d.at) + q };
    if (!C.run || run.s !== C.run.s || run.n !== C.run.n || run.b !== C.run.b) { C.run = run; chopTick(); chopPaint(); } return; }
  if (d.n == null) { d.s = C.run.s; d.n = C.run.n; chopTick(); }
  chopCarry(t, d, x, y);
}, true);
function chopEnd() {
  const d = CHOP.drag; CHOP.drag = null; if (!d) return; chopUnghost(); const t = tr(); if (!t || !isChop(t)) return; const C = chopOf(t);
  if (d.kind === 'src') {
    if (d.n != null) { if (d.plan) { const ch = { b: d.slot, s: d.s, n: d.n, ops: [] }; chopPlace(t, ch, d.plan.st, d.plan.bar); chopFit(t); chopHear(t, ch); chopTick(); renderPage(''); return; } }
    else if (d.moved || d.held) chopHear(t, { ...C.run, ops: [] });
    chopPaint();
  } else if (d.kind === 'sl') { const n = chopSelNote(t); if (n) chopHear(t, chopOfNote(t, n)); renderPage(''); }
  else if (d.kind === 'bn') {
    const L = d.was;
    if (!d.moved) { if (L && L.n === 1 && L.a === d.a) chopSetLoop(t, 0, 4); else chopSetLoop(t, d.a, 1); chopOf(t).bar = t.pg = d.a; }
    else if (d.mode === 'carry') { if (d.clr) chopClearBars(t, d.src.a, d.src.n); else if (d.pl) chopCopyBars(t, d.src.a, d.src.n, d.pl.to); chopTick(); }
    renderPage('');
  } else {
    if (!d.moved) { C.sel = d.note.s; chopHear(t, chopOfNote(t, d.note)); }
    else if (d.plan) { chopDrop(t, d, d.plan); chopHear(t, chopOfNote(t, chopSelNote(t))); chopTick(); }
    else { const clip = chopClip(t); clip.notes = clip.notes.filter(n => n !== d.note); C.sel = null; chopFit(t); chopTick(); }
    renderPage('');
  }
}
addEventListener('pointerup', chopEnd, true);
addEventListener('pointercancel', () => { CHOP.drag = null; chopUnghost(); if (tr() && isChop(tr())) renderPage(''); }, true);
addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-chop]'); if (!b) return; const t = tr(); if (!t || !isBrk(t)) return;
  const [a, v] = b.dataset.chop.split(':'), C = chopOf(t), n = chopSelNote(t);
  if (a === 'bar') return;
  else if (a === 'page') C.page = ((C.page || 0) + 1) % Math.ceil(chopLoaded(t).length / 3);
  else if (a === 'fx') { const cur = (C.fxk || 'rev') === v; C.fxk = v; if (n) { const on = n.bo && n.bo.ops.some(o => o.k === v); if (!on) { chopFx(t, n, v, 'on'); chopHear(t, chopOfNote(t, n)); } else if (cur) chopFx(t, n, v, 'off'); } }
  chopTick(); renderPage('');
}, true);
// v229 Breakbeat Generator + 4-Bar Overlapping FX Sequencer events
addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-bg]'); if (!b) return; const t = tr(); if (!t || !isBrk(t)) return;
  const [a, v] = b.dataset.bg.split(':'), C = chopOf(t), G = brkGenOf(t);
  if (a === 'view') { C.view = v === 'chop' ? 'chop' : 'gen'; if (C.view === 'gen' && !G.steps) brkGenBake(t, false); }
  else if (a === 'tab') { G.uiTab = v === 'fx' ? 'fx' : 'gen'; renderPage(''); return; }
  else if (a === 'seed') { G.seed = Math.max(1, (G.seed + (+v || 1) + 99) % 99 || 99); brkGenBake(t, false); }
  else if (a === 'new') { G.seed = Math.floor(Math.random() * 99) + 1; brkGenBake(t, false); }
  else if (a === 'mut') {
    if (!G.steps) brkGenBuild(t);
    const loaded = chopLoaded(t).slice(0, 4), avail = loaded.length ? loaded : [0], r = bgRng(Date.now() & 0xffff);
    for (let i = 0; i < G.bars * 16; i++) {
      if (i >= 16 && r() < .24) { G.steps[i] = Object.assign({}, G.steps[i], { b: avail[Math.floor(r() * avail.length)], slice: Math.floor(r() * 16) }); }
    }
    brkGenBake(t, true);
  }
  else if (a === 'style') { G.style = v; brkGenBake(t, false); }
  else if (a === 'chunk') { G.chunk = v; brkGenBake(t, false); }
  else if (a === 'cad') { G.fillCadence = +v || 4; brkGenBake(t, false); }
  else if (a === 'bars') { G.bars = +v || 4; if (G.curBar >= G.bars) G.curBar = G.bars - 1; brkGenBake(t, true); }
  else if (a === 'bar') { const bi = +v || 0; if (bi >= G.bars) G.bars = bi + 1; G.curBar = bi; brkGenBake(t, true); }
  else if (a === 'solo') { G.soloBar = !G.soloBar; brkGenBake(t, true); }
  else if (a === 'fxscope') { G.fxAllBars = !G.fxAllBars; }
  else if (a === 'fxcur') { G.curFx = v; }
  else if (a === 'fxclr') {
    const bars = G.fxAllBars ? [0, 1, 2, 3] : [G.curBar];
    bars.forEach(bi => CHOP_ORDER.forEach(k => { for (let s = 0; s < 16; s++) G.fx[k][bi * 16 + s] = false; }));
    brkGenBake(t, true);
  }
  else if (a === 'step') {
    const s = +v || 0, idx = G.curBar * 16 + s, loaded = chopLoaded(t).slice(0, 4), avail = loaded.length ? loaded : [0];
    if (!G.steps) brkGenBuild(t);
    const st = G.steps[idx] || { b: avail[0], slice: s }, pos = avail.indexOf(st.b);
    st.b = avail[(pos + 1) % avail.length];
    G.steps[idx] = st; brkGenBake(t, true);
    const n = chopNotes(t).find(q => q.s === idx); if (n) chopHear(t, chopOfNote(t, n));
  }
  chopTick(); renderPage(''); if (typeof histPush === 'function') histPush();
}, true);
let bgSlDrag = null;
function bgApplySlider(t, el, clientX) {
  const [a, v] = el.dataset.bgsl.split(':'), G = brkGenOf(t);
  const r = el.getBoundingClientRect();
  let pct = Math.max(0, Math.min(100, Math.round(((clientX - r.left) / Math.max(1, r.width)) * 100)));
  if (a === 'w') pct = Math.round(pct / 5) * 5;
  else if (a === 'fxc') pct = Math.max(10, Math.round(pct / 10) * 10);
  if (a === 'w') { G.weights[+v] = pct; brkGenBake(t, false); }
  else if (a === 'chop') { G.chop = pct; brkGenBake(t, false); }
  else if (a === 'fill') { G.fill = pct; brkGenBake(t, false); }
  else if (a === 'fxa') { (G.fxP[G.curFx] || (G.fxP[G.curFx] = { a: .7, c: 1 })).a = pct / 100; brkGenBake(t, true); }
  else if (a === 'fxc') { (G.fxP[G.curFx] || (G.fxP[G.curFx] = { a: .7, c: 1 })).c = pct / 100; brkGenBake(t, true); }
  const bar = el.querySelector('i'), lbl = el.querySelector('b');
  if (bar) bar.style.width = pct + '%';
  if (lbl) lbl.textContent = pct + '%';
  const root = document.getElementById('bggen');
  if (root && (a === 'w' || a === 'chop' || a === 'fill')) {
    const b0 = G.curBar * 16;
    root.querySelectorAll('[data-bgstep]').forEach(cell => {
      const s = +cell.dataset.bgstep, st = G.steps[b0 + s] || { b: 0, slice: s };
      cell.style.setProperty('--bc', BG_COLS[st.b % 4]); cell.classList.toggle('fl', !!st.isFill);
      const sp = cell.querySelector('span'); if (sp) sp.textContent = st.slice + 1;
    });
    root.querySelectorAll('[data-bgbar]').forEach(tab => {
      const bi = +tab.dataset.bgbar, m = tab.querySelector('.bg-mini');
      if (m) m.innerHTML = Array.from({ length: 16 }, (_, s) => `<i style="background:${BG_COLS[(G.steps[bi * 16 + s] || { b: 0 }).b % 4]}"></i>`).join('');
    });
  }
  chopTick();
}
let bgPaint = null;
function bgSetFxStep(t, k, s, val) {
  const G = brkGenOf(t), bars = G.fxAllBars ? Array.from({ length: G.bars }, (_, i) => i) : [G.curBar];
  bars.forEach(bi => { G.fx[k][bi * 16 + s] = val; });
  G.curFx = k; brkGenBake(t, true);
  const el = document.querySelector(`[data-bgfxst="${k}:${s}"]`); if (el) el.classList.toggle('on', val);
}
addEventListener('pointerdown', e => {
  const sl = e.target.closest && e.target.closest('[data-bgsl]');
  if (sl && !sl.classList.contains('off')) {
    const t = tr(); if (!t || !isBrk(t)) return;
    bgSlDrag = { id: e.pointerId, el: sl };
    bgApplySlider(t, sl, e.clientX);
    e.preventDefault();
    return;
  }
  const cell = e.target.closest && e.target.closest('[data-bgfxst]'); if (!cell) return;
  const t = tr(); if (!t || !isBrk(t)) return;
  const [k, s] = cell.dataset.bgfxst.split(':'), G = brkGenOf(t), next = !G.fx[k][G.curBar * 16 + (+s)];
  bgPaint = { id: e.pointerId, k, val: next, last: +s };
  bgSetFxStep(t, k, +s, next); chopTick(); e.preventDefault();
}, true);
addEventListener('pointermove', e => {
  if (bgSlDrag && e.pointerId === bgSlDrag.id) {
    const t = tr(); if (!t || !isBrk(t)) return;
    bgApplySlider(t, bgSlDrag.el, e.clientX);
    return;
  }
  if (!bgPaint || e.pointerId !== bgPaint.id) return;
  const t = tr(); if (!t || !isBrk(t)) return;
  const row = document.querySelector(`[data-bgfxrow="${bgPaint.k}"]`); if (!row) return;
  const r = row.getBoundingClientRect(), s = Math.max(0, Math.min(15, Math.floor((e.clientX - r.left) / r.width * 16)));
  if (s !== bgPaint.last) { bgPaint.last = s; bgSetFxStep(t, bgPaint.k, s, bgPaint.val); chopTick(); }
}, true);
addEventListener('pointerup', e => {
  if (bgSlDrag && e.pointerId === bgSlDrag.id) {
    bgSlDrag = null; if (typeof histPush === 'function') histPush(); return;
  }
  if (!bgPaint || e.pointerId !== bgPaint.id) return;
  bgPaint = null; renderPage(''); if (typeof histPush === 'function') histPush();
}, true);
addEventListener('pointercancel', () => { bgSlDrag = null; bgPaint = null; }, true);

