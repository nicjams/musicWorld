// The front of the B-3: five sets of drawbars, tablets, vibrato knob and the reverse-colored preset
// keys. Below it the Leslie with its rotors, microphones and amplifier, and the preamplifier's trimmers.
import { norm, value } from '../../spec.js';
import { circle, line, Panel, rect, text } from '../../panel.js';
import { barsOf, FEET, NOTES, PRESETS, SPEEDS } from './data.js';

const W = 1600, H = 900, LOW = 410, IVORY = '#ece5d2', INK = '#e9dcc0', BRASS = '#c9a45c', DARK = '#17110d', LAMP = '#ffb04a';
const CAPS = { brown: ['#6d3a20', '#8d5230', '#f3e6d2', '#2c140a'], white: ['#e9e5d8', '#fffdf6', '#2a2520', '#0a0705'], black: ['#1b1b1e', '#48484e', '#f3efe2', '#5b5b62'] };
const COLOR = ['brown', 'brown', 'white', 'white', 'black', 'white', 'black', 'black', 'white'], PITCH = 17;
const f1 = (x) => Math.round(x * 10) / 10;

export function prepare(dev) { dev.ui = { horn: 0.1, drum: 0.6, wheel: 0, t: 0, run: true, mics: new Map() }; }
/** The rotors as drawn: they turn at the speeds the engine reports, or at the slow ones before there is sound. */
function rotors(dev) {
  const u = dev.ui, t = performance.now(), dt = Math.min(0.1, (t - u.t) / 1000); if (dt > 0.002) { const l = dev.p.leslie, r = dev.status.rotor || [0, 0, l.hornSlow / 60, l.drumSlow / 60]; u.t = t; u.horn = (u.horn + r[2] * dt) % 1; u.drum = (u.drum + 1 - r[3] * dt) % 1; u.wheel = (u.wheel + 0.25 * (dev.status.spin ?? 1) * dt) % 1; } return u;
}
const grain = (x, y, w, h, n, seed) => { let s = rect(x, y, w, h, '#53321b', { r: 0 }); for (let i = 0; i < n; i++) { const q = (i * 0.618 + seed) % 1, a = y + h * q, k = 3 + 9 * ((i * 0.37 + seed) % 1), b = Math.sin(i * 2.1 + seed) * k; s += `<path d="M${x} ${f1(a)}C${f1(x + w * 0.3)} ${f1(a + b)} ${f1(x + w * 0.6)} ${f1(a - b)} ${x + w} ${f1(a + b * 0.4)}" fill="none" stroke="${i % 3 ? '#371d0d' : '#7d5230'}" stroke-width="${f1(0.6 + 1.9 * ((i * 0.23) % 1))}" opacity="${f1(0.25 + 0.3 * ((i * 0.71) % 1))}"/>`; } return s; };

