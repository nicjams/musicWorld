// The panel of all three mallet instruments: the bars seen from above from the player's side, to play with the mouse or
// fingers, the tubes below them, the tray with the mallets, and the settings.
import { circle, line, Panel, rect, text } from '../../panel.js';
import { ahead, column, HEADS, isSharp, nameOf, odd, STUFF } from './bars.js';

export const W = 1640, INK = '#e6e2da', DIM = '#a39e96', ON = '#ffb35c'; const TOP = 14, TUBES = 104, SIDE = 1216, n1 = (x) => Math.round(x * 10) / 10;
/** What a head looks like from the side, at x, y. */
function head(h, x, y, k, id) {
  const r = h.r * k; if (h.kind === 'shaft') return ''; let s = h.kind === 'ball' ? circle(x, y, n1(r), h.color, { s: '#0008', sw: 0.6 }) : `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(r * (h.kind === 'cord' ? 0.86 : 1.12))}" ry="${n1(r)}" fill="${h.color}" stroke="#0007" stroke-width=".6"/>`;
  if (h.kind !== 'ball') for (let i = -3; i <= 3; i++) s += `<path d="M${n1(x + i * r * 0.27)} ${n1(y - r * Math.sqrt(1 - (i * 0.27) ** 2))}q${n1(i * r * 0.1 + r * 0.16)} ${n1(r)} 0 ${n1(2 * r * Math.sqrt(1 - (i * 0.27) ** 2))}" fill="none" stroke="${i & 1 ? '#0004' : '#fff3'}" stroke-width="${h.kind === 'cord' ? 1 : 0.8}"/>`;
  return s + `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(r * 1.12)}" ry="${n1(r)}" fill="url(#${id}Shine)"/>`;
}

