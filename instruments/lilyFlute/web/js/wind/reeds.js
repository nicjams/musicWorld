// What goes in the mouth: the beak with a single reed and its ligature (saxophones, clarinets), and the double reed.
import { vec } from '../../../../lilyShell/js/handsolve.js';
import { ball, bar, cylinder, put, rounded, skin, turned } from './build3d.js';
const { add, mul, unit } = vec;

/**
 * A mouthpiece from `from` along dir, `up` the side the teeth rest on, reed below. r: radius at the shank, tip: half
 * the width of the tip. Needs the materials ebonite, reed and brass.
 */
export function mouthpiece(m, { from, dir, up, wide, long: L, r: s, tip }) {
  const down = mul(up, -1), rings = [], N = 44;
  for (let i = 0; i <= 40; i++) {
    const x = i / 40, a = x * L, rr = a < 4 ? s * 1.06 : a < L * 0.42 ? s * (1.02 - 0.05 * a / L) : s * (1 - 0.05 * a / L), beak = Math.max(0, (a - L * 0.52) / (L * 0.48)), topY = rr * (1 - 1.72 * beak ** 1.08), wideX = Math.min(rr, rr + (tip - rr) * Math.max(0, beak) ** 1.4), table = -rr * (1 - 0.2 * Math.min(1, Math.max(0, (a - L * 0.2) / 6)));
    rings.push(Array.from({ length: N }, (_, h) => { const g = h / N * 6.2832; let X = Math.cos(g) * wideX, Y = Math.sin(g) * rr; Y = Math.min(Y, topY + 0.18 * (Y - topY)); Y = Math.max(Y, table); return add(add(from, mul(dir, a)), add(mul(wide, X), mul(up, Y))); }));
  }
  m.add(skin(rings), 'ebonite');
  const reedAt = (a, h) => add(add(from, mul(dir, a)), mul(down, h)), hr = s * 0.8;
  m.add(bar([[...reedAt(L * 0.17, hr + 1.2), tip * 0.86, 1.3], [...reedAt(L * 0.4, hr + 1.3), tip * 0.9, 1.35], [...reedAt(L * 0.62, hr + 0.8), tip * 0.94, 0.9], [...reedAt(L * 0.82, hr + 0.35), tip * 0.97, 0.45], [...reedAt(L * 0.965, hr + 0.05), tip * 0.97, 0.18]], down, { blunt: true, dome: 0.35 }), 'reed');
  // the ligature: a band with two screws under it
  const lig = [L * 0.2, L * 0.45], sect = (a, e) => Array.from({ length: 40 }, (_, h) => { const g = h / 40 * 6.2832, X = Math.cos(g) * (s + e), Y = Math.sin(g) * (s + e); return add(add(from, mul(dir, a)), add(mul(wide, X), mul(up, Math.max(Y, -(hr + 2.6 + e))))); });
  m.add(skin([sect(lig[0], 0.3), sect(lig[0], 1.1), sect(lig[0] + 1.5, 1.3), sect(lig[1] - 1.5, 1.3), sect(lig[1], 1.1), sect(lig[1], 0.3)], { open: true }), 'brass');
  for (const x of [0.3, 0.75]) { const a = lig[0] + (lig[1] - lig[0]) * x, c = add(add(from, mul(dir, a)), mul(down, hr + 5.6)); m.add(cylinder(add(c, mul(wide, -7)), add(c, mul(wide, 8)), 1.5), 'brass').add(put(turned(rounded([[0, 0], [2.8, 0], [2.8, 6], [0, 6.4]], 0.6), 16), add(c, mul(wide, 8)), wide), 'brass'); for (const y of [-4, 4]) m.add(ball(add(c, mul(wide, y)), 2.4), 'brass'); }
}

/** An oboe reed: cork and staple, the thread, and two blades of cane that flatten toward the tip. Needs cork, brass, thread, reed. */
export function doubleReed(m, { from, dir, wide }) {
  const front = unit([dir[1] * wide[2] - dir[2] * wide[1], dir[2] * wide[0] - dir[0] * wide[2], dir[0] * wide[1] - dir[1] * wide[0]]), at = (a) => add(from, mul(dir, a));
  m.add(cylinder(at(-4), at(23), 3.5, 3.1, 32), 'cork').add(cylinder(at(23), at(27), 2.5, 2.4, 24), 'brass');
  const wrap = Array.from({ length: 24 }, (_, i) => { const a = 26 + i * 0.62; return [2.75 + (i % 2 ? 0.16 : 0) - i * 0.012, a]; }); m.add(put(turned([[0, 26], ...wrap, [0, 41]], 32), from, dir), 'thread');
  const N = 36, ring = (a, w, t) => Array.from({ length: N }, (_, h) => { const g = h / N * 6.2832, c = Math.cos(g), s = Math.sin(g); return add(at(a), add(mul(wide, Math.sign(c) * Math.abs(c) ** 0.85 * w), mul(front, Math.sign(s) * Math.abs(s) ** 1.15 * t))); });
  m.add(skin([ring(39, 2.5, 2.5), ring(44, 2.9, 2.35), ring(50, 3.25, 1.95), ring(56, 3.45, 1.5), ring(61, 3.52, 1.0), ring(64.4, 3.5, 0.55), ring(64.8, 3.4, 0.35)]), 'reed');
  return at(65);
}