export function build(dev) {
  const p = new Panel(dev, W, H, DARK), D = () => dev.p;
  /** Something drawn by hand that only shows; value() says when to redraw it. */
  const show = (svg, get, draw) => { const c = p.add({ kind: 'led' }); c.svg = `<g data-c="${c.i}">${svg}<g class="m"></g></g>`; c.value = get; c.show = (el, v) => { (c.m ||= el.querySelector('.m')).innerHTML = draw(v); }; return c; };
  /** A button drawn by hand. draw(on) gives its picture. */
  const press = (x, y, w, h, name, on, act, draw) => { const c = p.add({ kind: 'button', x, y, w, h, o: {}, press: act, name }); c.svg = `<g class="ctl btn" data-c="${c.i}" tabindex="0" role="button">${rect(x, y, w, h, 'transparent')}<g class="m"></g></g>`; c.value = () => +on(); c.show = (el, v) => { (c.m ||= el.querySelector('.m')).innerHTML = draw(v); el.setAttribute('aria-label', name); el.setAttribute('aria-pressed', v > 0); }; return c; };
  const flip = (path) => () => dev.set(path, !dev.get(path)), dark = (x, y, s, size = 7, o = {}) => text(x, y, s, size, '#2a221a', o);
  /** A rocking tablet with the name of its job and its two positions, on above off. */
  const tablet = (x, y, title, yes, no, path, ivory = true) => press(x, y, 50, 82, `${title.join(' ')}: ${yes} or ${no}`.toLowerCase(), () => dev.get(path), flip(path), (v) => {
    const a = ivory ? '#f6f0df' : '#3a3a3e', b = ivory ? '#c8bfa8' : '#0d0d0f', ink = ivory ? '#241c14' : '#f3ecdc', dim = ivory ? '#9a8f7a' : '#77726a';
    return rect(x + 1, y + 2, 50, 82, 'rgba(0,0,0,.5)', { r: 4 }) + rect(x, y, 50, 41, v ? a : b, { r: 3 }) + rect(x, y + 41, 50, 41, v ? b : a, { r: 3 }) + line([[x, y + 41], [x + 50, y + 41]], 'rgba(0,0,0,.35)', 0.8) + title.map((t, i) => text(x + 25, y + 12 + 8 * i, t, 6.4, ink)).join('') + text(x + 25, y + 35, yes, 7.6, v ? ink : dim, { w: 800 }) + text(x + 25, y + 70, no, 7.6, v ? dim : ink, { w: 800 }); });
  const plate = (x, y, w, h) => rect(x, y, w, h, '#1b1512', { r: 5, s: '#0a0705', sw: 1.4 }) + line([[x + 4, y + 1.4], [x + w - 4, y + 1.4]], 'rgba(255,220,170,.16)', 0.9);

  // ---------------------------------------------------------------- the console
  p.draw(grain(0, 0, W, 400, 90, 0.2), plate(24, 22, 270, 226), plate(306, 22, 988, 226), plate(1306, 22, 270, 226));
  p.draw(text(126, 42, 'VIBRATO AND CHORUS', 7.4, INK)); p.knob(126, 114, 28, 'vib.mode', { span: 210, gap: 4, tl: 17, ts: 11, ink: INK, ticks: ['V1', 'C1', 'V2', 'C2', 'V3', 'C3'].map((t, i) => [i / 5, t, true]) });
  p.draw(text(253, 44, 'VOLUME', 7.4, INK)); tablet(228, 54, ['ORGAN'], 'SOFT', 'NORMAL', 'soft', false); tablet(60, 158, ['VIBRATO', 'GREAT'], 'ON', 'OFF', 'vib.lo'); tablet(142, 158, ['VIBRATO', 'SWELL'], 'ON', 'OFF', 'vib.up'); p.draw(text(253, 176, 'GREAT: LOWER', 5.6, '#a8977c'), text(253, 186, 'SWELL: UPPER', 5.6, '#a8977c'));

  // drawbars: the sliding part carries the figures, so the one at the edge of the panel is the setting
  const Y0 = 82, TOP = Y0 - 14, bar = (x, path, color, foot) => {
    const c = p.slider(x, Y0, Y0 + 8 * PITCH, path), [low, high, ink, rim] = CAPS[color], long = 8 * PITCH + 14; let s = rect(0, -long, 13, long + 4, '#ddd8c9', { r: 0 }) + rect(0, -long, 2.4, long + 4, '#a49e8e', { r: 0 }); for (let k = 1; k <= 8; k++) s += dark(7, 12.4 - PITCH * k, k, 10.5, { w: 800 }) + line([[0, -PITCH * k], [13, -PITCH * k]], '#8f897a', 0.6);
    c.svg = `<g class="ctl slide" data-c="${c.i}" tabindex="0" role="slider">${rect(x - 10.5, TOP, 21, long + 16, 'transparent')}<svg x="${x - 6.5}" y="${TOP}" width="13" height="${long}"><g class="shaft">${s}</g></svg><g class="m">${rect(x - 9, -11, 20, 27, 'rgba(0,0,0,.45)', { r: 3 })}${rect(x - 10, -14, 20, 27, low, { r: 3, s: rim, sw: 0.6 })}${rect(x - 8.6, -12.6, 17.2, 7, high, { r: 2.4 })}${text(x, 7, foot, 8.4, ink, { w: 700 })}</g></g>`;
    c.show = (el, v) => { (c.m ||= el.querySelector('.m')).setAttribute('transform', `translate(0 ${f1(Y0 + PITCH * v)})`); (c.s ||= el.querySelector('.shaft')).setAttribute('transform', `translate(0 ${f1(PITCH * v)})`); el.setAttribute('aria-label', c.b.name); el.setAttribute('aria-valuetext', String(v)); };
  };
  p.draw(rect(312, TOP - 6, 976, 6, '#050302', { r: 1 })); let x = 334;
  for (const [title, m, key, n] of [['UPPER  A♯', 'up', 10, 9], ['UPPER  B', 'up', 11, 9], ['PEDAL', 'ped', 0, 2], ['LOWER  A♯', 'lo', 10, 9], ['LOWER  B', 'lo', 11, 9]]) {
    const a = x; for (let i = 0; i < n; i++, x += 23) bar(x, key ? `${m}.${key === 10 ? 'a' : 'b'}.${i}` : `ped.${i}`, key ? COLOR[i] : 'brown', key ? FEET[i] : ["16'", "8'"][i]);
    const mid = (a + x - 23) / 2; p.draw(text(mid, 46, title, 8.6, INK, { ls: 0.6 }), line([[a - 8, 51], [x - 15, 51]], BRASS, 0.9)); if (key) show('', () => D()[m].key === key, (on) => (on ? circle(mid - 44, 43, 2.6, LAMP) : circle(mid - 44, 43, 2.6, '#3b2a1c'))); x += 22;
  }
  p.draw(text(800, 241, 'PULL TO SOUND · PUSH IN TO SILENCE', 5.4, '#8d7c62', { ls: 1.2 }));

  // percussion, and the two switches of the generator
  p.draw(text(1436, 44, 'PERCUSSION', 7.4, INK)); [['ON', 'OFF', ['PERCUS-', 'SION'], 'on'], ['SOFT', 'NORMAL', ['VOLUME'], 'soft'], ['FAST', 'SLOW', ['DECAY'], 'fast'], ['THIRD', 'SECOND', ['HARMONIC'], 'third']].forEach(([a, b, t, k], i) => tablet(1318 + 64 * i, 54, t, a, b, 'perc.' + k, i % 2 === 0));
  const running = () => dev.status.run ?? dev.ui.run, tell = (k, v) => dev.rack?.ctl(dev, 'sys.' + k, v), bat = (X, up) => circle(X, 202, 13, 'url(#gSilver)', { s: '#3a332a' }) + circle(X, 202, 6, '#1a1613') + `<path d="M${X - 4} 202L${X - 6} ${up ? 180 : 224}a6 6 0 0 ${up ? 1 : 0} 12 0L${X + 4} 202Z" fill="url(#gChrome)" stroke="#4a453c" stroke-width=".6"/>`;
  press(1330, 172, 50, 60, 'start the generator', () => dev.status.starting, () => tell('start', 1), (v) => bat(1355, v)); press(1406, 172, 50, 60, 'run motor of the generator', running, () => { const v = !running(); dev.ui.run = v; if (dev.status.run !== undefined) dev.status.run = v; tell('run', +v); }, (v) => bat(1431, v));
  p.draw(text(1355, 164, 'START', 7, INK), text(1431, 164, 'RUN', 7, INK)); show(circle(1510, 196, 13, 'url(#gSilver)', { s: '#3a332a' }), () => Math.round(100 * (running() ? 1 : 0.6) * (dev.status.spin ?? 1)) / 100, (v) => circle(1510, 196, 9, '#5a160e') + `<circle cx="1510" cy="196" r="9" fill="#ff6a3a" opacity="${v}"/>`);
  show('', () => (running() ? ((dev.status.spin ?? 1) < 0.9 ? 'PRESS START' : 'GENERATOR RUNNING') : 'RUNNING DOWN'), (s) => text(1510, 226, s, 5.6, '#a8977c'));

  // preset keys, black where a piano is white
  const keys = (X, m, title) => {
    p.draw(text(X + 133, 270, title, 7.4, INK, { ls: 0.6 }), rect(X - 6, 276, 278, 112, '#0d0907', { r: 3 })); const go = (k) => () => dev.set(m + '.key', k), name = (k) => `${title.toLowerCase()} ${NOTES[k]}, ${k > 9 ? 'drawbars' : PRESETS[m][k].name.toLowerCase()}`, on = (k) => () => D()[m].key === k;
    [0, 2, 4, 5, 7, 9, 11].forEach((k, i) => { const q = X + 38 * i; press(q, 280, 37, 104, name(k), on(k), go(k), (v) => rect(q, 280, 36, v ? 104 : 100, v ? '#0a0a0b' : '#1d1d20', { r: 2.4, s: '#000' }) + rect(q + 2, v ? 372 : 366, 32, v ? 9 : 11, v ? '#1e1e21' : '#3c3c41', { r: 2 }) + text(q + 18, v ? 366 : 360, NOTES[k], 8, v ? LAMP : '#a9a395')); });
    [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]].forEach(([k, i]) => { const q = X + 38 * i + 26; press(q, 280, 23, 62, name(k), on(k), go(k), (v) => rect(q + 1, 281, 24, 64, 'rgba(0,0,0,.6)', { r: 2 }) + rect(q, 280, 23, v ? 63 : 60, v ? '#cfc6ae' : IVORY, { r: 2, s: '#2a2118' }) + rect(q + 3, 281, 17, v ? 56 : 48, v ? '#ddd4bd' : '#fbf7ea', { r: 2 }) + text(q + 11.5, v ? 332 : 324, NOTES[k], 7, v ? '#b3541e' : '#5d5342')); });
  };
  keys(206, 'up', 'UPPER PRESET KEYS'); keys(1130, 'lo', 'LOWER PRESET KEYS');

  // all drawbars as figures; a tap on a figure pulls that drawbar one step further
  const GAP = [0, 0, 1, 1, 1, 1, 2, 2, 2], spot = (i) => 218 + 17 * i + 12 * GAP[i], rows = ['up', 'lo'];
  const plaque = () => { let s = rect(0, 0, 420, 106, '#15100c', { r: 4, s: BRASS, sw: 1.4 }); rows.forEach((m, r) => { const q = D()[m], y = 26 + 31 * r, set = q.key > 9 ? 'Drawbars' : PRESETS[m][q.key].name; s += text(14, y, r ? 'Lower' : 'Upper', 11, INK, { at: 'start', w: 500 }) + text(56, y, NOTES[q.key], 12, LAMP, { at: 'start' }) + text(80, y, set, 10, '#b9a889', { at: 'start', w: 500, max: set.length > 22 ? 128 : 0 }) + barsOf(q, m).map((v, i) => text(spot(i), y + 2, v, 19, q.key > 9 ? '#ffe2a8' : '#c9b48c', { w: 600 })).join(''); }); const { ped, vib, perc } = D(); return s + text(14, 90, 'Pedal', 11, INK, { at: 'start', w: 500 }) + ped.map((v, i) => text(62 + 17 * i, 92, v, 19, '#ffe2a8', { w: 600 })).join('') + text(406, 90, [`${['V1', 'C1', 'V2', 'C2', 'V3', 'C3'][vib.mode]} ${vib.up ? (vib.lo ? 'both' : 'upper') : vib.lo ? 'lower' : 'off'}`, perc.on ? (D().up.key === 11 ? 'percussion' : 'percussion needs key B') : ''].filter(Boolean).join('  ·  '), 9.4, '#b9a889', { at: 'end', w: 500 }); };
  p.screen(590, 278, 420, 106, plaque, { touch: (X, Y, kind) => { if (kind !== 'down') return; const up = (path) => dev.set(path, (dev.get(path) + 1) % 9); if (Y > 70) { const i = Math.round((X - 62) / 17); if (i === 0 || i === 1) up('ped.' + i); return; } const m = rows[Y > 40 ? 1 : 0], k = D()[m].key, i = FEET.findIndex((_, j) => Math.abs(X - spot(j)) < 8.5); if (i >= 0 && k > 9) up(`${m}.${k === 10 ? 'a' : 'b'}.${i}`); } });
  p.draw(text(800, 270, 'HAMMOND', 12, BRASS, { w: 700, ls: 5 }));

  /** The half-moon switch: chorale at the left, brake in the middle, tremolo at the right. */
  const moon = (X, Y, r) => {
    p.draw(`<path d="M${X - r} ${Y}a${r} ${r} 0 0 1 ${2 * r} 0Z" fill="url(#gChrome)" stroke="#4a453c"/>`, `<path d="M${X - r + 5} ${Y - 3}a${r - 5} ${r - 5} 0 0 1 ${2 * r - 10} 0Z" fill="#1a1613"/>`, text(X - r + 2, Y + 11, 'CHORALE', 6, INK), text(X, Y - r - 5, 'BRAKE', 6, INK), text(X + r - 2, Y + 11, 'TREMOLO', 6, INK));
    show('', () => D().leslie.speed, (v) => { const a = (v - 1) * 58 * Math.PI / 180, q = r * 0.86, s = Math.sin(a), c = Math.cos(a); return line([[X, Y - 5], [X + q * s, Y - 5 - q * c]], '#d8d2c4', 5) + circle(f1(X + q * s), f1(Y - 5 - q * c), 6.5, '#b3221a', { s: '#4c0d09' }) + circle(X, Y - 5, 6, 'url(#gSilver)'); });
    show('', () => dev.status.speed ?? D().leslie.speed, (v) => text(X, Y + 24, SPEEDS[v] + (v === D().leslie.speed ? '' : ' (wheel or pedal)'), 8, LAMP, { w: 600 })); for (let i = 0; i < 3; i++) p.hot(X - r - 6 + i * (2 * r + 12) / 3, Y - r - 10, (2 * r + 12) / 3, r + 26, () => dev.set('leslie.speed', i), 'Leslie ' + SPEEDS[i].toLowerCase());
  };
  moon(104, 340, 50);
  p.draw(text(1504, 270, 'EXPRESSION PEDAL', 7.4, INK), rect(1452, 276, 104, 112, '#0d0907', { r: 4 })); { const c = p.slider(1504, 362, 302, 'expr', { w: 84, h: 44 }); const ribs = Array.from({ length: 6 }, (_, i) => rect(1470, -16 + 6 * i, 68, 2.6, '#0b0b0c', { r: 1 })).join(''); c.svg = `<g class="ctl slide" data-c="${c.i}" tabindex="0" role="slider">${rect(1456, 278, 96, 108, 'transparent')}<g class="m">${rect(1462, -20, 86, 46, 'rgba(0,0,0,.5)', { r: 6 })}${rect(1462, -22, 84, 44, '#3a3532', { r: 6, s: '#8a7a5c', sw: 1.4 })}${ribs}</g></g>`; }

  // ---------------------------------------------------------------- the Leslie
  p.draw(rect(0, LOW - 10, W, H - LOW + 10, '#120d0a', { r: 0 }), grain(24, LOW + 16, 290, 458, 60, 0.6), rect(24, LOW + 16, 290, 458, 'none', { r: 6, s: '#0a0604', sw: 3 })); const bay = (y, h) => rect(42, y, 254, h, '#060403', { r: 4 }), slats = (y, h, n) => { let s = ''; for (let i = 0; i < n; i++) s += rect(42, y + 4 + i * h / n, 254, h / n - 11, 'rgba(96,60,34,.96)', { r: 2 }) + rect(42, y + 4 + i * h / n, 254, 1.6, 'rgba(190,130,80,.6)', { r: 0 }); return s; }, step = (v, n = 72) => Math.round(v * n) / n;
  const HY = LOW + 86, DY = LOW + 380, cx = 169;
  const bell = (a) => { const s = Math.sin(a), c = Math.cos(a), X = f1(cx + 88 * s), w = f1(3 + 24 * Math.abs(c)); return [c, `<path d="M${cx} ${HY - 7}L${X} ${HY - 27}V${HY + 27}L${cx} ${HY + 7}Z" fill="#6f6a62"/><ellipse cx="${X}" cy="${HY}" rx="${w}" ry="28" fill="${c > 0 ? '#29251f' : '#8b857b'}" stroke="#b5ad9e" stroke-width="2"/>`]; };
  show(bay(LOW + 40, 96), () => (rotors(dev), step(dev.ui.horn)), (v) => [bell(v * 2 * Math.PI), bell((v + 0.5) * 2 * Math.PI)].sort((a, b) => a[0] - b[0]).map((b) => b[1]).join('') + circle(cx, HY, 12, '#3b3732', { s: '#8b857b', sw: 1.4 }) + rect(cx - 5, HY + 12, 10, 36, '#59544c', { r: 0 }));
  show(bay(LOW + 312, 140), () => step(dev.ui.drum), (v) => { const a = v * 2 * Math.PI, c = Math.cos(a), X = cx + 74 * Math.sin(a), w = 58 * Math.abs(c); return rect(cx - 96, DY - 56, 192, 112, '#a58d63', { r: 8 }) + rect(cx - 96, DY - 56, 40, 112, 'rgba(0,0,0,.28)', { r: 8 }) + rect(cx + 56, DY - 56, 40, 112, 'rgba(0,0,0,.28)', { r: 8 }) + (c > 0 ? rect(X - w / 2, DY - 40, w, 80, '#1b140c', { r: 6 }) + rect(X - w / 2 + 3, DY + 14, Math.max(0, w - 6), 22, '#5a482c', { r: 4 }) : rect(X - w / 2, DY - 40, w, 80, '#927b54', { r: 6 })) + rect(cx - 98, DY + 52, 196, 6, '#2b2520', { r: 2 }); });
  p.draw(text(cx, LOW + 232, 'LESLIE', 22, BRASS, { ls: 6 })); show('', () => D().leslie.model, (v) => text(cx, LOW + 252, ['TONE CABINET 122', 'TONE CABINET 147', 'TONE CABINET 145', 'SWITCHED OUT: STRAIGHT TO THE ROOM'][v], 7.4, '#cbb58c', { ls: 1 })); { const c = p.add({ kind: 'led' }); c.svg = `<g data-c="${c.i}">${slats(LOW + 40, 96, 5)}${slats(LOW + 312, 140, 7)}</g>`; c.value = () => 0; c.show = () => {}; }

  // the cabinet from above; both microphones can be dragged
  const PW = 372, PH = 312, ox = PW / 2, oy = PH / 2, far = () => dev.spec('leslie.dist'), mic = (s) => { const l = D().leslie, a = (l.angle + s * l.spread / 2) * Math.PI / 180, r = 56 + 92 * norm(far(), l.dist); return [ox + r * Math.sin(a), oy + r * Math.cos(a), a]; };
  const back = rect(0, 0, PW, PH, '#1c1713', { r: 8 }) + [0.1, 0.3, 1, 3].map((d) => { const r = 56 + 92 * norm(far(), d); return circle(ox, oy, f1(r), 'none', { s: '#3d3227', sw: 0.8 }) + text(ox + 3, oy + r - 3, d + ' m', 7, '#8d7c62', { at: 'start', w: 500 }); }).join('') + rect(ox - 51, oy - 35, 102, 70, '#53321b', { r: 5, s: '#8a5c36', sw: 1.4 }) + text(10, 18, 'MICROPHONES, FROM ABOVE', 7.4, INK, { at: 'start' }) + text(10, 30, 'drag either one', 7, '#8d7c62', { at: 'start', w: 500 }) + text(ox, oy + 47, 'FRONT', 6, '#a8977c');
  const plan = () => { const a = step(dev.ui.horn, 60) * 2 * Math.PI, s = 26 * Math.sin(a), c = 26 * Math.cos(a), b = step(dev.ui.drum, 60) * 360; return `<path d="M${ox} ${oy}m-20 0a20 20 0 0 1 40 0Z" fill="#a58d63" transform="rotate(${f1(-b)} ${ox} ${oy})"/>` + line([[ox - s, oy - c], [ox + s, oy + c]], '#b5ad9e', 5) + circle(f1(ox + s), f1(oy + c), 6.5, '#d9d2c4') + circle(f1(ox - s), f1(oy - c), 6.5, '#6f6a62') + [-1, 1].map((k) => { const [x, y, q] = mic(k); return line([[x, y], [x - 14 * Math.sin(q), y - 14 * Math.cos(q)]], LAMP, 1) + `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(-q * 180 / Math.PI)})">${rect(-5, -3, 10, 24, '#2e2f33', { r: 3, s: '#8f929a' })}${circle(0, -2, 7.5, '#c9ccd3', { s: '#5a5d64' })}</g>` + text(x, y + (y > oy ? 36 : -14), k < 0 ? 'L' : 'R', 9, LAMP); }).join(''); };
  p.pad(330, LOW + 16, PW, PH, plan, (id, X, Y, kind) => {
    const u = dev.ui.mics; if (kind === 'down') u.set(id, [-1, 1].reduce((a, s) => { const [x, y] = mic(s), d = Math.hypot(X - x, Y - y); return d < a[1] ? [s, d] : a; }, [1, 1e9])[0]); if (kind === 'up') { u.delete(id); return; } const s = u.get(id); if (!s) return;
    // the other microphone stays where it is, as far as the ranges allow
    const l = D().leslie, other = l.angle - s * l.spread / 2; let a = Math.atan2(X - ox, Y - oy) * 180 / Math.PI; while (s * (a - other) < -90) a += 360 * s; while (s * (a - other) > 270) a -= 360 * s; dev.set('leslie.spread', s * (a - other)); dev.set('leslie.angle', (a + other) / 2); dev.set('leslie.dist', value(far(), (Math.hypot(X - ox, Y - oy) - 56) / 92));
  }, { back });

  // its amplifier: the output pair glows with how hard it works
  p.draw(rect(330, LOW + 414, 372, 60, '#6d6f70', { r: 4, s: '#2c2d2e' }), rect(330, LOW + 414, 372, 5, '#9a9c9d', { r: 2 }), text(346, LOW + 462, '40 WATT TUBE AMPLIFIER', 7.4, '#151617', { at: 'start' }), rect(610, LOW + 352, 76, 64, '#22211f', { r: 4, s: '#454340' }), rect(616, LOW + 346, 64, 8, '#383633', { r: 2 }));
  [[372, 26, 70, '6550'], [430, 26, 70, '6550'], [490, 16, 48, '12AU7'], [540, 20, 56, 'OC3']].forEach(([X, w, h, t], i) => { const y = LOW + 414; p.draw(rect(X - w / 2 - 2, y - 8, w + 4, 9, '#191715', { r: 2 }), text(X, y + 22, t, 6.6, '#1c1d1e')); show('', () => (D().leslie.model > 2 ? 0 : f1(i < 2 ? 0.45 + 0.55 * Math.min(1, dev.status.heat || 0) : 0.5)), (v) => `<ellipse cx="${X}" cy="${y - h * 0.4}" rx="${w * 0.95}" ry="${h * 0.6}" fill="${i > 2 ? '#a06aff' : '#ff8a2a'}" opacity="${f1(v * 0.7)}" filter="url(#glow)"/>` + rect(X - w * 0.22, y - h * 0.72, w * 0.44, h * 0.62, '#4a4744', { r: 1.4 }) + rect(X - w * 0.1, y - h * 0.68, w * 0.2, h * 0.54, i > 2 ? '#b98aff' : '#ffb35c', { r: 1, o: Math.max(0.05, v) }) + `<path d="M${X - w / 2} ${y - 6}V${y - h * 0.8}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y - 6}Z" fill="rgba(220,235,255,.13)" stroke="rgba(230,240,255,.5)" stroke-width=".8"/>`); });

  const kn = (X, Y, path, label, o = {}) => p.knob(X, Y, 19, path, { ink: INK, label, ly: 34, ticks: 11, size: 7, ...o }), head = (X, Y, s) => p.draw(text(X, Y, s, 8, BRASS, { at: 'start', ls: 1 }), line([[X, Y + 5], [X + 330, Y + 5]], '#4a3a26', 0.9)), G = [756, 840, 924, 1008];
  moon(776, LOW + 82, 40); kn(924, LOW + 62, 'leslie.model', 'CABINET', { span: 150, tl: 13, ts: 7.4, look: 'chicken', ticks: ['122', '147', '145', 'none'].map((t, i) => [i / 3, t]) }); kn(1008, LOW + 62, 'leslie.drive', 'AMPLIFIER');
  head(724, LOW + 142, 'HORN'); head(724, LOW + 238, 'DRUM'); head(724, LOW + 334, 'MICROPHONES'); [['Slow', 'SLOW'], ['Fast', 'FAST'], ['Up', 'SPEED UP'], ['Down', 'SLOW DOWN']].forEach(([k, t], i) => { kn(G[i], LOW + 178, 'leslie.horn' + k, t); kn(G[i], LOW + 274, 'leslie.drum' + k, t); }); [['dist', 'DISTANCE'], ['angle', 'DIRECTION'], ['spread', 'SPREAD'], ['bal', 'DRUM / HORN']].forEach(([k, t], i) => kn(G[i], LOW + 370, 'leslie.' + k, t));
  const pill = (X, Y, w, path, words) => press(X, Y, w, 24, dev.spec(path).name, () => dev.get(path), () => dev.set(path, dev.spec(path).flag ? !dev.get(path) : (dev.get(path) + 1) % 3), (v) => rect(X, Y, w, 24, v ? '#6b4a22' : '#2a211a', { r: 12, s: v ? LAMP : '#54432f' }) + text(X + w / 2, Y + 15.4, words[v], 8, v ? '#ffe2a8' : '#a8977c', { w: 600 }));
  pill(724, LOW + 440, 156, 'leslie.wheel', ['Mod wheel: no effect', 'Mod wheel: changes speed']); pill(888, LOW + 440, 166, 'leslie.pedal', ['Sustain pedal: no effect', 'Pedal: changes while held', 'Pedal: changes per press']);

  // ---------------------------------------------------------------- the preamplifier and the generator
  p.draw(rect(1074, LOW + 16, 506, 458, '#4c5250', { r: 6, s: '#232726', sw: 2 }), rect(1086, LOW + 28, 482, 434, '#3a403e', { r: 4 }), text(1104, LOW + 52, 'PREAMPLIFIER AND TONE GENERATOR', 9, '#e6e3d6', { at: 'start', ls: 1 }), text(1104, LOW + 65, 'behind the back panel', 7.4, '#aeb3ab', { at: 'start', w: 500 }));
  [['gen.age', 'AGE'], ['gen.click', 'KEY CLICK'], ['gen.rob', 'ROBBING'], ['amp.warm', 'WARMTH'], ['amp.tone', 'TONE'], ['reverb.wet', 'ROOM'], ['reverb.time', 'ROOM SIZE']].forEach(([k, t], i) => kn(1150 + 116 * (i % 4), LOW + (i > 3 ? 204 : 108), k, t, { ink: '#e6e3d6' })); tablet(1473, LOW + 162, ["1' WITH", 'PERC.'], 'KEEP', 'SILENT', 'perc.keep');
  p.draw(rect(1104, LOW + 272, 446, 172, '#191b1a', { r: 6 }), rect(1104, LOW + 346, 446, 9, 'url(#gSilver)', { r: 0 })); [2, 4, 8, 16, 32].forEach((n, i) => { const X = 1152 + 87 * i, Y = LOW + 350, k = n < 9 ? 5 : n < 17 ? 3.4 : 2; let d = ''; for (let j = 0; j <= 192; j++) { const a = j / 96 * Math.PI, r = 34 + k * Math.cos(n * a); d += (j ? 'L' : 'M') + f1(r * Math.sin(a)) + ' ' + f1(r * Math.cos(a)); }
    show('', () => step(dev.ui.wheel, 180), (v) => `<g transform="translate(${X} ${Y}) rotate(${f1(v * 360)})"><path d="${d}Z" fill="url(#gSilver)" stroke="#3b3e40"/>${circle(0, 0, 9, '#4a4d4f')}${rect(-1.5, -24, 3, 12, '#4a4d4f', { r: 1 })}</g>` + rect(X - 4, Y + 42, 8, 34, '#8a5a34', { r: 1 }) + rect(X - 2, Y + 39, 4, 5, '#c9ccd3', { r: 0 })); p.draw(text(X, LOW + 438, n + ' teeth', 7, '#aeb3ab', { w: 500 })); });

  p.home = [0, 0, W, 400]; p.views = [['Console', p.home], ['Drawbars', [306, 10, 988, 240]], ['Leslie', [10, LOW, 1056, 484]], ['Preamplifier', [1064, LOW, 526, 484]]]; return p;
}