/** more(tools): adds what only one of the three has, and returns the height the panel then needs. */
export function build(dev, { KIND, params, rig }, more) {
  const id = KIND.id, bars = rig.bars, keys = Object.keys(bars).map(Number), all = Object.values(bars), low = Math.min(...all.map((b) => b.x - b.w / 2)), high = Math.max(...all.map((b) => b.x + b.w / 2)), far = Math.min(...all.map((b) => b.c - b.l / 2)), near = Math.max(...all.map((b) => b.c + b.l / 2));
  const s = Math.min((SIDE - 64) / (high - low), 540 / (near - far)), X0 = (SIDE - (high - low) * s) / 2 + 4, bw = (high - low) * s, bh = (near - far) * s, px = (x) => X0 + (x - low) * s, pz = (z) => TOP + 14 + (z - far) * s, floor = TOP + 28 + bh, LOW = floor + TUBES + 22, H = LOW + (more ? 272 : 126), p = new Panel(dev, W, H, '#171412'), st = () => dev.status || {}, metal = KIND.motor;
  /** A drawing that changes; it lies under whatever is added after it. */
  const paint = (fn) => { const c = p.add({ kind: 'led' }); c.svg = `<g data-c="${c.i}" pointer-events="none"><g class="m"></g></g>`; c.value = fn; c.show = (el, v) => { (c.g ||= el.querySelector('.m')).innerHTML = v; }; return c; };
  /** One of several, as a row or column of small plates. */
  const choice = (x, y, w, h, path, o = {}) => { const list = o.say || dev.spec(path).list; list.forEach((t, i) => { const bx = o.row ? x + i * (w + 4) : x, by = o.row ? y : y + i * (h + 4); p.hot(bx, by, w, h, () => dev.set(path, i), `${dev.spec(path).name}: ${dev.spec(path).list[i]}`); paint(() => { const on = dev.get(path) === i; return rect(bx, by, w, h, on ? '#4b3a26' : '#26211d', { r: h / 2, s: on ? ON : '#443c34' }) + text(bx + w / 2, by + h / 2 + 3.1, t, 8.6, on ? '#ffdfb4' : DIM, { w: 600 }); }); }); };
  const knob = (x, y, path, label, o = {}) => { p.knob(x, y, o.r || 17, path, { look: o.look || 'dark', ticks: o.ticks || 11, ink: '#8d877e', mark: o.mark || '#ffd9a0', ...o }); p.draw(text(x, y + (o.r || 17) + 17, label, 8.4, INK, { w: 600 })); };
  const light = (x, y, w, h, path, face) => p.button(x, y, w, h, path, { face, fs: 8.6, r: h / 2, color: '#d98a35' }), group = (x, y, w, h, t) => p.draw(rect(x, y, w, h, '#1f1b18', { r: 9, s: '#332c26' }), text(x + 14, y + 17, t, 9, DIM, { at: 'start', ls: 1, w: 700 }));
  p.draw(`<defs><radialGradient id="${id}Shine" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient><linearGradient id="${id}Round" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".12" stop-color="#ffe3c4" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity=".02"/><stop offset=".9" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient><linearGradient id="${id}Tube" x1="0" y1="0" x2="1" y2="0">${(metal ? ['#5f656e', '#d9dde3', '#8b919a', '#3f444b'] : ['#6b5530', '#e6c88a', '#9c7c44', '#4a3a1e']).map((c, i) => `<stop offset="${[0, 0.3, 0.62, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient><linearGradient id="${id}Rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3526"/><stop offset="1" stop-color="#281b13"/></linearGradient></defs>`);

  // ---------------------------------------------------------------- frame, cords and bars
  const order = [...keys].sort((a, b) => isSharp(a) - isSharp(b)), rowEnd = (sharp, first) => { const k = keys.filter((n) => isSharp(n) === sharp); return bars[first ? k[0] : k[k.length - 1]]; };
  p.draw(rect(8, TOP - 6, SIDE - 16, floor + TUBES + 6 - TOP, '#0f0d0c', { r: 12, s: '#2b2520' }));
  const cord = (sharp, side, w, color) => { const a = rowEnd(sharp, true), b = rowEnd(sharp, false), at = (q) => pz(q.c + side * 0.276 * q.l); return line([[px(a.x - a.w) - 6, at(a)], [px(b.x + b.w) + 6, at(b)]], color, w); };
  for (const sharp of [false, true]) for (const side of [-1, 1]) p.draw(cord(sharp, side, 17, '#3a2a1e'), cord(sharp, side, 14, metal ? '#30343a' : '#4c3727'));
  const skin = (k, look, d = 0) => {
    const b = bars[k], w = b.w * s, h = b.l * s, x = px(b.x) - w / 2 + d, y = pz(b.c) - h / 2; let g = '';
    if (metal) for (let i = 1; i < 6; i++) g += `M${n1(x + w * i / 6 + odd(k, i))} ${n1(y + 1)}v${n1(h - 2)}`; else for (let i = 0; i < 6; i++) { const u = x + w * (0.08 + 0.84 * (i + 0.5 + 0.4 * odd(k, i)) / 6), v = w * 0.10; g += `M${n1(u)} ${n1(y + 1)}C${n1(u + v * odd(k, 10 + i))} ${n1(y + h * 0.3)} ${n1(u - v * odd(k, 20 + i))} ${n1(y + h * 0.7)} ${n1(u + v * odd(k, 30 + i))} ${n1(y + h - 1)}`; }
    const node = [-1, 1].map((q) => circle(x + w / 2, pz(b.c + q * 0.276 * b.l), n1(Math.min(2.2, w * 0.06)), metal ? '#5a6068' : '#1b0d08')).join('');
    return rect(x + 1.5, y + (b.y || metal ? 5 : 3), w, h, 'rgba(0,0,0,.5)', { r: 2.5 }) + rect(x, y, w, h, look[0], { r: metal ? 3 : 2 }) + `<path d="${g}" fill="none" stroke="${look[1]}" stroke-width="${metal ? 0.5 : 0.9}" opacity="${metal ? 0.35 : 0.6}"/>` + rect(x, y, w, h, odd(k, 51) > 0 ? look[2] : look[1], { r: 2, o: (0.05 + 0.28 * Math.abs(odd(k, 51))).toFixed(2) }) + rect(x, y, w, h, `url(#${id}Round)`, { r: metal ? 3 : 2 }) + rect(x + 1, y + h - 3, w - 2, 2, look[2], { r: 1, o: 0.55 }) + node;
  };
  let was = -1, bed = ''; paint(() => { const now = dev.p.bar + (dev.sget('names', true) ? 100 : 0); if (now === was) return bed; was = now; const look = STUFF[KIND.bars[dev.p.bar]].look, ink = metal ? '#23272d' : '#f1d9b8'; bed = order.map((k) => (k === order.find(isSharp) ? [-1, 1].map((q) => cord(true, q, 1.8, metal ? '#1d2024' : '#d8cdb8')).join('') : '') + skin(k, look)).join(''); if (now >= 100) for (const k of keys) { const b = bars[k], S = isSharp(k), y = S ? pz(b.c - b.l / 2) + 11 : pz(b.c + b.l / 2) - 7; bed += text(px(b.x), y, nameOf(k).replace(/-?\d+$/, (o) => (k % 12 ? '' : o)), Math.min(8.5, b.w * s * (S ? 0.42 : 0.44)), ink, { w: 600 }); } return bed; });

  // ---------------------------------------------------------------- playing them
  const box = (k) => { const b = bars[k]; return [px(b.x) - b.w * s / 2, pz(b.c) - b.l * s / 2, b.w * s, b.l * s]; }, down = new Map(), play = order.slice().reverse();
  const find = (x, y, loose) => { const inside = play.find((k) => { const [a, b, w, h] = box(k); return x >= a && x <= a + w && y >= b && y <= b + h; }); if (inside || !loose) return inside; let best, d = 9; for (const k of play) { const [a, b, w, h] = box(k), q = Math.max(a - x, x - a - w, 0) + Math.max(b - y, y - b - h, 0); if (q < d) { d = q; best = k; } } return best; };
  const px0 = px(low) - 8, py0 = TOP + 4; let clock = 0; const lap = Math.max(0, bars[rig.lo].l / 2 - bars[rig.lo].c), glow = metal ? '#ff7a2e' : ON;
  p.pad(px0, py0, bw + 16, bh + 24, () => {
    const ring = st().ring || [], up = 12 * dev.octave, flip = ++clock & 1 ? 1 : -1; let q = ''; const lit = new Map(); for (let i = 0; i < ring.length; i += 2) lit.set(ring[i] - up, ring[i + 1]); for (const f of down.values()) lit.set(f.k, Math.max(0.6, lit.get(f.k) || 0));
    if (!lit.size) { clock = 0; return ''; }
    for (const k of order) { const v = lit.get(k); if (!v) continue; const [x, y0, w, h0] = box(k), y = isSharp(k) ? y0 : Math.max(y0, pz(lap)), h = h0 - y + y0, d = v > 0.35 ? flip * v * 0.9 : 0; q += rect(x - px0 + d, y - py0, w, h, glow, { r: 3, o: (0.12 + 0.5 * v * v).toFixed(2), s: '#fff', sw: 1 }); }
    for (const f of down.values()) q += circle(f.x, f.y, 6.5, '#fff3', { s: '#fff', sw: 1 }); return q;
  }, (n, x, y, kind, e) => {
    const lift = () => { if (!down.has(n)) return; down.delete(n); dev.touch(n, 0, 0, 0); }; if (kind === 'up') { lift(); return; } const f = down.get(n); if (kind !== 'down' && !(kind === 'move' && f)) return;
    const k = find(x + px0, y + py0, kind === 'down'), now = performance.now(), fast = f ? Math.hypot(x - f.x, y - f.y) / Math.max(4, now - f.t) : 0; if (f) Object.assign(f, { x, y, t: now }); if (k === undefined || k === f?.k) return;
    if (e.altKey) { dev.ctl('muffle', k + 12 * dev.octave); return; }                                  // a mallet laid on the bar
    const [a, b, w, h] = box(k), v = kind === 'move' ? Math.min(0.95, 0.3 + 0.28 * fast) : e.shiftKey ? 1 : e.pointerType === 'pen' && e.pressure ? Math.max(0.08, e.pressure) : dev.sget('hit', 65) / 100; down.set(n, { k, x, y, t: now }); dev.touch(n, k + 12 * dev.octave + 0.38 * (2 * (x + px0 - a) / w - 1), Math.min(1, Math.max(0, (y + py0 - b) / h)), v);
  });

  // ---------------------------------------------------------------- the tubes of the front row, standing below their bars
  const natural = keys.filter((k) => !isSharp(k)), deep = (TUBES - 16) / 0.80, half = Math.max(...all.map((b) => b.x + b.w / 2)), tr = (k) => 0.41 * bars[k].w; paint(() => {
    const on = dev.p.tubes, ring = st().ring || [], up = 12 * dev.octave, lit = new Map(), y0 = floor + 4; for (let i = 0; i < ring.length; i += 2) lit.set(ring[i] - up, ring[i + 1]); let q = rect(px(low) - 4, y0 - 6, bw + 8, 6, `url(#${id}Rail)`, { r: 2 }); if (!on) return q + text(SIDE / 2, y0 + 50, 'The resonators are taken off', 11, DIM, { w: 400, i: true });
    for (const k of natural) {
      const b = bars[k], r = tr(k) * s, x = px(b.x), air = column(k, tr(k)), bent = air > 0.72, long = Math.min(0.80, Math.max(air + 0.02, 0.2 + 0.5 * Math.abs(b.x / half) ** 2)), h = long * deep, v = lit.get(k) || 0; q += rect(x - r, y0, 2 * r, h, `url(#${id}Tube)`, { r: bent ? r : 1.5 }); if (bent) q += rect(x - r * 0.42, y0, r * 0.84, h - r * 0.7, '#0005', { r: r * 0.4 });
      if (v > 0.03) q += rect(x - r + 1, y0, 2 * r - 2, Math.min(h - 1, air * deep), '#ffcf8a', { r: 1.5, o: (0.65 * v).toFixed(2) });
      if (metal) { const a = (st().turn ?? dev.p.disc * Math.PI / 180) + ahead(k, b.x / half, dev.p.line / 100); q += `<ellipse cx="${n1(x)}" cy="${n1(y0 + 6)}" rx="${n1(r * 0.9)}" ry="${n1(Math.max(0.7, r * 0.55 * Math.abs(Math.sin(a))))}" fill="#7b828b" stroke="#e4e8ec" stroke-width=".6"/>`; }
    } return q + (metal ? line([[px(low) - 8, y0 + 5], [px(high) + 8, y0 + 5]], '#15171a', 1.6) : '');
  });

  // ---------------------------------------------------------------- the mallet tray
  const tx = SIDE + 6, tw = W - tx - 12, list = KIND.mallets, th = Math.min(46, (floor + TUBES - TOP - (metal ? 176 : 58)) / list.length), trayH = 40 + list.length * th; p.draw(rect(tx, TOP - 6, tw, trayH, '#1d1916', { r: 9, s: '#332c26' }), text(tx + 16, TOP + 12, 'MALLET TRAY', 9, DIM, { at: 'start', ls: 1 }), rect(tx + 8, TOP + 24, tw - 16, trayH - 38, '#101a17', { r: 6, s: '#0a0f0d' }));
  list.forEach((m, i) => {
    const h = HEADS[m], y = TOP + 26 + i * th, c = y + th / 2, long = tw - 206, stick = (dy, dx) => { const x1 = tx + 22 + dx, x2 = tx + long + dx; return line([[x1, c + dy], [x2, c + dy]], h.stick, h.kind === 'shaft' ? 5 : 3.2) + line([[x1, c + dy - 0.8], [x2, c + dy - 0.8]], '#fff4', 0.8) + head(h, x2, c + dy, 560, id); };
    p.hot(tx + 10, y, tw - 20, th - 2, () => dev.set('mallet', i), `${h.name} mallets`); paint(() => { const on = dev.p.mallet === i; return (on ? rect(tx + 10, y, tw - 20, th - 3, '#3b3021', { r: 6, s: ON }) : '') + `<g opacity="${on ? 1 : 0.72}">${stick(-th * 0.2, 0)}${stick(th * 0.2, 9)}</g>` + text(tx + long + 34, c + 3, h.name.split(',')[0], 10, on ? '#ffe3bd' : INK, { at: 'start', w: 600 }); });
  });
  const ty = TOP + trayH + 6;
  const names = (x, y) => { p.button(x, y, 92, 22, null, { face: 'Note names', fs: 8.6, r: 11, color: '#d98a35', press: () => dev.sset('names', !dev.sget('names', true)), lit: () => dev.sget('names', true), name: 'Note names on the bars' }); };

  // ---------------------------------------------------------------- the settings
  const G = (x, w, t, y = LOW) => group(x, y, w, 118, t), y = LOW + 66; G(12, 404, 'STROKE'); choice(26, LOW + 34, 84, 20, 'stroke'); [['pos', 'Position'], ['touch', 'Keys feel'], ['knock', 'Knock'], ['human', 'Human timing']].forEach(([k, t], i) => knob(158 + i * 70, y, k, t, k === 'touch' ? { ticks: [[0, 'light'], [0.5, ''], [1, 'heavy']], tl: 12 } : k === 'pos' ? { ticks: [[0, 'center'], [0.55, 'node'], [1, 'end']], tl: 12 } : {}));
  G(422, 322, 'ROLL'); light(467, LOW + 45, 62, 24, 'roll', 'Roll'); knob(546, y, 'rate', 'Speed'); knob(614, y, 'uneven', 'Uneven'); choice(652, LOW + 34, 82, 20, 'feel', { say: ['Both hands', 'Hand to hand', 'Ripple'] });
  G(750, 380, 'BARS'); choice(764, LOW + 34, 92, 20, 'bar', { say: KIND.bars.map((b) => ({ silver: 'Silver', gold: 'Gold', steel: 'Steel' })[b] || STUFF[b].name) }); [['age', 'Age'], ['hum', 'Hum along'], ['stretch', 'Stretch'], ['a4', 'A4']].forEach(([k, t], i) => knob(893 + i * 64, y, k, t, k === 'a4' ? { ticks: [[0, '440'], [1 / 3, '441'], [2 / 3, '442'], [1, '443']], tl: 12 } : {}));
  G(1136, 232, 'RESONATORS'); light(1183, LOW + 45, 68, 24, 'tubes', 'Tubes'); knob(1258, y, 'fit', 'Closeness'); knob(1326, y, 'temp', 'Temperature', { ticks: [[0, '5°'], [0.485, '21°'], [1, '38°']], tl: 12 }); G(1374, 254, 'STRENGTH AND NAMES');
  const hit = { spec: { ...params.pos, name: 'Strength of the mouse', def: 65, min: 10, show: (v) => `${Math.round(v)} %` }, name: 'Strength of the mouse', get: () => dev.sget('hit', 65), set: (v) => dev.sset('hit', v) }; knob(1412, y, hit, 'Mouse'); names(1506, LOW + 45); p.draw(['Shift strikes hard, Alt lays the', 'mallet on a bar and stops it.', 'Slide for a glissando.'].map((t, i) => text(1452, LOW + 78 + i * 12, t, 8.4, DIM, { at: 'start', w: 400 })).join(''));
  // microphones stand beside the bars, under the tray
  const mics = (x, my, w) => { const h = floor + TUBES - my; group(x, my, w, h, 'MICROPHONES AND ROOM'); const a = my + 36, b = my + h - 26; ['close', 'player', 'over', 'hall'].forEach((k, i) => { p.slider(x + 30 + i * 44, b, a, k, { w: 20, h: 12 }); p.draw(text(x + 30 + i * 44, b + 18, ['Close', 'Player', 'Over', 'Hall'][i], 8.4, INK, { w: 600 })); }); const cy = my + (h > 130 ? 62 : 48), r = h > 130 ? 17 : 14; [['width', 'Width'], ['wet', 'Reverb'], ['vol', 'Volume']].forEach(([k, t], i) => knob(x + 214 + i * 66, cy, k, t, { r, look: k === 'vol' ? 'silver' : 'dark' })); choice(x + 184, cy + (h > 130 ? 56 : 38), 51, 18, 'room', { row: true, say: ['Dry', 'Studio', 'Recital', 'Hall'] }); };
  mics(tx, ty, tw); const last = more?.({ p, dev, st, paint, choice, knob, light, group, top: LOW + 124, line, rect, text, circle });
  p.home = [0, 0, W, H]; p.views = [['Bars', [0, 0, SIDE, floor + TUBES + 14]], ['Mallets and microphones', [SIDE, 0, W - SIDE, floor + TUBES + 14]], ['Settings', [0, LOW - 6, W, H - LOW + 6]], ...(last || [])]; return p;
}
