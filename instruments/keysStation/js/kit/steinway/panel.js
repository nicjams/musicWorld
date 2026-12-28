// The front of the grand. A piano has no control panel, so this one is a stage seen from above, with the
// piano on it (its lid, strings and dampers alive, microphones to carry around), beside an ebony board
// with brass knobs for the technician and the engineer, and the lyre with its three pedals.
import { read } from '../../spec.js';
import { circle, esc, line, Panel, rect, text } from '../../panel.js';
import { ANGLE, FRONT, LIDS, MODELS, outline, ROOMS, SOURCES, struts, wire } from './data.js';

const W = 1500, H = 800, S = 236, X0 = 250, Y0 = 218;      // the stage: S units a meter, the keys' back edge at X0, the middle of the piano at Y0
const sx = (z) => X0 - z * S, sy = (x) => Y0 + x * S, at = ([x, z]) => [sx(z), sy(x)], f1 = (v) => Math.round(v * 10) / 10, path = (p, close = true) => 'M' + p.map((q) => at(q).map(f1).join(' ')).join('L') + (close ? 'Z' : '');
const BRASS = '#d9b36a', PALE = '#efe3c8', DIM = '#bda87c', SERIF = 'Georgia, Times New Roman, serif', LO = 21, BLACK = [1, 3, 6, 8, 10], black = (m) => BLACK.includes(m % 12), KEY = 0.0235;
const whites = (m) => { let n = 0; for (let k = LO; k < m; k++) if (!black(k)) n++; return n; }, keyAt = (m) => (whites(m) + (black(m) ? 0 : 0.5) - 26) * KEY;
const MICS = [['close', 'Close', '#ffd27a'], ['player', 'Player', '#8fd0ff'], ['hall', 'Audience', '#ffa08a']], PEDALS = [['soft', 'una corda'], ['sos', 'sostenuto'], ['sustain', 'sustain']];

export function prepare(dev) {
  const ui = dev.ui = { lid: ANGLE[dev.p?.lid ?? 2], hands: new Map(), press: [0, 0, 0], hold: [false, false, false] };
  /** A pedal under the foot (v above 0) or let go; a latched one stays where it was put. */
  dev.pedal = (i, v, latch) => { if (latch !== undefined) ui.hold[i] = latch; ui.press[i] = v; if (i === 0 && latch !== undefined) dev.set('soft', v); else dev.ctl(PEDALS[i][0], v); };
  dev.depth = (i) => { const live = i === 0 ? Math.max(ui.press[0], dev.get('soft') || 0) : Math.max(ui.press[i], i === 2 ? dev.wheels.sustain || 0 : dev.wheels.sos || 0); return Math.max(live, dev.status.ped?.[i] || 0); };
}

const DEFS = `<defs>
<linearGradient id="sBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".35" stop-color="#d8ae5e"/><stop offset=".6" stop-color="#f0d08c"/><stop offset="1" stop-color="#80591f"/></linearGradient>
<radialGradient id="sRim" cx=".35" cy=".28" r=".95"><stop offset="0" stop-color="#ffeebc"/><stop offset=".5" stop-color="#c2954a"/><stop offset="1" stop-color="#5e3f14"/></radialGradient>
<linearGradient id="sEbony" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26221f"/><stop offset=".06" stop-color="#151312"/><stop offset="1" stop-color="#0b0a0a"/></linearGradient>
<radialGradient id="sFloor" cx=".42" cy=".36" r=".85"><stop offset="0" stop-color="#8a5c37"/><stop offset=".6" stop-color="#5d3a22"/><stop offset="1" stop-color="#2c1a10"/></radialGradient>
<linearGradient id="sPlate" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#d9b161"/><stop offset=".5" stop-color="#c0934a"/><stop offset="1" stop-color="#8f682f"/></linearGradient>
<linearGradient id="sBoard" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#d59a55"/><stop offset="1" stop-color="#b57938"/></linearGradient>
<linearGradient id="sLid" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#050506"/><stop offset=".45" stop-color="#33343a"/><stop offset=".55" stop-color="#1a1b1f"/><stop offset="1" stop-color="#060607"/></linearGradient>
<linearGradient id="sPedal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d5a22"/><stop offset=".3" stop-color="#ffe9b0"/><stop offset=".62" stop-color="#cf9f4e"/><stop offset="1" stop-color="#6a4818"/></linearGradient>
<filter id="sSoft" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation="9"/></filter></defs>`;

