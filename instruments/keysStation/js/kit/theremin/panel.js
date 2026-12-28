// The Etherwave seen from the player's place, with the air around it to play in. One unit is one
// millimeter: across is the distance to the pitch rod, up is the height of the hand over the volume loop.
import { circle, line, Panel, rect, text } from '../../panel.js';
import { heightOf, loudAt, pitchAt, placeOf, ROOTS, SCALES } from './data.js';

const W = 1000, H = 1000, AIR = [0, 58, W, 446], ROD = 790, LOOP = 560, CAB = [285, 742, 508, 594], MID = (CAB[0] + CAB[1]) / 2;
const GLOW = '#818cf8', PALE = '#c9cefb', INK = '#e4e6f7', DIM = '#7f86b5', SHEET = '#0e1122', CARD = '#181c36', FILL = '#262c52';
const note = (m) => ROOTS[((m % 12) + 12) % 12], f1 = (x) => Math.round(x * 10) / 10, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** What the hands are doing, and the ways to say so: ui.on is the power switch of the field. */
export function prepare(dev) {
  const ui = dev.ui = { on: false, inside: false, x: 0, y: 0, d: 300, h: 0, fingers: new Map(), said: {} };
  const side = (x) => (dev.sget('left', false) ? 2 * MID - x : x), say = (c, v) => { if (ui.said[c] !== v) { ui.said[c] = v; dev.ctl(c, v); } };
  ui.side = side;
  /** Tell the engine where the hands are. */
  ui.play = () => { if (!ui.on || !ui.inside) return; dev.touch(0, pitchAt(dev.p, ui.d), clamp(ui.h / 450, 0.01, 1), dev.p.steady ? 0.85 : loudAt(dev.p, ui.h)); };
  ui.reach = (x, y) => { ui.x = x; ui.y = y; ui.d = Math.abs(ROD - side(x)); ui.h = LOOP - y; ui.inside = true; ui.play(); };
  ui.lift = () => { if (!ui.inside) return; ui.inside = false; ui.fingers.clear(); dev.touch(0, 0, 0, 0); say('key', 0); say('vib', 0); };
  ui.power = (on) => { if (!on) ui.lift(); ui.on = on; };
  /** Pointers over the air. A mouse or pen plays while it hovers; with fingers the one farther from the rod is the volume hand. */
  ui.air = (id, x, y, kind, e) => {
    const start = !ui.on && kind === 'down'; if (start) ui.power(true); if (!ui.on) return; const X = AIR[0] + x, Y = AIR[1] + y;
    if (e.pointerType !== 'touch') { ui.reach(X, Y); if (kind === 'down' && !start) say(dev.p.click === 0 ? 'key' : dev.p.click === 1 ? 'vib' : '', 1); if (kind === 'up') { say('key', 0); say('vib', 0); } return; }
    const F = ui.fingers; if (kind === 'up') { F.delete(id); if (![...F.values()].some((f) => f.pitch)) ui.lift(); return; }
    if (kind === 'down') { const other = [...F.values()].find((f) => f.pitch), far = other && Math.abs(ROD - side(X)) > Math.abs(ROD - side(other.x)); if (other && !far) other.pitch = false; F.set(id, { pitch: !far }); }
    const f = F.get(id); if (!f) return; f.x = X; f.y = Y; const p = [...F.values()].find((q) => q.pitch), v = [...F.values()].find((q) => !q.pitch) || p; if (p) ui.reach(p.x, v.y);
  };
  dev.wrote = () => ui.play(); dev.loaded = () => ui.play();       // a turned knob bends the tone of a resting hand, as it does on the real one
  globalThis.addEventListener?.('keydown', (e) => key(e, 1), true); globalThis.addEventListener?.('keyup', (e) => key(e, 0), true); globalThis.addEventListener?.('blur', ui.lift);
  /** Space and V belong to the theremin only while a hand is in its field. */
  const key = (e, down) => {
    if (!ui.on || !ui.inside || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea, select')) return; const c = { Space: 'key', KeyV: 'vib', Escape: 'off' }[e.code]; if (!c) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (c === 'off') { if (down) ui.power(false); } else if (!e.repeat) say(c, down);
  };
}

/** Text that is only made again when what it shows has changed. */
const memo = (key, make) => { let was, out; return () => { const k = JSON.stringify(key()); if (k !== was) { was = k; out = make(); } return out; }; };

/** The rod, the loop and the lines of equal pitch. */
function scene(dev) {
  const p = dev.p, x = dev.ui.side, lines = dev.sget('lines', true), names = dev.sget('names', true), tones = SCALES[p.scale][1], top = AIR[1], end = AIR[1] + AIR[3]; let s = '', near = 0, last = -99;
  let zero = 720; while (zero > 200 && pitchAt(p, zero) < 5 + 12 * p.octave) zero -= 5; if (zero < 715) { const a = x(ROD - zero), b = x(ROD - 720 - 200); s += rect(Math.min(a, b), top, Math.abs(a - b), AIR[3], '#05060d', { r: 0, o: 0.5 }); if (names) s += text(x(ROD - zero - 24), end - 12, 'zero beat', 8, DIM, { w: 400 }); }
  if (lines) for (let m = Math.floor(pitchAt(p, 0)); m >= 24; m--) {
    const d = placeOf(p, m); if (d === null) continue; const X = x(ROD - d), deg = (((m - p.root) % 12) + 12) % 12, own = tones.includes(deg), root = deg === 0, room = d - near; if (!root && room < 3.5) continue; near = d;
    s += `<path d="M${f1(X)} ${top + 26}V${end}" stroke="${root ? PALE : GLOW}" stroke-width="${root ? 1.3 : 0.8}" opacity="${root ? 0.6 : own ? 0.32 : 0.1}"/>`;
    const below = root ? null : placeOf(p, m - deg); if (!names || !own || d - last < 13 || (tones.length > 11 && ![0, 2, 4, 7, 9].includes(m % 12)) || (below !== null && below - d < 13)) continue; last = d;   // leave room for the root
    s += text(X, top + 19, note(m), root ? 11 : 8, root ? INK : DIM, { w: root ? 700 : 400 }) + (root ? text(X + 5.5 + 2.5 * (note(m).length - 1), top + 21.5, Math.floor(m / 12) - 1, 6.5, PALE, { at: 'start', w: 400 }) : '');
  }
  if (names && !p.steady) for (const [v, t] of [[0.1, 'pp'], [0.3, 'p'], [0.55, 'mf'], [0.8, 'f']]) { const y = LOOP - heightOf(p, v), a = (q) => (x(0) ? W - q : q); if (y > top + 40) s += text(a(22), y + 3, t, 9, DIM, { i: true, w: 400 }) + line([[a(36), y], [a(58), y]], DIM, 0.8); }
  const tube = (d, w = 9.5) => `<path d="${d}" fill="none" stroke="#3b3e47" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#c6cad3" stroke-width="${w * 0.66}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w * 0.2}" stroke-linecap="round" transform="translate(-1 -1.2)"/>`, nut = (a, y, w, h) => rect(Math.min(x(a), x(a + w)), y, w, h, 'url(#gSilver)', { r: 1.5, s: '#4a4d55', sw: 0.5 });
  s += tube(`M${x(CAB[1] + 8)} 556H${x(ROD - 9)}Q${x(ROD)} 556 ${x(ROD)} 546V${end + 8}`, 10) + `<path d="M${x(ROD)} ${end + 6}V94" stroke="url(#rod${dev.sget('left', false) ? 'L' : 'R'})" stroke-width="9.5"/>` + rect(x(ROD) - 5.4, 88, 10.8, 13, '#15161a', { r: 3 }) + nut(ROD - 8, 520, 16, 14) + nut(CAB[1] - 1, 548, 14, 16);
  s += tube(`M${x(CAB[0] - 4)} 546L${x(120)} 543C${x(30)} 541 ${x(30)} 577 ${x(120)} 576C${x(170)} 576 ${x(225)} 590 ${x(CAB[0] - 4)} 566`) + nut(CAB[0] - 13, 538, 14, 15) + nut(CAB[0] - 13, 558, 14, 16);
  return s;
}

/** The hands, and the tone where it stands in the field. */
function hands(dev) {
  const ui = dev.ui, st = dev.status, x = ui.side, Y = (y) => y - AIR[1], sounding = st.level > 0.002; let s = '';
  if (sounding || (ui.on && ui.inside)) {
    const d = st.hz > 5 ? placeOf(dev.p, st.pitch) : null, v = clamp(st.level || 0, 0, 1);
    if (d !== null) { const X = f1(x(ROD - d)), o = f1(0.25 + 0.75 * Math.sqrt(v)); s += `<g opacity="${o}">${rect(X - 9, 26, 18, AIR[3] - 26, 'url(#beam)', { r: 0 })}<path d="M${X} 26V${AIR[3]}" stroke="#eef0ff" stroke-width="1.4"/></g>`; }
    if (!ui.inside && st.loud > 0.01) { const y = Y(LOOP - heightOf(dev.p, Math.min(0.9, st.loud))); s += orb(x(165), y, 12, 0.5); }
  }
  if (!ui.on) return s + text(MID, 200, 'Click the air to switch on', 24, INK, { w: 400 }) + text(MID, 228, 'Then only move: nearer to the rod is higher, nearer to the loop is softer.', 12.5, PALE, { w: 400 }) + text(MID, 247, 'With two fingers, the one by the rod is pitch and the other is volume.', 12.5, DIM, { w: 400 });
  if (ui.inside) { const v = clamp(st.loud || 0, 0, 1), y = Y(ui.y); s += `<path d="M${f1(x(165))} ${f1(y + 16)}V${AIR[3]}" stroke="${GLOW}" stroke-width="1" stroke-dasharray="2 5" opacity=".6"/>` + orb(x(165), y, 11, 0.35 + 0.4 * v) + orb(ui.x, y, 13 + 5 * v, 0.5 + 0.5 * v); }
  return s;
}
const orb = (x, y, r, o) => `<g opacity="${f1(o)}"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 2.4)}" fill="url(#orb)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 0.5)}" fill="none" stroke="#eef0ff" stroke-width="1.4"/></g>`;

/** A needle for how far the tone is from the nearest note; it also works while the tone is muted. */
function tuner(dev) {
  const st = dev.status, live = st.hz > 16 && (st.level > 0.002 || dev.ui.inside), m = live ? Math.round(st.pitch) : 0, c = live ? Math.round((st.pitch - m) * 100) : 0, tip = (a, r) => [120 + r * Math.sin(a * Math.PI / 180), 74 + r * -Math.cos(a * Math.PI / 180)]; let s = '';
  for (let k = -50; k <= 50; k += 10) s += line([tip(k, 60), tip(k, k % 50 ? 64 : 68)], k ? DIM : INK, k ? 1 : 1.8); const good = live && Math.abs(c) <= 5; s += line([tip(c, 28), tip(c, 62)], live ? (good ? '#8df0c0' : '#ffc06b') : '#3a4070', 2);
  if (live) { const [n, sharp] = note(m); s += text(32, 40, n, 26, INK, { at: 'end', w: 400 }) + (sharp ? text(33, 30, sharp, 15, INK, { at: 'start', w: 400 }) : '') + text(34, 43, Math.floor(m / 12) - 1, 11, PALE, { at: 'start', w: 400 }); } else s += text(24, 40, '–', 26, DIM, { w: 400 });
  return s + text(236, 26, live ? `${c > 0 ? '+' : c < 0 ? '−' : ''}${Math.abs(c)} cents` : dev.ui.on && dev.ui.inside ? 'zero beat' : '', 11, good ? '#8df0c0' : PALE, { at: 'end', w: 400 }) + text(236, 41, live ? `${st.hz.toFixed(1)} Hz` : '', 10, DIM, { at: 'end', w: 400 });
}

export function build(dev) {
  const p = new Panel(dev, W, H, SHEET), ui = dev.ui; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  p.draw(`<defs><radialGradient id="airy" cx=".55" cy=".95" r="1"><stop offset="0" stop-color="#272c5c"/><stop offset=".55" stop-color="#151935"/><stop offset="1" stop-color="#0c0e1e"/></radialGradient><radialGradient id="orb"><stop offset="0" stop-color="#e3e6ff"/><stop offset=".25" stop-color="${GLOW}" stop-opacity=".75"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient>
<linearGradient id="beam"><stop offset="0" stop-color="${GLOW}" stop-opacity="0"/><stop offset=".5" stop-color="${GLOW}" stop-opacity=".6"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></linearGradient><linearGradient id="ash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3bd85"/><stop offset="1" stop-color="#bd8d54"/></linearGradient><linearGradient id="lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0d09c"/><stop offset="1" stop-color="#d6ab6e"/></linearGradient>
${[['R', ROD], ['L', 2 * MID - ROD]].map(([n, x]) => `<linearGradient id="rod${n}" gradientUnits="userSpaceOnUse" x1="${x - 4.8}" y1="0" x2="${x + 4.8}" y2="0"><stop offset="0" stop-color="#555964"/><stop offset=".3" stop-color="#fff"/><stop offset=".55" stop-color="#b4b9c4"/><stop offset="1" stop-color="#454953"/></linearGradient>`).join('')}</defs>`, rect(0, 0, W, 642, 'url(#airy)', { r: 0 }));

  // the cabinet, front on: a base with the black panel, and a lid that narrows upward
  const [a, b, t, u] = CAB, lid = t + 19; p.draw(rect(MID - 8, u, 16, 48, 'url(#gGray)', { r: 0 }), rect(MID - 30, u, 60, 7, '#17181b', { r: 1 }), rect(a, lid, b - a, u - lid, 'url(#ash)', { r: 3 }), `<path d="M${a} ${lid}L${a + 9} ${t}H${b - 9}L${b} ${lid}Z" fill="url(#lid)"/>`);
  for (let i = 0; i < 26; i++) { const y = t + 2 + (u - t - 5) * rnd(), x = a + 10 + 200 * rnd(), l = 120 + 220 * rnd(), q = 5 * rnd() - 2.5; p.draw(`<path d="M${f1(x)} ${f1(y)}q${f1(l / 2)} ${f1(q)} ${f1(Math.min(l, b - 6 - x))} 0" fill="none" stroke="#8a5a26" stroke-width="${f1(0.4 + 0.7 * rnd())}" opacity=".28"/>`); }
  p.draw(line([[a, lid], [b, lid]], 'rgba(70,40,12,.55)', 0.9)); const X = MID - 156, Y = lid + 3, w = 312; p.draw(rect(X, Y, w, 60, '#111214', { r: 1.5, s: '#2c2e33', sw: 0.6 }), rect(X + 8, Y + 44, 76, 10, '#f1f1f1', { r: 0 }), text(X + 46, Y + 51.8, 'ETHERWAVE', 7.6, '#111214', { i: true, w: 800, ls: 0.5 }), text(X + w - 12, Y + 53, 'moog', 11, '#f1f1f1', { at: 'end', w: 700 }));

  const view = memo(() => [dev.p, dev.sys], () => scene(dev)), scenery = p.screen(0, 0, W, 642, view); scenery.svg = scenery.svg.replace('class="ctl screen"', 'pointer-events="none"');
  p.pad(...AIR, () => hands(dev), ui.air, { back: rect(0, 0, AIR[2], AIR[3], 'transparent', { r: 0 }) });
  const face = (k, on) => ['pitch', 'volume', 'waveform', 'brightness'].includes(k) && p.knob(on, Y + 28, 14, k, { ink: '#f1f1f1', label: k.toUpperCase(), ly: -20.5, size: 6, ticks: 11, gap: 1 }); ['volume', 'pitch', 'waveform', 'brightness'].forEach((k, i) => face(k, X + 118 + 54 * i));
  p.draw(text(X + 46, Y + 7.5, 'POWER', 6, '#f1f1f1')); p.button(X + 46, Y + 25, 36, 22, null, { name: 'Power of the field', r: 2, lit: () => ui.on, press: () => ui.power(!ui.on), color: '#ff5a4a', face: 'O\u2002I', fs: 9 });

  // above the air: the tuner, and what is drawn in the field
  p.screen(380, 2, 250, 54, () => tuner(dev));
  const tick = (x, w, name, get, set) => p.button(x, 28, w, 22, null, { r: 11, color: GLOW, face: name, fs: 9.5, name, lit: () => (get() ? 0.55 : 0), press: () => { set(!get()); ui.play(); } }), sys = (k, d) => [() => dev.sget(k, d), (v) => dev.sset(k, v)];
  tick(700, 80, 'Note lines', ...sys('lines', true)); tick(785, 72, 'Names', ...sys('names', true)); tick(882, 104, 'Left-handed', ...sys('left', false));
  p.screen(14, 12, 350, 36, () => { const v = Math.round((dev.wheels.mod || 0) * 100), bar = dev.p.bar; return text(0, 13, ui.on ? 'On. Esc switches off.' : 'Off', 10.5, ui.on ? PALE : DIM, { at: 'start', w: 400 }) + text(0, 29, `${bar < 2 ? `Space ${bar ? 'plays' : 'mutes'}, ` : ''}V adds vibrato, wheel sets it${v ? ` (${v}%)` : ''}`, 10.5, DIM, { at: 'start', w: 400 }); });

  // ---------------------------------------------------------------- the sound and the helps
  const card = (x, y, w, title) => p.draw(rect(x, y, w, 158, CARD, { r: 14 }), text(x + 16, y + 21, title, 11.5, INK, { at: 'start', w: 600 }));
  const knob = (x, y, path, label) => p.knob(x, y + 62, 15, path, { ring: 13, ringColor: GLOW, mark: PALE, ink: PALE, label, ly: 35, size: 8.4 });
  const choose = (x, y, w, path, label) => { const s = dev.spec(path), list = s.list || Array.from({ length: s.max - s.min + 1 }, (_, i) => { const v = s.min + i; return path !== 'octave' ? String(v) : v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} octave${Math.abs(v) > 1 ? 's' : ''}` : 'As it is'; }); p.draw(text(x + w / 2, y - 6, label, 8.4, PALE, { w: 600 })); p.screen(x, y, w, 24, () => rect(0, 0, w, 24, FILL, { r: 12 }) + text(12, 16.5, '‹', 14, PALE) + text(w - 12, 16.5, '›', 14, PALE) + text(w / 2, 15.6, list[dev.get(path) - s.min], 9.6, INK, { w: 400 }), { touch: (px, py, kind) => { if (kind === 'down') { const n = list.length; dev.set(path, s.min + (dev.get(path) - s.min + (px < w / 3 ? n - 1 : 1)) % n); } } }); };
  const row = (x, y, list, gap = 56) => list.forEach(([path, label], i) => knob(x + gap * i, y, path, label)), A = 656, B = 828;
  card(10, A, 196, 'Oscillators'); row(48, A, [['sub', 'Octave below'], ['wander', 'Wander'], ['lock', 'Coupling']], 60); choose(26, A + 122, 164, 'range', 'Pitch range');
  card(216, A, 246, 'Amplifier'); row(250, A, [['bass', 'Bass'], ['treble', 'Treble'], ['drive', 'Drive'], ['bodyAmt', 'Body']], 59); choose(232, A + 122, 214, 'body', 'Body sounds like');
  card(472, A, 298, 'Echo and reverb'); row(504, A, [['echo', 'Echo'], ['echoTime', 'Time'], ['echoFeed', 'Repeats'], ['reverb', 'Reverb'], ['decay', 'Length']], 58.5); choose(608, A + 122, 146, 'room', 'Reverb kind');
  card(780, A, 210, 'Vibrato'); row(820, A, [['vib', 'Depth'], ['vibRate', 'Speed'], ['still', 'When still']], 65); p.draw(text(796, A + 122, '“When still” adds it by itself', 9, DIM, { at: 'start', w: 400 }), text(796, A + 135, 'while the hand rests on a note.', 9, DIM, { at: 'start', w: 400 }));
  card(10, B, 636, 'Help for the hand'); row(48, B, [['snap', 'Snap to scale'], ['even', 'Even spacing'], ['smooth', 'Smoothing']], 72); choose(26, B + 122, 128, 'scale', 'Scale'); choose(162, B + 122, 76, 'root', 'Root');
  choose(262, B + 50, 172, 'octave', 'Field sounds'); choose(262, B + 122, 172, 'bar', 'Space bar'); choose(456, B + 122, 172, 'click', 'Mouse button'); p.draw(text(542, B + 44, 'Same volume at every height', 8.4, PALE, { w: 600 })); p.button(542, B + 62, 172, 24, 'steady', { r: 12, color: GLOW, face: 'Steady volume', fs: 9.6 });
  card(656, B, 334, 'From a keyboard'); row(688, B, [['glide', 'Glide'], ['attack', 'Attack'], ['release', 'Release'], ['late', 'Late vibrato'], ['velo', 'Velocity']], 67.5); choose(672, B + 122, 150, 'bendRange', 'Bend range, semitones');
  p.home = [0, 0, W, 642]; p.views = [['Field', p.home], ['Sound and helps', [0, 648, W, 346]], ['Front', [X - 8, t - 6, w + 16, u - t + 14]]];

  const mount = p.mount.bind(p); p.mount = (host, tip) => {
    mount(host, tip); const out = (e) => { if (e.pointerType !== 'touch' && !e.buttons && !e.target.closest?.('.pad')) ui.lift(); }; p.el.addEventListener('pointermove', out); p.el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !e.buttons) ui.lift(); }); p.el.querySelector('.pad').style.cursor = 'crosshair';
    p.el.addEventListener('wheel', (e) => { if (!ui.on || !ui.inside || e.ctrlKey || !e.target.closest?.('.pad')) return; e.preventDefault(); e.stopImmediatePropagation(); dev.ctl('mod', clamp((dev.wheels.mod || 0) - e.deltaY / (e.deltaMode ? 30 : 600), 0, 1)); }, { capture: true, passive: false });
  };
  return p;
}
