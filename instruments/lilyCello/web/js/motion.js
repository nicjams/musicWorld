// Where the hands and the bow are at any moment, in the cello's own space (see strings.js). Everything is a function
// of time alone, so scrubbing, loops and slow practice show the same motion as playing. Plain math: runs in node.
import { REST, PAD, vec } from '../../../lilyShell/js/handsolve.js';
import { THUMB } from './fingering.js';
import { HAIR } from './bowing.js';

const { sub, add, mul, dot, cross, len, unit } = vec;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
const smooth = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
/** Index of the last item with key(item) <= t, or -1. */
const last = (list, t, key) => { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (key(list[m]) <= t) a = m + 1; else b = m; } return a - 1; };
const T0 = (x) => x.t0, T = (x) => x.t;

// ---------------------------------------------------------------- pitch: shared by the finger that makes it and the synth
const RATE = 5.4;                                     // vibrato, per second
/** Give stopped notes that last their vibrato, and slurred shifts their slide. */
export function express(notes, { vibrato = true } = {}) {
  let was = null;
  for (const n of notes) {
    n.vibOn = n.finger > 0 && !n.dim && (n.vib || (vibrato && n.d > 0.33 && !n.stacc)) ? (n.vib ? 0.26 : 0.19) : 0;
    n.glide = 0;
    if (was && !was.dim && !n.dim && was.slur && was.slur === n.slur && was.s === n.s && was.hand !== n.hand && was.finger && n.finger && n.t - was.t > 0.1) was.glide = n.k - was.k;
    if (n.t > (was?.t ?? -1)) was = n;
  }
}
/** The stop a note's finger is on at time t: written stop, bends of the score, slides and vibrato. */
export function stopAt(n, t) {
  let k = n.k;
  if (n.curve?.length) { const c = n.curve, i = Math.max(0, last(c, t, (p) => p[0])), a = c[i], b = c[i + 1] || a; k += b[0] > a[0] ? mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]))) : a[1]; }
  if (n.vibOn) { const u = t - n.t - 0.12; if (u > 0 && t < n.t + n.d + 0.05) k += n.vibOn * smooth(u / 0.35) * Math.sin(2 * Math.PI * RATE * u); }
  return Math.max(0, k);
}
/** How far along its slide to the next note a note is (0..1). */
export const glideAt = (n, t) => { const w = Math.min(0.11, 0.4 * n.d); return n.glide ? smooth((t - (n.t + n.d - w)) / w) : 0; };

// the stop of each finger [thumb, 1, 2, 3, 4] above the hand's position
const OFF = { closed: [1.2, 0, 1, 2, 3], extended: [1.4, 0, 2, 3, 4], high: [1.6, 0, 1.6, 3, 4.4], thumb: [0, 2, 3.5, 5, 6.6] };
export const ARM = { L: { shoulder: [0.2, 0.52, -0.3], upper: 0.29, fore: 0.255, pole: [0.75, -0.55, 0.1] }, R: { shoulder: [-0.2, 0.47, -0.26], upper: 0.29, fore: 0.255, pole: [-0.35, -0.6, 0.55] } };
/** The elbow of an arm whose wrist is at w. */
export function elbowOf(side, w) {
  const { shoulder: s, upper: a, fore: b, pole } = ARM[side], d = sub(w, s), l = clamp(len(d), 0.1, a + b - 0.004), e = unit(d), x = (a * a - b * b + l * l) / (2 * l), r = Math.sqrt(Math.max(0, a * a - x * x));
  const p = unit(sub(pole, mul(e, dot(pole, e))));
  return add(add(sub(w, mul(e, l)), mul(e, x)), mul(p, r));
}

export class Motion {
  constructor(neck) { this.neck = neck; this.set([], [], []); }

