// The Continuum seen from above: the long striped surface to play on, and over it the sound, the six
// macro controls and pages with everything the sound is made of.
import { circle, line, Panel, rect, text } from '../../panel.js';
import { norm, read } from '../../spec.js';
import { CATS, COLS, FORMS, legal, MODS, noteName, PINS, pitchName, PLAYING, ROWS, SCALES, snap, SURF } from './data.js';

const W = 1500, H = 640, SEMI = 15.6, PAD = [20.7, 372, (SURF.hi - SURF.lo) * SEMI, 256], TOP = 132, PAGE = 166;
const INK = '#dcdce0', DIM = '#85858e', FAINT = '#33343a', RED = '#ff4d43', CARD = '#141518', SHARP = [1, 3, 6, 8, 10];
const PAGES = ['SOUNDS', 'MATRIX', 'SOURCES', 'FILTERS', 'BANKS', 'SPACE', 'TUNING', 'TOUCH'];
const T = (x, y, s, size = 9, color = INK, o = {}) => text(x, y, s, size, color, { w: 500, ...o }), L = (x, y, s, size, color, o) => T(x, y, s, size, color, { at: 'start', ...o });
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), f1 = (x) => Math.round(x * 10) / 10, at = (x) => (x - SURF.lo) * SEMI;

/** The hands on the surface. A finger is a slot number, since the engine wants small ones and pointers have large ones. */
export function prepare(dev) {
  const ui = dev.ui = { page: 'SOUNDS', force: 0.6, shift: false, alt: false, fingers: new Map(), trails: new Map(), hover: null, seen: null, cell: ['dir', 'out'], form: 'A', was: 0 };
  dev.fresh = (p) => { if (dev.p && dev.sget('hold', false)) for (const k of PLAYING) p[k] = dev.p[k]; return p; };
  /** How hard a mouse presses: it lands softly, swells while held, and Shift leans on it. */
  const lean = (f) => { const F = ui.force, k = ui.shift ? F + (1 - F) * 0.75 : ui.alt ? F * 0.4 : F; return k * (1 - 0.3 * Math.exp(-(performance.now() - f.t0) / 220)); };
  const real = (e) => (e?.pointerType === 'pen' || (e?.pointerType === 'touch' && e.pressure !== 0.5)) && e.pressure > 0 && e.pressure < 1;
  const tell = (f) => dev.touch(f.n, f.x, f.y, clamp(f.z, 0.01, 1));
  /** Pointers over the surface. x, y: 0..1 from the left and from the front. */
  ui.play = (id, x, y, kind, e) => {
    x = clamp(SURF.lo + x * (SURF.hi - SURF.lo), SURF.lo, SURF.hi); y = clamp(y, 0, 1); if (e) { ui.shift = !!e.shiftKey; ui.alt = !!e.altKey; } if (kind === 'hover') { ui.hover = { x, y }; return; } ui.hover = null;
    let f = ui.fingers.get(id); if (kind === 'up') { if (f) { ui.fingers.delete(id); dev.touch(f.n, f.x, f.y, 0); } return; }
    if (!f) { if (kind !== 'down') return; let n = 1; while ([...ui.fingers.values()].some((o) => o.n === n)) n++; f = { n, t0: performance.now(), wide: e?.width || 1, z: 0 }; ui.fingers.set(id, f); f.z = lean(f); }
    f.x = x; f.y = y; f.felt = real(e); if (f.felt) f.z = e.pressure; else if (e?.pointerType === 'touch') f.size = clamp((e.width || 1) / f.wide, 0.6, 1.6); tell(f);   // a flattened fingertip is a harder press
  };
  /** Called for every picture: pressure moves on while the pointer rests. */
  ui.tick = () => {
    const now = performance.now(), dt = Math.min(100, now - ui.was); ui.was = now; for (const f of ui.fingers.values()) if (!f.felt) { const z = f.z + (clamp(lean(f) * (f.size || 1), 0, 1) - f.z) * (1 - Math.exp(-dt / 60)); if (Math.abs(z - f.z) > 0.0005) { f.z = z; tell(f); } }
    ui.now = ui.look(); for (const t of ui.now) { let q = ui.trails.get(t.id); if (!q || t.id !== q.id || now - q.end > 150) ui.trails.set(t.id, q = { id: t.id, pts: [] }); q.end = now; const l = q.pts[q.pts.length - 1]; if (!l || Math.hypot((t.x - l.x) * SEMI, (t.y - l.y) * PAD[3]) > 2) q.pts.push({ x: t.x, y: t.y, z: t.z, t: now }); ui.seen = t; }
    for (const [k, q] of ui.trails) { while (q.pts.length && now - q.pts[0].t > 700) q.pts.shift(); if (!q.pts.length && now - q.end > 150) ui.trails.delete(k); }
  };
  /** Every touch to be seen: the engine's, with the fingers of this panel put where they are this instant. */
  ui.look = () => { const mine = new Map([...ui.fingers.values()].map((f) => ['t' + f.n, f])), all = []; for (const t of dev.status.touches || []) { const f = mine.get(t.id); mine.delete(t.id); all.push(f ? { ...t, x: f.x, y: f.y, down: true } : t); } for (const [id, f] of mine) all.push({ id, x: f.x, pitch: ui.sound(f.x), y: f.y, z: f.z, down: true }); return all; };
  /** The pitch a place on the surface gives, with rounding (r = 1) or without. */
  ui.sound = (x, r = dev.p.round) => { const p = dev.p, m = x + 12 * (p.octave + (dev.status.shift || 0) + (p.split && x < p.splitAt ? p.splitOct : 0)) + p.transpose; return m + (snap(m, p.table, p.center) - m) * r + p.fine / 100; };
}

