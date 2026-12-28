// The front of the Subsequent 37, laid out after the drawings in its manual (one unit is one point of
// those drawings), with its screen, menus and preset buttons.
import { copy, norm, read, value } from '../spec.js';
import { INIT, CATS } from '../synths/moog.js';
import { alt, circle, line, Panel, rect, text, waveIcon } from '../panel.js';

const INK = '#e4e5e8', DIM = '#8d9097', BLUE = '#7fc4ff', LIT = '#ffb347', CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-+&/.!#\'';
const P = (path, label) => ({ path, label }), Y = (k, label, list, def = 0) => ({ sys: k, label, list, def }), X = (label, value) => ({ label, fixed: value });
const MENUS = {
  edit: { title: 'PRESET EDIT', items: [P('arpGate', 'ARP GATE LEN'), P('arpDiv', 'ARP CLOCK DIV'), P('swing', 'ARP SWING'), P('fHold', 'FILT EG HOLD'), P('fDelay', 'FILT EG DELAY'), P('aHold', 'AMP EG HOLD'), P('aDelay', 'AMP EG DELAY'), P('transpose', 'KB TRANSPOSE'), P('priority', 'KB PRIORITY'), P('bendUp', 'BEND UP AMT'), P('bendDown', 'BEND DWN AMT'), P('presetVol', 'PRESET VOLUME')] },
  ctrl: { title: 'CONTROLLERS', items: [P('m1Wheel', 'MOD1 MODWHEEL'), P('m1Vel', 'MOD1 VELOCITY'), P('m1Press', 'MOD1 AFTERTCH'), P('m2Wheel', 'MOD2 MODWHEEL'), P('m2Vel', 'MOD2 VELOCITY'), P('m2Press', 'MOD2 AFTERTCH')] },
  midi: { title: 'MIDI', items: [Y('midiIn', 'MIDI IN CH', ['ALL', ...Array.from({ length: 16 }, (_, i) => String(i + 1))]), Y('pgm', 'RCV PGM CHG', ['OFF', 'ON'], 1), Y('cc', 'RCV KNOB CC', ['OFF', 'ON'], 1), X('MIDI OUT CH', '1'), X('MIDI PORTS', 'USB'), X('SYSEX', '--')] },
  global: { title: 'GLOBAL', items: [Y('local', 'LOCAL CONTROL', ['OFF', 'ON'], 1), Y('wrap', 'MENU WRAP', ['OFF', 'ON'], 1), Y('invert', 'SCREEN', ['LIGHT', 'DARK']), Y('show', 'LIGHT SHOW', ['OFF', 'ON']), X('TUNING SCALE', 'EQUAL'), X('CALIBRATION', 'NOT NEEDED'), X('FIRMWARE', 'KEYS STATION')] },
};

/** What the instrument remembers beyond its settings: menus, saving, tap tempo and step recording. */
export function prepare(dev) {
  const ui = dev.ui = { mode: 'preset', cur: 1, menu: null, item: 0, onValue: false, bankPick: false, shift: false, tap: null, save: null, rec: 0 };
  dev.catch = (k) => {                                     // step recording: each new key or chord is a step
    if (dev.p.pattern !== 5) { return dev.sget('local', 1) === 0; } const s = ui.rec ? copy(dev.p.seq) : [], n = k + 12 * dev.octave; if (s.length >= 64 && !dev.held.size) return false; if (dev.held.size && s.length && s[s.length - 1].n.length < 2 && dev.p.duo) s[s.length - 1].n.push(n); else s.push({ n: [n] }); ui.rec = s.length; seq(s); return false;
  };
  const seq = dev.seq = (s) => { dev.p.seq = s; dev.touched = true; dev.rack?.seq(dev, s); dev.onchange('set', 'seq'); };
  dev.wrote = (path) => { if (path === 'pattern' && dev.p.pattern === 5) ui.rec = 0; ui.menu && dev.last && path !== MENUS[ui.menu].items[ui.item]?.path && (dev.last.t = performance.now()); };
  dev.loaded = () => { ui.rec = 0; ui.save = null; };
  dev.rest = () => { if (dev.p.pattern === 5) { const s = ui.rec ? copy(dev.p.seq) : []; s.push({ n: [] }); ui.rec = s.length; seq(s); } else dev.set('arpOn', !dev.p.arpOn); };
  dev.tie = () => { if (dev.p.pattern === 5) { if (!ui.rec) return; const s = copy(dev.p.seq); s.push({ n: [...s[s.length - 1].n], tie: true }); ui.rec = s.length; seq(s); } else dev.set('latch', !dev.p.latch); };
}

