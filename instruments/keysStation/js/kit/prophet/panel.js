// The front of the Prophet-6, in the places its manual draws them. One unit is 0.296 mm. What the player
// holds with one hand while pressing with the other (Bank + 3) becomes a press and then a press; what is
// held to see its choices becomes a long press. Below the panel: the two wheels, a pedal, and a view of the
// sequence, which the instrument itself does not show.
import { Device } from '../../device.js';
import { alt, circle, line, Panel, rect, text } from '../../panel.js';
import * as data from './data.js';
import { EFFECTS, GLIDES, INIT, knobOf, params, PRIOS, VALUES } from './data.js';

const INK = '#e9e9e6', RED = '#ff3b2e', YELLOW = '#ffc23a', X = (c) => (c - 18) / 1.5, Y = (c) => (c - 14) / 1.5;   // from the manual's drawing to the panel
export const W = 2611, FRONT = 595, H = 850;
const pad3 = (n) => String(n).padStart(3, '0'), now = () => performance.now(), blink = (ms = 260) => now() % (2 * ms) < ms;

// ---------------------------------------------------------------- memory and the logic behind the buttons
const set = (k, min, max, def, show = String) => ({ k, min, max, def, show }), fixed = (show, why = 'MIDI is set up by the app, not here.') => ({ show: () => show, why }), names = (...l) => (v) => l[v];
/** The three pages of Globals, by number button. */
const GLOBALS = [
  [set('transpose', -12, 12, 0), set('tune', -50, 50, 0), fixed('ALL'), fixed('oFF'), fixed('---'), fixed('oFF'), fixed('oFF'), fixed('On'), fixed('---'), fixed('---')],
  [fixed('On', 'The keys always play this copy.'), fixed('nor', 'There is no sequencer jack here.'), fixed('JUP', 'Knobs on a screen always jump to where they are turned.'), set('pedal', 0, 1, 0, names('nor', 'rEV')), set('alt', 0, 16, 0, (v) => (v ? String(v) : 'nor')), set('velCurve', 0, 7, 0), set('atCurve', 0, 7, 0), set('mono', 0, 1, 0, names('StE', 'Mon')), fixed('---', 'Programs are kept by this app.'), set('beatSync', 0, 1, 0, names('oFF', 'On'))],
  Array.from({ length: 10 }, (_, i) => (i === 4 ? set('vintage', 0, 1, 0, names('oFF', 'On')) : fixed('---', i < 4 ? 'This copy does not listen to MPE.' : 'Nothing is kept here.'))),
];
class Six extends Device {
  constructor(rack) { super('prophet', data, data.size, rack); }
  /** Programs 500 to 999 are the first 500 as they came from the factory. */
  slot(i) { return i < 500 ? super.slot(i) : this.data.patches[i - 500] ? this.factory(i - 500) : INIT; }
  factory(i) { const own = this.slots[i]; delete this.slots[i]; const s = super.slot(i); if (own) this.slots[i] = own; return s; }
  empty(i) { return super.empty(i % 500); }
  store(i = this.i, name, cat) { if (i >= 500) { i = this.data.patches.length; while (this.slots[i] && i < 499) i++; } return super.store(i, name, cat); }
  /** Only the instrument being played has a pedal, a Hold button and a running sequence, not its part in a song. */
  live(k, v) { this.rack?.live?.get(this.id)?.send({ k: 'ctl', c: 'sys.' + k, v }); }
  allOff() { super.allOff(); if (this.ui) this.ui.play = false; }
  loaded() { const u = this.ui; if (!u) return; if (!u.off) u.preset = true; u.off = false; u.edit = u.rec = null; u.arm = ''; if (!this.p.seq?.length) u.play = false; }
  wrote(path, v) { const u = this.ui; if (u && path in params) u.live[path] = v; if (u && path === 'arp' && v) u.play = false; }
  catch(k, v) {
    const u = this.ui, n = k + 12 * (this.octave + this.sget('oct', 0)); if (!u) return false; if (u.play && u.shift) { this.live('shift', n - 60); return true; }
    if (u.rec) { const s = u.rec, last = s[s.length - 1]; if (this.held.size && Array.isArray(last) && last.length) { if (last.length < 6 && !last.some(([q]) => q === n)) last.push([n, v]); } else if (s.length < 64) s.push([[n, v]]); else this.say?.('A sequence has 64 steps at most.'); } return false;
  }
}
export const device = (rack) => new Six(rack);
export function prepare(dev) { dev.ui = { fx: 'a', preset: true, live: structuredClone(INIT.p), arm: '', write: false, target: 0, globals: 0, sel: null, edit: null, rec: null, play: false, shift: false, hold: false, held: false, tune: 0, taps: [] }; }

