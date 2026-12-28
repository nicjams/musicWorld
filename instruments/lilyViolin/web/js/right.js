// The bow in space, the hand that holds it, and both arms. Pure functions of what BowTrack.at() gives, in the violin's frame.
import { clamp, smooth } from './violin.js';
import { HAIR } from './bowing.js';
import { PAD } from '../../../lilyShell/js/handsolve.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); };
const mix = (a, b, k) => a + (b - a) * k;

// The bow's own measures: along it from the start of the hair (the ferrule) toward the tip, and up from the hair to the stick.
const VIOLIN_BOW = { length: 0.745, hair: HAIR, frog: 0.052, screw: 0.068, stick: 0.0185, low: 0.0095, head: 0.0215, width: 0.0095 };
export { VIOLIN_BOW as BOW };
/** Height of the stick's middle over the hair at p meters from the ferrule: bent toward the hair. */
export const stickAt = (p, BOW = VIOLIN_BOW) => { const k = clamp(p / BOW.hair, 0, 1); return mix(BOW.stick, BOW.head, k) - 0.0128 * Math.sin(Math.PI * clamp((k - 0.02) / 0.96, 0, 1) ** 0.92) ** 0.9 * (p > 0 ? 1 : 0); };

/**
 * Where the bow is: { o: start of the hair, a: toward the tip, u: from hair to stick, w: a × u (toward the scroll),
 * touch: the point where it meets the string, press }. The hair rests on whatever string is highest under its angle.
 */
export function bowPose(V, b, pressed = []) {
  const bow = V.spec.bow || VIOLIN_BOW, ta = Math.tan(b.a), points = V.open.map((_, s) => V.bent(s, b.x, pressed[s]));
  let top = -Infinity, on = 0; points.forEach((p, s) => { const c = p[2] + V.gauge[s] - ta * p[1]; if (c > top) { top = c; on = s; } });
  const line = [0, Math.cos(b.a), Math.sin(b.a)], a = line.map((v) => -v), n = unit([-0.146, -line[2], line[1]]), up = unit(add(n, a, -dot(n, a)));
  const lean = 0.30 - 0.2 * b.loud, side = cross(a, up), u = up.map((v, i) => v * Math.cos(lean) + side[i] * Math.sin(lean));
  const touch = add([b.x, b.y, top + ta * b.y], up, b.lift), press = b.lift > 0.0005 ? 0 : (0.0008 + 0.0016 * b.loud) * smooth(0.6 + Math.abs(b.speed) * 4);
  const o = add(add(touch, a, -b.p * bow.hair), up, -press * 1.2);
  return { o, a, u, w: cross(a, u), up, touch, on, press, bow };
}
export const inBow = (B, p, w, u) => add(add(add(B.o, B.a, p), B.w, w), B.u, u);

/**
 * The bow hold: thumb bent under the stick at the frog, middle fingers hanging over it, index lying on it farther on,
 * pinky curved on top near the screw. At the frog the hand hangs from the wrist, at the tip it leans into the index.
 */
export function bowGoal(B, b) {
  const tip = smooth((b.p - 0.05) / 0.9), at = (p, w, u) => inBow(B, p, w, u), dir = (p, w, u) => unit(add(add(B.a.map((v) => v * p), B.w, w), B.u, u)), h = B.bow.stick;
  const swing = clamp(-b.speed * 0.02, -0.012, 0.012);
  const f = (p, w, u, aim, rest, want = 1) => { const d = dir(...aim); return { tip: add(at(p, w, u), d, -PAD), want, aim: d, aimW: 1.6, rest }; };
  return {
    at: at(0.012 + 0.012 * tip + swing * 0.3, -0.040, h + mix(0.034, 0.026, tip)), along: dir(mix(0.16, -0.24, tip), mix(0.84, 0.90, tip), mix(-0.32, -0.12, tip)), back: dir(mix(0.10, 0.36, tip), 0.52, 0.80),
    move: [0.014, 0.014, 0.012], turn: [0.14, 0.14, 0.14],
    fingers: [
      f(0.006, -0.0030, h - 0.0052, [0.18, 0.62, 0.72], [0.55, 0.45, 0.45, 0.55]),
      f(0.050, 0.0145, h - 0.0105, [0.25, 0.10, -0.95], [-0.08, 0.35, 0.8, 0.4]),
      f(0.016, 0.0125, h - 0.0170, [0.05, 0.02, -1], [0, 0.5, 0.75, 0.35]),
      f(-0.010, 0.0125, h - 0.0165, [-0.05, 0.05, -1], [0, 0.5, 0.75, 0.35]),
      f(-0.036, 0.0022, h + 0.0048, [-0.10, 0.42, -0.90], [0.1, 0.35, 0.95, 0.5]),
    ],
    solid: (p, k, j) => holdOff(B, p, k, j),
  };
}
/** Finger joints stay off the stick. */
function holdOff(B, p, f, j) {
  const last = f ? 4 : 3; if (j === last) return null;
  const d = add(p, B.o, -1), along = dot(d, B.a); if (along < -0.08 || along > 0.2) return null;
  const c = add(inBow(B, along, 0, stickAt(Math.max(0, along), B.bow)), p, -1), r = len(c) || 1e-6; return [r - 0.0132 + (j > 2 ? 0.002 : 0), c.map((v) => -v / r)];
}

