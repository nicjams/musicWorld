// The harmonium as its player sees it, from behind the keys: bellows at the far side, the lid with its
// fretwork, the keys, and the board of stops. Below it, the same box with the lid off.
import { circle, line, Panel, rect, text } from '../../panel.js';
import { DRONES, NOTES, rig, SHRUTI, SPACES, SWARAS, TUNINGS, VOICES } from './data.js';

const W = 1400, H = 1130, GOLD = '#f3dca4', DIM = '#cfa878', DARK = '#2b1408', BONE = '#efe4cb', BRASS = 'url(#hBrass)', f1 = (x) => Math.round(x * 10) / 10, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), BLACK = [1, 3, 6, 8, 10];
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- wood, brass, cloth
/** A tile of wood: long wandering grain, arches where the plank was cut flat, and pores. */
function wood(id, w, h, seed, base, dark, pale, arches = 2) {
  const r = seeded(seed); let s = `<rect width="${w}" height="${h}" fill="${base}"/>`; const wave = (y, a, k, o, color) => { let d = `M0 ${f1(y)}`; for (let i = 1; i <= 6; i++) { const x = i * w / 6; d += `S${f1(x - w / 12)} ${f1(y + (i === 6 ? 0 : a * (r() - 0.5)))} ${f1(x)} ${f1(i === 6 ? y : y + a * (r() - 0.5))}`; } s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f1(k)}" opacity="${o.toFixed(2)}"/>`; };
  for (let i = 0; i < 9; i++) wave(r() * h, 14, 8 + 22 * r(), 0.10 + 0.10 * r(), r() < 0.5 ? dark : pale); for (let i = 0; i < h / 3.4; i++) wave(i * 3.4 + 3 * r(), 5, 0.5 + 1.3 * r() * r(), 0.16 + 0.34 * r(), r() < 0.8 ? dark : pale);
  for (let a = 0; a < arches; a++) { const x = w * (0.2 + 0.6 * r()), y = h * (0.25 + 0.5 * r()), way = r() < 0.5 ? 1 : -1; for (let i = 1; i < 9; i++) { const q = i * 26 * (1 + 0.2 * r()), t = i * h * 0.045; s += `<path d="M${f1(x - way * 320)} ${f1(y - t * 1.5)}Q${f1(x + way * q)} ${f1(y - t)} ${f1(x + way * (q + 24))} ${f1(y)}Q${f1(x + way * q)} ${f1(y + t)} ${f1(x - way * 320)} ${f1(y + t * 1.5)}" fill="none" stroke="${dark}" stroke-width="${f1(0.8 + r())}" opacity=".26"/>`; } }
  for (let i = 0; i < w * h / 420; i++) { const x = r() * w, y = r() * h; s += `<path d="M${f1(x)} ${f1(y)}h${f1(3 + 9 * r())}" stroke="${dark}" stroke-width=".5" opacity=".34"/>`; }
  return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${s}</pattern>`;
}
export const JALI = 'M0 0H28V28H0ZM14 2.6C15.6 7 18.4 8 21 7C20 9.6 21 12.4 25.4 14C21 15.6 20 18.4 21 21C18.4 20 15.6 21 14 25.4C12.4 21 9.6 20 7 21C8 18.4 7 15.6 2.6 14C7 12.4 8 9.6 7 7C9.6 8 12.4 7 14 2.6Z';
const DEFS = `<defs>${wood('hTeak', 700, 170, 11, '#9d5a28', '#4c200a', '#d79a58')}${wood('hTop', 760, 150, 29, '#a8642e', '#54250c', '#e0a765', 3)}${wood('hRose', 520, 120, 5, '#4a2011', '#1c0a04', '#86462a', 1)}${wood('hRaw', 640, 180, 41, '#b98750', '#7a4c22', '#e2ba83')}
<linearGradient id="hBrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".3" stop-color="#d8ab4c"/><stop offset=".55" stop-color="#a87626"/><stop offset=".8" stop-color="#e0b85c"/><stop offset="1" stop-color="#7a5216"/></linearGradient>
<radialGradient id="hKnob" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#cf9f42"/><stop offset="1" stop-color="#6d4712"/></radialGradient>
<radialGradient id="hWood" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="#8f4a2c"/><stop offset=".5" stop-color="#4b1d0e"/><stop offset="1" stop-color="#190703"/></radialGradient>
<radialGradient id="hBone" cx=".38" cy=".3" r=".9"><stop offset="0" stop-color="#fffdf3"/><stop offset=".6" stop-color="#eadcb9"/><stop offset="1" stop-color="#b59c6a"/></radialGradient>
<linearGradient id="hShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".20"/><stop offset=".25" stop-color="#fff" stop-opacity=".03"/><stop offset=".8" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>
<linearGradient id="hWhite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9ad94"/><stop offset=".12" stop-color="#f3ecdb"/><stop offset=".93" stop-color="#fffaf0"/><stop offset="1" stop-color="#cfc3a8"/></linearGradient>
<linearGradient id="hDown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d7f62"/><stop offset=".3" stop-color="#e2d2ac"/><stop offset="1" stop-color="#f4e3b4"/></linearGradient>
<linearGradient id="hBlack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151213"/><stop offset=".8" stop-color="#373133"/><stop offset=".86" stop-color="#5a5254"/><stop offset="1" stop-color="#121011"/></linearGradient>
<pattern id="hCloth" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#65111f"/><path d="M0 1.5H6M0 4.5H6" stroke="#8d2434" stroke-width="1"/><path d="M1.5 0V6M4.5 0V6" stroke="#43091a" stroke-width=".9"/><circle cx="3" cy="3" r=".7" fill="#d9a441" opacity=".6"/></pattern>
<pattern id="hJali" width="28" height="28" patternUnits="userSpaceOnUse"><path d="${JALI}" fill="#2a1006" fill-rule="evenodd" transform="translate(.6 1.2)" opacity=".8"/><path d="${JALI}" fill="#a4602b" fill-rule="evenodd"/><path d="${JALI.slice(13)}" fill="none" stroke="#e1a768" stroke-width=".6" opacity=".7"/><circle cx="0" cy="0" r="1.8" fill="#5b2a10"/><circle cx="28" cy="0" r="1.8" fill="#5b2a10"/><circle cx="0" cy="28" r="1.8" fill="#5b2a10"/><circle cx="28" cy="28" r="1.8" fill="#5b2a10"/></pattern>
</defs>`;
const board = (x, y, w, h, fill = 'url(#hTeak)', r = 6) => rect(x, y, w, h, fill, { r, s: '#2a1006', sw: 1.4 }) + rect(x, y, w, h, 'url(#hShade)', { r }) + `<path d="M${x + r} ${y + 1.4}H${x + w - r}" stroke="#ffe0ac" stroke-width="1" opacity=".5"/>`;
/** A cut line in the wood: dark with a lit edge under it. */
const cut = (d, k = 1.6) => `<path d="${d}" fill="none" stroke="#2f1206" stroke-width="${k}" stroke-linecap="round" opacity=".75"/><path d="${d}" fill="none" stroke="#f0bd7c" stroke-width="${k * 0.5}" stroke-linecap="round" opacity=".6" transform="translate(.5 1.2)"/>`;
/** A carved vine from x0 to x1, as two paths: a wave, and a leaf in every bend. The model in the room carves the same. */
export function vineLines(x0, x1, y, a = 7, n = Math.round((x1 - x0) / 34)) { const s = (x1 - x0) / n; let d = `M${x0} ${y}`, leaf = ''; for (let i = 0; i < n; i++) { const k = i & 1 ? 1 : -1, x = x0 + i * s; d += `Q${f1(x + s / 2)} ${f1(y + k * a * 2)} ${f1(x + s)} ${y}`; leaf += `M${f1(x + s * 0.5)} ${f1(y + k * a)}q${f1(s * 0.2)} ${f1(-k * a * 1.7)} ${f1(s * 0.42)} ${f1(-k * a * 1.1)}q${f1(-s * 0.1)} ${f1(k * a * 1.2)} ${f1(-s * 0.42)} ${f1(k * a * 1.1)}`; } return [d, leaf]; }
export function lotusLines(x, y, r) { let d = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, p = (q, b) => `${f1(x + q * Math.cos(b))} ${f1(y + q * Math.sin(b))}`; d += `M${p(r * 0.32, a)}Q${p(r * 0.8, a - 0.3)} ${p(r, a)}Q${p(r * 0.8, a + 0.3)} ${p(r * 0.32, a)}`; } return d; }
const vine = (...o) => { const [d, leaf] = vineLines(...o); return cut(d) + cut(leaf, 1.1); }, lotus = (x, y, r) => circle(x, y, r * 1.12, 'rgba(30,10,2,.28)') + cut(lotusLines(x, y, r), 1.3) + circle(x, y, f1(r * 0.24), BRASS, { s: '#4e330a', sw: 0.6 });
const screw = (x, y, r = 3) => circle(x, y, r, 'url(#hKnob)', { s: '#4e330a', sw: 0.5 }) + line([[x - r * 0.6, y - r * 0.4], [x + r * 0.6, y + r * 0.4]], '#4e330a', 0.8);

// ---------------------------------------------------------------- the stops
/** [setting, name above the knob, small line, a drone]. Drones and main stops alternate, as on many nine-stop boxes. */
export const stopsOf = (dev) => {
  const p = dev.p, dr = DRONES[p.droneSet], drone = (i) => ['d' + i, dr.at ? NOTES[dr.at[i] % 12] : dr.say[i], dr.at ? 'DRONE' : NOTES[(((p.sa + dr.sa[i]) % 12) + 12) % 12], true];
  if (!p.voice) return [drone(0), ['bass', 'BASS', '16′'], drone(1), ['male', 'MALE', '8′'], drone(2), p.third ? ['female', 'MALE 2', '8′'] : ['female', 'FEMALE', '4′'], drone(3), ['trem', 'TREMOLO', ''], drone(4)];
  return [['basson', '④ BASSON', '8′'], ['clairon', '③ CLAIRON', '4′'], ['bourdon', '② BOURDON', '16′'], ['cor', '① COR ANGLAIS', '8′'], ['express', 'EXPRESSION', 'E', true], [null, 'GRAND JEU', 'G', true], ['flute', '① FLÛTE', '8′'], ['clarinette', '② CLARINETTE', '16′'], ['fifre', '③ FIFRE', '4′'], ['hautbois', '④ HAUTBOIS', '8′'], ['celeste', 'CÉLESTE', '16′'], ['trem', 'TREMBLANT', 'T', true]];
};
export const FULL = ['basson', 'clairon', 'bourdon', 'cor', 'flute', 'clarinette', 'fifre', 'hautbois'], SLOTS = 12;

export function build(dev) {
  const p = new Panel(dev, W, H, '#120805'), ui = { b: 0.2, p: 0, fill: 0.8, grab: null, down: new Map() }, st = () => dev.status || {}, ease = (k, goal, q = 0.35) => (ui[k] += ((Number.isFinite(goal) ? goal : ui[k]) - ui[k]) * q); p.draw(DEFS);
  /** A control with its own drawing. set(x, y) takes a click or drag inside the box and answers with a new value. */
  const own = (x, y, w, h, path, paint, set, name) => { let hold = false; const c = p.screen(x, y, w, h, () => rect(0, 0, w, h, 'transparent') + paint(), { name, touch: (a, b, kind) => { if (kind === 'down') hold = true; else if (kind === 'up') { hold = false; return; } if (hold) dev.set(path, set(a, b)); } }); c.b = p.bind(path); return c; };
  const press = (x, y, w, h, svg, lit, act, name) => { const c = p.add({ kind: 'button', x, y, w, h, press: act, name, o: {} }); c.svg = `<g class="ctl btn" data-c="${c.i}" tabindex="0" role="button">${svg}</g>`; c.value = () => (lit() ? 1 : 0); c.show = (el, v) => { (c.g ||= el.querySelector('.lit'))?.setAttribute('opacity', v); el.setAttribute('aria-label', name); el.setAttribute('aria-pressed', v > 0); }; return c; };
  /** A bone tile that lights amber when chosen. */
  const tile = (x, y, w, h, label, lit, act, o = {}) => press(x, y, w, h, rect(x, y + 1.5, w, h, 'rgba(0,0,0,.4)', { r: 4 }) + rect(x, y, w, h, 'url(#hBone)', { r: 4, s: '#5a3a18', sw: 0.8 }) + `<g class="lit" opacity="0">${rect(x + 0.8, y + 0.8, w - 1.6, h - 1.6, '#f0a836', { r: 3.4 })}</g>` + text(x + w / 2, y + h / 2 + (o.size || 9) * 0.36, label, o.size || 9, DARK, { max: o.max }), lit, act, o.name || label);
  const knob = (x, y, path, label, o = {}) => { const s = dev.spec(path), mid = s.min < 0 ? 0.5 : null, c = p.knob(x, y, 14, path, { look: 'silver', ink: '#3a1c0a', ticks: Array.from({ length: 11 }, (_, i) => [i / 10, null, i % 5 === 0 || (mid && i === 5)]), ...o }); c.svg = c.svg.replaceAll('#gChrome', '#hKnob').replaceAll('#gSilver', '#hBrass').replaceAll('#5a5d64', '#4e330a').replaceAll('#9a9da4', '#7a5216').replaceAll('#17181b', '#1d0c03'); p.draw(text(x, y + 30, label, 8, '#34180a')); return c; };

  // ---------------------------------------------------------------- bellows
  p.draw(rect(0, 0, W, 150, '#1d100a', { r: 0 }), `<ellipse cx="700" cy="150" rx="690" ry="60" fill="#000" opacity=".5"/>`);
  const TOP = 8, BASE = 146, BW = 40, TRAVEL = 60, folds = () => {
    if (ui.grab === null) ease('b', st().b); const y0 = TOP + BW + TRAVEL * ui.b, n = 7, s = (BASE - y0) / n, x0 = 74, x1 = 1326; let d = '';
    for (let i = 0; i < n; i++) { const y = y0 + i * s, m = y + s / 2, out = 5 + 5 * (1 - ui.b); d += `<path d="M${x0} ${f1(y)}L${f1(x0 - out)} ${f1(m)}H${f1(x1 + out)}L${x1} ${f1(y)}Z" fill="#7b1a26"/><path d="M${f1(x0 - out)} ${f1(m)}L${x0} ${f1(y + s)}H${x1}L${f1(x1 + out)} ${f1(m)}Z" fill="#3a0911"/><path d="M${f1(x0 - out)} ${f1(m)}H${f1(x1 + out)}" stroke="#e2b765" stroke-width="1.2" opacity=".8"/>`; }
    const y = y0 - BW; return d + `<g transform="translate(0 ${f1(y)})">${rect(56, 3, 1288, BW, 'rgba(0,0,0,.45)', { r: 6 })}${board(56, 0, 1288, BW, 'url(#hRose)')}${rect(66, 6, 1268, BW - 12, 'none', { r: 4, s: '#c9973f', sw: 0.9 })}${carved}</g>`;
  }, carved = vine(110, 470, 20, 5) + vine(930, 1290, 20, 5) + lotus(88, 20, 11) + lotus(1312, 20, 11) + `<path d="M590 26C590 8 610 9 640 9H760C790 9 810 8 810 26" fill="none" stroke="#2b1408" stroke-width="9" opacity=".5"/><path d="M590 24C590 6 610 7 640 7H760C790 7 810 6 810 24" fill="none" stroke="url(#hBrass)" stroke-width="7"/>` + [590, 810].map((x) => circle(x, 25, 8, 'url(#hKnob)', { s: '#4e330a', sw: 0.8 })).join('');
  p.pad(0, 0, W, 150, folds, (id, x, y, kind) => { if (kind === 'down') ui.grab = { y, b: ui.b }; else if (kind === 'up') { ui.grab = null; return; } if (!ui.grab || kind === 'hover') return; ui.b = clamp(ui.grab.b + (y - ui.grab.y) / TRAVEL, 0, 1); dev.ctl('bellows', ui.b); }, { back: rect(0, 0, W, 150, 'transparent') });

  // ---------------------------------------------------------------- the lid
  p.draw(board(24, 146, 1352, 166, 'url(#hTop)', 8), rect(38, 158, 1324, 142, 'none', { r: 6, s: '#4c200a', sw: 1.2 }), rect(40.5, 160.5, 1319, 137, 'none', { r: 5, s: '#e6ae6c', sw: 0.6 }), [[52, 172], [1348, 172], [52, 286], [1348, 286]].map(([x, y]) => lotus(x, y, 8)).join(''));
  const GX = 292, GW = 816, grille = rect(GX - 8, 170, GW + 16, 118, 'url(#hRose)', { r: 6, s: '#200b04', sw: 1.2 }) + rect(GX, 178, GW, 102, 'url(#hCloth)', { r: 3 }) + rect(GX, 178, GW, 102, 'url(#hJali)', { r: 3, s: '#2a1006', sw: 1.4 }); p.draw(grille);
  own(GX, 178, GW, 102, 'lid', () => { const w = GW * (1 - dev.p.lid / 100) * 0.94; return `<g transform="translate(${f1(GW - w - 16)} 0)">${board(0, 0, f1(w + 16), 102, 'url(#hTop)', 3)}${rect(7, 30, 6, 42, 'url(#hBrass)', { r: 3, s: '#4e330a', sw: 0.6 })}${w > 190 ? text(w / 2 + 10, 55, 'LID SHUTTER', 9, '#4a210b', { ls: 1.6 }) : ''}</g>`; }, (x) => 100 * clamp(x / GW, 0, 1), 'Lid and grille open');
  // the gauge
  const GA = [166, 229, 46], turn = (kpa) => -130 + 260 * clamp(kpa / 1.6, 0, 1), at = (r, a) => [GA[0] + r * Math.sin(a * Math.PI / 180), GA[1] - r * Math.cos(a * Math.PI / 180)], arc = (a, b, r, color, k) => { const [x, y] = at(r, a), [q, z] = at(r, b); return `<path d="M${f1(x)} ${f1(y)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f1(q)} ${f1(z)}" fill="none" stroke="${color}" stroke-width="${k}"/>`; };
  p.draw(circle(GA[0] + 1, GA[1] + 4, GA[2] + 9, 'rgba(20,6,0,.45)'), circle(GA[0], GA[1], GA[2] + 8, 'url(#hKnob)', { s: '#4e330a', sw: 1 }), circle(GA[0], GA[1], GA[2], '#f7efdb', { s: '#6d4712', sw: 1.2 }), arc(turn(0.2), turn(1.05), 36, '#7c9a5a', 3), arc(turn(1.05), turn(1.6), 36, '#b4442f', 3), arc(turn(0), turn(0.2), 36, '#b9ad94', 3));
  for (let i = 0; i <= 16; i++) { const a = turn(i / 10); p.draw(line([at(39, a), at(i % 4 ? 41.5 : 43.5, a)], '#3b2a16', i % 4 ? 0.6 : 1.1)); if (i % 4 === 0) { const q = at(27, a); p.draw(text(q[0], q[1] + 2.6, (i / 10).toFixed(1).replace(/^0/, ''), 7.4, '#3b2a16')); } } p.draw(text(GA[0], GA[1] + 24, 'kPa', 7, '#6d5a3a'), text(GA[0], GA[1] + 34, 'AIR', 6.4, '#6d5a3a', { ls: 1 }));
  p.screen(GA[0] - 44, GA[1] - 44, 88, 88, () => `<g transform="rotate(${f1(turn(ease('p', st().p ?? 0)))} 44 44)"><path d="M42.6 54L43.4 9H44.6L45.4 54Z" fill="#8a1c14"/></g>${circle(44, 44, 5, 'url(#hKnob)', { s: '#4e330a', sw: 0.6 })}`);
  // who pumps
  p.draw(text(1236, 188, 'BELLOWS', 9, '#3a1a08', { ls: 1.6 })); tile(1140, 198, 94, 26, 'BY ITSELF', () => dev.p.auto, () => dev.set('auto', true), { name: 'Pumps by itself' }); tile(1238, 198, 94, 26, 'BY HAND', () => !dev.p.auto, () => dev.set('auto', false), { name: 'You pump: drag the bellows, or use the wheel' });
  press(1140, 236, 192, 40, rect(1140, 239, 192, 40, 'rgba(20,6,0,.4)', { r: 20 }) + rect(1140, 236, 192, 40, 'url(#hBrass)', { r: 20, s: '#4e330a', sw: 1 }) + `<g class="lit" opacity="0">${rect(1140, 236, 192, 40, 'rgba(255,250,220,.4)', { r: 20 })}</g>` + text(1236, 260.5, 'ONE STROKE', 11, '#3a2104', { ls: 1.4 }), () => (st().inflow || 0) > 0.6, () => dev.ctl('pump', 1), 'One stroke of the bellows');

  // ---------------------------------------------------------------- keys
  const KY = 340, KH = 152, KX = 116, KW = 1168, UNIT = KW / 25, white = [], black = []; { let n = 0; for (let k = rig.lo; k <= rig.hi; k++) if (BLACK.includes(k % 12)) black.push([k, n * UNIT]); else white.push([k, n++ * UNIT]); }
  p.draw(board(24, 310, 1352, 190, 'url(#hTeak)', 4), rect(KX - 10, KY - 8, KW + 20, KH + 14, '#0d0503', { r: 4, s: '#2a1006', sw: 1.4 }));
  const STEP = 1.5, keysAt = () => dev.p.scale * STEP, hit = (x, y) => { x -= keysAt(); if (y < KH * 0.62) for (const [k, q] of black) if (Math.abs(x - q) < UNIT * 0.31) return k; return white[clamp(Math.floor(x / UNIT), 0, white.length - 1)][0]; };
  p.pad(KX, KY, KW, KH, () => {
    const dn = (k) => dev.held.has(k); let s = ''; for (const [k, x] of white) { const d = dn(k); s += `<path d="M${f1(x + 0.8)} 0H${f1(x + UNIT - 0.8)}V${KH - 5}q0 5 -5 5H${f1(x + 5.8)}q-5 0 -5 -5Z" fill="url(#${d ? 'hDown' : 'hWhite'})"/>${rect(x + 2, KH - (d ? 9 : 12), UNIT - 4, d ? 2 : 4, d ? '#a8843c' : '#d9ccb0', { r: 1 })}`; if (k % 12 === 0) s += text(x + UNIT / 2, KH - 18, 'C' + (k / 12 - 1), 8, '#a39271'); }
    for (const [k, x] of black) { const d = dn(k), w = UNIT * 0.56, h = KH * 0.6 + (d ? 2 : 0); s += rect(x - w / 2 + 2, 0, w, h + (d ? 2 : 6), 'rgba(0,0,0,.4)', { r: 3 }) + rect(x - w / 2, -3, w, h + 3, 'url(#hBlack)', { r: 3, s: '#050404', sw: 0.8 }); if (d) s += rect(x - w / 2 + 3, h * 0.72, w - 6, 3, '#e3aa3f', { r: 1.5 }); } return `<g transform="translate(${keysAt()} 0)">${s}</g>`;
  }, (id, x, y, kind) => { const was = ui.down.get(id); if (kind === 'hover') return; if (kind === 'up') { if (was !== undefined) dev.off(was); ui.down.delete(id); return; } const k = hit(x, y); if (k === was) return; if (was !== undefined) dev.off(was); ui.down.set(id, k); dev.on(k, clamp(0.45 + 0.55 * y / KH, 0.3, 1)); }, { back: rect(0, 0, KW, KH, 'transparent') });
  // the scale changer runs above the keys, the coupler is a lever beside them
  const SX = 380, SW = 640; p.draw(rect(SX - 12, 316, SW + 24, 14, 'url(#hBrass)', { r: 7, s: '#4e330a', sw: 0.8 }), rect(SX, 321, SW, 4, '#1b0c03', { r: 2 }), text(SX - 22, 327, 'SCALE CHANGER', 9, GOLD, { at: 'end', ls: 1 }), [SX - 6, SX + SW + 6].map((x) => screw(x, 323, 2.6)).join(''));
  own(SX - 12, 312, SW + 24, 22, 'scale', () => { let s = ''; for (let i = -6; i <= 6; i++) s += rect(12 + SW * (i + 6) / 12 - 0.5, 5, 1, 3, '#3a2104', { r: 0 }); const x = 12 + SW * (dev.p.scale + 6) / 12; return s + rect(x - 24, 1.5, 48, 19, 'rgba(0,0,0,.4)', { r: 5 }) + rect(x - 24, 0.5, 48, 19, 'url(#hBone)', { r: 5, s: '#4e330a', sw: 1 }) + text(x, 14, (dev.p.scale > 0 ? '+' : dev.p.scale < 0 ? '−' : '') + Math.abs(dev.p.scale), 10.5, DARK); }, (x) => Math.round(clamp((x - 12) / SW, 0, 1) * 12) - 6, 'Scale changer');
  { const c = p.screen(SX + SW + 26, 314, 200, 18, () => text(0, 13, `KEY C SOUNDS ${NOTES[(dev.p.scale + 12) % 12]}`, 9, GOLD, { at: 'start', ls: 0.6 })); c.name = 'Scale changer'; }
  p.draw(text(66, 352, 'COUPLER', 8.5, GOLD, { ls: 0.6 }), rect(56, 366, 20, 100, 'url(#hBrass)', { r: 10, s: '#4e330a', sw: 0.8 }), rect(63, 374, 6, 84, '#1b0c03', { r: 3 }), screw(66, 370, 2), screw(66, 462, 2));
  own(34, 366, 64, 100, 'coupler', () => { const y = [50, 82, 18][dev.p.coupler]; return text(6, 21, '+8', 8.5, GOLD, { at: 'start' }) + text(6, 53, 'OFF', 7.4, DIM, { at: 'start' }) + text(6, 85, '−8', 8.5, GOLD, { at: 'start' }) + rect(29, y - 5, 28, 12, 'rgba(0,0,0,.45)', { r: 6 }) + rect(27, y - 6, 28, 12, 'url(#hBrass)', { r: 6, s: '#4e330a', sw: 0.8 }) + circle(51, y, 9, 'url(#hWood)', { s: '#120502', sw: 0.8 }); }, (x, y) => (y < 34 ? 2 : y < 66 ? 0 : 1), 'Coupler');
  p.draw(lotus(1334, 372, 15), lotus(1334, 452, 15), cut('M1334 394V430', 2));

  // ---------------------------------------------------------------- the front with its stops
  p.draw(board(16, 500, 1368, 150, 'url(#hTeak)', 8), rect(34, 512, 1332, 126, 'none', { r: 8, s: '#c9973f', sw: 1.1 }), rect(38, 516, 1324, 118, 'none', { r: 6, s: '#4c200a', sw: 1.1 }), vine(150, 1250, 628, 2.6, 44));
  for (const x of [72, 1328]) p.draw(lotus(x, 530, 9), rect(x - 20, 548, 40, 74, 'url(#hBrass)', { r: 6, s: '#4e330a', sw: 0.8 }), screw(x - 13, 555), screw(x + 13, 555), screw(x - 13, 615), screw(x + 13, 615), `<path d="M${x - 11} 568C${x - 11} 606 ${x + 11} 606 ${x + 11} 568" fill="none" stroke="#2b1408" stroke-width="7" opacity=".45" transform="translate(1.5 3)"/><path d="M${x - 11} 568C${x - 11} 606 ${x + 11} 606 ${x + 11} 568" fill="none" stroke="url(#hKnob)" stroke-width="5.5"/>`);
  for (let i = 0; i < SLOTS; i++) {
    const c = p.add({ kind: 'button', x: 700, y: 575, w: 40, h: 40, o: {}, press: () => { const s = stopsOf(dev)[i]; if (!s) return; if (s[0]) dev.set(s[0], !dev.get(s[0])); else { const on = !FULL.every((k) => dev.p[k]); for (const k of FULL) dev.set(k, on); } } });
    // out toward the player is down the drawing: the rod shows, the knob comes nearer and throws a longer shadow
    c.svg = `<g class="ctl btn" data-c="${c.i}" tabindex="0" role="button"><g class="m"></g></g>`;
    c.value = () => { const all = stopsOf(dev), s = all[i]; if (!s) return ''; const on = s[0] ? dev.get(s[0]) : FULL.every((k) => dev.p[k]), n = all.length, x = f1(700 + (i - (n - 1) / 2) * (n > 9 ? 101 : 130)); return [x, on ? 1 : 0, s[1], s[2], s[3] ? 1 : 0].join('|'); };
    c.show = (el, v) => {
      const [X, on, name, sub, pale] = v.split('|'), all12 = dev.p.voice > 0, x = +X, out = +on; el.setAttribute('aria-label', name || 'No stop'); el.setAttribute('aria-pressed', out > 0); c.name = name; let s = '';
      if (v) {
        const y = out ? 599 : 576, r = out ? 19 : 16.5, body = +pale ? 'url(#hBone)' : 'url(#hWood)';
        s = rect(x - 48, 520, 96, 104, 'transparent') + text(x, 535, name, all12 ? 8.6 : 10.5, out ? '#fff1c9' : GOLD, { ls: 0.3 }) + (sub ? text(x, 546, sub, 8, DIM) : '') + circle(x, 572, 15, 'url(#hBrass)', { s: '#4e330a', sw: 0.8 }) + circle(x, 572, 8, '#120502');
        if (out) s += `<path d="M${x - 5} 572H${x + 5}V${y}H${x - 5}Z" fill="url(#hBrass)" stroke="#2b1408" stroke-width=".6"/>`;
        s += circle(x + (out ? 4 : 1.5), y + (out ? 9 : 3.5), r, 'rgba(15,4,0,.42)') + circle(x, y, r, body, { s: '#120502', sw: 0.9 }) + circle(x, y, f1(r * 0.68), 'none', { s: +pale ? '#a98f5c' : '#8a4a2c', sw: 1.2 }) + circle(x, y, f1(r * 0.46), +pale ? 'url(#hWood)' : 'url(#hBone)', { s: '#4e330a', sw: 0.7 });
      }
      (c.m ||= el.querySelector('.m')).innerHTML = s;
    };
  }

  // ---------------------------------------------------------------- the lid off: reeds, air, tuning, room
  const Y = 676, box = (x, w, title) => { p.draw(board(x, Y, w, 440, 'url(#hRaw)', 6), rect(x + 8, Y + 8, w - 16, 20, 'url(#hRose)', { r: 4 }), text(x + w / 2, Y + 22, title, 10, GOLD, { ls: 2 })); };
  p.draw(rect(6, 662, W - 12, 462, 'url(#hRose)', { r: 8, s: '#c9973f', sw: 0.8 })); box(16, 566, 'REEDS'); box(590, 262, 'AIR'); box(860, 314, 'TUNING'); box(1182, 202, 'ROOM');
  p.draw(rect(28, Y + 36, 542, 168, '#3b1c0c', { r: 4, s: '#200b04', sw: 1 }));
  const reeds = () => {
    // each bank is a row of brass frames, longer for low notes; a reed that sounds glows, and the scale changer moves the keys to other reeds
    const q = dev.p, on = new Set(); for (const n of dev.held.values()) { on.add(n); const c = n + [0, -12, 12][q.coupler]; if (q.coupler && c >= rig.lo && c <= rig.hi && n >= rig.lo && n <= rig.hi) on.add(c); } let s = '';
    const rows = q.voice ? [['16′', (k) => (k < 65 ? q.bourdon : q.clarinette || q.celeste), -12], ['8′', (k) => (k < 65 ? q.cor || q.basson : q.flute || q.hautbois), 0], ['4′', (k) => (k < 65 ? q.clairon : q.fifre), 12]] : [['BASS', () => q.bass, -12], ['MALE', () => q.male, 0], [q.third ? 'MALE 2' : 'FEMALE', () => q.female, q.third ? 0 : 12]];
    rows.forEach(([name, open, oct], j) => { const y0 = 4 + j * 55; s += text(4, y0 + 24, name, 7, DIM, { at: 'start' }); for (let k = rig.lo; k <= rig.hi; k++) { const x = 44 + (k - rig.lo) * 11.8, l = 12 + 34 * 2 ** (-(k + oct - 36) / 26), lit = open(k) && on.has(k - q.scale); s += rect(x, y0, 9.4, f1(l + 5), open(k) ? '#c89a42' : '#7b5c2b', { r: 1.2 }) + rect(x + 2.6, y0 + 4, 4.2, f1(l - 2), lit ? '#fff4c0' : open(k) ? '#80591b' : '#4d3614', { r: 0.8 }) + (lit ? rect(x - 0.6, y0 - 0.6, 10.6, f1(l + 6.2), 'none', { r: 1.6, s: '#ffd36b', sw: 1.4 }) : ''); } }); return s;
  };
  p.screen(30, Y + 38, 538, 164, reeds);
  const row = (y, x0, dx, list) => list.forEach(([path, label, o], i) => knob(x0 + i * dx, y, path, label, o)); row(Y + 246, 62, 68, [['bassLvl', 'BASS, 16′'], ['maleLvl', 'MALE, 8′'], ['thirdLvl', 'THIRD, 4′'], ['droneLvl', 'DRONES'], ['buzz', 'BUZZ'], ['speak', 'QUICKNESS'], ['beat', 'APART'], ['age', 'AGE']]);
  row(Y + 320, 62, 68, [['sag', 'SAG'], ['touch', 'TOUCH'], ['bend', 'BEND'], ['tremRate', 'TREM SPEED'], ['tremDepth', 'TREM DEPTH'], ['keyNoise', 'KEY NOISE'], ['airNoise', 'HISS'], ['pumpNoise', 'BELLOWS']]);
  p.draw(text(36, Y + 390, '3RD INDIAN', 8.5, '#34180a', { at: 'start' })); ['FEMALE, OCTAVE UP', 'SECOND MALE'].forEach((t, i) => tile(106 + i * 128, Y + 374, 122, 24, t, () => dev.p.third === i, () => dev.set('third', i), { name: 'Third bank: ' + t.toLowerCase() }));
  p.draw(text(374, Y + 390, 'STOPS', 8.5, '#34180a', { at: 'start' })); ['INDIAN', 'EUROPEAN'].forEach((t, i) => tile(412 + i * 78, Y + 374, 74, 24, t, () => dev.p.voice === i, () => dev.set('voice', i), { name: VOICES[i] }));

  // the reservoir inside, and its spring
  p.draw(rect(602, Y + 36, 238, 118, '#2a130a', { r: 4, s: '#200b04', sw: 1 }));
  p.screen(604, Y + 38, 234, 114, () => { const f = clamp(ease('fill', st().fill, 0.3), 0, 1.15), y = 92 - 56 * f, n = 5, s = (98 - y) / n, inn = clamp(st().inflow || 0, 0, 4); let d = ''; for (let i = 0; i < n; i++) { const q = y + i * s; d += `<path d="M44 ${f1(q)}L36 ${f1(q + s / 2)}L44 ${f1(q + s)}H190L198 ${f1(q + s / 2)}L190 ${f1(q)}Z" fill="${i & 1 ? '#6b1822' : '#7f2230'}" stroke="#d9a94f" stroke-width=".6"/>`; } const z = (y - 14) / 6; let sp = `M117 ${f1(y - 6)}`; for (let i = 0; i < 6; i++) sp += `L${i & 1 ? 103 : 131} ${f1(y - 6 - z * (i + 0.5))}`; return `<path d="${sp}L117 8" fill="none" stroke="#c7cad0" stroke-width="2.2"/>` + d + rect(34, y - 7, 166, 7, 'url(#hBrass)', { r: 2 }) + rect(30, 98, 174, 7, 'url(#hRaw)', { r: 1 }) + text(8, 14, 'RESERVOIR', 7.5, DIM, { at: 'start' }) + text(226, 14, `${f1(f * (dev.p.voice && dev.p.express ? 0.7 : dev.p.reserve))} L`, 9, GOLD, { at: 'end' }) + (inn > 0.1 ? `<path d="M${f1(28 - 10 * Math.min(1, inn))} 101h12m-5 -4l5 4l-5 4" fill="none" stroke="#ffd36b" stroke-width="1.6"/>` : ''); });
  row(Y + 196, 628, 62, [['depth', 'DEPTH'], ['speed', 'STROKES'], ['force', 'PRESSURE'], ['reserve', 'SIZE']]); knob(628, Y + 270, 'leak', 'LEAKS');
  p.draw(text(664, Y + 262, 'A KEY THAT PUMPS', 8.5, '#34180a', { at: 'start' })); ['NONE', 'B2', 'C3', 'F6'].forEach((t, i) => tile(664 + i * 43, Y + 270, 40, 22, t, () => dev.p.pumpKey === i, () => dev.set('pumpKey', i), { size: 8.5, name: 'Key that pumps: ' + t }));
  p.draw(text(602, Y + 336, 'THE DRONES SOUND', 8.5, '#34180a', { at: 'start' })); ['WHILE YOU PLAY', 'UNTIL STOPPED'].forEach((t, i) => tile(602 + i * 120, Y + 344, 116, 24, t, () => dev.p.droneRun === i, () => dev.set('droneRun', i), { name: 'Drones sound: ' + t.toLowerCase() }));
  p.draw(['Wheel: more air, or the bellows', 'themselves when you pump by hand.'].map((t, i) => text(602, Y + 396 + i * 12, t, 9.5, '#2b1408', { at: 'start', w: 400 })).join(''));

  // tuning: the system, Sa, the ten notes that have two forms, the drones
  TUNINGS.forEach((t, i) => tile([872, 926, 972, 1044, 1112][i], Y + 38, [50, 42, 68, 64, 50][i], 24, i === 4 ? 'PYTHAG.' : t.toUpperCase(), () => dev.p.tune === i, () => dev.set('tune', i), { size: 8, name: t + ' tuning' }));
  p.draw(text(872, Y + 84, 'SA', 11, '#34180a', { at: 'start' })); { const w = 27; let n = 0; const list = NOTES.map((t, i) => (BLACK.includes(i) ? [i, t, 896 + n * w - 10, true] : [i, t, 896 + n++ * w, false])); for (const [i, t, x, b] of list.sort((a, c) => a[3] - c[3])) press(x, Y + 72, b ? 20 : w - 1, b ? 40 : 66, rect(x, Y + 72, b ? 20 : w - 1, b ? 40 : 66, b ? 'url(#hBlack)' : 'url(#hWhite)', { r: 3, s: '#2a1006', sw: 0.8 }) + `<g class="lit" opacity="0">${rect(x + 1, Y + 73, (b ? 20 : w - 1) - 2, (b ? 40 : 66) - 2, '#f0a836', { r: 2.4 })}</g>` + text(x + (b ? 10 : (w - 1) / 2), Y + (b ? 104 : 130), t, b ? 7.4 : 9, b ? '#fff' : DARK), () => dev.p.sa === i, () => dev.set('sa', i), 'Sa on ' + t); }
  knob(1130, Y + 98, 'a4', 'A4');
  p.draw(text(872, Y + 162, 'SHRUTI: THE LOW OR THE HIGH FORM OF A NOTE', 8.5, '#34180a', { at: 'start' }));
  SHRUTI.forEach((s, i) => { if (!s) return; const n = i - (i > 7 ? 2 : 1), x = 886 + n * 29.2, path = 's' + i, c = p.screen(x - 13, Y + 168, 26, 62, () => { const hi = dev.p[path], on = dev.p.tune === 2; return `<g opacity="${on ? 1 : 0.45}">${rect(0, 0, 26, 62, 'transparent')}${rect(7, 14, 12, 34, 'url(#hBrass)', { r: 6, s: '#4e330a', sw: 0.7 })}${rect(11, 19, 4, 24, '#1b0c03', { r: 2 })}${circle(13, hi ? 21 : 41, 7, 'url(#hBone)', { s: '#4e330a', sw: 0.8 })}${text(13, 9, SWARAS[i], 8, '#34180a')}${text(13, 59, dev.p.tune === 2 ? signed(1200 * Math.log2(s[hi ? 2 : 1]) - 100 * i) : '', 7.4, '#4a2812')}</g>`; }, { touch: (a, b, kind) => { if (kind === 'down') { dev.set(path, !dev.p[path]); if (dev.p.tune !== 2) dev.set('tune', 2); } } }); c.b = p.bind(path); });
  p.draw(text(872, Y + 262, 'THE FIVE DRONES OF THE INDIAN STOPS', 8.5, '#34180a', { at: 'start' })); DRONES.forEach((d, i) => tile(872, Y + 270 + i * 29, 290, 24, d.name, () => dev.p.droneSet === i, () => dev.set('droneSet', i), { size: 10, name: 'Drones: ' + d.name }));
  p.draw(['Drones have no keys, so the scale changer leaves', 'them, and Sa, where they are.'].map((t, i) => text(872, Y + 378 + i * 13, t, 9.5, '#2b1408', { at: 'start', w: 400 })).join(''));

  SPACES.forEach((t, i) => tile(1194, Y + 40 + i * 30, 178, 25, t.toUpperCase(), () => dev.p.space === i, () => dev.set('space', i), { name: t })); row(Y + 166, 1222, 61, [['room', 'AMOUNT'], ['width', 'WIDTH'], ['volume', 'VOLUME']]);
  p.draw(rect(1206, Y + 222, 154, 196, 'url(#hRose)', { r: 77, s: '#c9973f', sw: 1 }), lotus(1283, Y + 288, 44), text(1283, Y + 366, 'HARMONIUM', 14, GOLD, { ls: 2 }), text(1283, Y + 384, '42 KEYS, C TO F', 8, DIM, { ls: 1 }));

  p.home = [0, 0, W, 656]; p.views = [['Keys and stops', [0, 306, W, 350]], ['Bellows and lid', [0, 0, W, 330]], ['Reeds and air', [6, 662, 852, 462]], ['Tuning and room', [852, 662, 542, 462]]]; return p;
}
const signed = (c) => (Math.round(c) > 0 ? '+' : Math.round(c) < 0 ? '−' : '') + Math.abs(Math.round(c));