  set(notes, places, strokes, { pizz = false } = {}) {
    this.notes = notes; this.pizz = pizz; this.strokes = strokes; this.count = 0;
    const live = notes.filter((n) => !n.dim), neck = this.neck;
    const events = this.events = [];
    for (const n of live) { const e = events[events.length - 1]; if (e && n.t - e.t < 0.03) { e.notes.push(n); e.t1 = Math.max(e.t1, n.t + n.d); } else events.push({ t: n.t, t1: n.t + n.d, notes: [n] }); }
    for (const e of events) e.hand = e.notes[0].hand;
    this.long = Math.min(12, notes.reduce((m, n) => Math.max(m, n.d), 0.2));

    // the hand's places, each with the time the move to it starts
    const hands = this.hands = []; let pre = null;
    for (const e of events) {
      const h = hands[hands.length - 1];
      if (!h || h.p !== e.hand.p || h.kind !== e.hand.kind) {
        const stopped = pre?.notes.some((n) => n.k > 0), gap = pre ? e.t - pre.t : 1;
        // as long as the way is far, out of the end of a stopped note, or free while an open string or nothing sounds
        const far = h ? Math.abs(neck.y(h.p) - neck.y(e.hand.p)) : 0, want = 0.12 + 0.9 * far, free = !pre ? 1 : stopped ? Math.max(0.5 * gap, e.t - pre.t1) : 0.85 * gap;
        const from = e.t - Math.max(0.03, Math.min(want, free));
        hands.push({ t0: from, t: e.t - Math.min(0.01, gap * 0.05), p: e.hand.p, kind: e.hand.kind });
      }
      pre = e;
    }
    // the string the hand is over
    this.focus = [];
    for (const e of events) { const st = e.notes.filter((n) => n.k > 0); if (!st.length) continue; const s = st.reduce((a, n) => a + n.s, 0) / st.length, f = this.focus[this.focus.length - 1]; if (!f || Math.abs(f.s - s) > 0.01) this.focus.push({ t: e.t, s }); }

    // what each finger holds down, and for how long: it stays where it will be needed again
    this.press = [[], [], [], [], []];
    events.forEach((e, i) => {
      const by = new Map();
      for (const n of e.notes) if (n.k > 0) { const f = n.finger === THUMB ? 0 : n.finger, g = by.get(f); if (g) g.s = (g.s + n.s) / 2; else by.set(f, { f, s: n.s, k: n.k, n, t0: n.t, t1: n.t + n.d }); }
      for (const g of by.values()) {
        let end = g.t1;
        for (let j = i + 1; j < events.length && events[j].t < g.t0 + 2.4; j++) {
          const q = events[j];
          if (q.hand !== e.hand || q.t - end > 0.7) break;
          const used = q.notes.find((n) => (n.finger === THUMB ? 0 : n.finger) === g.f && n.k > 0);
          if (used) { if (used.s === g.s && used.k === g.k) end = Math.max(end, used.t); break; }
          const under = q.notes.find((n) => n.s === g.s);
          if (under) { if (under.k > g.k && g.f && under.finger > g.f) end = Math.max(end, under.t + under.d); else break; }
        }
        const list = this.press[g.f], p = list[list.length - 1];
        if (p) p.t1 = Math.min(p.t1, g.t0);
        list.push({ f: g.f, s: g.s, d: g.k - e.hand.p, k: g.k, n: g.n, t0: g.t0, t1: end });
      }
    });

    // which strings the bow is on; a chord of three or four is rolled from the low pair to the high one
    const keys = this.keys = [];
    for (let i = 0; i < events.length; i++) {
      const e = events[i], s = e.notes.map((n) => n.s), one = s.length === 1;
      // a note still held on the string next door makes it a double stop
      if (one) for (let j = i - 1; j >= 0 && j > i - 5; j--) { const h = events[j].notes.find((n) => n.t + n.d > e.t + 0.1 && Math.abs(n.s - s[0]) === 1); if (h) { s.push(h.s); break; } }
      s.sort((a, b) => a - b); const n = s.length;
      if (n < 3) keys.push({ t: e.t, s: (s[0] + s[n - 1]) / 2 });
      else keys.push({ t: e.t, s: (s[0] + s[1]) / 2 }, { t: e.t + rollOf(e.notes), s: (s[n - 2] + s[n - 1]) / 2 });
    }
    // the bow is lifted between strokes that do not join
    strokes.forEach((s, i) => {
      const q = strokes[i + 1]; s.end = Math.max(s.t0 + 0.02, s.t1);
      if (q && Math.abs(q.a - s.b) > 0.02) s.end = Math.max(s.t0 + 0.5 * (q.t0 - s.t0), Math.min(s.end, q.t0 - 0.09));
    });
    // plucking: each event is one pull of the index finger
    this.plucks = events.map((e) => ({ t: e.t, s: e.notes[e.notes.length - 1].s, v: e.notes[0].v }));
  }

