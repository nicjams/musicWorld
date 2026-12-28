// Where the hands and the bow are at any moment, in the bass's own space (strings.js), as a function of song time alone.
// The cello's Motion (../../../lilyCello/web/js/motion.js) says when a hand moves and what each finger holds; what is
// different is here: the bass's hand frames, a hand that spans less and reaches further, two bow holds, and the plucking hand.
import { REST, vec } from '../../../lilyShell/js/handsolve.js';
import { Motion } from '../../../lilyCello/web/js/motion.js';
import { LEAVE, PEAK, SPEED } from './fingering.js';
import { HAIR } from '../../../lilyCello/web/js/bowing.js';

const { sub, add, mul, dot, cross, len, unit } = vec;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
const smooth = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const last = (list, t, key) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (key(list[m]) <= t) a = m + 1; else b = m; } return a - 1; };

/**
 * The two bows: usable hair and hair from frog to tip, the middle of the stick over the hair (at the frog, at its lowest), how
 * far the stick goes on behind the hair, hair width. The French one is held like a cello bow, from above. The German one
 * has a taller frog and is held from behind and below, palm turned up, the thumb on top.
 */
export const BOWS = {
  french: { name: 'French', hair: 0.51, long: 0.53, stick: 0.0255, low: 0.0125, back: 0.075, wide: 0.0135, frog: 0.050 },
  german: { name: 'German', hair: 0.54, long: 0.56, stick: 0.0385, low: 0.0150, back: 0.085, wide: 0.0150, frog: 0.043 },
};

// the stop of each finger [thumb, 1, 2, 3, 4] above the hand's position
const OFF = { neck: [1, 0, 1, 1.55, 2], heel: [1, 0, 1, 2, 2.9], chromatic: [0, 1, 2, 3, 4.1], half: [0, 2, 3, 4, 5.1], diatonic: [0, 2, 3.5, 5, 6.2] };
const THUMB = (h) => +(h.kind !== 'neck' && h.kind !== 'heel');

/** The elbow of an arm from shoulder s to wrist w, bent toward `pole`. A player leans to reach further than the arm is long. */
const ARM = [0.31, 0.27];
export function elbow(w, s, pole) {
  const [a, b] = ARM, d = sub(w, s), l = clamp(len(d), 0.1, a + b - 0.006), e = unit(d), x = (a * a - b * b + l * l) / (2 * l), r = Math.sqrt(Math.max(0, a * a - x * x)), p = unit(sub(pole, mul(e, dot(pole, e))));
  return add(add(sub(w, mul(e, l)), mul(e, x)), mul(p, r));
}

/**
 * How the left hand is held: the middle of the knuckles from the place of the second finger, and the ways from wrist to knuckles
 * and out of the back of the hand, the shoulder and the side the elbow is held to, in the neck positions, at the heel of the neck, and over the shoulder of the body with the
 * thumb on the strings. Found by a search (see README) for reach without touching wood, and a wrist not bent far.
 */
export const LEFT = {
  neck: { at: [0.037, 0.003, 0.038], along: [-0.967, -0.086, 0.239], back: [0.409, 0.048, 0.911], shoulder: [0.131, 0.936, -0.243], pole: [1, -0.453, -0.253] },
  heel: { at: [0.036, 0.032, 0.045], along: [-0.876, -0.451, 0.173], back: [0.277, 0.032, 0.960], shoulder: [0.200, 0.880, -0.190], pole: [0.903, -0.285, 0.185] },
  thumb: { at: [0.028, 0.030, 0.056], along: [-0.652, -0.756, 0.052], back: [0.187, 0.198, 0.962], shoulder: [0.159, 0.800, -0.100], pole: [0.900, 0.015, 0.487] },
};
/** The bow hands, in the bow's own directions: [toward the tip, from hair to stick, up the strings]. Tips from the middle of the stick at the frog. */
export const RIGHT = {
  french: {
    at: [-0.003, 0.047, 0.025], along: [0.397, -0.515, -0.760], back: [-0.411, 0.811, -0.416],
    tips: [[0.010, -0.0096, 0.0129], [0.030, 0, -0.0107], [0.0055, -0.0093, -0.0122], [-0.017, -0.0135, -0.0106], [-0.0425, -0.0054, -0.0150]],
    aims: [[0.25, 0.1, -0.9], [0.1, -0.6, -0.75], [0, -0.72, -0.68], [0, -0.72, -0.68], [-0.05, -0.65, -0.75]], thumb: [0.6, 0.46, 0.48, 0.49],
  },
  german: {
    at: [-0.0661, -0.0723, -0.0308], along: [0.006, -0.404, -0.915], back: [-0.810, -0.230, -0.540],
    tips: [[-0.0276, 0.0133, -0.0060], [0.0072, 0.0009, -0.0108], [0.018, -0.0070, -0.0114], [-0.0001, -0.0297, -0.0119], [0.0050, -0.0410, -0.0008]],
    aims: [[0.6, -0.8, 0], [0.45, 0.1, 0.9], [0.3, 0.1, 0.95], [0.3, 0.1, 0.95], [0.3, 0.6, 0.75]], thumb: [0.22, 0.55, 0.79, 0.42],
  },
};
/** The plucking hand: the index finger lies along the string, the thumb leans on the edge of the board. */
export const PLUCK = { y: 0.262, at: [-0.050, 0.070, 0.040], along: [0.42, -0.86, 0.02], back: [0.35, 0.18, 0.92], thumb: [0.012, 0.058, -0.004], aim: [0.30, -0.93, -0.22] };

