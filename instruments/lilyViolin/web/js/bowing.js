// The bow. Scores mark slurs but seldom which way the bow goes, so that is worked out: notes under a slur share a
// bow, down-bows fall on strong beats and up-beats go up, and the hair (65 cm) is shared out so that it never runs
// out: long notes slowly, short ones near the middle. Marks in the score win. Everything is a function of song time.
import { clamp, smooth } from './violin.js';

export const HAIR = 0.65;                                  // meters; places on the hair are 0 (frog) to 1 (tip)
const K = 32, FIRST = 1, LAST = 31;                        // the hair in steps of 2 cm, for the search

/** Group notes into bow strokes: { t, end, notes, dir (1 down, -1 up), loud, stops, a, b (from and to on the hair), lift }. */
export function strokesOf(steps, bars, hair = HAIR) {
  const out = []; let slur = 0;
  for (const s of steps) {
    const n = s.notes[0], id = (s.notes.find((x) => x.slur && x.slur === slur) || s.notes.findLast((x) => x.slur))?.slur || 0, last = out[out.length - 1], mark = s.notes.find((x) => x.stroke)?.stroke;
    const grace = last && last.grace && last.steps.length < 5;
    const joins = last && (grace || (id && id === slur)) && s.t - last.t < 7 && !(mark && !grace && last.mark && last.mark !== mark);
    slur = id;
    if (joins) { last.steps.push(s); last.grace = !!n.grace; } else out.push({ t: s.t, steps: [s], mark, grace: !!n.grace });
  }
  const starts = bars.map((b) => b.t); let k = 0;
  for (const [i, s] of out.entries()) {
    s.notes = s.steps.flatMap((x) => x.notes); s.end = Math.max(...s.notes.map((n) => n.t + n.d));
    const next = out[i + 1]; if (next) s.end = Math.min(s.end, next.t);
    s.gap = next ? next.t - s.end : Infinity;
    if (s.gap < 0.07) { s.end = next.t; s.gap = 0; }
    s.loud = s.notes.reduce((m, n) => Math.max(m, n.v), 0); s.chord = Math.max(...s.steps.map((x) => x.notes.length));
    const main = s.steps.find((x) => !x.notes[0].grace)?.t ?? s.t;
    while (k + 1 < starts.length && starts[k + 1] <= main + 0.02) k++;
    s.strong = Math.abs(starts[k] - main) < 0.03;
    // detached notes in one bow: it stops in between
    s.moves = []; for (const x of s.steps) { const end = Math.min(s.end, Math.max(...x.notes.map((n) => n.t + n.d))), l = s.moves[s.moves.length - 1]; if (l && x.t - l[1] < 0.05) l[1] = end; else s.moves.push([x.t, end]); }
    s.moves[s.moves.length - 1][1] = s.end;
  }
  direct(out); share(out, hair);
  return out;
}

/** Down or up: the cheapest way through, with one state per direction. */
function direct(S) {
  const cost = (s, d, i) => (s.mark ? (s.mark === 'down') === (d > 0) ? 0 : 50 : 0) + (d < 0 ? (s.strong ? 0.9 : 0) + (s.chord > 2 ? 1.6 : 0) : !s.strong && S[i + 1]?.strong && (!i || S[i - 1].gap > 0.1) ? 0.7 : 0);
  let sum = [0, 0]; const from = [];
  S.forEach((s, i) => {
    const gap = i ? S[i - 1].gap : 9, again = gap > 0.45 ? 0.05 : gap > 0.2 ? 0.5 : gap > 0.08 ? 1.5 : 3.2, now = [], f = [];
    for (const [j, d] of [[0, 1], [1, -1]]) { const same = sum[j] + again, turn = sum[1 - j]; f[j] = same < turn ? j : 1 - j; now[j] = Math.min(same, turn) + cost(s, d, i); }
    from.push(f); sum = now;
  });
  for (let i = S.length - 1, j = sum[0] <= sum[1] ? 0 : 1; i >= 0; i--) { S[i].dir = j ? -1 : 1; j = from[i][j]; }
}

/** How much hair a stroke would like, in meters. */
export const wants = (s) => { const d = s.moves.reduce((x, m) => x + m[1] - m[0], 0); return 0.6 * (1 - Math.exp(-d * 1.15)) * (0.62 + 0.55 * s.loud) + 0.006; };