/** Panel with pages: what is drawn and added inside page() shows only while ui.page is that one. */
class Board extends Panel {
  page(name, make) {
    const art = this.art, n = this.items.length, back = this.add({ kind: 'art', x: 0, y: 0, show() {}, value: () => 0 }); this.art = ''; make(); back.svg = `<g data-c="${back.i}" pointer-events="none">${this.art}</g>`; this.art = art; for (const c of this.items.slice(n)) c.page = name;
  }
  /** A value in words under its knob. */
  word(x, y, on, size = 8.4) { const b = this.bind(on), c = this.add({ kind: 'word', x, y }); c.svg = `<g data-c="${c.i}" pointer-events="none"><g class="m"></g></g>`; c.value = () => read(b.spec, b.get()); c.show = (el, v) => { (c.g ||= el.querySelector('.m')).innerHTML = T(x, y, v, size, DIM); }; return c; }
  refresh() {
    this.dev.ui.tick(); if (!this.els) return; for (const c of this.items) { if (!c.page) continue; const on = c.page === this.dev.ui.page; if (on !== c.on) { c.on = on; this.els[c.i].style.display = on ? '' : 'none'; } }
    const all = this.items; this.items = all.filter((c) => !c.page || c.on); super.refresh(); this.items = all;
  }
  mount(host, tip) { for (const c of this.items) c.on = undefined; super.mount(host, tip); }
  listen() {
    const ui = this.dev.ui, over = (e) => this.items[+e.target.closest?.('[data-c]')?.dataset.c]?.kind === 'pad';
    // over the surface the wheel is weight on the finger, elsewhere it turns knobs and zooms as usual
    this.el.addEventListener('wheel', (e) => { if (e.ctrlKey || !over(e)) return; e.preventDefault(); e.stopImmediatePropagation(); ui.force = clamp(ui.force - (e.deltaY || e.deltaX) * (e.deltaMode ? 0.03 : 0.0012), 0.05, 1); }, { passive: false });
    this.el.addEventListener('pointermove', (e) => { if (!over(e)) ui.hover = null; }); this.el.addEventListener('pointerleave', () => { ui.hover = null; });
    if (!ui.keys) { ui.keys = true; for (const k of ['keydown', 'keyup']) addEventListener(k, (e) => { ui.shift = e.shiftKey; ui.alt = e.altKey; }); addEventListener('blur', () => { ui.shift = ui.alt = false; }); }
    super.listen();
  }
}