export class BassMotion extends Motion {
  constructor(neck, hold = 'french') { super(neck); this.hold = BOWS[hold] ? hold : 'french'; }

  set(notes, places, strokes, plan = {}) {
    super.set(notes, places, strokes, plan);
    // A shift takes the time it needs, as far as there is any: the hand is free from the end of the last stopped note, however many
    // open strings come after it, and gives up the end of a stopped note where the way is long.
    let k = -1, free = -Infinity, pre = null;
    for (const e of this.events) {
      const a = this.hands[k], held = e.notes.filter((n) => n.k > 0);
      if (!a || a.p !== e.hand.p || a.kind !== e.hand.kind) {
        const h = this.hands[++k];
        if (a) {
          const far = Math.abs(this.neck.y(a.p) - this.neck.y(h.p)), need = PEAK * far / SPEED, stopped = pre.notes.some((n) => n.k > 0);
          h.t0 = Math.max(a.t, Math.min(h.t0, stopped ? h.t - Math.min(need, LEAVE * (e.t - pre.t)) : Math.max(free, h.t - Math.max(need, 0.12 + 0.9 * far))));
        }
      }
      if (held.length) free = Math.max(...held.map((n) => n.t + n.d));
      pre = e;
    }
    // plucking: the index finger, and the middle finger in turn with it where the notes come fast. A chord rolled over three strings is
    // quicker than the index can come back for: the ring finger takes the last note.
    let was = null, index = -9;
    this.plucks = this.events.map((e) => {
      const ns = e.notes.slice().sort((a, b) => a.s - b.s), p = { t: e.t, s: ns.at(-1).s, low: ns[0].s, v: ns[0].v, f: 1, d: Math.max(...ns.map((n) => n.d)) };
      if (was && p.t - was.t < 0.27 && was.f === 1) p.f = 2; else if (p.t - index < 0.11) p.f = 3;
      if (p.f === 1) index = p.t;
      return (was = p);
    });
    this.by = [null, this.plucks.filter((p) => p.f === 1), this.plucks.filter((p) => p.f === 2), this.plucks.filter((p) => p.f === 3)];
  }

  // -------------------------------------------------------------- left hand
  hand(t) {
    const H = this.hands; if (!H?.length) return { p: 2, off: OFF.neck, thumb: 0, move: 0 };
    let i = Math.max(0, last(H, t, (h) => h.t0)); const b = H[i], a = H[i - 1] || b, u = a === b ? 1 : smooth((t - b.t0) / Math.max(0.02, b.t - b.t0));
    return { p: mix(a.p, b.p, u), off: OFF[a.kind].map((x, f) => mix(x, OFF[b.kind][f], u)), thumb: mix(THUMB(a), THUMB(b), u), move: 4 * u * (1 - u) };
  }