/** Pizzicato: the bow stays in the hand, held by the last fingers, and the index finger plucks over the end of the fingerboard. */
export function pluckPose(V, now, notes, index) {
  const i = index, n = notes[i], next = notes[i + 1], s0 = n ? n.s : next.s, s1 = next ? next.s : s0, t0 = n ? n.t : next.t - 1, t1 = next ? next.t : t0 + 3, gap = t1 - t0;
  const k = smooth((now - t0) / Math.min(gap, 0.5)), s = mix(s0, s1, k), a = Math.floor(clamp(s, 0, V.n - 2)), x = V.boardEnd - 0.024, p = V.stringAt(a, x), q = V.stringAt(a + 1, x), at = add(p, add(q, p, -1), s - a);
  // the fingertip hooks under the string, pulls it toward the E side and up, and comes back over it
  const after = now - t0, before = t1 - now, w = Math.min(0.09, 0.4 * gap), pull = after < w && n ? Math.sin(Math.PI / 2 * smooth(after / w)) : before < w && next ? 1 - smooth(1 - before / w) : 1;
  const in_ = 1 - pull; return { p: [at[0], at[1] + 0.0025 + 0.010 * pull, at[2] - 0.0010 * in_ + 0.009 * pull], s, pull };
}
export function pluckGoal(V, P) {
  const p = P.p, d = unit([-0.10, -0.62, -0.78]);
  const at = [p[0] + 0.020, p[1] + 0.052, p[2] + 0.052], curl = [0, 0.95, 1.25, 0.6];
  return { at, along: unit([-0.42, -0.86, -0.12]), back: unit([-0.1, -0.12, 0.98]), move: [0.02, 0.02, 0.016], turn: [0.3, 0.3, 0.3],
    fingers: [{ tip: [p[0] + 0.004, p[1] + 0.030, p[2] - 0.004], want: 0.25, aim: unit([-0.5, -0.8, -0.2]), aimW: 0.6 }, { tip: add(p, d, -PAD), want: 1, aim: d, aimW: 1.4, rest: [-0.05, 0.45, 0.75, 0.4] }, { rest: curl }, { rest: curl }, { rest: curl }],
    solid: (q, f, j) => null };
}
/** The bow held in the palm while plucking, its stick across the curled fingers: from the solved hand (HandSolver.shape). */
export function parkedBow(g) {
  const F = g.fingers, m = F[2].P, r = F[4].P, a = unit(add(F[1].P[2], F[4].P[2], -1)), mid = m[2].map((_, i) => (m[2][i] + m[4][i] + F[3].P[2][i] + F[3].P[4][i]) / 4);
  const up = unit(add(g.T, mid, -1)), u = unit(add(up, a, -dot(up, a))), o = add(add(mid, a, -0.02), u, -0.012);
  return { o, a, u, w: cross(a, u), up: u, touch: null, on: -1, press: 0 };
}

// ---------------------------------------------------------------- arms
const DOWN = unit([0, 0.5, -0.87]);                        // straight down, seen from a violin that leans to the right
const SHOULDER = { L: [0.475, -0.075, -0.13], R: [0.74, 0.18, -0.01] }, UPPER = 0.30, FORE = 0.262;
/** The elbow of a two-bone arm from the shoulder to `wrist`, hanging down and a little out. */
export function elbowOf(side, wrist, V = null) {
  const S = (V?.spec.shoulder || SHOULDER)[side], d = add(wrist, S, -1), l = Math.min(len(d), (UPPER + FORE) * 0.995), n = unit(d), a = (l * l + UPPER * UPPER - FORE * FORE) / (2 * l), r = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
  const pole = unit(add(DOWN, side === 'R' ? [0.1, 0.95, 0.35] : [0.434, 0.095, -0.056])), out = unit(add(pole, n, -dot(pole, n)));
  const e = add(add(S, n, a), out, r), f = unit(add(e, wrist, -1)); return add(wrist, f, FORE);
}