  // -------------------------------------------------------------- left hand
  /** The hand's place at t: { p (stop of the first finger), off: stop of each finger above it, thumb: 0..1 thumb position, move: 0..1 while shifting }. */
  hand(t) {
    const H = this.hands; if (!H.length) return { p: 2, off: OFF.closed, thumb: 0, move: 0 };
    let i = Math.max(0, last(H, t, T0)); const b = H[i], a = H[i - 1] || b, u = a === b ? 1 : smooth((t - b.t0) / Math.max(0.02, b.t - b.t0));
    return { p: mix(a.p, b.p, u), off: OFF[a.kind].map((x, f) => mix(x, OFF[b.kind][f], u)), thumb: mix(+(a.kind === 'thumb'), +(b.kind === 'thumb'), u), move: 4 * u * (1 - u) };
  }

  over(t) {
    const F = this.focus; if (!F.length) return this.neck.N - 2;
    const i = Math.max(0, last(F, t, T)), a = F[i], b = F[i + 1]; if (!b) return a.s;
    const w = Math.min(0.16, 0.6 * (b.t - a.t)); return mix(a.s, b.s, smooth((t - b.t + w) / w));
  }

  /** One finger: { s, k, down: 0..1, lift (m) } */
  finger(f, t, h = this.hand(t), over = this.over(t)) {
    const P = this.press[f], i = last(P, t, T0), a = P[i], b = P[i + 1], rest = h.off[f];
    let s = over, d = rest, down = 0, hop = 0, bend = 0;
    if (a) {
      const age = t - a.t1, keep = 1 - smooth(age / 0.14);
      down = 1 - smooth(age / 0.09); s = mix(over, a.s, keep); d = mix(rest, a.d, keep);
      if (age < 0.05) { const n = a.n; bend = (stopAt(n, Math.min(t, n.t + n.d)) - n.k) * down; }
    }
    if (b) {
      const w = Math.min(0.12, 0.6 * (b.t0 - (a ? a.t0 : b.t0 - 1))), u = smooth((t - b.t0 + w) / w);
      if (u > 0) {
        const same = a && Math.abs(a.s - b.s) < 0.01 && Math.abs(a.d - b.d) < 0.3;
        if (!same && down > 0) hop = 4 * u * (1 - u) * 0.009;
        s = mix(s, b.s, u); d = mix(d, b.d, u); down = Math.max(down * (same ? 1 : 1 - u), smooth((t - b.t0 + w * 0.6) / (w * 0.6)));
      }
    }
    // a lifted finger waits close above the string, closer when a higher one is down
    return { s, k: Math.max(0.3, h.p + d + bend), down, lift: (1 - down) * (f === 4 ? 0.013 : 0.0095) + hop, on: a && t < a.t1 ? a : null };
  }