  /** The goal for the left Hand, and what its fingers do. */
  left(t) {
    const neck = this.neck, h = this.hand(t), over = this.over(t), th = h.thumb, high = Math.max(smooth((h.p - 6.5) / 3.5), th);
    const F = [0, 1, 2, 3, 4].map((f) => this.finger(f, t, h, over)), aim = unit(mix3([-0.42, -0.02, -0.9], [-0.42, -0.24, -0.87], high)), fingers = REST.map((r) => ({ rest: r }));
    for (let f = 1; f < 5; f++) {
      const g = F[f], y = neck.y(g.k), x = neck.x(g.s, y), n = unit([x / neck.R, 0, 1]), p = add([x, y, neck.board(x, y) + 0.0016], mul(n, 0.0060 + g.lift * 1.15));
      fingers[f] = { tip: p, want: g.down > 0.02 ? mix(0.42, 1, g.down) : f === 4 && high > 0.5 ? 0.12 : 0.4, aim, aimW: 1.6, free: 1.4 };
    }
    // in the neck positions 3 stands behind 4 and helps it press
    if (F[4].down > 0.5 && high < 0.5 && !F[3].on) fingers[3].want = 0.75;
    const y2 = neck.y(h.p + h.off[2]), xs = neck.x(over, y2), yT = neck.y(h.p + 0.9), side = neck.boardHalf(neck.heel);
    // the thumb: behind the neck across from 2, then in the bend of its heel, then on the strings
    const tuck = smooth((h.p - 6.5) / 3), behind = [0.004, Math.max(yT, neck.heel + 0.012), -neck.deep(yT) - 0.007], crook = [side + 0.008, neck.heel + 0.010, -0.034];
    let tip = mix3(behind, crook, tuck), aimT = unit(mix3([-0.75, 0.3, 0.55], [-0.8, 0.2, -0.3], tuck)), want = mix(0.85, 0.45, tuck);
    if (th > 0) {
      const g = F[0], y = neck.y(g.on || g.down > 0.02 ? g.k : h.p), s = g.down > 0.02 ? g.s : Math.max(0.5, over - 0.5), x = neck.x(clamp(s, 0, neck.N - 1), y) - 0.004;
      tip = mix3(tip, [x, y + 0.002, neck.board(x, y) + 0.0092 + g.lift * 0.6], th); aimT = unit(mix3(aimT, [-0.93, -0.12, -0.2], th)); want = mix(want, mix(0.7, 1, g.down), th);
      if (th < 1) tip[2] += 0.05 * 4 * th * (1 - th), tip[0] += 0.03 * 4 * th * (1 - th);        // around the edge of the board
    }
    fingers[0] = { tip, want, aim: aimT, aimW: 1.5, free: 1.6, rest: [0.45, 0.4, 0.2, 0.3] };
    const { neck: A, heel: B, thumb: C } = LEFT, of = (q) => mix3(mix3(A[q], B[q], high), C[q], th), at = add([xs, y2, 0], of('at'));
    at[2] += 0.006 * h.move;
    return {
      goal: { at, along: unit(of('along')), back: unit(of('back')), move: [0.012, 0.012, 0.01], turn: [0.16, 0.2, 0.2], fingers, solid: (p, f, k) => this.solid(p, f, k, th) },
      hand: h, fingers: F, elbow: (wrist) => elbow(wrist, of('shoulder'), of('pole')),
    };
  }

  /** Keep joints out of the board, the strings and the neck. */
  solid(p, f, k, th) {
    const [x, y, z] = p, neck = this.neck; if (y < neck.end - 0.02 || y > neck.L + 0.02) return null;
    const half = neck.boardHalf(y), r = 0.0072;
    if (f > 0 || th > 0.5) {
      if (Math.abs(x) > half + 0.004 || z < -0.02) return null;
      const nx = x / neck.R, l = Math.hypot(nx, 1); return [z - neck.arch(clamp(x, -half, half)) - (f ? r - 0.002 : r), [nx / l, 0, 1 / l]];
    }
    if (y > neck.heel && z < 0) { const d = neck.deep(y), q = [x / half, (z + 0.004) / d], l = Math.hypot(...q) || 1, g = unit([q[0] / half, 0, q[1] / d]); return [(l - 1) * d - r, g]; }
    return null;
  }

  // -------------------------------------------------------------- bow
  /** Distance of the bow from the bridge: farther than on the cello, nearer when loud and on the thin strings. */
  contact(v) { return 0.128 - 0.040 * clamp(v); }

  bow(t) {
    const b = super.bow(t), B = BOWS[this.hold], h = 0.012 + (b.h - 0.012) / HAIR * B.hair;
    b.hair = add(b.hair, mul(b.u, b.h - h)); b.h = h; b.speed *= B.hair / HAIR; return b;
  }

  /** The goal for the right Hand: on the bow, or plucking. */
  right(t, bow = this.pizz ? null : this.bow(t)) {
    if (this.pizz) return this.pluck(t);
    const { hair, u, n, w } = bow, H = BOWS[this.hold].stick, G = RIGHT[this.hold], D = ([a, b, c]) => add(add(mul(u, a), mul(n, b)), mul(w, c)), P = (p) => add(hair, D([p[0], p[1] + H, p[2]]));
    const drag = clamp(bow.speed * 0.5, -0.4, 0.4), french = this.hold === 'french';     // the fingers trail behind the wrist
    return {
      goal: {
        at: P(add(G.at, [(french ? 0.012 : 0) * drag, 0, 0])), along: unit(D(add(G.along, french ? [0.2 * drag, 0, 0] : [0, 0, 0.12 * drag]))), back: unit(D(G.back)), move: [0.008, 0.01, 0.008], turn: [0.14, 0.2, 0.16],
        fingers: G.tips.map((p, f) => ({ tip: P(p), want: f === 0 ? 0.9 : 1, aim: unit(D(G.aims[f])), aimW: f ? 1.6 : 1, free: 1.5, ...(f ? {} : { rest: G.thumb }) })),
      },
      elbow: (wrist) => elbow(wrist, [-0.25, 0.76, -0.13], french ? [-0.8, -0.1, 0.45] : [-0.8, -0.2, -0.1]),
    };
  }

