// Parts the oboe and the clarinet share: turned wood with rings, open holes, and keywork put together from what the
// instrument's own file says: which rod, which cup, which touch.
import * as THREE from 'three';
import { vec } from '../../../../lilyShell/js/handsolve.js';
import { ball, bar, cylinder, lerp, plate, put, rounded, turned } from './build3d.js';
const { add, sub, mul, dot, unit } = vec;

/** Pieces of the body on the axis: turned from the radius R, with metal rings. */
export function woodwork(m, sys) {
  const { R, y0 } = sys.body, y = (s) => y0 - s;
  return {
    piece: (s0, s1, { extra = 0, mat = 'body', n = 40, round = 0.8 } = {}) => m.add(turned([[0.2, y(s1)], [R(s1) + extra - round, y(s1)], ...Array.from({ length: n + 1 }, (_, i) => { const s = s1 - round + (s0 + round - (s1 - round)) * i / n; return [R(s) + extra, y(s)]; }), [R(s0) + extra - round, y(s0)], [0.2, y(s0)]], 80), mat),
    ring: (s, wide, high, mat = 'trim') => m.add(turned(rounded([[R(s) - 1, y(s) - wide / 2], [R(s) + high, y(s) - wide / 2], [R(s) + high, y(s) + wide / 2], [R(s) - 1, y(s) + wide / 2]], Math.min(0.7, high)), 80), mat),
    mouth: (s, r, deep) => m.add(turned([[r - 2.5, y(s) + 0.02], [r - 4, y(s) + 1.2], [r * 0.62, y(s - deep * 0.35)], [r * 0.4, y(s - deep)], [0, y(s - deep)]], 72), 'hollow'),
  };
}
/** An open hole that a finger covers: a rim standing out of the wood, dark inside. */
export function fingerHole(m, sys, s, phi, d, high = 1.4) {
  const q = sys.body.at(s, phi, high), r = d / 2; m.add(put(turned(rounded([[r + 2.6, -high - 1.6], [r + 1.5, -0.4], [r + 0.9, 0], [r, -0.15], [r, -high - 1.6]], 0.4), 40), q.p, q.n), 'body').add(put(new THREE.CircleGeometry(r + 0.05, 32).rotateX(-Math.PI / 2), add(q.p, mul(q.n, -0.7)), q.n), 'dark');
}
/** A ring key round a finger hole, on an arm from its rod. */
export function ringKey(m, sys, key, s, phi, r, h, touch) {
  const q = sys.body.at(s, phi, h), a = m.foot(key, q.p), d = sub(q.p, a), flat = unit(sub(d, mul(q.n, dot(d, q.n)))), edge = sub(q.p, mul(flat, r + 1.2));
  m.add(put(turned(rounded([[r, -0.9], [r + 1.7, -0.9], [r + 1.7, 0.5], [r + 0.4, 0.8], [r, 0.4], [r, -0.9]], 0.25), 48), q.p, q.n), 'key', { key, touch });
  m.add(bar([[...a, 1.7, 1.1], [...add(lerp(a, edge, 0.5), mul(q.n, 0.7)), 1.5, 1.1], [...edge, 1.8, 0.8]], q.n), 'key', { key });
}

/** The sleeve of a key with a post at either end. */
export function hang(m, sys, id, { r = 1.6, posts = true, ball: b = 2 } = {}) {
  const k = sys.keys[id]; m.sleeve(id, { r, gap: 0.5 }); if (!posts) return; const y0 = sys.body.y0;
  for (const p of [add(k.a, mul(k.u, -1.6)), add(k.b, mul(k.u, 1.6))]) { const s = y0 - p[1], phi = Math.atan2(p[0], p[2]) * 57.29578, h = Math.hypot(p[0], p[2]) - sys.body.R(s), n = sys.body.at(s, phi).n, a = sys.body.at(s, phi, -0.8).p; m.add(put(turned([[2.6, 0], [2.5, 0.9], [1.5, 1.8], [1.15, h * 0.7], [1.3, h + 0.8]], 20), a, n), 'key').add(ball(p, b), 'key'); }
}
/**
 * A touch on an arm from its key's rod. a: half its length, b: half its width, turn: degrees it is turned from lying
 * along the tube, fat: how square its ends are (0.5 an ellipse, 1 nearly square), via: extra rows [s, phi, h, w, t] on the way.
 */
export function spatula(m, sys, id, { a = 7, b = 4, turn = 0, fat = 0.62, thick = 1.7, via = [], wide = 1.8, from = null, shift = [0, 0] } = {}) {
  const t = sys.touches[id], key = t.key, n = t.n, y = unit(sub([0, 1, 0], mul(n, n[1]))), x = [y[1] * n[2] - y[2] * n[1], y[2] * n[0] - y[0] * n[2], y[0] * n[1] - y[1] * n[0]], g = turn / 57.29578, up = add(mul(y, Math.cos(g)), mul(x, Math.sin(g))), c = add(add(t.p, mul(n, -thick / 2)), add(mul(y, shift[0]), mul(x, shift[1])));
  m.add(plate(Array.from({ length: 16 }, (_, i) => { const q = i / 16 * 6.2832, u = Math.cos(q), v = Math.sin(q); return [Math.sign(u) * Math.abs(u) ** fat * b, Math.sign(v) * Math.abs(v) ** fat * a]; }), thick, c, n, up, { soft: 0.6 }), 'key', { key, touch: id });
  const end = add(c, mul(n, -0.5)), s = m.foot(key, end), mid = via.length ? via.map(([q, phi, h, w = wide, z = 1.1]) => [...sys.body.at(q, phi, h).p, w, z]) : [[...add(lerp(s, end, 0.5), mul(n, 1.2)), wide * 0.95, 1.1]];
  m.add(bar([[...(from || s), wide, 1.2], ...mid, [...end, Math.min(b * 0.8, 3), 0.9]], n), 'key', { key });
}
/** A round finger plate. */
export function button(m, sys, id, r, hollow = 0) { const t = sys.touches[id]; m.add(put(turned(rounded([[hollow, -2.2], [r * 0.7, -2.2], [r, -1.2], [r, 0.1], [r * 0.8, 0.35], [hollow ? hollow + 0.3 : r * 0.4, 0.05], [hollow, 0]], 0.3), 40), t.p, t.n), 'key', { key: t.key, touch: id }); }
/** A long rod of a key that is far from its pad: posts along it. */
export function longRod(m, sys, id, at, r = 2) { const k = sys.keys[id], y0 = sys.body.y0; for (const s of at) { const u = (y0 - s - k.a[1]) / (k.b[1] - k.a[1]), p = lerp(k.a, k.b, u), phi = Math.atan2(p[0], p[2]) * 57.29578, q = sys.body.at(s, phi, -0.8).p; m.add(cylinder(q, p, 1.2), 'key').add(ball(p, r), 'key'); } }