  /** The goal for the left Hand, and what its fingers do. */
  left(t) {
    const neck = this.neck, h = this.hand(t), over = this.over(t), high = smooth((h.p - 7.5) / 5), th = h.thumb;
    const F = [0, 1, 2, 3, 4].map((f) => this.finger(f, t, h, over));
    const aim = unit(mix3([-0.42, -0.02, -0.9], [-0.42, -0.22, -0.87], high)), fingers = REST.map((r) => ({ rest: r }));
    for (let f = 1; f < 5; f++) {
      const g = F[f], y = neck.y(g.k), x = neck.x(g.s, y), z = neck.board(x, y) + 0.0012, n = unit([x / neck.R, 0, 1]);
      const p = add([x, y, z], mul(n, 0.0058 + g.lift));
      fingers[f] = { tip: p, want: g.down > 0.02 ? mix(0.42, 1, g.down) : 0.42, aim, aimW: 1.6, free: 1.4 };
    }
    const y2 = neck.y(h.p + h.off[2]), xs = neck.x(over, y2), y1 = neck.y(h.p + h.off[0]);
    // the thumb: behind the neck, then in the crook of its foot, then beside the board, and in thumb position on the strings
    const side = neck.boardHalf(y1), behind = [0.006, y1, -neck.deep - 0.007], beside = [side + 0.013, Math.min(y1 + 0.035, neck.heel + 0.012), -0.02];
    const tuck = smooth((h.p - 6.5) / 3.5); let tip = mix3(behind, beside, tuck), aimT = unit(mix3([-0.75, 0.35, 0.55], [-0.75, 0.1, -0.45], tuck)), want = mix(0.85, 0.5, tuck);
    if (th > 0) {
      const g = F[0], y = neck.y(g.on || g.down > 0.02 ? g.k : h.p), s = g.down > 0.02 ? g.s : Math.max(0.5, over - 0.5), x = neck.x(Math.min(s, neck.N - 1), y) - 0.004;
      tip = mix3(tip, [x, y + 0.002, neck.board(x, y) + 0.0085 + g.lift * 0.5], th); aimT = unit(mix3(aimT, [-0.93, -0.12, -0.2], th)); want = mix(want, mix(0.75, 1, g.down), th);
    }
    fingers[0] = { tip, want, aim: aimT, aimW: 1.5, free: 1.6, rest: [0.45, 0.4, 0.2, 0.3] };
    const at = mix3([xs + 0.036, y2 + 0.004, 0.046], [xs + 0.026, y2 + 0.026, 0.053], Math.max(high, th));
    at[2] += 0.004 * h.move;
    const goal = {
      at, along: unit(mix3([-0.86, 0.06, 0.24], [-0.68, -0.52, 0.1], Math.max(high * 0.85, th))), back: unit(mix3([0.32, 0.05, 0.94], [0.12, 0.2, 0.97], Math.max(high, th))),
      move: [0.012, 0.012, 0.01], turn: [0.16, 0.2, 0.2], fingers, solid: (p, f, k) => this.solid(p, f, k, th),
    };
    return { goal, hand: h, fingers: F, elbow: (wrist) => elbowOf('L', wrist) };
  }

  /** Keep joints out of the board, the strings and the neck. */
  solid(p, f, k, th) {
    const [x, y, z] = p, neck = this.neck; if (y < neck.end - 0.02 || y > neck.L + 0.02) return null;
    const half = neck.boardHalf(y), r = 0.0068;
    if (f > 0 || th > 0.5) {
      if (Math.abs(x) > half + 0.004 || z < -0.02) return null;
      const nx = x / neck.R, l = Math.hypot(nx, 1); return [z - neck.arch(clamp(x, -half, half)) - (f ? r - 0.002 : r), [nx / l, 0, 1 / l]];
    }
    if (y > neck.heel && z < 0) { const q = [x / half, (z + 0.004) / neck.deep], l = Math.hypot(...q) || 1, g = unit([q[0] / half, 0, q[1] / neck.deep]); return [(l - 1) * neck.deep - r, g]; }
    return null;
  }

  // -------------------------------------------------------------- bow
  /** Distance of the bow from the bridge: nearer when loud. */
  contact(v) { return 0.074 - 0.034 * clamp(v); }