/** Where on the hair each stroke starts and ends: again a shortest path, over places on the hair. */
function share(S, hair) {
  let sum = new Float64Array(K + 1); const back = [];
  S.forEach((s, i) => {
    const want = clamp(wants(s) / hair * K, 1, 28.5), small = 1 - want / 30, center = K * (s.loud > 0.8 ? 0.42 : 0.52), gap = i ? S[i - 1].gap : 9, again = i && S[i - 1].dir === s.dir;
    // the place it starts from: where the last one ended, or anywhere if there is time to lift
    const start = new Float64Array(K + 1), src = new Int16Array(K + 1), fly = gap > 0.3 ? 0.12 : gap > 0.12 ? 0.6 : again ? 1.6 : 9;
    // (a flight has the gap, and what the stroke before can give up for it: see BowTrack. Faster than an arm can is no flight)
    const time = i ? gap + (gap < 0.09 ? Math.min(0.09, 0.3 * (S[i - 1].end - S[i - 1].t)) : 0) : 9, rush = (n) => 3 * Math.max(0, 1.5 * n / K * hair / time - 4);
    let low = Infinity, at = 0; for (let p = FIRST; p <= LAST; p++) if (sum[p] < low) { low = sum[p]; at = p; }
    for (let p = FIRST; p <= LAST; p++) { start[p] = sum[p]; src[p] = p; for (let q = FIRST; q <= LAST; q++) { const c = sum[q] + fly + 0.03 * Math.abs(p - q) + rush(Math.abs(p - q)); if (q !== p && c < start[p]) { start[p] = c; src[p] = q; } } }
    if (!i) { start.fill(0); src.fill(-1); }
    const next = new Float64Array(K + 1).fill(Infinity), from = new Int16Array(K + 1);
    for (let p = FIRST; p <= LAST; p++) for (let e = p + s.dir; e >= FIRST && e <= LAST; e += s.dir) {
      const len = Math.abs(e - p), off = Math.log(len / want), mid = ((p + e) / 2 - center) / K, c = start[p] + 1.4 * off * off + 5 * small * mid * mid + (s.strong && s.dir > 0 ? 0.1 * p / K : 0);
      if (c < next[e]) { next[e] = c; from[e] = p; }
    }
    back.push({ from, src }); sum = next;
  });
  let e = FIRST; for (let p = FIRST; p <= LAST; p++) if (sum[p] < sum[e]) e = p;
  for (let i = S.length - 1; i >= 0; i--) { const s = S[i], a = back[i].from[e], prev = back[i].src[a]; s.b = e / K; s.a = a / K; s.lift = i > 0 && prev !== a; e = prev; }
}

/** 0..1 through a move of length d with soft ends. */
function glide(x, d) { const r = Math.min(0.045, d * 0.3) / d, v = 1 / (1 - r); return x <= 0 ? 0 : x >= 1 ? 1 : x < r ? v * x * x / (2 * r) : x > 1 - r ? 1 - v * (1 - x) ** 2 / (2 * r) : v * (x - r / 2); }

export class BowTrack {
  /** steps: from finger(); strokes: from strokesOf(). */
  constructor(V, steps, strokes, { pizz = [] } = {}) {
    this.V = V; this.S = strokes; this.pizz = pizz;
    for (const s of strokes) { const all = s.moves.reduce((x, m) => x + m[1] - m[0], 0); let p = s.a; s.runs = s.moves.map(([a, b]) => { const q = p + (s.b - s.a) * (b - a) / all, r = { a, b, p, q }; p = q; return r; }); }
    for (let i = 1; i < strokes.length; i++) if (strokes[i].lift && strokes[i - 1].gap < 0.09) { const p = strokes[i - 1], r = p.runs[p.runs.length - 1]; r.b = p.end = Math.max(r.a + 0.03, p.end - Math.min(0.09, 0.3 * (r.b - r.a))); }
    this.angles(steps);
  }