  /**
   * One plucking finger at t: where along the arch it is (a string number, whole on a string), how far it is lifted. It waits
   * on the far side of its string, pulls across it toward the thumb, and comes to rest against the next string down.
   */
  puller(f, t) {
    const P = this.by?.[f]; if (!P?.length) return { s: this.neck.N - 1.6, lift: 0.012, on: null, near: 0 };
    const i = last(P, t, (p) => p.t), a = P[i], b = P[i + 1], READY = 0.34, REST_AT = -0.62;
    let s = a ? a.low + REST_AT : (b || P[0]).s + READY, lift = a ? 0 : 0.012;
    if (a) { const age = t - a.t, pull = smooth(age / 0.055 + 0.18); s = mix(a.s + READY, a.low + REST_AT, pull); lift = a.low === 0 ? 0.004 * pull : 0; const idle = smooth((age - 0.7) / 0.5); lift = mix(lift, 0.008, idle); }
    if (b) { const w = a ? Math.min(0.2, 0.62 * (b.t - a.t)) : 0.3, u = smooth((t - b.t + w) / (w * 0.85)); lift = mix(lift, 0, u) + 0.013 * 4 * u * (1 - u) * (a ? 1 : 0.4); s = mix(s, b.s + READY, u); }
    // how much the finger is at work: between fast runs the middle finger stays with the others
    const near = Math.max(a ? 1 - smooth((t - a.t - 0.12) / 0.3) : 0, b ? smooth((t - b.t + 0.34) / 0.22) : 0);
    return { s, lift, on: a && t - a.t < 0.2 ? a : null, near };
  }

  /** Where along the strings the hand plucks: over the end of the board, and nearer the bridge when the left hand comes that far down. */
  pluckAt(t) { let y = 0; for (let i = -4; i <= 4; i++) y += clamp(this.neck.y(this.hand(t + i * 0.12).p + 5) - 0.115, 0.150, PLUCK.y) / 9; return y; }

  pluck(t) {
    const neck = this.neck, Y = this.pluckAt(t), one = this.puller(1, t), two = this.puller(2, t), three = this.puller(3, t);
    // where a finger's side is, by string number: between and beyond the strings too
    const at = (s, y, lift) => { const x = neck.x(s, y), z = neck.arch(x) + 0.0035 + lift; return [x, y, z]; };
    // (in a roll the hand goes up with the ring finger)
    const sides = clamp(mix(one.s, three.s - 0.6, 0.6 * three.near * smooth(three.s - one.s)), -0.4, neck.N), p = at(one.s, Y - 0.020, one.lift), hand = at(sides, Y, 0), half = neck.boardHalf(Y);
    const aim = unit(PLUCK.aim), q = at(two.s, Y - 0.026, two.lift), q3 = at(three.s, Y - 0.022, three.lift), E = [-half - PLUCK.thumb[0], Y + PLUCK.thumb[1], neck.board(-half, Y) + PLUCK.thumb[2]];
    const goal = {
      // the hand follows the fingers half way: the thumb keeps its place on the edge
      at: add([mix(neck.x(1.2, Y), hand[0], 0.55), Y, mix(-0.004, hand[2], 0.5)], PLUCK.at), along: unit(PLUCK.along), back: unit(PLUCK.back), move: [0.014, 0.012, 0.012], turn: [0.2, 0.2, 0.22],
      fingers: REST.map((r, f) => (f === 1 ? { tip: p, want: 1, aim, aimW: 1.4 } : f === 0 ? { tip: E, want: 0.85, aim: unit([0.35, 0.75, -0.5]), aimW: 1, free: 1.5 } : f === 2 && two.near > 0.01 ? { tip: q, want: 0.9 * two.near, aim, aimW: 1.2 * two.near, rest: [r[0], r[1] * 0.8, r[2] * 1.05, r[3]] } : f === 3 && three.near > 0.01 ? { tip: q3, want: 0.9 * three.near, aim, aimW: 1.2 * three.near, rest: [r[0], r[1], r[2] * 1.05, r[3]] } : { rest: [r[0], r[1] * (f === 2 ? 0.8 : 1.0), r[2] * 1.05, r[3]] })),
    };
    return { goal, elbow: (wrist) => elbow(wrist, [-0.25, 0.80, -0.16], [-1, -0.1, 0.25]), pull: one.on || two.on || three.on };
  }
}