  /** The angle of the bow that touches string s (halfway between two: both), and where on it the string is. */
  tilt(s, y) {
    const neck = this.neck, N = neck.N, p = (i) => { const [x, , z] = neck.string(i, y); return [x, z]; };
    const between = (i) => { const a = p(i), b = p(i + 1); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const one = (i) => (i <= 0 ? between(0) + 0.55 * (between(0) - between(1)) : i >= N - 1 ? between(N - 2) + 0.55 * (between(N - 2) - between(N - 3)) : (between(i - 1) + between(i)) / 2);
    const i = clamp(Math.floor(s), 0, N - 2), u = s - i;
    return u < 0.5 ? mix(one(i), between(i), u * 2) : mix(between(i), one(i + 1), u * 2 - 1);
  }

  /** The bow at t: { hair: point of the hair at the frog, u: toward the tip, n: from hair to stick, w, y, on: 0..1 on the string, speed, h: place of the string along the hair (m) } */
  bow(t) {
    const S = this.strokes, neck = this.neck; let i = last(S, t, T0), h, y, lift = 0, speed = 0, on = null, v;
    const UP = 0.03, ease = (q, x) => { const r = 0.14; return x < r ? x * x / (2 * r * (1 - r)) : x > 1 - r ? 1 - (1 - x) ** 2 / (2 * r * (1 - r)) : (x - r / 2) / (1 - r); };
    if (!S.length) { h = 0.3; y = 0.06; lift = UP; v = 0.5; }
    else if (i < 0) { const q = S[0]; h = q.a; v = q.v; y = this.contact(v); lift = UP * smooth((q.t0 - t) / 0.4); }
    else {
      const s = S[i], q = S[i + 1]; v = s.v;
      if (t <= s.end || !q && t < s.end) { const u = clamp((t - s.t0) / (s.end - s.t0)); h = mix(s.a, s.b, ease(0, u)); on = s; speed = (s.b - s.a) * HAIR / (s.end - s.t0) * Math.min(1, u / 0.14, (1 - u) / 0.14); y = this.contact(s.v); }
      else {
        const gap = q ? q.t0 - s.end : 9, w = Math.min(0.3, gap / 2), u = q ? smooth((t - s.end) / gap) : 0; h = q ? mix(s.b, q.a, u) : s.b; v = q ? mix(s.v, q.v, u) : s.v; y = this.contact(v);
        const high = q && gap < 0.1 && Math.abs(q.a - s.b) < 0.03 ? 0 : Math.min(UP, 0.004 + gap * 0.09); lift = high * Math.min(smooth((t - s.end) / w), q ? smooth((q.t0 - t) / w) : 1);
      }
      // from one stroke's place on the string to the next one's
      const p = S[i - 1]; if (on && p) y = mix(this.contact(p.v), y, smooth((t - s.t0) / Math.min(0.12, s.end - s.t0)));
    }
    const K = this.keys; let j = Math.max(0, last(K, t, T)), s = K[j]?.s ?? 1;
    // a crossing to another string is centered a little before the note that starts there
    const over = (a, b) => { const w = Math.min(0.06 + 0.035 * Math.abs(b.s - a.s), 0.5 * (b.t - a.t)); return mix(a.s, b.s, smooth((t - b.t + 0.7 * w) / w)); };
    if (K[j + 1] && t > K[j].t + 0.5 * (K[j + 1].t - K[j].t)) s = over(K[j], K[j + 1]); else if (K[j - 1]) s = over(K[j - 1], K[j]);
    const phi = this.tilt(s, y), c = Math.cos(phi), z = Math.sin(phi), u = [c, 0, z], n = [-z, 0, c];
    // the hair rests on whatever string stands highest under it
    let top = -1; for (let q = 0; q < neck.N; q++) top = Math.max(top, dot(neck.string(q, y), n));
    const touch = add(mul(u, dot(neck.string(clamp(s, 0, neck.N - 1), y), u)), mul(n, top + 0.0009 + lift)), at = 0.012 + h * HAIR;
    const cant = 0.24, nn = unit([n[0], Math.sin(cant), n[2]]), w = cross(nn, u);
    return { hair: [touch[0] - u[0] * at, y, touch[2] - u[2] * at], u, n: nn, w, y, s, h: at, lift, speed, on, stroke: S[Math.max(0, i)] || null };
  }

  /** The goal for the right Hand: on the bow, or plucking. */
  right(t, bow = this.bow(t)) {
    if (this.pizz) return this.pluck(t);
    const { hair, u, n, w } = bow, H = STICK, B = (a, b, c) => add(add(add(hair, mul(u, a)), mul(n, b)), mul(w, c)), D = (a, b, c) => unit(add(add(mul(u, a), mul(n, b)), mul(w, c)));
    const drag = clamp(bow.speed * 0.5, -0.4, 0.4);                                  // the fingers trail behind the wrist
    // fingertips on the far side of the stick and the frog, the thumb inside against the frog's corner
    const tips = [[0.004, H - 0.008, 0.0095], [0.036, H - 0.001, -0.0105], [0.004, H - 0.009, -0.0115], [-0.016, H - 0.010, -0.0125], [-0.037, H - 0.003, -0.0125]];
    const aims = [D(0.25, 0.1, -0.9), D(0.1, -0.6, -0.75), D(0, -0.72, -0.68), D(0, -0.72, -0.68), D(-0.05, -0.65, -0.75)];
    return {
      goal: {
        at: B(0.006 + 0.012 * drag, H + 0.036, 0.040), along: D(0.24 + 0.2 * drag, -0.1, -0.95), back: D(0.12, 0.93, 0.05), move: [0.008, 0.01, 0.008], turn: [0.14, 0.2, 0.16],
        fingers: tips.map((p, f) => ({ tip: B(...p), want: f === 0 ? 0.9 : 1, aim: aims[f], aimW: f ? 1.6 : 1, free: 1.5, ...(f ? {} : { rest: [0.7, 0.5, 0.35, 0.5] }) })),
      },
      elbow: (wrist) => elbowOf('R', wrist),
    };
  }

  pluck(t) {
    const P = this.plucks, neck = this.neck, i = last(P, t, T), a = P[i], b = P[i + 1] || a, Y = neck.end + 0.045;
    let s = (a || b)?.s ?? 1, lift = 0.01, pull = 0;
    if (b && b !== a) { const w = a ? Math.min(0.16, 0.6 * (b.t - a.t)) : 0.3, u = smooth((t - b.t + w) / w); s = mix(s, b.s, u); lift = mix(lift, 0, u); }
    if (a) { const age = t - a.t, q = Math.exp(-age / 0.09); pull = q * Math.min(1, age / 0.02 + 0.3); lift = Math.max(lift * (1 - Math.exp(-age / 0.05)), 0); }
    const [x, y, z] = neck.string(clamp(s, 0, neck.N - 1), Y), aim = unit([0.45, -0.1, -0.88]), tip = [x - 0.002 - 0.012 * pull, y, z + 0.004 + lift + 0.004 * pull];
    return {
      goal: {
        at: [x - 0.045, y + 0.03, z + 0.052], along: unit([0.82, -0.42, 0.1]), back: unit([-0.15, 0.2, 0.96]), move: [0.01, 0.01, 0.01], turn: [0.14, 0.2, 0.16],
        fingers: REST.map((r, f) => (f === 1 ? { tip, want: 1, aim, aimW: 1.6 } : f === 0 ? { tip: [-neck.boardHalf(Y) - 0.009, Y + 0.05, -0.006], want: 0.8, aim: unit([0.6, 0.5, -0.5]), aimW: 1, free: 1.5 } : { rest: [r[0], r[1] * 0.9, r[2] * 1.15, r[3]] })),
      },
      elbow: (wrist) => elbowOf('R', wrist),
    };
  }

  // -------------------------------------------------------------- strings
  /** Every string at t: { k: stop it sounds from, amp: 0..1, n: the note } */
  strings(t) {
    const out = Array.from({ length: this.neck.N }, () => ({ k: 0, amp: 0, n: null, f: 0 })), E = this.events;
    for (let i = last(E, t, T); i >= 0 && E[i].t > t - this.long - 1.5; i--) for (const n of E[i].notes) {
      const o = out[n.s], age = t - n.t, over = t - n.t - n.d; if (o.n) continue;
      const amp = this.pizz ? Math.exp(-age * (n.k > 12 ? 5 : 2.6)) * (over > 0 ? Math.exp(-over * 12) : 1) : (over <= 0 ? Math.min(1, age / 0.04 + 0.3) : Math.exp(-over * (n.k ? 14 : 4)));
      o.n = n; o.k = stopAt(n, Math.min(t, n.t + n.d)) + (n.glide ? n.glide * glideAt(n, t) : 0); o.amp = amp * (0.4 + 0.6 * n.v); o.live = over <= 0;
    }
    return out;
  }
}
export const STICK = 0.0225;                          // from the hair to the middle of the stick at the frog
/** How long the low pair of a rolled chord sounds alone (s). */
export const rollOf = (notes) => Math.min(0.13, 0.3 * Math.min(...notes.map((n) => n.d)));