/** What the buttons do. */
function logic(dev) {
  const u = dev.ui, say = (t) => dev.say?.(t), item = () => (u.globals && u.sel !== null ? GLOBALS[u.globals - 1][u.sel] : null), at = () => (u.write ? u.target : dev.i);
  const go = (i) => { if (u.write) u.target = i; else if (!u.preset) say('Switch Preset on to choose programs.'); else dev.load(i); };
  const finish = () => { if (u.rec) { if (u.rec.length) dev.set('seq', u.rec); u.rec = null; } }, run = (on) => { u.play = on; u.shift = false; dev.live('play', on ? 1 : 0); };
  const L = {
    item, at,
    /** Bank and Tens are also minus and plus for whatever is open. */
    step(d) {
      const g = item(); if (u.rec) { if (d < 0) u.rec.pop(); else if (u.rec.length < 64) u.rec.push(dev.held.size ? 't' : []); return; } if (g) { if (g.k) dev.sset(g.k, Math.max(g.min, Math.min(g.max, dev.sget(g.k, g.def) + d))); else say(g.why); return; }
      if (u.edit) { u.edit.until = now() + 6000; const s = params[u.edit.path], top = u.edit.path === 'uniN' && !dev.p.chord?.length ? 5 : s.max; dev.set(u.edit.path, Math.max(s.min, Math.min(top, dev.get(u.edit.path) + d))); return; } u.arm = u.arm === (d < 0 ? 'bank' : 'tens') ? '' : d < 0 ? 'bank' : 'tens';
    },
    next(d) { if (!u.rec && !u.edit && !item()) go((at() + d + 1000) % 1000); else L.step(d); },
    edit(path) { u.edit = u.edit?.path === path ? null : { path, until: now() + 6000 }; },
    digit(n) {
      if (u.held) { u.held = false; if (n === 0) { u.tune = now(); dev.live('calibrate', 1); } else say('The wheels need no calibration here.'); return; } if (u.globals) { u.sel = u.sel === n ? null : n; return; }
      const i = at(), [b, t, o] = [Math.floor(i / 100), Math.floor(i / 10) % 10, i % 10]; if (u.arm) { const j = u.arm === 'bank' ? n * 100 + t * 10 + o : b * 100 + n * 10 + o; u.arm = ''; go(j); return; } const j = b * 100 + t * 10 + n; if (!u.write) { go(j); return; }
      if (b > 4) { say('Banks 5 to 9 are permanent. Choose a bank from 0 to 4 to save in.'); return; } L.uncompare(); u.write = false; say(dev.store(j, dev.name, dev.cat) ? `Saved as program ${pad3(j)}.` : 'This browser would not save it.');
    },
    uncompare() { if (dev.compared) L.compare(); },
    compare() { const i = dev.i; dev.i = u.target; dev.compare(); dev.i = i; },
    write() { if (u.held) { u.held = false; u.off = !u.preset; dev.use(INIT.name, INIT.cat, INIT.p); return; } if (u.globals === 3) { for (const g of GLOBALS.flat()) if (g.k) dev.sset(g.k, g.def); say('Globals are back as they came.'); u.globals = 0; return; } L.uncompare(); u.write = !u.write; u.target = dev.i; },
    globals(page) { if (u.write) { L.compare(); return; } u.globals = page ?? (u.globals === 3 ? 0 : (u.globals + 1) % 3); u.sel = null; },
    preset() { if (u.held) { u.held = false; return; } u.write = false; L.uncompare(); if (u.preset) { u.preset = false; u.off = true; dev.use('Live panel', 'Keys', { ...u.live, chord: [], seq: [] }); } else dev.load(dev.i); },
    unison() {
      const n = [...dev.held.values()].map((k) => k + 12 * dev.sget('oct', 0)).sort((a, b) => a - b), on = dev.p.unison; if (!on && n.length > 1) { dev.set('chord', n.slice(0, 6).map((k) => k - n[0])); dev.set('uniN', 6); } else if (!on && n.length) { dev.set('chord', []); if (dev.p.uniN > 5) dev.set('uniN', 5); } dev.set('unison', !on);
    },
    record() { if (u.play) { u.shift = !u.shift; return; } if (u.rec) finish(); else { u.rec = []; if (dev.p.arp) dev.set('arp', false); } },
    play() { finish(); if (!u.play && !dev.p.seq?.length) { say('This program has no sequence yet. Press Record and play one.'); return; } if (dev.p.arp) dev.set('arp', false); run(!u.play); },
    hold() { u.hold = !u.hold; dev.live('hold', u.hold ? 1 : 0); },
    tap() { const t = now(); if (t - (u.taps[u.taps.length - 1] || 0) > 2100) u.taps = []; u.taps.push(t); if (u.taps.length > 8) u.taps.shift(); if (u.taps.length > 3) dev.set('bpm', 60000 * (u.taps.length - 1) / (t - u.taps[0])); },
    display() {
      if (u.tune) { const k = Math.floor((now() - u.tune) / 180); if (k < 14) return ['-  ', ' - ', '  -'][k % 3]; u.tune = 0; } if (u.rec) return String(u.rec.length).padStart(3); const g = item(); if (g) return (g.k ? g.show(dev.sget(g.k, g.def)) : g.show()).padStart(3);
      if (u.edit) { if (now() > u.edit.until) u.edit = null; else { const v = dev.get(u.edit.path); return { uniN: () => (v > 5 ? 'CHd' : String(v + 1)), glideMode: () => GLIDES[v], prio: () => PRIOS[v].show, bendR: () => String(v) }[u.edit.path]().padStart(3); } }
      let s = pad3(at()); if (u.arm && !blink(180)) s = u.arm === 'bank' ? ' ' + s.slice(1) : s[0] + ' ' + s[2]; return s + (L.met() ? '.' : '');
    },
    /** The dot: a knob just turned stands where the program has it. */
    met() { const l = dev.last; return !!l && u.preset && dev.touched && now() - l.t < 1500 && params[l.path] && !params[l.path].flag && +dev.get(l.path) === +dev.slot(dev.i).p[l.path]; },
    beat() { const s = dev.status || {}; return (s.run ? s.beat : now() / 60000 * dev.p.bpm % 1) < 0.2; },
  };
  return L;
}