export function build(dev) {
  const p = new Board(dev, W, H, '#0b0b0d'), ui = dev.ui, D = () => dev.p; p.home = [0, 0, W, H]; p.views = [['Controls', [0, 0, W, 350]], ['Left', [0, 340, 620, 300]], ['Middle', [440, 340, 620, 300]], ['Right', [880, 340, 620, 300]]];
  const btn = (x, y, w, h, o) => p.button(x, y, w, h, null, { r: 3, color: RED, size: 8, ink: DIM, ...o }), knob = (x, y, path, label, r = 14, o = {}) => { p.knob(x, y, r, path, { label, ly: -r - 7, size: 8.4, ink: INK, mark: '#fff', ...o }); p.word(x, y + r + 12, path); };
  /** A titled row of knobs. list: [path, label] or a flag's [path, label, true]. */
  const row = (x, y, title, list, step = 58) => { p.draw(line([[x, y], [x + list.length * step - 12, y]], FAINT, 1), L(x, y + 12, title, 8.4, RED, { w: 700, ls: 0.8 })); list.forEach(([path, label, flag], i) => { const X = x + step * (i + 0.5) - 6, Y = y + 48; if (flag) { p.draw(T(X, Y - 21, label, 8.4)); p.button(X, Y, 26, 13, path, { color: RED, r: 6.5, name: label }); p.word(X, Y + 26, path); } else knob(X, Y, path, label); }); return x + list.length * step + 14; };

  // ---------------------------------------------------------------- the sound and the pitch that sounds
  p.draw(rect(20, 18, 372, 96, CARD, { r: 5, s: FAINT }), rect(404, 18, 150, 96, CARD, { r: 5, s: FAINT }));
  p.screen(20, 18, 372, 96, () => L(18, 50, dev.name, 27, INK, { w: 600 }) + L(18, 78, [String(dev.i + 1).padStart(3, '0'), dev.cat, dev.touched && 'edited'].filter(Boolean).join(' · '), 11, DIM), { touch: (x, y, k) => { if (k === 'down') ui.page = 'SOUNDS'; } });
  const seek = (d) => { let i = dev.i; do i = (i + d + dev.size) % dev.size; while (dev.empty(i) && i !== dev.i); dev.load(i); }; btn(338, 94, 24, 18, { face: '‹', fs: 14, name: 'Previous sound', press: () => seek(-1) }); btn(368, 94, 24, 18, { face: '›', fs: 14, name: 'Next sound', press: () => seek(1) });
  p.screen(404, 18, 150, 96, () => {
    const t = ui.now?.length ? ui.now.find((o) => o.id === ui.seen?.id) || ui.now[ui.now.length - 1] : null, bar = (y, l, v) => T(16, y + 3, l, 8.4, DIM) + rect(26, y - 1, 108, 2.4, FAINT, { r: 1 }) + rect(26, y - 1, 108 * clamp(v, 0, 1), 2.4, RED, { r: 1 }), m = t ? t.pitch : ui.hover ? ui.sound(ui.hover.x) : null;
    if (m === null) return L(14, 40, '–', 26, FAINT) + bar(70, 'Y', 0) + bar(84, 'Z', 0); const [n, c] = pitchName(m).split(' '); return L(12, 44, n, 30, t ? INK : DIM, { w: 600 }) + T(138, 32, `${c} cents`, 11, t ? INK : DIM, { at: 'end' }) + T(138, 47, `${(440 * 2 ** ((m - 69) / 12)).toFixed(1)} Hz`, 9, DIM, { at: 'end' }) + bar(70, 'Y', t ? t.y : ui.hover.y) + bar(84, 'Z', t ? t.z : 0);
  });
  // the macro controls: four barrels and two generals, called what they do in this sound
  ['i', 'ii', 'iii', 'iv', 'g1', 'g2'].forEach((k, i) => { const x = 606 + 82 * i, path = 'mac.' + k; p.knob(x, 62, 22, path, { label: ['i', 'ii', 'iii', 'iv', 'gen 1', 'gen 2'][i], ly: -33, size: 10, ink: DIM, ticks: 11, name: ['Barrel i', 'Barrel ii', 'Barrel iii', 'Barrel iv', 'Gen 1', 'Gen 2'][i] }); p.screen(x - 41, 92, 82, 22, () => (D().names?.[i] ? T(41, 13, D().names[i], 11) : T(41, 13, 'not used', 9, '#4a4b52'))); });
  p.draw(line([[1062, 24], [1062, 112]], FAINT, 1), line([[1290, 24], [1290, 112]], FAINT, 1));
  p.knob(1104, 62, 22, 'round', { label: 'Rounding', ly: -33, size: 10, ink: INK, ticks: 11 }); p.word(1104, 105, 'round', 11);
  const cycle = (x, y, w, path, label) => { p.draw(L(x, y - 13, label, 8.4, DIM)); p.screen(x, y - 9, w, 18, () => rect(0.5, 0.5, w - 1, 17, CARD, { r: 3, s: FAINT }) + L(7, 12.5, read(dev.spec(path), dev.get(path)), 9.4), { touch: (a, b, k) => { if (k !== 'down') return; const n = dev.spec(path).list.length; dev.set(path, (Math.round(dev.get(path)) + (ui.shift ? n - 1 : 1)) % n); } }); };
  cycle(1146, 46, 130, 'roundMode', 'Rounds'); cycle(1146, 84, 130, 'table', 'Tuning');
  p.draw(L(1306, 33, 'Octave', 8.4, DIM), L(1306, 71, 'Pedals', 8.4, DIM)); btn(1319, 46, 26, 18, { face: '−', fs: 12, name: 'Octave down', press: () => dev.set('octave', D().octave - 1) }); btn(1389, 46, 26, 18, { face: '+', fs: 12, name: 'Octave up', press: () => dev.set('octave', D().octave + 1) }); p.screen(1334, 37, 42, 18, () => T(21, 13, (D().octave > 0 ? '+' : '') + D().octave, 11));
  ['sustain', 'expr'].forEach((c, i) => { const x = 1346 + 88 * i, full = () => (dev.wheels[c] ?? 0) > 0.5; btn(x, 84, 82, 18, { name: `Pedal ${i + 1}`, lit: () => full() && 0.8, press: () => dev.ctl(c, full() ? 0 : 1) }); const t = p.screen(x - 41, 75, 82, 18, () => T(41, 12.5, read(dev.spec('ped' + (i + 1)), D()['ped' + (i + 1)]), 9)); t.svg = t.svg.replace('<g class="ctl screen"', '<g pointer-events="none"'); });

  // ---------------------------------------------------------------- pages
  PAGES.forEach((n, i) => { const x = 20 + 92 * i, c = p.screen(x, TOP, 88, 22, () => { const on = ui.page === n; return T(44, 14, n, 9.4, on ? '#fff' : DIM, { w: 700, ls: 0.8 }) + rect(0, 20, 88, on ? 2 : 1, on ? RED : FAINT, { r: 0 }); }, { touch: (a, b, k) => { if (k === 'down') ui.page = n; } }); c.name = n; });
  p.draw(T(1480, TOP + 14, 'Press and glide.  Up is brighter.  Scroll or Shift presses harder, Alt lighter.', 9.4, DIM, { at: 'end' }));

  p.page('SOUNDS', () => {
    const wide = 1460 / CATS.length, cells = () => { const col = CATS.map(() => []); for (let i = 0; i < dev.size; i++) if (!dev.empty(i)) { const s = dev.slot(i), k = CATS.indexOf(s.cat); col[k < 0 ? CATS.length - 1 : k].push([i, s.name]); } return col; };
    p.draw(CATS.map((c, k) => L(28 + k * wide, PAGE + 14, c.toUpperCase(), 8.4, RED, { w: 700, ls: 0.8 })).join('')); let list = cells(), when = 0;
    p.screen(20, PAGE + 22, 1460, 154, () => { if (performance.now() - when > 400) { when = performance.now(); list = cells(); } return list.map((q, k) => q.slice(0, 7).map(([i, n], j) => (i === dev.i ? rect(k * wide, j * 22, wide - 8, 20, '#2b1214', { r: 3, s: RED }) : '') + L(8 + k * wide, 13.5 + j * 22, n, 11.5, i === dev.i ? '#fff' : INK)).join('')).join(''); }, { touch: (x, y, kind) => { const c = list[Math.floor(x / wide)]?.[Math.floor(y / 22)]; if (kind === 'down' && c) dev.load(c[0]); } });
  });

  p.page('MATRIX', () => {
    const X = 88, Y = PAGE + 28, w = 26, h = 13.4, cx = (k) => X + k * w + (k > 8) * 5 + (k > 14) * 5 + (k > 22) * 5 + (k > 26) * 5 + (k > 29) * 5, wide = cx(COLS.length) - X, pinOf = () => `m.${ui.cell[0]}.${ui.cell[1]}`, RX = cx(COLS.length) + 22, RW = 1480 - RX;
    let last = ''; COLS.forEach(([c, M, l], k) => { const n = COLS.filter((q) => q[1] === M).length; if (M !== last) p.draw(T(cx(k) + n * w / 2, PAGE + 9, M, 9, INK), line([[cx(k) + 2, PAGE + 13], [cx(k) + n * w - 2, PAGE + 13]], FAINT, 1)); last = M; p.draw(T(cx(k) + w / 2, PAGE + 24, l, 8.4, DIM)); ROWS.forEach(([r], i) => { if (legal(r, c)) p.draw(rect(cx(k) + 1, Y + i * h + 1, w - 2, h - 2, '#17181c', { r: 1.5 })); }); });
    ROWS.forEach(([, n], i) => p.draw(T(X - 6, Y + i * h + 10, n, 9, INK, { at: 'end' })));
    const tone = (i) => (i <= FORMS.length ? RED : i <= FORMS.length + 4 ? '#f0b45a' : '#dcdce0');
    p.screen(X, Y, wide, ROWS.length * h, () => { let o = ''; ROWS.forEach(([r], i) => COLS.forEach(([c], k) => { const v = D().m[r][c], me = ui.cell[0] === r && ui.cell[1] === c, x = cx(k) - X; if (v) o += rect(x + 1, i * h + 1, w - 2, h - 2, '#2a2b31', { r: 1.5 }) + T(x + w / 2, i * h + 10, PINS[v], 9.4, tone(v), { w: 700 }); if (me) o += rect(x + 0.5, i * h + 0.5, w - 1, h - 1, 'none', { r: 2, s: '#fff', sw: 1 }); })); return o; },
      { touch: (x, y, kind) => { if (kind !== 'down') return; const r = ROWS[Math.floor(y / h)]?.[0], k = COLS.findIndex((_, i) => x + X >= cx(i) && x + X < cx(i) + w); if (!r || k < 0 || !legal(r, COLS[k][0])) return; ui.cell = [r, COLS[k][0]]; const v = D().m[r][COLS[k][0]]; if (v > 0 && v <= FORMS.length) ui.form = FORMS[v - 1]; } });
    // what the chosen point holds
    p.screen(RX, PAGE - 2, RW, 16, () => { const c = COLS.find((q) => q[0] === ui.cell[1]); return L(0, 11, `${ROWS.find((q) => q[0] === ui.cell[0])[1]} → ${c[1]} ${c[2]}`, 11, INK, { w: 600 }) + T(RW, 11, c[3], 9, DIM, { at: 'end' }); });
    const pw = RW / 14, per = [[0, 13], [13, 14]]; p.screen(RX, PAGE + 17, RW, 36, () => per.map(([from, n], j) => Array.from({ length: n }, (_, i) => { const v = from + i, on = dev.get(pinOf()) === v; return rect(i * pw + 1, j * 18 + 1, pw - 2, 16, on ? '#4a1a1c' : CARD, { r: 2, s: on ? RED : FAINT }) + T((i + 0.5) * pw, j * 18 + 12.4, PINS[v] || 'off', 9.4, v ? tone(v) : DIM, { w: 700 }); }).join('')).join(''), { touch: (x, y, kind) => { const j = Math.floor(y / 18), i = Math.floor(x / pw); if (kind !== 'down' || !per[j] || i < 0 || i >= per[j][1]) return; const v = per[j][0] + i; dev.set(pinOf(), v); if (v > 0 && v <= FORMS.length) ui.form = FORMS[v - 1]; } });
    // the formula: what it says and its parts
    p.draw(line([[RX, PAGE + 62], [1480, PAGE + 62]], FAINT, 1)); const fw = 22;
    p.screen(RX, PAGE + 67, RW, 34, () => FORMS.map((f, i) => { const on = f === ui.form; return rect(i * fw + 1, 1, fw - 2, 15, on ? '#4a1a1c' : CARD, { r: 2, s: on ? RED : FAINT }) + T((i + 0.5) * fw, 12, f, 9.4, on ? '#fff' : RED, { w: 700 }); }).join('') + L(0, 29, says(D().F[ui.form], ui.form), 10, INK), { touch: (x, y, kind) => { const i = Math.floor(x / fw); if (kind === 'down' && y < 17 && FORMS[i]) ui.form = FORMS[i]; } });
    [['w', 'W'], ['m1', 'times'], ['x', 'X'], ['y', 'Y'], ['yc', 'Y curve'], ['z', 'Z'], ['zc', 'Z curve'], ['m2', 'all times'], ['mul', 'scale']].forEach(([k, l], i) => { const x = RX + (i + 0.5) * RW / 9, q = { loose: true, get path() { return `F.${ui.form}.${k}`; }, get spec() { return dev.spec(this.path); }, get name() { return this.spec.name; }, get() { return +dev.get(this.path); }, set(v) { dev.set(this.path, v); } }; p.knob(x, PAGE + 137, 11, q, { label: l, ly: -18, size: 8.4 }); p.word(x, PAGE + 162, q); });
  });

  p.page('SOURCES', () => { let x = 20; for (const n of [1, 2, 3]) x = row(x, PAGE, `OSC ${n}`, [['type', 'Type'], ['ratio', 'Ratio'], ['fine', 'Fine'], ['shape', 'Spectrum'], ['track', 'Follow X', true]].map(([k, l, f]) => [`o${n}.${k}`, l, f]), 78); row(20, PAGE + 88, 'IMPULSE AND STRIKE', [['imp.w', 'Width'], ['imp.t', 'Strike fade']], 78); row(190, PAGE + 88, 'NOISE', [['noi.tone', 'Tone']], 78); x = 282; for (const n of [1, 2]) x = row(x, PAGE + 88, `SHAPE ${n}`, [['shape', 'Shape'], ['rate', 'Rate'], ['mode', 'Runs'], ['fade', 'Fade in']].map(([k, l]) => [`s${n}.${k}`, l]), 78);
    p.draw(L(x + 20, PAGE + 110, 'Every finger has its own copy of all this.', 10, DIM), L(x + 20, PAGE + 126, 'How much of it goes where is set in the matrix.', 10, DIM)); });
  p.page('FILTERS', () => { let x = 20; for (const n of [1, 2]) x = row(x, PAGE, `FILTER ${n}`, [['type', 'Type'], ['freq', 'Frequency'], ['track', 'Follow X'], ['res', 'Resonance']].map(([k, l]) => [`f${n}.${k}`, l]), 78); row(20, PAGE + 88, 'GUIDE: A STRING OR A TUBE', [['w.type', 'Type'], ['w.ratio', 'Ratio'], ['w.ring', 'Ring'], ['w.damp', 'Damping'], ['w.pos', 'Place, force']], 78); });
  p.page('BANKS', () => ['a', 'b'].forEach((k, i) => row(20, PAGE + 88 * i, `BANK ${k.toUpperCase()}`, [['type', 'Type'], ['set', 'Modes'], ['spec', 'Spectra'], ['n', 'Size'], ['ratio', 'Ratio'], ['spread', 'Spread'], ['stretch', 'Stretch'], ['ring', 'Ring'], ['damp', 'Damp highs'], ['centre', 'Centre'], ['slope', 'Slope'], ['even', 'Odd, even']].map(([q, l]) => [`${k}.${q}`, l]), 92)));
  p.page('SPACE', () => { const x = row(20, PAGE, 'BODY', [['dist', 'Saturation'], ['body', 'Body'], ['bodyMix', 'Mix'], ['tilt', 'Tilt'], ['comp', 'Compressor']], 78); row(x, PAGE, 'OUT', [['spread', 'Width'], ['level', 'Level']], 78); row(20, PAGE + 88, 'SPACE', [['space', 'Kind'], ['size', 'Size'], ['time', 'Time'], ['tone', 'Tone'], ['mix', 'Mix']], 78); });
  p.page('TUNING', () => {
    let x = row(20, PAGE, 'ROUNDING', [['round', 'Amount'], ['roundMode', 'When'], ['roundRate', 'Rate']], 92); x = row(x, PAGE, 'PITCH', [['table', 'Tuning'], ['center', 'Center'], ['octave', 'Octave'], ['transpose', 'Transpose'], ['fine', 'Fine'], ['bendR', 'Bend range']], 80);
    row(x, PAGE, 'DOUBLING', [['dbl', 'Interval'], ['dblLvl', 'Level'], ['dblDet', 'Detune']], 70);
    x = row(20, PAGE + 88, 'ONE VOICE', [['mono', 'Mode'], ['monoInt', 'Within'], ['glide', 'Portamento']], 92); row(x, PAGE + 88, 'SPLIT', [['split', 'Split', true], ['splitAt', 'Point'], ['splitOct', 'Left octave'], ['splitLvl', 'Left level']], 80);
  });
  p.page('TOUCH', () => {
    let x = row(20, PAGE, 'PRESSURE', [['zCurve', 'Curve'], ['zGain', 'Range'], ['release', 'Release']], 78); row(x, PAGE, 'KEYS, FROM ANOTHER KEYBOARD', [['vCurve', 'Velocity'], ['keyA', 'Attack'], ['keyY', 'Y at rest']], 92); x = row(20, PAGE + 88, 'PEDALS', [['ped1', 'Pedal 1'], ['ped2', 'Pedal 2']], 117);
    p.button(x + 14, PAGE + 136, 26, 13, null, { color: RED, r: 6.5, name: 'Keep my playing setup', lit: () => !!dev.sget('hold', false), press: () => dev.sset('hold', !dev.sget('hold', false)) }); p.draw(L(x + 38, PAGE + 134, 'Keep my playing setup when the sound changes:', 10), L(x + 38, PAGE + 148, 'rounding, tuning, octave, split, curves and pedals', 10, DIM));
    const gx = 640; p.draw(rect(gx, PAGE + 4, 168, 164, CARD, { r: 3, s: FAINT }), T(gx + 84, PAGE + 164, 'how hard you press', 8.4, DIM)); p.screen(gx, PAGE + 4, 168, 150, () => { const c = (z) => clamp(z ** (2 ** (D().zCurve * 1.4)) * D().zGain, 0, 1), z = [...ui.fingers.values()][0]?.z; return line(Array.from({ length: 41 }, (_, i) => [8 + i * 3.8, 144 - 136 * c(i / 40)]), RED, 1.6) + (z ? circle(8 + 152 * z, 144 - 136 * c(z), 4, '#fff') : ''); });
  });

  // ---------------------------------------------------------------- the surface
  const [X, Y, PW, PH] = PAD; let stripes = '', marks = ''; for (let m = Math.ceil(SURF.lo); m <= SURF.hi; m++) { const k = m % 12; if (SHARP.includes(k)) stripes += `<rect x="${f1(at(m) - SEMI * 0.46)}" width="${f1(SEMI * 0.92)}" height="${PH}" fill="url(#cDark)"/>`; if (k === 0) marks += T(X + at(m), Y - 9, noteName(m), 10, m === 60 ? '#fff' : DIM, { w: m === 60 ? 700 : 500 }) + rect(X + at(m) - 0.5, Y - 5, 1, 4, m === 60 ? '#fff' : DIM, { r: 0 }); }
  p.draw(rect(8, Y - 24, W - 16, PH + 32, '#050506', { r: 6, s: '#26272c' }), marks);
  const back = `<defs><linearGradient id="cRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f1220"/><stop offset=".25" stop-color="#b31a29"/><stop offset=".7" stop-color="#a91726"/><stop offset="1" stop-color="#7c0e1b"/></linearGradient><linearGradient id="cDark"><stop offset="0" stop-color="#1c0508" stop-opacity="0"/><stop offset=".1" stop-color="#1c0508" stop-opacity=".86"/><stop offset=".9" stop-color="#1c0508" stop-opacity=".86"/><stop offset="1" stop-color="#1c0508" stop-opacity="0"/></linearGradient><pattern id="cWeave" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 3L3 0" stroke="#fff" stroke-opacity=".045" stroke-width=".7"/><path d="M0 0L3 3" stroke="#000" stroke-opacity=".12" stroke-width=".7"/></pattern><radialGradient id="cGlow"><stop offset="0" stop-color="#fff3e2"/><stop offset=".22" stop-color="#ffc48a" stop-opacity=".9"/><stop offset=".55" stop-color="#ff6a3c" stop-opacity=".42"/><stop offset="1" stop-color="#ff4030" stop-opacity="0"/></radialGradient></defs><rect width="${f1(PW)}" height="${PH}" fill="url(#cRed)"/>${stripes}<rect width="${f1(PW)}" height="${PH}" fill="url(#cWeave)"/>`;
  const paint = () => {
    const now = performance.now(); let o = ''; for (const q of ui.trails.values()) for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1], b = q.pts[i], k = 1 - (now - b.t) / 700; if (k > 0) o += `<line x1="${f1(at(a.x))}" y1="${f1((1 - a.y) * PH)}" x2="${f1(at(b.x))}" y2="${f1((1 - b.y) * PH)}" stroke="#ffb27a" stroke-width="${f1(1 + 9 * b.z * k)}" stroke-linecap="round" opacity="${f1(k * k * 5) / 10}"/>`; }
    for (const t of ui.now || []) { const x = at(t.x), y = (1 - t.y) * PH, r = 9 + 34 * t.z; o += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="url(#cGlow)" opacity="${f1(0.35 + 0.65 * Math.min(1, t.z * 1.5))}"/>` + circle(x, y, f1(3 + 5 * t.z), 'none', { s: '#fff', sw: 1.2 }) + tag(x, y, r, pitchName(t.pitch), '#fff'); }
    if (ui.hover) { const x = at(ui.hover.x), y = (1 - ui.hover.y) * PH, m = ui.sound(ui.hover.x, 0), n = ui.sound(ui.hover.x); o += line([[x, 0], [x, PH]], 'rgba(255,255,255,.45)', 0.8) + tag(x, y, 12, pitchName(m) + (Math.abs(m - n) > 0.005 ? `  →  ${pitchName(n)}` : ''), '#fff'); } return o;
  };
  /** A pitch beside a finger, kept clear of it and of the edges. */
  const tag = (x, y, r, s, color) => { const w = 14 + s.length * 6.7, X0 = clamp(x - w / 2, 2, PW - w - 2), Y0 = y - r - 24 > 2 ? y - r - 24 : y + r + 6; return rect(X0, Y0, w, 18, '#0b0b0d', { r: 4, o: 0.78 }) + T(X0 + w / 2, Y0 + 13, s, 12, color, { w: 600 }); };
  p.pad(X, Y, PW, PH, paint, (id, x, y, kind, e) => ui.play(id, x / PW, 1 - y / PH, kind, e), { back });
  p.slider(1489.5, Y + PH - 8, Y + 8, { get: () => ui.force, set: (v) => { ui.force = v; }, spec: { min: 0.05, max: 1, def: 0.6, show: (v) => Math.round(v * 100) + '%' }, name: 'Weight of the mouse' }, { w: 9, h: 12, cap: RED, line: false });
  return p;
}

/** A formula in words: "0.5 · i + 0.3 · Y² , all × Z". */
function says(f, name) {
  const n = (v) => String(Math.round(Math.abs(v) * 100) / 100), parts = [], put = (v, s) => { if (v) parts.push([v < 0 ? '−' : '+', n(v) + s]); }, bent = (s, c) => [s, s + '²', s + '³', '√' + s, s + ' (S curve)', s + ' (hill)'][Math.round(c)]; put(f.w, f.m1 ? ' · ' + MODS[f.m1] : ''); put(f.x, ' · X'); put(f.y, ' · ' + bent('Y', f.yc)); put(f.z, ' · ' + bent('Z', f.zc));
  const s = parts.map(([g, t], i) => (i ? ` ${g} ` : g === '−' ? '−' : '') + t).join('') || '0', k = SCALES[f.mul], many = parts.length > 1 && (k !== 1 || f.m2); return `${name} = ${many ? '(' : ''}${s}${many ? ')' : ''}${f.m2 ? ' · ' + MODS[f.m2] : ''}${k === 1 ? '' : ' × ' + k}`;
}