  /** The bow's angle and place on the strings at each moment: as little movement as the strings allow. */
  angles(steps) {
    const V = this.V, N = this.N = [];
    for (const [i, s] of steps.entries()) {
      const on = s.set.map((n) => n.s).sort((a, b) => a - b), v = Math.max(...s.notes.map((n) => n.v)), high = Math.max(...s.set.map((n) => n.q)), len = 2 ** (-high / 12);
      const x = V.bridgeX - clamp((0.036 - 0.021 * v) * (0.45 + 0.55 * len), 0.011, 0.04) * (V.spec.reachBow || 1), held = V.open.map((_, i) => s.set.find((n) => n.s === i && !n.node)?.q || 0), A = V.angles(x, held), y = (i) => V.bent(i, x, held[i])[1];
      const node = (t, i, j) => { const [lo, mid, hi] = A[i], m = 0.2 * (hi - lo); N.push(j === i ? { t, lo: lo + m, hi: hi - m, want: mid, x, y: y(i), s: [i] } : { t, lo, hi: lo, want: lo, x, y: (y(i) + y(j)) / 2, s: [i, j] }); };
      if (on.length > 2) { node(s.t, on[0], on[1]); node(s.t + rollOf(s), on[on.length - 2], on[on.length - 1]); } else node(s.t, on[0], on[on.length - 1]);
      // when one of two notes ends well before the other, the bow leaves its string
      if (on.length === 2) { const [a, b] = s.set.slice().sort((p, q) => p.t + p.d - q.t - q.d), t = a.t + a.d, next = steps[i + 1]?.t ?? Infinity; if (t - s.t > 0.1 && Math.min(next, b.t + b.d) - t > 0.12) node(t, b.s, b.s); }
    }
    for (const n of N) n.a = n.want;
    for (let r = 0; r < 30; r++) for (let i = 0; i < N.length; i++) {
      const n = N[i], p = N[i - 1], q = N[i + 1], w = (m) => (m ? 0.35 / Math.max(0.05, Math.abs(m.t - n.t)) : 0), a = w(p), b = w(q);
      n.a = clamp((n.want + a * (p ? p.a : 0) + b * (q ? q.a : 0)) / (1 + a + b), n.lo, n.hi);
    }
  }

  index(list, t) { let lo = 0, hi = list.length - 1; if (hi < 0 || list[0].t > t) return -1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].t <= t) lo = m; else hi = m - 1; } return lo; }

  /** Angle, distance along the strings and across them at `now`. The crossing is half done when the new note starts. */
  over(now) {
    const N = this.N; if (!N.length) return { a: 0, x: this.V.bridgeX - 0.025, y: 0 };
    const i = this.index(N, now), mix = (p, q, k) => ({ a: p.a + (q.a - p.a) * k, x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
    if (i < 0) return N[0];
    const w = (p, q) => clamp((q.t - p.t) * 0.42, 0.012, 0.075), n = N[i], p = N[i - 1], q = N[i + 1];
    if (q && now > q.t - w(n, q)) return mix(n, q, smooth((now - q.t + w(n, q)) / (2 * w(n, q))));
    if (p && now < n.t + w(p, n)) return mix(p, n, smooth((now - n.t + w(p, n)) / (2 * w(p, n))));
    return n;
  }

  /** The bow at `now`: { p: place on the hair, lift: height over the string (m), speed (m/s, + = down), loud, dir, a, x, y, stroke }. */
  at(now) {
    const S = this.S, o = this.over(now), i = this.index(S, now), s = S[i], next = S[i + 1];
    if (!S.length) return { p: 0.3, lift: 0.05, speed: 0, loud: 0.4, dir: 0, ...o };
    if (!s) { const k = smooth((next.t - now - 0.02) / 0.7); return { p: next.a + 0.02 * k * next.dir, lift: 0.055 * k, speed: 0, loud: next.loud, dir: 0, ...o }; }
    if (now < s.end) {
      const r = s.runs.findLast((r) => r.a <= now) || s.runs[0], d = r.b - r.a, u = (now - r.a) / d, p = r.p + (r.q - r.p) * glide(u, d);
      return { p, lift: 0, speed: u < 1 ? (r.q - r.p) * (this.V.spec.bow?.hair || HAIR) / d : 0, loud: s.loud, dir: s.dir, stroke: s, ...o };
    }
    // between strokes: stay on the string for a moment, lift over a longer rest, or fly to a new start
    if (!next) { const k = smooth((now - s.end - 0.12) / 0.9); return { p: clamp(s.b + 0.05 * k * s.dir, 0.02, 0.98), lift: 0.07 * k, speed: 0, loud: s.loud, dir: 0, ...o }; }
    const gap = next.t - s.end, u = (now - s.end) / gap, go = next.lift || gap > 0.45, high = go ? Math.min(0.045, 0.006 + 0.07 * gap) : 0, e = Math.min(0.5, 0.35 / gap);
    const up = high * smooth(u / e) * smooth((1 - u) / e);
    return { p: s.b + (next.a - s.b) * smooth(u), lift: up, speed: 0, loud: s.loud + (next.loud - s.loud) * u, dir: 0, ...o };
  }
}
/** How long the bow stays on the lower strings of a chord of three or four before it rolls over to the upper ones. */
export const rollOf = (s) => Math.min(0.11, 0.3 * Math.min(...s.notes.map((n) => n.d)));
