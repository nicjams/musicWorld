// A keyed woodwind in numbers: a body, keys that turn on rods, the places where fingers touch them, and which keys a
// touch moves. Plain math, no drawing: fingering, hands, 3D model and tests all start from what build() returns.
//
// The frame is the instrument's own and the same for every one of them: y runs along the main tube toward the mouth,
// z out of the side with the finger keys (the front), x to the right of someone facing the player, so the left hand
// comes from +x and the right from -x. Millimeters; M turns them to meters. s is the distance from the top of the
// tube, phi the angle round it (degrees, 0 at the front, positive toward +x), h the height over its surface.
import { vec } from '../../../../lilyShell/js/handsolve.js';
const { sub, add, mul, dot, cross, len, unit } = vec;
export const M = (p) => [p[0] / 1000, p[1] / 1000, p[2] / 1000];

/** Fingers and other parts of the hands that press keys: 0-4 left thumb to pinky, 5-9 right thumb to pinky, then the left palm and the side of the right hand. */
export const CONTACTS = ['LT', 'L1', 'L2', 'L3', 'L4', 'RT', 'R1', 'R2', 'R3', 'R4', 'LP', 'RS'];
export const LP = 10, RS = 11;
export const handOf = (f) => (f < 5 || f === LP ? 'L' : 'R');
/** Index into theme.colors: index 1 to pinky 4, thumb 5; palm and side keys are pressed with the root of the index finger. */
export const colorOf = (f) => (f >= 10 ? 1 : f % 5 || 5);

/** A round tube on the y axis. R(s): outer radius. y0: the height of s = 0. */
export function tube(R, y0) {
  const at = (s, phi, h = 0) => { const a = phi * Math.PI / 180, n = [Math.sin(a), 0, Math.cos(a)], r = R(s) + h; return { p: [n[0] * r, y0 - s, n[2] * r], n }; };
  return { R, y0, at };
}
/** Straight lines between [s, value] points. */
export const table = (rows) => (s) => { let i = 0; while (i + 2 < rows.length && rows[i + 1][0] < s) i++; const a = rows[i], b = rows[i + 1], k = Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0] || 1))); return a[1] + (b[1] - a[1]) * k; };

/** Turn p about the line through a along the unit vector u. */
export function turn(p, a, u, th) {
  const q = sub(p, a), c = Math.cos(th), s = Math.sin(th);
  return add(a, add(add(mul(q, c), mul(cross(u, q), s)), mul(u, dot(u, q) * (1 - c))));
}
const spin = (n, u, th) => turn(n, [0, 0, 0], u, th);

/**
 * def.keys: { id: {
 *   rod: { a, b } in mm, or { phi, h, s: [s0, s1] } beside the body,
 *   pad: { s, phi, h (chimney), d (diameter of the hole) } or { p, n, d }; none for a key that only moves others,
 *   shut: true when it is closed at rest and opens when moved,
 *   open: how far the pad stands off when open (mm), or travel: how far a touch without a pad goes down,
 *   on: (t) => 0..1, how far it has moved from rest; t gives how far each touch is pressed } }
 * def.touches: { id: { f (contact), key (it rides on), s, phi, h or p, n; joint: 4 for the fingertip } }
 */