export function build(dev) {
  const W = 1590, H = 430, p = new Panel(dev, W, H, '#141416'), ui = dev.ui, S = (o) => ({ look: 'moog', ink: INK, ...o }), L = LIT;
  p.draw(rect(0, 0, W, 2, '#a5a8ae', { r: 0 }));
  /** A titled section; the callback draws in its own coordinates. */
  const box = (x, w, title, fn) => { p.draw(rect(x, 8, w, 346, '#17181a', { s: '#c9cbd0', sw: 1.1, r: 3 }), rect(x, 8, w, 10.5, '#d5d7db', { r: 2 }), text(x + w / 2, 16, title, 7.6, '#141416', { w: 800, ls: 0.4 })); fn(x, 8); };
  const btn = (x, y, on, o = {}) => p.button(x, y, 30, 17, on, { ink: INK, color: L, size: 6.4, ...o }), round = (x, y, on, o = {}) => p.button(x, y, 20, 20, on, { round: true, ink: INK, color: L, size: 6.4, ...o });
  const five = [[0, '-5'], [0.5, '0'], [1, '+5'], ...[1, 2, 3, 4, 6, 7, 8, 9].map((i) => [i / 10])], ten = [[0, '0'], [0.2, '2'], [0.4, '4'], [0.6, '6'], [0.8, '8'], [1, '10'], [0.1], [0.3], [0.5], [0.7], [0.9]], secs = [[0, 'M.SEC'], [0.25, '10'], [0.5], [0.75, '1'], [1, '10 SEC'], [0.125], [0.375], [0.625], [0.875]];
  const inv = (x, y, w, t) => p.draw(rect(x - w / 2, y - 6, w, 8, '#d5d7db', { r: 1 }), text(x, y, t, 5.6, '#141416', { w: 800 }));

  box(6, 127, 'ARPEGGIATOR', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v; p.draw(text(x(36), y(21), 'RATE', 6.8, INK)); p.led(x(60), y(19), () => dev.status.arp && dev.status.step % 2 === 0, L);
    p.knob(x(43), y(64), 21, alt(dev, () => (dev.p.arpSync ? 'arpDiv' : 'arpRate')), S({ ticks: [[0, '2 BPM'], [0.17, '10'], [0.34, '30'], [0.5, '60'], [0.66, '90'], [0.83, '150'], [1, '280']], tl: 12, ts: 5 })); inv(x(43), y(95), 20, 'SYNC');
    p.draw(rect(x(99), y(40), 17, 9, 'none', { s: INK, sw: 0.6, r: 1 }), text(x(107.5), y(46.8), 'TAP', 5.6, INK)); round(x(107), y(64), null, { label: 'SYNC', lit: () => (ui.tap ? 0.5 + 0.5 * Math.sin(performance.now() / 120) : dev.p.arpSync), press: () => (ui.tap ? tap() : dev.set('arpSync', !dev.p.arpSync)), hold: () => { ui.tap = ui.tap ? null : []; }, name: 'Arp sync, hold for tap tempo' });
    [-2, -1, 0, 1, 2].forEach((v, i) => { const X = x(11 + 25.2 * i); p.draw(text(X, y(114), v > 0 ? '+' + v : String(v), 5.6, INK)); p.led(X, y(121), () => (dev.p.range === v ? 1 : 0), L); });
    p.draw(text(x(11), y(141), '◄', 6, INK), text(x(112), y(141), '►', 6, INK), text(x(62), y(158), 'RANGE', 6.4, INK)); btn(x(37), y(139), null, { press: () => dev.set('range', dev.p.range - 1), lit: () => dev.p.range < 0, name: 'Range down' }); btn(x(87), y(139), null, { press: () => dev.set('range', dev.p.range + 1), lit: () => dev.p.range > 0, name: 'Range up' });
    btn(x(37), y(187), 'backForth', { label: 'BACK / FORTH' }); btn(x(87), y(187), 'invert', { label: 'INVERT' });
    p.knob(x(62), y(271), 21, 'pattern', S({ look: 'chicken', label: 'PATTERN', ly: -40, span: 210, ticks: [[0, 'UP'], [0.2, 'DWN'], [0.4, 'ORDR'], [0.6, 'RND'], [0.8], [1]] })); p.draw(line([[x(82), y(257)], [x(94), y(249)], [x(99), y(249)]], INK, 0.7), line([[x(84), y(276)], [x(94), y(265)], [x(99), y(265)]], INK, 0.7)); inv(x(108), y(252), 15, 'SEQ'); inv(x(108), y(268), 15, 'REC');
    round(x(20), y(317), null, { label: 'ON', press: dev.rest, lit: () => dev.p.arpOn, name: 'Arp on, or a rest while recording' }); round(x(107), y(317), null, { label: 'LATCH', press: dev.tie, lit: () => dev.p.latch, name: 'Latch, or a tie while recording' }); inv(x(20), y(302), 16, 'REST'); inv(x(107), y(302), 14, 'TIE');
  });
  const tap = () => { const t = performance.now(); if (ui.tap.length && t - ui.tap[ui.tap.length - 1] > 2500) ui.tap = []; ui.tap.push(t); if (ui.tap.length > 2) { const n = ui.tap.slice(-6); dev.set('arpRate', Math.round(60000 * (n.length - 1) / (n[n.length - 1] - n[0]))); } };

  // ---------------------------------------------------------------- the screen and what drives it
  const items = () => MENUS[ui.menu].items, bank = () => Math.floor(dev.i / 16) + 1, pre = () => dev.i % 16 + 1;
  const show = (it) => (it.path ? read(dev.spec(it.path), dev.get(it.path)).toUpperCase() : it.sys ? it.list[dev.sget(it.sys, it.def)] : it.fixed);
  const step = (n) => {
    if (ui.save) { if (ui.save.at === 'cat') { ui.save.cat = CATS[(CATS.indexOf(ui.save.cat) + n + CATS.length) % CATS.length]; } else ui.save.pos = Math.max(0, Math.min(17, ui.save.pos + (n < 0 ? -1 : 1))); return; }
    if (ui.menu) {
      const a = items(), it = a[ui.item]; if (!ui.onValue) { ui.item += n; ui.item = dev.sget('wrap', 1) ? (ui.item + a.length) % a.length : Math.max(0, Math.min(a.length - 1, ui.item)); return; }
      if (it.path) { const s = dev.spec(it.path); dev.set(it.path, s.flag ? n > 0 : s.step ? dev.get(it.path) + n * s.step : value(s, norm(s, dev.get(it.path)) + n * 0.02)); dev.last = null; } else if (it.sys) dev.sset(it.sys, Math.max(0, Math.min(it.list.length - 1, dev.sget(it.sys, it.def) + n))); return;
    }
    if (ui.cur === 0) dev.load(dev.i + 16 * n); else if (ui.cur === 2) { ui.cat = CATS[(CATS.indexOf(ui.cat || dev.cat) + n + CATS.length) % CATS.length]; const i = seek(dev.i, 1, ui.cat); if (i !== null) dev.load(i); } else { const i = ui.cat ? seek(dev.i, n, ui.cat) : dev.i + n; dev.load(i ?? dev.i); }
  };
  const seek = (i, d, cat) => { for (let k = 1; k <= 256; k++) { const j = (i + d * k + 256 * 2) % 256; if (!dev.empty(j) && dev.slot(j).cat === cat) return j; } return null; };
  const screen = () => {
    const dark = dev.sget('invert', 0), bg = dark ? '#0c1c34' : '#a9d8ff', fg = dark ? '#a9d8ff' : '#0b2038', f = { font: 'Menlo, monospace', at: 'start', w: 700 }, T = (x, y, s, hi, size = 9) => (hi ? rect(x - 1.5, y - 8, s.length * size * 0.603 + 3, 10.5, fg, { r: 0 }) : '') + text(x, y, s, size, hi ? bg : fg, f); let o = rect(0, 0, 92, 60, bg, { r: 0 });
    const l = dev.last, now = performance.now();
    if (ui.save) { const s = ui.save; o += T(4, 11, s.at === 'where' ? 'HOLD SAVE' : 'NAME PRESET'); o += T(4, 26, s.name.trimEnd().slice(0, 16) || ' ', false, 8.6); if (s.at === 'name') o += rect(4 + (s.pos % 16) * 8.6 * 0.603, 28, 5, 1.6, fg, { r: 0 }); o += T(4, 42, 'CAT ' + s.cat.toUpperCase(), s.at === 'cat', 8); o += T(4, 55, `TO ${String(bank()).padStart(2)}.${String(pre()).padStart(2)}`, s.at === 'where', 8); return o; }
    if (dev.p.pattern === 5 && !ui.menu && (!l || now - l.t > 1600)) return o + T(4, 13, 'SEQ RECORD') + T(4, 30, ui.rec ? `STEP ${ui.rec}` : 'PLAY A KEY') + T(4, 45, 'ON = REST', false, 8) + T(4, 55, 'LATCH = TIE', false, 8);
    if (l && now - l.t < 1600 && dev.spec(l.path) && !(ui.menu && l.path === items()[ui.item].path)) { const s = dev.spec(l.path), v = dev.get(l.path), n = s.name.toUpperCase(), k = norm(s, v); const cut = n.length > 15 ? n.lastIndexOf(' ', 15) : -1; o += T(4, 12, cut > 0 ? n.slice(0, cut) : n, false, 8.6); if (cut > 0) o += T(4, 22, n.slice(cut + 1), false, 8.6); o += T(4, 38, read(s, v).toUpperCase().slice(0, 15), false, 9); if (!s.flag && !s.list) o += rect(4, 46, 84, 6, 'none', { s: fg, r: 0 }) + rect(4, 46, 84 * k, 6, fg, { r: 0 }); return o; }
    if (ui.menu) { const it = items()[ui.item]; return o + T(4, 11, MENUS[ui.menu].title) + rect(0, 14, 92, 1, fg, { r: 0 }) + T(4, 28, `${ui.item + 1} ${it.label}`.slice(0, 15), !ui.onValue, 8.6) + T(4, 44, show(it).slice(0, 15), ui.onValue) + (it.fixed ? T(4, 56, 'SHOWN ONLY', false, 7) : T(4, 56, 'CURSOR SWAPS', false, 7)); }
    const n = dev.name.toUpperCase(), cut = n.length > 15 ? n.lastIndexOf(' ', 15) : -1; o += T(4, 12, cut > 0 ? n.slice(0, cut) : n.slice(0, 15)); if (cut > 0) o += T(4, 23, n.slice(cut + 1, cut + 16));
    if (ui.mode === 'panel') return o + T(4, 40, 'PANEL MODE') + T(4, 54, 'PRESET=BACK', false, 8); return o + T(4, 38, 'BNK' + String(bank()).padStart(3), ui.cur === 0, 8) + T(48, 38, 'PRE' + String(pre()).padStart(3), ui.cur === 1, 8) + T(4, 53, 'CAT ' + (ui.cat || dev.cat).toUpperCase().slice(0, 9), ui.cur === 2, 8) + (dev.compared ? T(80, 53, 'C') : dev.touched ? T(80, 53, 'E') : '');
  };
  const open = (m) => () => { ui.save = null; if (ui.menu === m) { ui.menu = null; } else { ui.menu = m; ui.item = 0; ui.onValue = false; } dev.last = null; };
  box(139, 102, 'PROGRAMMING', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v; p.draw(rect(x(4), y(18), 94, 64, '#05080c', { s: '#5a5d64', r: 3 })); p.screen(x(6), y(20), 90, 60, screen, { vw: 92, vh: 60 });
    const sq = (X, l, press, o = {}) => p.button(x(X), y(101), 20, 20, null, { label: l, press, ink: INK, color: L, ...o }); sq(20.5, '▼', () => step(-1), { name: 'Down' }); sq(50.5, '▲', () => step(1), { name: 'Up' }); sq(80.5, 'CURSOR', () => { if (ui.save) ui.save.at = ui.save.at === 'name' ? 'cat' : 'name'; else if (ui.menu) ui.onValue = !ui.onValue; else { ui.cur = (ui.cur + 1) % 3; ui.cat = ui.cur === 2 ? dev.cat : ui.cur === 0 ? null : ui.cat; } }, { size: 6 });
    btn(x(25), y(146), null, { label: 'COMPARE', lit: () => !!dev.compared, press: () => dev.compare() });
    btn(x(76), y(146), null, { label: 'SAVE', lit: () => (ui.save ? 0.6 + 0.4 * Math.sin(performance.now() / 150) : 0), press: () => { if (!ui.save) { ui.menu = null; ui.save = { name: dev.name, cat: dev.cat, pos: 0, at: 'name' }; } else ui.save.at = 'where'; }, hold: () => { if (!ui.save) return; dev.store(ui.save.to ?? dev.i, ui.save.name.trim() || 'Untitled', ui.save.cat); ui.save = null; }, name: 'Save, hold to confirm' });
    btn(x(25), y(187), null, { label: 'MIDI', press: open('midi'), lit: () => ui.menu === 'midi' }); btn(x(76), y(187), null, { label: 'GLOBAL', press: open('global'), lit: () => ui.menu === 'global' });
    p.draw(text(x(25), y(224), 'EDIT', 5.4, INK, { i: true }), text(x(76), y(224), 'INIT', 5.4, INK, { i: true }));
    btn(x(25), y(236), null, { label: 'PRESET', lit: () => ui.menu === 'edit' || (ui.mode === 'preset' && !ui.menu && 0.7), press: () => { if (ui.menu || ui.save) { ui.menu = null; ui.save = null; } else if (dev.compared) dev.compare(); else if (ui.mode === 'panel') { ui.buffer = { n: dev.name, p: copy(dev.p) }; ui.mode = 'preset'; dev.load(dev.i); } ui.mode = 'preset'; }, hold: open('edit'), name: 'Preset, hold to edit' });
    btn(x(76), y(236), null, { label: 'PANEL ▸', lit: () => ui.mode === 'panel', press: () => { ui.menu = null; ui.mode = 'panel'; const b = ui.buffer; if (b) dev.use(b.n, 'Misc', b.p); }, hold: () => { ui.menu = null; ui.mode = 'panel'; dev.use('Init', 'Misc', INIT.p); }, name: 'Panel, hold to initialize' });
    const names = { spec: { name: 'Character', min: 0, max: CHARS.length - 1, step: 1, def: 0, show: (v) => CHARS[Math.round(v)] }, get: () => Math.max(0, CHARS.indexOf(ui.save?.name[ui.save.pos] ?? ' ')), set: (v) => { const n = ui.save.name.padEnd(18), i = ui.save.pos; ui.save.name = n.slice(0, i) + CHARS[Math.round(v)] + n.slice(i + 1); } };
    const fine = { loose: true, get path() { return ui.save ? 'char' : 'fine'; }, get spec() { return ui.save ? names.spec : dev.spec('fine'); }, get name() { return this.spec.name; }, get: () => (ui.save ? names.get() : dev.p.fine), set: (v) => (ui.save ? names.set(v) : dev.set('fine', v)) };
    p.knob(x(51), y(302), 21, fine, S({ label: 'FINE TUNE', ly: -31, ticks: 11 }));
  });
  box(247, 85, 'GLIDE', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v; p.knob(x(42), y(64), 21, 'glide', S({ label: 'TIME', ly: -42, ticks: ten })); p.draw(text(x(29), y(113), '1', 5.6, INK), text(x(55), y(113), '2', 5.6, INK)); p.led(x(29), y(121), () => dev.p.glideOsc !== 1, L); p.led(x(55), y(121), () => dev.p.glideOsc !== 0, L); btn(x(42), y(139), 'glideOsc', { label: 'OSC' });
    ['LCR', 'LCT', 'EX'].forEach((t, i) => { p.draw(text(x(17 + 25 * i), y(172), t, 5.2, INK)); p.led(x(17 + 25 * i), y(180), () => dev.p.glideType === i, L); }); btn(x(42), y(198), 'glideType', { label: 'TYPE' }); btn(x(42), y(236), 'glideGated', { label: 'GATED' }); btn(x(42), y(274), 'glideLegato', { label: 'LEGATO' }); round(x(42), y(317), 'glideOn', { label: 'ON' });
  });
  for (const m of [1, 2]) box(m === 1 ? 338 : 533, 189, 'MOD ' + m, (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v, q = 'm' + m; p.draw(text(x(44), y(21), 'LFO RATE', 6.6, INK)); p.led(x(80), y(19), () => dev.status.lamps?.[m - 1], L);
    p.knob(x(51), y(64), 21, q + 'Rate', S({ ticks: [[0, '0.1'], [0.17, '0.3'], [0.33, '1'], [0.5, '3'], [0.67, '10'], [0.83, '30'], [1, '100']], tl: 12, ts: 5.2 }));
    const ic = (k) => (X, Y) => waveIcon(k, X, Y, 10, 6, INK); p.knob(x(140), y(64), 21, q + 'Src', S({ look: 'chicken', label: 'MOD SOURCE', ly: -42, span: 260, tl: 12, ticks: [[0, ic('tri')], [1 / 6, ic('square')], [2 / 6, ic('saw')], [3 / 6, ic('ramp')], [4 / 6, ic('sh')], [5 / 6, 'F.EG'], [1, 'PGM']] }));
    p.draw(rect(x(9), y(103), 171, 36, 'none', { s: DIM, sw: 0.7 })); btn(x(39), y(117), q + 'Hi', { label: 'HI RANGE' }); btn(x(94), y(117), q + 'Sync', { label: 'SYNC' }); btn(x(150), y(117), q + 'Reset', { label: 'KB RESET' });
    p.knob(x(51), y(188), 21, q + 'Pitch', S({ label: 'PITCH AMT', ly: -38, ticks: five, tl: 10 })); p.knob(x(140), y(188), 21, q + 'Filter', S({ label: 'FILTER AMT', ly: -38, ticks: five, tl: 10 })); p.draw(text(x(23), y(231), '1', 5.6, INK), text(x(79), y(231), '2', 5.6, INK)); p.led(x(23), y(238), () => dev.p[q + 'Osc'] !== 1, L); p.led(x(79), y(238), () => dev.p[q + 'Osc'] !== 0, L); btn(x(51), y(238), q + 'Osc', { label: 'OSC' });
    btn(x(140), y(238), null, { press: () => { open('ctrl')(); if (ui.menu) ui.item = m === 1 ? 0 : 3; }, lit: () => ui.menu === 'ctrl' && (ui.item < 3) === (m === 1), name: 'Controllers' }); inv(x(140), y(256), 54, 'CONTROLLERS');
    const D = () => dev.p[q + 'Dest'], lab = (X, Y, a, b, at) => p.draw(text(x(X), y(Y - 1), a, 5, INK, { at }), text(x(X), y(Y + 4.6), b, 5, INK, { at })); p.draw(text(x(51), y(272), 'BOTH', 5, INK), line([[x(31), y(281)], [x(31), y(275)], [x(71), y(275)], [x(71), y(281)]], INK, 0.6), text(x(51), y(288), 'MOD', 6.4, INK), text(x(51), y(325), 'DEST', 6.4, INK));
    p.led(x(31), y(284), () => D() === 0 || D() === 1, L); p.led(x(71), y(284), () => D() === 1 || D() === 2, L); p.led(x(31), y(303), () => D() === 3, L); p.led(x(71), y(303), () => D() === 4, L); p.led(x(31), y(322), () => D() === 5, L); p.led(x(71), y(322), () => D() === 6, L); lab(24, 283, 'OSC 1', 'WAVE', 'end'); lab(78, 283, 'OSC 2', 'WAVE', 'start'); lab(24, 302, 'VCA', 'LEVEL', 'end'); lab(78, 302, 'NOISE', 'LEVEL', 'start'); lab(24, 321, 'LFO', 'RATE', 'end'); lab(78, 321, 'EG TIME', '/ PGM', 'start'); p.button(x(51), y(303), 19, 19, q + 'Dest', { name: 'Mod destination' });
    p.knob(x(140), y(309), 21, q + 'Amt', S({ label: 'MOD AMT', ly: -34, ticks: five, tl: 10 }));
  });
  box(728, 181, 'OSCILLATORS', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v, ic = (k) => (X, Y) => waveIcon(k, X, Y, 10, 6, INK), wave = [[0, ic('tri')], [1 / 3, ic('saw')], [2 / 3, ic('square')], [1, ic('pulse')], [1 / 6], [1 / 2], [5 / 6]], oct = [[0, "16'"], [1 / 3, "8'"], [2 / 3, "4'"], [1, "2'"]];
    for (const [n, Y1] of [[1, 64], [2, 184]]) { p.draw(rect(x(2), y(n === 1 ? 15 : 122), 17, 17, 'none', { s: INK, r: 1 }), text(x(10.5), y(n === 1 ? 28 : 135), String(n), 12, INK)); p.knob(x(46), y(Y1), 21, `o${n}Oct`, S({ look: 'chicken', label: 'OCTAVE', ly: n === 1 ? -42 : -36, span: 100, ticks: oct, tl: 10 })); p.knob(x(135), y(Y1), 21, `o${n}Wave`, S({ label: 'WAVE', ly: n === 1 ? -42 : -36, ticks: wave, tl: 13 })); }
    p.draw(line([[x(0), y(116)], [x(181), y(116)]], INK, 0.8)); btn(x(59), y(116), 'sync', { label: 'HARD SYNC' }); btn(x(122), y(116), 'oscReset', { label: 'KB RESET' });
    p.draw(rect(x(8), y(223), 165, 36, 'none', { s: DIM, sw: 0.7 }), text(x(18), y(231), 'LO', 5.4, INK), text(x(74), y(231), 'HI', 5.4, INK)); p.led(x(18), y(238), () => dev.p.duoKeys === 1, L); p.led(x(74), y(238), () => dev.p.duoKeys === 2, L); btn(x(46), y(236), 'duoKeys', { label: 'KB CTRL' }); btn(x(135), y(236), 'duo', { label: 'DUO MODE' });
    p.knob(x(46), y(309), 21, 'freq2', S({ label: 'FREQUENCY', ly: -36, tl: 10, ticks: [[0, '-7'], [1 / 7, '-5'], [2 / 7, '-3'], [3 / 7, '-1'], [4 / 7, '+1'], [5 / 7, '+3'], [6 / 7, '+5'], [1, '+7'], [0.5]] })); p.knob(x(135), y(309), 21, 'beat', S({ label: 'BEAT FREQ', ly: -36, tl: 11, ticks: [[0, '-3.5'], [1 / 14, ''], [3 / 14, '-2'], [5 / 14, '-1'], [0.5, '0'], [9 / 14, '+1'], [11 / 14, '+2'], [1, '+3.5']] }));
  });
  box(915, 149, 'MIXER', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v; [['osc1', 'OSC 1'], ['sub', 'SUB 1'], ['osc2', 'OSC 2'], ['noise', 'NOISE'], ['fb', 'FDBK/']].forEach(([k, t], i) => { const Y1 = y(62 + 60.5 * i), left = i % 2 === 0; p.knob(x(left ? 46 : 105), Y1, 21, k, S({ ticks: ten, tl: 10 })); const bx = x(left ? 129 : 21); round(bx, Y1, k + 'On', { name: t + ' on' }); const tx = x(left ? 100 : 54); p.draw(text(tx, i === 4 ? Y1 - 3 : Y1 + 2, t, 6.4, INK), line(left ? [[x(88), Y1 + 6], [x(114), Y1 + 6], [bx - 9, Y1 + 11]] : [[bx + 9, Y1 + 11], [x(38), Y1 + 6], [x(64), Y1 + 6]], INK, 0.6)); if (i === 4) p.draw(text(tx, Y1 + 4, 'EXT IN', 6.4, INK)); });
  });
  box(1070, 161, 'FILTER', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v; p.knob(x(80), y(70), 32, 'cutoff', S({ ticks: [[0, '20Hz'], [0.2, '80Hz'], [0.4, '320Hz'], [0.5, '630Hz'], [0.6, '1.2KHz'], [0.8, '5KHz'], [1, '20KHz'], ...Array.from({ length: 21 }, (_, i) => [i / 20])], tl: 13 })); p.draw(text(x(80), y(122), 'CUTOFF', 7, INK));
    p.knob(x(40), y(186), 21, 'res', S({ label: 'RESONANCE', ly: -40, ticks: ten, tl: 10 })); p.knob(x(121), y(186), 21, 'drive', S({ label: 'MULTIDRIVE', ly: -40, ticks: ten, tl: 10 })); p.draw(rect(x(16), y(223), 130, 36, 'none', { s: DIM, sw: 0.7 })); [[32, '6'], [53, '12'], [108, '18'], [129, '24']].forEach(([X, t], i) => { p.draw(text(x(X), y(231), t, 5.6, INK)); p.led(x(X), y(239), () => dev.p.slope === i, L); }); btn(x(80), y(236), 'slope', { label: 'SLOPE' });
    p.knob(x(40), y(309), 21, 'egAmt', S({ label: 'EG AMT', ly: -36, ticks: five, tl: 10 })); p.knob(x(121), y(309), 21, 'kbTrack', S({ label: 'KB TRACK', ly: -36, tl: 10, ticks: [[0, '0'], [0.5, '1:1'], [1, '2:1'], [0.125], [0.25], [0.375], [0.625], [0.75], [0.875]] }));
  });
  box(1237, 306, 'ENVELOPE GENERATORS', (X0, Y0) => {
    const x = (v) => X0 + v, y = (v) => Y0 + v; for (const [q, y1, big] of [['f', 66, 'F'], ['a', 252, 'A']]) {
      p.draw(rect(x(2), y(y1 - 50), 17, 17, 'none', { s: INK, r: 1 }), text(x(10.5), y(y1 - 37), big, 12, INK)); [['A', 'ATTACK', 'Delay'], ['D', 'DECAY', 'Hold'], ['S', 'SUSTAIN', 'Vel'], ['R', 'RELEASE', 'Kb']].forEach(([k, t, z], i) => p.knob(x(54 + 69 * i), y(y1), 21, alt(dev, () => q + (ui.shift ? z : k)), S({ label: t, ly: -40, ticks: k === 'S' ? ten : secs, tl: 11 })));
      [['Multi', 'MULTI TRIG'], ['Reset', 'RESET'], ['Sync', 'SYNC'], ['Loop', 'LOOP'], ['Latch', 'LATCH ON']].forEach(([k, t], i) => btn(x(41 + 57 * i), y(y1 + 48), q + k, { label: t }));
    }
    p.draw(rect(x(5), y(146), 294, 27, 'none', { s: DIM, sw: 0.8 }), ...['DELAY', 'HOLD', 'VEL AMT', 'KB TRACK'].map((t, i) => text(x(54 + 69 * i), y(162), t, 6.4, INK))); p.button(x(19), y(159.5), 19, 19, null, { press: () => { ui.shift = !ui.shift; }, lit: () => (ui.shift ? 0.6 + 0.4 * Math.sin(performance.now() / 130) : 0), color: L, name: 'Knob shift' }); inv(x(152), y(177), 38, 'KNOB SHIFT');
  });
  p.draw(rect(1549, 8, 36, 346, '#17181a', { s: '#c9cbd0', sw: 1.1, r: 3 }), rect(1549, 8, 36, 10.5, '#d5d7db', { r: 2 }), text(1567, 16, 'OUTPUT', 7, '#141416', { w: 800 }));
  p.knob(1567, 62, 14, 'volume', S({ label: 'VOLUME', ly: -22, size: 6, ticks: 11 })); p.button(1567, 108, 17, 17, null, { round: true, label: 'MUTE', size: 6, ink: INK, color: '#ff5a4a', lit: () => !!dev.muted, press: () => { dev.muted = !dev.muted; dev.rack?.level(dev); }, name: 'Mute' });
  p.draw(circle(1567, 190, 8, '#2a2b2f', { s: '#8a8d93' }), circle(1567, 190, 4, '#000'), text(1567, 208, 'PHONES', 5.4, INK), circle(1567, 300, 13, 'none', { s: INK, sw: 3 }), line([[1562, 306], [1562, 297], [1567, 294], [1567, 304]], INK, 2.6), line([[1567, 298], [1573, 295]], INK, 2.6));

  // ---------------------------------------------------------------- the row of presets
  p.draw(text(26, 385, 'SUB', 17, INK, { at: 'start', w: 800 }), text(64, 385, 'SEQUENT', 17, '#5d6067', { at: 'start', w: 800 }), text(148, 385, '37', 17, INK, { at: 'start', w: 800 }));
  const go = (i) => { if (ui.save?.at === 'where') { if (ui.bankPick) { dev.i = i * 16; ui.bankPick = false; } else dev.i = Math.floor(dev.i / 16) * 16 + i; ui.save.to = dev.i; return; } if (ui.bankPick) { ui.bankPick = false; ui.bank = i; return; } ui.menu = null; ui.mode = 'preset'; dev.load((ui.bank ?? Math.floor(dev.i / 16)) * 16 + i); ui.bank = null; };
  p.button(330, 384, 30, 17, null, { press: () => { ui.bankPick = !ui.bankPick; }, lit: () => ui.bankPick || ui.bank !== null && ui.bank !== undefined, color: L, name: 'Bank' }); p.draw(text(300, 387, 'BANK', 6.4, INK), text(388, 387, 'PRESET', 6.4, INK));
  for (let i = 0; i < 16; i++) { const X = 435 + 66 * i + 8 * Math.floor(i / 4); p.draw(text(X - 23, 387, String(i + 1), 6.4, INK)); if (i && i % 4 === 0) p.draw(line([[X - 37, 372], [X - 37, 396]], INK, 0.7)); p.button(X, 384, 30, 17, null, { press: () => go(i), lit: () => (ui.bankPick ? Math.floor(dev.i / 16) === i : ui.bank === null || ui.bank === undefined ? ui.mode === 'preset' && dev.i % 16 === i : 0), color: L, name: `Preset ${i + 1}` }); }
  if (dev.sget('show', 0)) { /* lamps follow below */ }
  const lamps = p.items.filter((c) => c.kind === 'button' && c.value); for (const c of lamps) { const was = c.value; c.value = () => (dev.sget('show', 0) ? Math.max(0, Math.sin(performance.now() / 260 - c.x / 110 + c.y / 70)) : was()); }
  p.home = [0, 0, W, H]; p.views = [['Arp, glide', [0, 0, 340, H]], ['Mod', [330, 0, 400, H]], ['Oscillators', [722, 0, 352, H]], ['Filter, envelopes', [1064, 0, 526, H]]]; return p;
}