// ---------------------------------------------------------------- drawing
const SEG = { 0: 63, 1: 6, 2: 91, 3: 79, 4: 102, 5: 109, 6: 125, 7: 7, 8: 127, 9: 111, '-': 64, A: 119, b: 124, C: 57, c: 88, d: 94, E: 121, F: 113, H: 118, h: 116, i: 4, J: 30, L: 56, l: 48, M: 55, n: 84, O: 63, o: 92, P: 115, r: 80, S: 109, t: 120, U: 62, V: 62 };
const BARS = [[[4, 2], [18, 2]], [[20, 4], [19, 18]], [[19, 22], [18, 36]], [[2, 38], [16, 38]], [[2, 22], [1, 36]], [[3, 4], [2, 18]], [[4, 20], [17, 20]]];
/** A red number as its seven bars; a dot after it lights the last point. */
function digits(s, w, h) { const dot = s.endsWith('.'), c = [...(dot ? s.slice(0, -1) : s)].slice(-3), k = h / 52, x0 = (w - 86 * k) / 2; return c.map((q, i) => BARS.map(([a, b], j) => ((SEG[q] || 0) >> j & 1 ? line([a, b].map(([x, y]) => [x0 + (x + 29 * i) * k, (y + 6) * k]), RED, 4.4 * k) : '')).join('')).join('') + (dot ? circle(w - 6 * k, h - 7 * k, 2.6 * k, RED) : ''); }
const DEFS = '<defs><linearGradient id="prophetCap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3d42"/><stop offset=".5" stop-color="#26272b"/><stop offset="1" stop-color="#121316"/></linearGradient><linearGradient id="prophetGray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcdfe2"/><stop offset="1" stop-color="#9da2a8"/></linearGradient><linearGradient id="prophetRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0402c"/><stop offset="1" stop-color="#b01c10"/></linearGradient><radialGradient id="prophetKnob" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#46474d"/><stop offset=".6" stop-color="#1f2024"/><stop offset="1" stop-color="#0b0b0d"/></radialGradient></defs>';
const edge = (x, y, r) => { let d = ''; for (let i = 0; i <= 96; i++) { const a = i / 96 * 2 * Math.PI, q = r * (1 + 0.03 * Math.cos(24 * a)); d += `${i ? 'L' : 'M'}${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; } return d + 'Z'; };

export function build(dev) {
  const p = new Panel(dev, W, H, '#1d1e21'), L = logic(dev), u = dev.ui, label = (cx, cy, s, size = 11.4, o) => p.draw(text(X(cx), Y(cy) + size * 0.36, s, size, INK, o)); p.draw(DEFS);
  /** A box with its title in the top line; without one, a plain frame. */
  const frame = (x0, x1, y0, y1, titles) => { p.draw(rect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0), 'none', { r: 11, s: INK, sw: 2 })); for (const [t, x] of titles) { const w = t.length * 10.6 + 10; p.draw(rect(X(x) - w / 2, Y(y0) - 8, w, 16, '#1d1e21', { r: 0 }), text(X(x), Y(y0) + 5, t, 14.5, INK, { ls: 0.4 })); } };
  /** marks: n for a scale, 0 for one with a zero on top, minus and plus at its ends; none for the knobs that turn on and on. */
  const knob = (cx, cy, on, name, { marks = 'n', ly = 51, lx = 0, read: how } = {}) => {
    const x = X(cx), y = Y(cy), c = p.knob(x, y, 20, on, { span: 300, look: 'none', read: how }); if (marks) for (let i = 0; i <= 10; i++) { const a = (-150 + 30 * i) * Math.PI / 180; if (marks === '0' && i === 5) p.draw(text(x, y - 21.5, '0', 12, INK)); else p.draw(line([22.5, 29.5].map((r) => [x + r * Math.sin(a), y - r * Math.cos(a)]), INK, 1.5)); } if (marks === '0') p.draw(text(x - 27, y + 27, '−', 13, INK), text(x + 27, y + 27, '+', 13, INK));
    if (name) label(cx + lx, cy + ly, name); c.svg = `<g class="ctl knob" data-c="${c.i}" tabindex="0" role="slider">${circle(x + 1, y + 3, 21, 'rgba(0,0,0,.4)')}<g class="m"><path d="${edge(x, y, 20)}" fill="#101113" stroke="#000"/>${circle(x, y, 17, '#c4c6ca')}${circle(x, y, 15.6, 'url(#prophetKnob)')}${marks ? rect(x - 1.5, y - 15.5, 3, 14, '#fff', { r: 0.5 }) : circle(x, y - 9, 2.6, '#0c0c0e', { s: '#4a4b51' })}</g></g>`; return c;
  };
  const lamp = (cx, cy, fn, color = RED, w = 13, h = 9) => { const x = X(cx), y = Y(cy), c = p.led(x, y, fn, color), r = (q, f, o = '') => rect(x - w / 2 - q, y - h / 2 - q, w + 2 * q, h + 2 * q, f, { r: 1.5 }).replace('/>', o + '/>'); c.svg = `<g data-c="${c.i}">${r(1.4, '#08080a')}${r(0, '#4a1d1a')}<g class="lit" opacity="0">${r(3, color, ' filter="url(#glow)" opacity=".7"')}${r(0, color)}</g></g>`; return c; };
  /** A small rubber button with a red bar that lights. */
  const small = (cx, cy, on, name, o = {}) => { const x = X(cx), y = Y(cy), c = p.button(x, y, 35, 18, on, { ...o, name: o.name || name, label: undefined }); if (name) label(cx, cy + (o.ly ?? 32), name); c.svg = `<g class="ctl btn" data-c="${c.i}" tabindex="0" role="button">${rect(x - 19, y - 10.5, 38, 21, '#08080a', { r: 3 })}${rect(x - 17.5, y - 9, 35, 18, 'url(#prophetCap)', { r: 2.5, s: '#000' })}${rect(x - 9, y - 3, 18, 6, '#3a1a18', { r: 1.5 })}<g class="lit" opacity="0">${rect(x - 12, y - 6, 24, 12, RED, { r: 3 }).replace('/>', ' filter="url(#glow)" opacity=".75"/>')}${rect(x - 9, y - 3, 18, 6, '#ff5a48', { r: 1.5 })}</g></g>`; return c; };
  /** One of the big switches: a window with its light above a square cap. */
  const big = (cx, name, press, { lit = () => 0, cap = 'prophetGray', hold, title, two } = {}) => {
    const x = X(cx), y = Y(683), c = p.button(x, y, 44, 60, null, { press, hold, lit, name: title || name }); if (name) label(cx, 746, name, 14); const eye = (dx, color, cls, on = 0) => `${circle(x + dx, y - 17.5, 4.6, '#33201f')}<g class="${cls}" opacity="${on}">${circle(x + dx, y - 17.5, 8, color).replace('/>', ' filter="url(#glow)" opacity=".8"/>')}${circle(x + dx, y - 17.5, 4.6, color)}</g>`;
    c.svg = `<g class="ctl btn" data-c="${c.i}" tabindex="0" role="button">${rect(x - 23, y - 31, 46, 62, '#060607', { r: 3 })}${rect(x - 21, y - 29, 42, 22, '#17171a', { r: 2 })}${name === 'SELECT' ? '<g class="lit"></g>' : eye(two ? -8.5 : 0, RED, 'lit')}${two ? eye(8.5, YELLOW, 'two') : ''}${rect(x - 21, y - 7, 42, 36, `url(#${cap})`, { r: 2.5, s: '#000' })}${rect(x - 15, y - 1, 30, 24, 'rgba(255,255,255,.10)', { r: 2 })}</g>`; if (two) { c.value = () => (lit() ? 1 : 0) + (two() ? 2 : 0); c.show = (el, v) => { el.querySelector('.lit').setAttribute('opacity', v & 1); el.querySelector('.two').setAttribute('opacity', v >> 1); el.setAttribute('aria-label', name); }; } return c;
  };
  const show = (x0, y0, x1, y1, fn) => { const [x, y, w, h] = [X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)]; p.draw(rect(x, y, w, h, '#160504', { r: 2, s: '#000', sw: 1.5 })); return p.screen(x, y, w, h, () => digits(fn(), w, h)); };
  /** A switch that goes through off, one light, the other, both. */
  const pair = (cx, cy, a, b, name, names = ['LP', 'HP']) => { small(cx, cy, null, 'FILTER', { name, press: () => { const n = ((dev.get(a) ? 1 : 0) + (dev.get(b) ? 2 : 0) + 1) % 4; dev.set(a, !!(n & 1)); dev.set(b, !!(n & 2)); }, lit: () => dev.get(a) || dev.get(b) }); for (const [i, k] of [a, b].entries()) { lamp(cx + (i ? 20 : -19), cy - 45, () => dev.get(k)); label(cx + (i ? 20 : -19), cy - 26, names[i], 11.5); } };
  const track = (cx, cy, path) => { small(cx, cy, path, 'KEYBOARD', { lit: () => dev.get(path) > 0 }); for (const i of [0, 1]) { lamp(cx + (i ? 19 : -20), cy - 45, () => dev.get(path) === i + 1); label(cx + (i ? 19 : -20), cy - 27, i ? 'Full' : 'Half', 11); } };
  const arrow = (pts) => { const [a, b] = pts.slice(-2).map(([x, y]) => [X(x), Y(y)]), d = Math.sign(b[0] - a[0]); p.draw(line(pts.map(([x, y]) => [X(x), Y(y)]), INK, 1.6), `<path d="M${b[0]} ${b[1]}l${-9 * d} -4v8z" fill="${INK}"/>`); };
  const list = (names, cx, tx, cy, dy, fn, at) => names.forEach((t, i) => { lamp(cx, cy + dy * i, () => fn() === i); label(tx, cy + dy * i, t, 11.5, { at }); }), wave = (cx, cy, pts) => p.draw(line(pts.map(([x, y]) => [X(cx) + x * 6, Y(cy) + y * 6]), INK, 1.6));
  const TRI = [[-1.5, 1], [-0.9, -1], [-0.3, 1], [0.3, -1], [0.9, 1], [1.5, -1]], SAW = [[-1.5, 1], [-0.5, -1], [-0.5, 1], [0.5, -1], [0.5, 1], [1.5, -1]], PULSE = [[-1.5, 1], [-1.5, -1], [-0.7, -1], [-0.7, 1], [-0.1, 1], [-0.1, -1], [0.7, -1], [0.7, 1], [1.4, 1]], [r1, r2, r3] = [169, 336, 502];

  for (const [t, x] of [['Phones', 666], ['Left', 756], ['Right', 846], ['LP Filter', 1782], ['Volume', 1872], ['Sustain', 1962], ['Sequencer', 2052], ['MIDI Thru', 2155], ['MIDI Out', 2258], ['MIDI In', 2360], ['USB', 2457], ['AC In', 3645], ['On/Off', 3805]]) label(x, 42, t, 10.5);
  // first row
  knob(118, r1, { spec: { name: 'Master volume', min: 0, max: 10, def: 7 }, name: 'Master volume', get: () => dev.sget('volume', 7), set: (v) => dev.sset('volume', v) }, 'MASTER VOL');
  frame(215, 1004, 98, 240, [['POLY MOD', 608]]); knob(285, r1, 'pmEnv', 'FILTER ENV', { marks: '0' }); knob(439, r1, 'pmOsc', 'OSC 2', { marks: '0' }); small(580, r1, 'pmFreq', 'FREQ 1'); small(702, r1, 'pmShape', 'SHAPE 1'); small(824, r1, 'pmPw', 'PW 1'); pair(946, r1, 'pmLp', 'pmHp', 'Poly Mod to filters');
  frame(1030, 2538, 98, 240, [['CLOCK', 1382], ['ARPEGGIATOR', 2020], ['SEQUENCER', 2421]]); small(1087, r1, null, 'TAP TEMPO', { press: L.tap, lit: L.beat }); knob(1215, r1, 'bpm', 'BPM', { marks: '' }); show(1286, 143, 1402, 194, () => String(Math.round(dev.p.bpm)).padStart(3)); knob(1479, r1, 'value', 'VALUE', { marks: '' });
  list(VALUES.slice(0, 5).map((v) => v[0]), 1595, 1574, 118, 25.7, () => dev.p.value, 'end'); list(VALUES.slice(5).map((v) => v[0]), 1633, 1651, 118, 25.7, () => dev.p.value - 5, 'start'); p.draw(line([[X(1735), Y(111)], [X(1735), Y(226)]], INK, 2), line([[X(2307), Y(111)], [X(2307), Y(226)]], INK, 2));
  small(1806, r1, null, 'ON/OFF', { name: 'Arpeggiator', press: () => { L.uncompare(); u.play = false; u.rec = null; dev.set('arp', !dev.p.arp); }, lit: () => dev.p.arp }); knob(1922, r1, 'arpOct', 'OCTAVES', { marks: '' }); list(['1', '2', '3'], 1999, 2018, 144, 25.5, () => dev.p.arpOct, 'start'); knob(2101, r1, 'arpMode', 'MODE', { marks: '' }); list(['Up', 'Down', 'Up/Down', 'Random', 'Assign'], 2178, 2203, 118, 25.7, () => dev.p.arpMode, 'start');
  small(2364, r1, null, 'RECORD', { press: L.record, lit: () => (u.shift ? blink() : !!u.rec) }); small(2480, r1, null, 'PLAY', { press: L.play, lit: () => u.play });
  frame(2563, 3309, 98, 240, [['AFTERTOUCH', 2935]]); knob(2634, r1, 'atAmt', 'AMOUNT', { marks: '0' }); small(2762, r1, 'at1', 'FREQ 1'); small(2884, r1, 'at2', 'FREQ 2'); small(3006, r1, 'atLfo', 'LFO AMT'); small(3128, r1, 'atAmp', 'AMP'); pair(3250, r1, 'atLp', 'atHp', 'Aftertouch to filters');
  frame(3333, 3905, 98, 240, [['MISC PARAMETERS', 3619]]); knob(3404, r1, 'pan', 'PAN SPREAD'); small(3551, r1, null, 'KEY MODE', { press: () => L.edit('prio'), lit: () => u.edit?.path === 'prio' }); small(3693, r1, null, 'P WHL RANGE', { press: () => L.edit('bendR'), lit: () => u.edit?.path === 'bendR' }); knob(3834, r1, 'vol', 'PRGM VOL');
  // second row
  frame(48, 189, 265, 407, [['DISTORT', 118]]); knob(118, r2, 'dist', 'AMOUNT'); frame(215, 1229, 265, 407, [['EFFECTS', 721]]); small(272, r2, 'fxOn', 'ON/OFF'); small(388, r2, null, 'EFFECT', { name: 'Effect A or B', press: () => { u.fx = u.fx === 'a' ? 'b' : 'a'; }, lit: () => 0 }); for (const [i, k] of ['a', 'b'].entries()) { lamp(369 + 38 * i, 291, () => u.fx === k); label(369 + 38 * i, 309, k.toUpperCase(), 11.5); label(556, 304 + 64 * i, k.toUpperCase(), 12); show(578, 278 + 65 * i, 692, 329 + 65 * i, () => EFFECTS[dev.p[k + 'Type']].show); show(995, 278 + 65 * i, 1109, 329 + 65 * i, () => (dev.p[u.fx + 'Type'] ? knobOf(dev.p, u.fx, i + 1).show : '---').padStart(3)); }
  const fx = (k, what) => alt(dev, () => u.fx + k, () => `Effect ${u.fx.toUpperCase()}: ${EFFECTS[dev.p[u.fx + 'Type']].name}, ${what()}`), part = (k) => () => EFFECTS[dev.p[u.fx + 'Type']].knobs[k - 1] || 'nothing'; knob(503, r2, alt(dev, () => u.fx + 'Type'), 'TYPE', { marks: '' }); p.draw(line([[X(706), Y(279)], [X(706), Y(394)]], INK, 1.5)); knob(767, r2, fx('Mix', () => 'mix'), 'MIX', { marks: '' }); label(856, 304, 'CLOCK', 13); small(856, r2, null, 'SYNC', { name: 'Effect clock sync', press: () => dev.set(u.fx + 'Sync', !dev.get(u.fx + 'Sync')), lit: () => dev.get(u.fx + 'Sync') });
  for (const k of [1, 2]) knob(k === 1 ? 946 : 1158, r2, fx(k, part(k)), '', { marks: '', read: () => knobOf(dev.p, u.fx, k).show.trim() }); label(946, 387, '1'); label(1158, 285, '2'); arrow([[946, 302], [946, 291], [978, 299]]); arrow([[1158, 366], [1158, 381], [1126, 373]]);
  for (const [n, y, box] of [[1, r2, [1254, 1916]], [2, r3, [1254, 2083]]]) { const o = 'o' + n, top = y - 71; frame(...box, top, top + 142, [[`OSCILLATOR ${n}`, n === 1 ? 1583 : 1667]]); knob(1325, y, o, 'FREQUENCY'); knob(1633, y, o + 'Shape', 'SHAPE'); wave(1633, y - 46, SAW); wave(1585, y + 38, TRI); wave(1681, y + 38, PULSE); knob(1787, y, o + 'Pw', 'PULSE WIDTH'); }
  small(1479, r2, 'sync', 'SYNC'); knob(1479, r3, 'o2Fine', 'FINE', { marks: '0' }); small(1902, r3, 'o2Low', 'LOW FREQ'); small(2024, r3, 'o2Key', 'KEYBOARD'); frame(1941, 2083, 265, 407, [['SLOP', 2011]]); knob(2012, r2, 'slop', 'AMOUNT');
  frame(2108, 2403, 265, 574, [['MIXER', 2255]]); knob(2178, r2, 'mix1', 'OSC 1'); knob(2332, r2, 'mix2', 'OSC 2'); knob(2178, r3, 'sub', 'SUB OCTAVE'); knob(2332, r3, 'noise', 'NOISE'); p.draw(line([[X(2178), Y(407)], [X(2178), Y(440)]], INK, 1.5), `<path d="M${X(2178)} ${Y(446)}l-4 -9h8z" fill="${INK}"/>`);
  for (const [k, y, t] of [['hp', r2, 'HIGH-PASS FILTER'], ['lp', r3, 'LOW-PASS FILTER']]) { frame(2428, 3109, y - 71, y + 71, [[t, 2768]]); knob(2498, y, k + 'Cut', 'CUTOFF'); knob(2652, y, k + 'Res', 'RESONANCE'); knob(2807, y, k + 'Env', 'ENV AMOUNT', { marks: '0' }); small(2935, y, k + 'Vel', 'VELOCITY'); arrow([[2935, y + 47], [2935, y + 52], [2872, y + 52]]); track(3051, y, k + 'Key'); }
  frame(3135, 3905, 265, 407, [['FILTER ENVELOPE', 3519]]); [['fA', 'ATTACK', 3288], ['fD', 'DECAY', 3442], ['fS', 'SUSTAIN', 3596], ['fR', 'RELEASE', 3750]].forEach(([k, t, x]) => knob(x, r2, k, t)); frame(3135, 3905, 432, 574, [['AMPLIFIER ENVELOPE', 3519]]); knob(3205, r3, 'vAmt', 'ENV AMOUNT'); small(3289, r3, 'vVel', 'VELOCITY'); arrow([[3289, 547], [3289, 554], [3270, 554]]); [['vA', 'ATTACK', 3372], ['vD', 'DECAY', 3526], ['vS', 'SUSTAIN', 3680], ['vR', 'RELEASE', 3834]].forEach(([k, t, x]) => knob(x, r3, k, t));
  // the low-frequency oscillator
  frame(48, 1229, 432, 574, [['LOW FREQUENCY OSCILLATOR', 638]]); knob(118, r3, 'lfoRate', 'FREQUENCY', { read: (v) => (dev.p.lfoSync ? `one cycle in ${+data.lfoBeats(v).toFixed(2)} beats` : dev.p.lfoShape === 4 && v > 253 ? 'noise' : `${data.lfoHz(v).toFixed(2)} Hz`) }); small(214, r3, 'lfoSync', 'LFO SYNC'); arrow([[214, 548], [214, 554], [176, 554]]); knob(310, r3, 'lfoShape', 'SHAPE', { marks: '' }); list(['Triangle', 'Sawtooth', 'Rev Saw', 'Square', 'Random'], 388, 407, 452, 25.6, () => dev.p.lfoShape, 'start'); knob(561, r3, 'lfoAmt', 'INITIAL AMT'); small(683, r3, 'lfo1', 'FREQ 1'); small(805, r3, 'lfo2', 'FREQ 2'); small(927, r3, 'lfoPw', 'PW 1+2'); small(1049, r3, 'lfoAmp', 'AMP'); pair(1171, r3, 'lfoLp', 'lfoHp', 'LFO to filters');
  // the bottom row
  const oct = () => dev.sget('oct', 0); for (let i = -2; i <= 2; i++) { lamp(233 + 38.5 * i, 657, () => oct() === i, i ? RED : '#ff6a3a'); label(233 + 38.5 * i, 637, i > 0 ? `+${i}` : String(i), 11.5); } for (const [d, x, t] of [[-1, 157, 'DOWN'], [1, 311, 'UP']]) small(x, 689, null, t, { name: `Transpose ${t.toLowerCase()}`, lit: () => 0, press: () => { for (const k of [...dev.held.keys()]) dev.off(k); dev.sset('oct', Math.max(-2, Math.min(2, oct() + d))); } }); label(233, 749, 'TRANSPOSE', 14);
  const dark = 'prophetCap'; big(644, 'HOLD', L.hold, { cap: dark, lit: () => u.hold }); knob(875, 683, 'glideRate', 'GLIDE RATE'); big(1029, 'GLIDE', () => dev.set('glide', !dev.p.glide), { cap: dark, lit: () => dev.p.glide, hold: () => L.edit('glideMode'), title: 'Glide. Long press: mode' }); big(1260, 'UNISON', L.unison, { cap: dark, lit: () => dev.p.unison, hold: () => L.edit('uniN'), title: 'Unison. Long press: number of voices. With a chord held: remembers it' });
  label(1484, 593, 'Decrement', 11); label(1484, 617, 'BANK', 14); big(1484, 'SELECT', () => L.step(-1), { hold: () => L.next(-1), title: 'Bank, then a number. Long press: program before' }); show(1550, 634, 1741, 731, L.display); label(1575, 746, 'BANK', 14); label(1680, 746, 'PROGRAM', 14); label(1805, 593, 'Increment', 11); label(1805, 617, 'TENS', 14); big(1805, 'SELECT', () => L.step(1), { hold: () => L.next(1), title: 'Tens, then a number. Long press: next program' });
  const upper = ['Transpose', 'Master Tune', 'MIDI Channel', 'MIDI Clock', 'Clock Port', 'Param Xmit', 'Param Rcv', 'MIDI Control', 'MIDI SysEx', 'MIDI Out'], lower = ['Local Ctrl', 'Seq Jack', 'Pot Mode', 'Sustain +/-', 'Alt Tuning', 'Vel Response', 'AT Response', 'Stereo/Mono', 'Pgm Dump', '']; for (let n = 0; n < 10; n++) { const x = 1940 + 115.6 * n; label(x, 593, upper[n], 10.5); label(x, 619, lower[n], 10.5); big(x, String(n), () => L.digit(n), { lit: () => (u.globals ? u.sel === n : L.at() % 10 === n), title: `Program ${n}; in Globals: ${upper[n]} or ${lower[n] || 'Arp Beat Sync, which has no label'}` }); }
  p.draw(line([[X(1905), Y(605)], [X(3016), Y(605)]], INK, 1.2)); lamp(1888, 592, () => (u.globals & 1) > 0); lamp(1888, 618, () => u.globals > 1, YELLOW);
  big(3211, 'WRITE', L.write, { cap: 'prophetRed', lit: () => u.write && blink(), title: 'Write' }); big(3442, 'GLOBALS', () => L.globals(), { cap: dark, hold: () => L.globals(3), lit: () => u.globals & 1 || dev.compared, two: () => u.globals > 1 || dev.compared, title: 'Globals. Long press: third page. While Write blinks: compare' }); big(3673, 'PRESET', L.preset, { hold: () => { u.held = true; dev.say?.('Now press Write for the basic preset, or 0 to tune.'); }, lit: () => (u.held ? blink(120) : u.preset), title: 'Preset. Off: the sound is what the knobs show' });
  p.draw(rect(X(3179), Y(782), 454, 71, '#e6e5dd', { r: 5 }), text(X(3520), Y(855), 'sequential prophet-6', 40, '#141414', { w: 600, max: 418 }));

  // under the panel: the block with the wheels, and what helps on a screen
  p.draw(rect(0, FRONT, W, 5, '#000', { r: 0 }), rect(0, FRONT + 5, W, H - FRONT - 5, '#111214', { r: 0 }));
  const wheel = (x, name, get, touch) => { p.draw(rect(x - 27, 622, 54, 178, '#050506', { r: 6 }), text(x, 828, name, 13, INK)); p.pad(x - 22, 627, 44, 168, () => { const v = get(); let s = ''; for (let i = -13; i <= 13; i++) { const a = (i * 0.12 - 0.9 * v) % 3.24, y = 84 + 82 * Math.sin(a); if (Math.abs(a) < 1.5) s += rect(3, y, 38, 5.5 * Math.cos(a), i ? '#2d2e33' : '#e8e8e4', { r: 1 }); } return s; }, touch); };
  const pull = (y) => Math.max(0, Math.min(1, (156 - y) / 144)); wheel(105, 'PITCH', () => dev.wheels.bend || 0, (id, x, y, kind) => { if (kind === 'down' || kind === 'move') dev.ctl('bend', Math.max(-1, Math.min(1, pull(y) * 2 - 1))); else if (kind === 'up') dev.ctl('bend', 0); }); wheel(195, 'MOD', () => 2 * (dev.wheels.mod || 0) - 1, (id, x, y, kind) => { if (kind === 'down' || kind === 'move') dev.ctl('mod', pull(y)); });
  p.button(330, 705, 86, 120, null, { look: 'dark', color: '#3f6cff', face: 'PEDAL', fs: 15, r: 10, name: 'Sustain pedal', press: () => dev.ctl('sustain', dev.wheels.sustain ? 0 : 1), lit: () => (dev.wheels.sustain ? 0.8 : 0) }); p.draw(text(330, 828, 'SUSTAIN', 13, INK));
  const S = [430, 655, W - 460, 150]; p.draw(text(S[0], 640, 'Sequence of this program (a view for the screen, not on the instrument)', 14, '#a9adb8', { at: 'start', w: 500 }), text(S[0] + S[2], 640, 'Record: play step by step, + rests or ties, − steps back. Then Play.', 14, '#a9adb8', { at: 'end', w: 500 }), rect(...S, '#0a0a0c', { r: 6, s: '#2c2d33', sw: 1.5 }));
  p.screen(...S, () => {
    const seq = u.rec || dev.p.seq || [], [, , w, h] = S, c = w / 64, all = seq.flatMap((s) => (s === 't' ? [] : s.map(([n]) => n))), lo = Math.min(48, ...all) - 2, hi = Math.max(72, ...all) + 2, y = (n) => h - (n - lo + 1) * h / (hi - lo + 1), now = u.rec ? seq.length : u.play ? dev.status?.step || 0 : 0; let s = '', last = [];
    for (let i = 0; i < 64; i++) { if (i % 4 === 0) s += rect(i * c, 0, 1.5, h, i % 16 ? '#1e1f25' : '#3a3c46', { r: 0 }); const q = seq[i], tie = q === 't'; if (!tie) last = q || []; for (const [n] of last) s += rect(i * c + (tie ? -4 : 3), y(n), c - (tie ? 0 : 7), h / (hi - lo + 1), i === now - 1 ? '#ffd9c8' : RED, { r: 2 }); if (Array.isArray(q) && !q.length) s += circle(i * c + c / 2, h - 7, 2.5, '#6b6e7a'); } return s + (now ? rect((now - 1) * c, 0, c, h, 'rgba(255,255,255,.10)', { r: 0 }) : '');
  });
  p.home = [0, 0, W, H]; p.views = [['Whole', [0, 0, W, H]], ['Modulation and effects', [0, 40, 840, 345]], ['Oscillators and mixer', [800, 40, 800, 345]], ['Filters and envelopes', [1580, 40, 1031, 345]], ['Programs', [820, 380, 1791, 215]], ['Wheels and sequence', [0, FRONT, W, H - FRONT]]]; return p;
}