export function build(def) {
  const { body } = def, keys = {}, touches = {};
  const point = (o) => (o.p ? { p: o.p, n: unit(o.n) } : body.at(o.s, o.phi ?? 0, o.h ?? 0));
  for (const [id, k] of Object.entries(def.keys)) {
    const r = k.rod, a = r.a || body.at(r.s[0], r.phi, r.h).p, b = r.b || body.at(r.s[1], r.phi, r.h).p, u = unit(sub(b, a));
    const pad = k.pad ? { ...k.pad, ...point(k.pad) } : null;
    const ref = pad || (k.lever ? point(k.lever) : { ...point(Object.values(def.touches).find((t) => t.key === id) || { p: add(a, [1, 0, 0]), n: [0, 0, 1] }) });
    const q = sub(ref.p, a), arm = sub(q, mul(u, dot(u, q))), way = dot(cross(u, arm), ref.n), far = Math.abs(way) || 1;
    // the angle that lifts the pad (or presses a padless touch down)
    const angle = pad ? Math.sign(way) * (k.open ?? 3) / Math.max(far, 2) : -Math.sign(way) * (k.travel ?? 2.5) / Math.max(far, 2);
    const at = (v) => (pad && !k.shut ? (1 - v) * angle : v * angle);
    keys[id] = { ...k, id, a, b, u, pad, angle, at, move: (p, v) => turn(p, a, u, at(v)), aim: (n, v) => spin(n, u, at(v)) };
  }
  for (const [id, t] of Object.entries(def.touches)) {
    const { p, n } = point(t), key = keys[t.key];
    if (!key) { touches[id] = { ...t, id, p, n, up: p, down: p, joint: t.joint || 4 }; continue; }
    // given at rest when the key is shut at rest, else as it lies when closed
    touches[id] = { ...t, id, p, n, up: key.move(p, 0), down: key.move(p, 1), n1: key.aim(n, 1), joint: t.joint || 4 };
  }
  const press = (ids) => { const t = {}; for (const id in touches) t[id] = 0; for (const id of ids) t[id] = 1; return t; };
  /** How far every key has moved for the presses t. */
  const moved = (t) => { const out = {}; for (const id in keys) out[id] = Math.min(1, Math.max(0, keys[id].on(t))); return out; };
  /** Holes that are open with these touches down: { id: true }. Holes the finger covers itself have a key without a rod. */
  const openHoles = (ids) => { const v = moved(press(ids)), o = {}; for (const id in keys) if (keys[id].pad) o[id] = keys[id].shut ? v[id] > 0.5 : v[id] < 0.5; return o; };
  /** The note the tube would sound in its lowest register: that of the highest open hole. Holes without a note are vents. */
  const holes = Object.values(keys).filter((k) => k.pad && k.note !== undefined).sort((a, b) => b.note - a.note);
  const sounds = (ids) => { const o = openHoles(ids), h = holes.find((k) => o[k.id]); return h ? h.note : def.lowest; };
  return { ...def, keys, touches, press, moved, openHoles, sounds, holes };
}

/** What each contact holds for a set of touches: twelve strings, '' or ids joined by '+'. */
export function holdOf(sys, ids) {
  const h = CONTACTS.map(() => []);
  for (const id of ids) h[sys.touches[id].f].push(id);
  return h.map((x) => x.sort().join('+'));
}
export const idsOf = (h) => (h ? h.split('+') : []);

/**
 * A chart as text, one fingering a line:   NOTE[/NOTE] : touches [| cost [reason]]
 * '123' stands for L1 L2 L3 and '456' for R1 R2 R3; other names are the touches'. A note may have many lines; the first
 * is the usual one. A cost says how much a player would rather not use it. `reg` lines start a register: "== 2".
 */
export function readChart(sys, text) {
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, rows = [], digits = { 1: 'L1', 2: 'L2', 3: 'L3', 4: 'R1', 5: 'R2', 6: 'R3' }; let reg = 1;
  for (const line of text.split('\n')) {
    const l = line.replace(/\/\/.*/, '').trim(); if (!l) continue;
    if (l.startsWith('==')) { reg = +l.slice(2); continue; }
    const [head, rest] = l.split(':'), [keys, extra = ''] = rest.split('|'), [, n, acc, o] = head.trim().match(/^([A-G])([#b]?)(\d)$/), m = NOTE[n] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12 * (+o + 1);
    const ids = keys.trim().split(/\s+/).filter(Boolean).flatMap((k) => (/^[1-6]+$/.test(k) ? [...k].map((d) => digits[d]) : [k]));
    for (const id of ids) if (!sys.touches[id]) throw new Error(`${sys.name}: no key ${id} (${l})`);
    const [cost, ...why] = extra.trim().split(/\s+/), first = !rows.some((r) => r.m === m);
    rows.push({ m, ids, hold: holdOf(sys, ids), reg, cost: extra.trim() ? +cost : first ? 0 : 0.3, why: why.join(' '), first, bare: /fork|vent/.test(extra) });
  }
  const by = new Map(); for (const r of rows) { if (!by.has(r.m)) by.set(r.m, []); by.get(r.m).push(r); }
  return { rows, by, lo: rows.reduce((x, r) => Math.min(x, r.m), 999), hi: rows.reduce((x, r) => Math.max(x, r.m), 0) };
}

const NAT = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'], SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Note name, spelled for a key signature (sharps > 0, flats < 0). */
export const noteName = (m, key = 0, oct = true) => (key < -1 ? FLAT : key > 2 ? SHARP : NAT)[((m % 12) + 12) % 12] + (oct ? Math.floor(m / 12) - 1 : '');
/** The key signature a part is written in when it is written `up` semitones above what sounds. */
export const writtenKey = (key, up) => { let k = key + (up * 7) % 12; while (k > 6) k -= 12; while (k < -6) k += 12; return k; };