/** Everything on the stage that does not move, for one model: rim, plate, strings, dampers, keys. */
function piano(k) {
  const m = MODELS[k], rim = outline(m), inner = outline(m, 0.045); let g = '';
  g += `<path d="${path(rim)}" transform="translate(10 14)" fill="#000" opacity=".5" filter="url(#sSoft)"/><path d="${path(rim)}" fill="#0c0c0e" stroke="#4a4c53" stroke-width="1.6"/>`;
  const back = inner.map(([x, z]) => [x, Math.min(z, -0.1)]); g += `<path d="${path(back)}" fill="url(#sBoard)" stroke="#2b1a0c" stroke-width="1.4"/>`; for (let i = 0; i < 26; i++) { const z = -0.5 - i * 0.085; g += `<path d="M${f1(sx(z))} ${f1(sy(-0.72))}l-34 ${f1(1.45 * S)}" stroke="#7a4a1e" stroke-width=".5" opacity=".28" clip-path="url(#sIn${k})"/>`; }
  g = `<clipPath id="sIn${k}"><path d="${path(back)}"/></clipPath>` + g;
  // the iron plate: a frame along the rim, the pin field, and struts between the sections
  const hole = outline(m, 0.125).map(([x, z]) => [x, Math.min(z, -0.36)]); g += `<path fill-rule="evenodd" d="${path(back)}${path(hole)}" fill="url(#sPlate)" stroke="#6b4a1c" stroke-width=".8"/>`;
  for (const q of struts(m)) for (const [c, n] of [['#6b4a1c', 8], ['#cda256', 6]]) g += `<path d="${path(q, false)}" stroke="${c}" stroke-width="${n}"/>`;
  let pins = '', wires = '', bridge = [[], []]; for (let n = 108; n >= LO; n--) { const { a, b, low } = wire(n, k), [ax, ay] = at(a), [bx, by] = at(b); bridge[low ? 1 : 0].push(b); wires += `<path d="M${f1(ax)} ${f1(ay)}L${f1(bx)} ${f1(by)}" stroke="${low ? '#a5673a' : '#e8e6df'}" stroke-width="${low ? 1.7 : 0.8}" opacity="${low ? 0.95 : 0.8}"/>`; for (let i = 0; i < 2; i++) pins += circle(sx(-0.145 - 0.055 * i - 0.018 * (n % 3)), ay + i * 0.8, 1, '#f3efe4'); }
  g += bridge.map((p) => `<path d="${path(p, false)}" fill="none" stroke="#5b3413" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + wires + pins;
  // keys, cheeks and the fallboard
  g += rect(sx(FRONT) + 3, sy(-m.wide / 2) + 3, (FRONT + 0.075) * S - 3, m.wide * S - 6, '#0a0a0b', { r: 2 }); for (const c of [0, 1]) for (let n = LO; n <= 108; n++) if (black(n) === !!c) g += c ? rect(sx(0.09), sy(keyAt(n)) - 1.25, 0.09 * S, 2.5, '#141416', { r: 0.4 }) : rect(sx(0.14), sy(keyAt(n)) - KEY * S / 2 + 0.15, 0.14 * S, KEY * S - 0.3, '#f3efe5', { r: 0.5 });
  g += rect(sx(-0.002), sy(-0.7), 0.05 * S, 1.4 * S, '#1b1a1c', { r: 1, s: '#3c3d44', sw: 0.6 }) + `<text transform="translate(${f1(sx(-0.026))} ${f1(sy(0))}) rotate(90)" y="2.6" font-size="8" letter-spacing="1.2" text-anchor="middle" font-family="${SERIF}" fill="${BRASS}">STEINWAY &amp; SONS</text>`;
  return g;
}

export function build(dev) {
  const p = new Panel(dev, W, H, '#0b0a0a'), ui = dev.ui, now = () => performance.now(), brass = (t, x, y, size = 11, o = {}) => text(x, y, t, size, o.ink || BRASS, { w: 400, font: SERIF, ...o });
  const BW = 938;                                          // the stage's width; the board is right of it
  let planks = ''; for (let i = 0; i < 17; i++) planks += line([[0, i * 47.5 + 8], [BW, i * 47.5 + 8]], 'rgba(20,10,4,.38)', 1) + [0, 1, 2].map((j) => line([[(i * 211 + j * 330) % BW, i * 47.5 + 8], [(i * 211 + j * 330) % BW, i * 47.5 + 55]], 'rgba(20,10,4,.3)', 1)).join('');
  p.draw(DEFS, rect(0, 0, BW, H, 'url(#sFloor)', { r: 0 }), planks);
  const still = [piano(0), piano(1)], wires = [0, 1].map((k) => Array.from({ length: 88 }, (_, i) => wire(LO + i, k)));

  // ---------------------------------------------------------------- the stage
  const lidPath = (k, deg) => { const w = MODELS[k].wide / 2, c = Math.cos(deg * Math.PI / 180) * (deg > 20 ? 0.62 : deg > 5 ? 0.86 : 1); return outline(MODELS[k]).filter((q) => q[1] < 0).concat([[-w, -0.09]]).map(([x, z], i, all) => [-w + (x + w) * c, i === 0 || i === all.length - 1 ? -0.09 : z]); };
  const paint = () => {
    const k = dev.get('model'), st = dev.status, ring = st.ring || [], up = st.up || [], goal = ANGLE[dev.get('lid')]; ui.lid += (goal - ui.lid) * 0.25; if (Math.abs(goal - ui.lid) < 0.2) ui.lid = goal; let g = still[k];
    // dampers: felt heads on the strings, bright when they are lifted; the strings that sound glow
    for (let i = 0; i < 88; i++) {
      const { a, b, low } = wires[k][i], v = ring[i] || 0, [ax, ay] = at(a), [bx, by] = at(b), dx = bx - ax, dy = by - ay; if (v > 0.03) g += `<path d="M${f1(ax)} ${f1(ay)}L${f1(bx)} ${f1(by)}" stroke="${low ? '#ffb45a' : '#fff6d8'}" stroke-width="${f1(1 + 3.2 * v)}" opacity="${f1(0.25 + 0.75 * v)}"/>`;
      if (i < 69) { const u = up[i] || 0, t = 0.09, L = Math.hypot(dx, dy), q = 6.5 * (1 - i / 150), X = ax + dx * Math.max(t, 15 / L), Y = ay + dy * Math.max(t, 15 / L); g += `<path d="M${f1(X)} ${f1(Y)}l${f1(dx / L * 2 * q)} ${f1(dy / L * 2 * q)}" stroke="${u > 0.5 ? BRASS : '#17171a'}" stroke-width="${u > 0.5 ? 2.6 : 2}"/>`; }
    }
    const held = st.down || [...dev.held.values()]; for (const n of held) if (n >= LO && n <= 108) g += rect(sx(black(n) ? 0.09 : 0.14), sy(keyAt(n)) - (black(n) ? 1.3 : 2.1), (black(n) ? 0.09 : 0.14) * S, black(n) ? 2.6 : 4.2, '#ffb23e', { r: 0.5 });
    const lp = lidPath(k, ui.lid), edge = lp.slice(0, 18), open = ui.lid / 38; g += `<path d="${path(lp)}" fill="url(#sLid)" stroke="#7a7c86" stroke-width="1.2" opacity="${f1(0.86 - 0.62 * Math.min(1, open * 1.5))}"/><path d="${path(edge, false)}" fill="none" stroke="${BRASS}" stroke-width="2.4" stroke-linecap="round" opacity=".9"/>`;
    const [hx, hy] = at(lp[10]); g += circle(hx, hy, 9, 'url(#sBrass)', { s: '#3a2608', sw: 1 }) + line([[hx - 3.5, hy - 1.5], [hx, hy - 5], [hx + 3.5, hy - 1.5]], '#3a2608', 1.3) + line([[hx - 3.5, hy + 1.5], [hx, hy + 5], [hx + 3.5, hy + 1.5]], '#3a2608', 1.3); ui.edge = [hx, hy];
    // microphones, two to a stand, with a line from each pair to what it looks at
    for (const [id, name, c] of MICS) {
      const on = dev.get(id + '.on'), x = dev.get(id + '.x'), z = dev.get(id + '.z'), [X, Y] = at([x, z]), mid = at([0, -MODELS[k].long / 2 + 0.2]), a = id === 'close' ? Math.PI / 2 : Math.atan2(mid[1] - Y, mid[0] - X), n = id === 'player' ? 9 : 17, o = on > 0.001 ? 1 : 0.62; let m = '';
      if (on > 0.001 && id !== 'close') m += `<path d="M${f1(X)} ${f1(Y)}L${f1(X + 150 * Math.cos(a - 0.42))} ${f1(Y + 150 * Math.sin(a - 0.42))}L${f1(X + 150 * Math.cos(a + 0.42))} ${f1(Y + 150 * Math.sin(a + 0.42))}Z" fill="${c}" opacity="${f1(0.05 + 0.1 * on)}"/>`;
      m += circle(X, Y, 21, 'rgba(8,7,7,.62)', { s: c, sw: ui.drag?.id === id ? 3 : 1.4 }); for (const s of [-1, 1]) { const mx = X - s * n * Math.sin(a) * 0.55, my = Y + s * n * Math.cos(a) * 0.55; m += `<g transform="translate(${f1(mx)} ${f1(my)}) rotate(${f1(a * 180 / Math.PI)})">${rect(-9, -2.6, 13, 5.2, '#c9ccd2', { r: 2 })}${rect(3, -3.6, 7, 7.2, c, { r: 3 })}</g>`; }
      g += `<g opacity="${o}">${m}${rect(X - 45, Y + 24, 90, 18, 'rgba(8,7,7,.72)', { r: 9 })}${text(X, Y + 37, `${name} ${Math.round(on * 100)}%`, 11.5, c, { w: 600 })}</g>`;
    }
    return g;
  };
  const range = (path) => dev.spec(path), nearest = (x, y) => MICS.map(([id]) => { const [X, Y] = at([dev.get(id + '.x'), dev.get(id + '.z')]); return [Math.hypot(x - X, y - Y), id]; }).sort((a, b) => a[0] - b[0])[0];
  const keyUnder = (x, y) => { const z = (X0 - x) / S, u = (y - Y0) / S; if (z < 0 || z > 0.145 || Math.abs(u) > 26 * KEY) return null; let best = null, d = 1; for (let n = LO; n <= 108; n++) { const e = Math.abs(keyAt(n) - u); if ((black(n) ? z < 0.09 && e < 0.006 : e < KEY / 2) && e < d + (black(n) ? 1 : 0)) { if (black(n)) return n; best = n; d = e; } } return best; };
  const stage = p.pad(0, 0, BW, H, paint, (id, x, y, kind) => {
    if (kind === 'hover') return; if (kind === 'up') { const h = ui.hands.get(id); if (h?.key) dev.off(h.key); ui.hands.delete(id); ui.drag = null; return; }
    if (kind === 'down') { const k = keyUnder(x, y), [d, mic] = nearest(x, y), e = ui.edge || [0, 0]; if (k) { ui.hands.set(id, { key: k }); dev.on(k, Math.min(1, 0.35 + 0.65 * (X0 - x) / S / 0.14)); return; } if (d < 27) ui.hands.set(id, ui.drag = { id: mic }); else if (Math.hypot(x - e[0], y - e[1]) < 26) ui.hands.set(id, ui.drag = { lid: true }); else return; }
    const h = ui.hands.get(id); if (!h) return;
    if (h.key) { const k = keyUnder(x, y); if (k && k !== h.key) { dev.off(h.key); h.key = k; dev.on(k, 0.6); } } else if (h.lid) { const y1 = sy(0.42), y2 = sy(-0.12); dev.set('lid', y > y1 - (y1 - y2) * 0.28 ? 0 : y > y1 - (y1 - y2) * 0.72 ? 1 : 2); } else { const z = (X0 - x) / S, u = (y - Y0) / S, a = range(h.id + '.x'), b = range(h.id + '.z'); dev.set(h.id + '.x', Math.max(a.min, Math.min(a.max, u))); dev.set(h.id + '.z', Math.max(b.min, Math.min(b.max, z))); }
  });
  stage.name = 'Stage';
  p.draw(brass('Drag the microphones. Drag the brass grip to move the lid. Play the keys.', 24, H - 16, 13, { at: 'start', ink: '#e6cfa6', i: true }));

  // the lid from the front: three positions of the stick
  const lx = 26, ly = 588, lid = p.pad(lx, ly, 190, 176, () => {
    const a = ui.lid * Math.PI / 180, L = 122, hx = 30, hy = 112, ex = hx + L * Math.cos(a), ey = hy - L * Math.sin(a), n = dev.get('lid'); let g = '';
    for (const i of [0, 1, 2]) { const b = ANGLE[i] * Math.PI / 180, X = hx + (L + 14) * Math.cos(b), Y = hy - (L + 14) * Math.sin(b); g += circle(X, Y, i === n ? 4.4 : 3, i === n ? BRASS : '#6f5c38'); }
    if (n) { const t = n === 1 ? 0.55 : 0.84, q = [hx + L * t * Math.cos(a), hy - L * t * Math.sin(a)]; g += line([[hx + 100, hy + 2], q], '#8d7447', 2.4); }
    g += rect(hx - 4, hy, 130, 22, '#0b0b0d', { r: 2, s: '#55575f' }) + rect(hx + 10, hy + 15, 102, 4, '#f3efe5', { r: 0.6 }) + [8, 60, 112].map((x) => rect(hx + x - 1, hy + 22, 6, 22, '#0b0b0d', { r: 1, s: '#3f4148' })).join('') + `<path d="M${hx - 4} ${hy}L${f1(ex)} ${f1(ey)}" stroke="#4d4f58" stroke-width="7" stroke-linecap="round"/><path d="M${hx - 4} ${hy}L${f1(ex)} ${f1(ey)}" stroke="#101013" stroke-width="5" stroke-linecap="round"/>`;
    return g + text(95, 168, LIDS[n], 12, PALE, { w: 600 });
  }, (id, x, y, kind) => { if (kind === 'down' || (kind === 'move' && ui.lidding)) { ui.lidding = true; const a = Math.atan2(112 - y, x - 30) * 180 / Math.PI; dev.set('lid', a < 7 ? 0 : a < 27 ? 1 : 2); } else if (kind === 'up') ui.lidding = false; }, { back: rect(0, 0, 190, 176, 'rgba(12,9,7,.78)', { r: 12, s: '#6b5328', sw: 1 }) + `<text x="16" y="24" font-size="13" font-family="${SERIF}" fill="${BRASS}">Lid</text>` }); lid.name = 'Lid';

  // ---------------------------------------------------------------- the ebony board
  p.draw(rect(BW, 0, W - BW, H, 'url(#sEbony)', { r: 0 }), rect(BW, 0, 3, H, '#5d4319', { r: 0 }), rect(BW + 16, 14, W - BW - 32, H - 28, 'none', { r: 10, s: '#6b5328', sw: 1 }));
  const value = (x, y, on) => { const c = p.add({ kind: 'led', x, y }); c.svg = `<g data-c="${c.i}" pointer-events="none"><text class="v" x="${x}" y="${y}" font-size="10.5" fill="${DIM}" text-anchor="middle"></text></g>`; c.value = () => read(dev.spec(on), dev.get(on)); c.show = (el, v) => { el.querySelector('.v').innerHTML = esc(v); }; };
  const knob = (x, y, on, label, r = 15) => { const c = p.knob(x, y, r, on, { look: 'silver', ticks: 11, ink: '#8a7443', gap: 3 }); c.svg = c.svg.replace('url(#gChrome)', 'url(#sRim)').replace('url(#gSilver)', 'url(#sBrass)').replace('#17181b', '#2a1a05').replace('#5a5d64', '#2d1e08').replace('#9a9da4', '#8d6a30'); p.draw(text(x, y + r + 15, label, 11, PALE, { w: 600 })); value(x, y + r + 28, on); return c; };
  const title = (x, y, t, w) => p.draw(brass(t, x, y, 13.5, { at: 'start', i: true }), line([[x + 14 + t.length * 7.2, y - 4], [x + w, y - 4]], '#5d4a26', 0.8)), choice = (x, y, w, on, names) => names.forEach((t, i) => { const c = p.button(x + w * i + w / 2, y, w - 5, 23, null, { look: 'dark', color: '#c79444', face: t, fs: 10.5, faceInk: PALE, name: `${dev.spec(on).name}: ${t}`, press: () => dev.set(on, i), lit: () => (Math.round(dev.get(on)) === i ? 0.62 : 0) }); return c; });
  const L = BW + 34, R = W - 34, col = (i, n = 6) => L + 38 + i * ((R - L - 76) / (n - 1));
  p.draw(brass('Steinway & Sons', L, 48, 25, { at: 'start', ink: '#e8c680' }));
  choice(R - 190, 40, 95, 'model', ['D, 274 cm', 'B, 211 cm']);
  title(L, 84, 'Sound', 330); choice(L, 106, 88, 'sel', SOURCES); knob(L + 312, 107, 'mix', 'Blend', 12); knob(col(4), 107, 'tone', 'Tone', 14); knob(col(5), 107, 'vol', 'Volume', 14);
  const row = (y, name, list, n = 6) => { title(L, y, name, R - L); list.forEach(([on, label], i) => knob(col(i, n), y + 34, on, label)); };
  row(176, 'Hammers and action', [['voice', 'Voicing'], ['touch', 'Touch'], ['felt', 'Felt strip'], ['prep', 'Prepared'], ['action', 'Action noise'], ['damper', 'Damper noise']]);
  row(274, 'Tuning', [['a4', 'A4'], ['stretch', 'Stretch'], ['unison', 'Unisons'], ['temper', 'Temperament'], ['root', 'From key'], ['decay', 'String sustain']]);
  row(372, 'What rings along', [['res', 'Open strings'], ['duplex', 'Duplex'], ['growl', 'Bass growl'], ['body', 'Soundboard'], ['width', 'Width'], ['comp', 'Compressor']]);
  title(L, 470, 'Microphones and room', R - L); [['close.on', 'Close'], ['player.on', 'Player'], ['hall.on', 'Audience'], ['wet', 'Room amount']].forEach(([on, t], i) => knob([col(0), col(1), col(2), col(5)][i], 504, on, t)); ROOMS.forEach((t, i) => p.button(col(3.5) + (i % 2 ? 40 : -40), 492 + 27 * Math.floor(i / 2), 75, 22, null, { look: 'dark', color: '#c79444', face: t, fs: 10, faceInk: PALE, name: `Room: ${t}`, press: () => dev.set('room', i), lit: () => (dev.get('room') === i ? 0.62 : 0) }));

  // ---------------------------------------------------------------- the lyre
  const py = 562, pw = 330, px = L + 6; p.draw(brass('Pedals', L, py + 8, 13.5, { at: 'start', i: true }), brass('press nearer the tip to push further', R, py + 8, 11.5, { at: 'end', i: true, ink: DIM }), line([[L + 60, py + 4], [R - 192, py + 4]], '#5d4a26', 0.8));
  p.draw(`<path d="M${px + 40} ${py + 24}h${pw - 80}l-12 34h-${pw - 104}Z" fill="#131214" stroke="#3a3b42"/>`, rect(px + 14, py + 56, pw - 28, 26, '#17161a', { r: 5, s: '#44464e' }));
  const xs = [px + 75, px + 165, px + 255], feet = new Map(), depth = (y) => Math.max(0.05, Math.min(1, (y - 60) / 96));
  p.pad(px, py + 14, pw, 172, () => xs.map((X, i) => { const v = Math.min(1, dev.depth(i)), x = X - px, y = 60 + 13 * v, l = 84 - 6 * v; return `<path d="M${x - 9} ${f1(y)}h18l4 ${f1(l * 0.42)}q9 ${f1(l * 0.3)} 6 ${f1(l * 0.5)}q-19 12 -38 0q-3 ${f1(-l * 0.2)} 6 ${f1(-l * 0.5)}Z" fill="#000" opacity=".5" transform="translate(${f1(5 - 3 * v)} ${f1(9 - 7 * v)})"/><path d="M${x - 9} ${f1(y)}h18l4 ${f1(l * 0.42)}q9 ${f1(l * 0.3)} 6 ${f1(l * 0.5)}q-19 12 -38 0q-3 ${f1(-l * 0.2)} 6 ${f1(-l * 0.5)}Z" fill="url(#sPedal)" stroke="#4b3310" stroke-width="1"/>${v > 0.02 ? text(x, 50, `${Math.round(v * 100)}%`, 10.5, '#ffd27a', { w: 600 }) : ''}`; }).join(''),
    (id, x, y, kind) => { if (kind === 'hover') return; if (kind === 'down') { const i = xs.findIndex((X) => Math.abs(X - px - x) < 45); if (i < 0) return; feet.set(id, i); } const i = feet.get(id); if (i === undefined) return; if (kind === 'up') { feet.delete(id); if (!ui.hold[i]) dev.pedal(i, 0); else if (i === 0) dev.pedal(0, ui.press[0], true); } else dev.pedal(i, i === 1 ? 1 : depth(y)); }).name = 'Pedals';
  PEDALS.forEach(([, name], i) => { p.draw(brass(name, xs[i], py + 196, 12.5, { i: true, ink: PALE })); p.button(xs[i], py + 211, 44, 15, null, { look: 'dark', color: '#c79444', face: 'hold', fs: 9.5, faceInk: PALE, name: `Hold ${name}`, lit: () => (i === 0 ? dev.get('soft') > 0.02 : ui.hold[i]) ? 0.62 : 0, press: () => { const on = !(i === 0 ? dev.get('soft') > 0.02 : ui.hold[i]); dev.pedal(i, on ? 1 : 0, on); } }); });
  // how the strings are doing, in words and as a row of 88
  const tx = px + pw + 14, tw = R - tx; p.screen(tx, py + 26, tw, 172, () => {
    const st = dev.status, ring = st.ring || [], up = st.up || [], n = ring.filter((v) => v > 0.05).length, free = up.slice(0, 69).filter((v) => v > 0.5).length; let g = rect(0, 0, tw, 172, '#0d0b0a', { r: 8, s: '#4b3c20' }) + brass('Ringing now', 12, 22, 13, { at: 'start', i: true }) + text(tw - 12, 22, `${n} of 88`, 11, PALE, { at: 'end', w: 600 });
    for (let i = 0; i < 88; i++) { const v = ring[i] || 0, x = 10 + i * (tw - 20) / 88; g += rect(x, 112 - 76 * v, (tw - 20) / 88 - 0.5, 76 * v + 1.4, v > 0.02 ? BRASS : '#4a3b20', { r: 0.4 }); if (i < 69) g += rect(x, 118 + 4 * (up[i] || 0), (tw - 20) / 88 - 0.5, 5, up[i] > 0.5 ? '#6d562c' : '#c8c3b6', { r: 0.4 }); }
    return g + text(tw / 2, 152, free ? `${free} dampers lifted` : 'All dampers down', 10.5, PALE, { w: 600 }) ;
  });
  p.home = [0, 0, W, H]; p.views = [['Stage', [0, 0, BW, H]], ['Keys', [150, 20, 330, 500]], ['Voicing and tuning', [BW, 0, W - BW, 452]], ['Microphones and pedals', [BW, 452, W - BW, H - 452]]]; return p;
}
