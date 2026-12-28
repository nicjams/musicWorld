// Helpers for hand goals: keeping joints out of the metal, and contact points. Meters, plain math, runs in node.
import { PAD, vec } from '../../../../lilyShell/js/handsolve.js';
const { sub, add, mul, dot, len, unit } = vec;
export { PAD, unit };
export const mm = (p) => p.map((x) => x / 1000);
/** Distance from p to the nearest of the rods [a, b, radius] (meters), less that radius, with the way out: [d, normal]. */
export function outside(rods, p) {
  let best = null;
  for (const [a, b, r] of rods) { const ab = sub(b, a), k = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1))), d = sub(p, add(a, mul(ab, k))), l = len(d), out = l - r; if (!best || out < best[0]) best = [out, l > 1e-6 ? mul(d, 1 / l) : [0, 1, 0]]; }
  return best;
}
const THICK = [[0, 0.0105, 0.0095, 0.0075], [0, 0, 0.0088, 0.0078, 0.0068]];   // from a joint's middle to the skin
/** The `solid` of a hand goal for these rods; `ease` lets skin press in a little. The fingertips are held by their goals. */
export const solidOf = (rods, ease = 0.0012) => (p, f, k) => { if (k === (f ? 4 : 3)) return null; const o = outside(rods, p); return o && [o[0] - (THICK[f ? 1 : 0][k] || 0.0088) + ease, o[1]]; };
/** The tip joint's place when the pad touches `at` (mm) and the metal is on the side of -out. */
export const touch = (at, out, o = {}) => ({ tip: add(mm(at), mul(unit(out), PAD)), want: 1, ...o });
/** Where the elbow is: fore and upper are the lengths (m), hint the way it points. A shoulder too far off comes along. */
export function elbowOf(wrist, shoulder, hint, fore = 0.255, upper = 0.3) {
  const d = sub(shoulder, wrist), l = Math.min(len(d), (fore + upper) * 0.998), x = unit(d), a = (l * l + fore * fore - upper * upper) / (2 * l), h = Math.sqrt(Math.max(0, fore * fore - a * a));
  const y = unit(sub(hint, mul(x, dot(hint, x)))); return { elbow: add(add(wrist, mul(x, a)), mul(y, h)), shoulder: add(wrist, mul(x, l)) };
}
