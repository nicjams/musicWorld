// The shape of a hand anywhere in space: given where the knuckles roughly sit, which way the hand points and
// where fingertips have to be, find the hand's exact place and the bend of every joint together. It is the
// guitar player's grip.js made general (any instrument, either hand, thumb included). Plain math: runs in node.
//
// Lengths in meters. Every call starts from the same resting shape, so the result depends only on the goal:
// scrubbing works, and a small change of the goal gives a small change of the hand.
export const NAMES = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
export const partsOf = (f) => (f === 0 ? ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'] : ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']);

// joint angles in radians: [sideways, knuckle, middle joint, end joint], positive = curling;
// for the thumb: [swing across the palm, base, knuckle, end joint]
export const REST = [[0.2, 0.35, 0.3, 0.35], [0, 0.45, 0.8, 0.4], [0, 0.45, 0.85, 0.42], [0, 0.45, 0.85, 0.42], [0, 0.45, 0.8, 0.4]];
const FREE = [[0.35, 0.35, 0.35, 0.35], [0.13, 0.45, 0.45, 0.2]];
const MIN = [[-0.7, -0.6, -0.25, -0.2], [-0.38, -0.45, 0.02, -0.12]], MAX = [[1.0, 1.1, 1.0, 1.1], [0.38, 1.5, 1.85, 1.15]];
const ROOM = [0, 0, 0.0128, 0.0112, 0.0098];      // least distance between neighboring fingers, by joint
export const PAD = 0.006;                          // the tip joint sits this far inside the fingertip

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.sqrt(dot(a, a)), unit = (a) => mul(a, 1 / (len(a) || 1));
export const vec = { sub, add, mul, dot, cross, len, unit };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
const qaxis = (a, th) => { const s = Math.sin(th / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(th / 2)]; };
const qvec = (w) => { const a = len(w); return a < 1e-9 ? [0, 0, 0, 1] : qaxis(mul(w, 1 / a), a); };
function qframes(a, b, c, d) {                     // the rotation taking axes (a, b, a×b) to (c, d, c×d)
  const e = cross(a, b), f = cross(c, d), m = [0, 1, 2].map((i) => [0, 1, 2].map((j) => c[i] * a[j] + d[i] * b[j] + f[i] * e[j]));
  const w = Math.sqrt(Math.max(0, 1 + m[0][0] + m[1][1] + m[2][2])) / 2;
  if (w > 0.05) return [(m[2][1] - m[1][2]) / (4 * w), (m[0][2] - m[2][0]) / (4 * w), (m[1][0] - m[0][1]) / (4 * w), w];
  const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3;
  const s = 2 * Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]), q = [0, 0, 0, (m[k][j] - m[j][k]) / s];
  q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s;
  return q;
}
function cholesky(A, b, n) {
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * n + j];
    for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k];
    A[i * n + j] = i === j ? Math.sqrt(Math.max(1e-12, s)) : s / A[j * n + j];
  }
  for (let i = 0; i < n; i++) { for (let k = 0; k < i; k++) b[i] -= A[i * n + k] * b[k]; b[i] /= A[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) b[i] -= A[k * n + i] * b[k]; b[i] /= A[i * n + i]; }
  return b;
}
const N = 26, at = (f) => 6 + 4 * f, E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export class HandSolver {
  /** bone(name) gives a joint's resting { p, q } in the model's own space; side is 'L' or 'R'; size scales the hand. */
  constructor(bone, side, size = 1.06) {
    this.side = side; this.size = size;
    this.chains = NAMES.map((n, f) => { const b = partsOf(f).map((p) => bone(`${n}-${p}`)); return { f, base: f ? 1 : 0, p: b.map((x) => mul(x.p, size)), q: b.map((x) => x.q) }; });
    this.wristAt = mul(bone('wrist').p, size);
    const mid = this.chains[2];
    this.c = mid.p[1];
    const along = unit(sub(mid.p[4], mid.p[1]));
    let back = qrot(mid.q[1], [0, 1, 0]); back = unit(sub(back, mul(along, dot(back, along))));
    const thumb = sub(this.chains[0].p[3], this.chains[4].p[4]);
    if (dot(thumb, cross(back, along)) * (side === 'R' ? 1 : -1) < 0) back = mul(back, -1);
    this.along = along; this.back = back;
    const palm = mul(back, -1), toPinky = unit(sub(this.chains[4].p[1], this.chains[1].p[1]));
    for (const ch of this.chains) {
      const n = ch.p.length, tip = ch.p[n - 1], to = ch.f ? palm : unit(add(palm, mul(toPinky, 0.8)));
      ch.hinge = ch.q.map((q, k) => { const a = qrot(q, [1, 0, 0]); return k < n - 1 && dot(cross(a, sub(tip, ch.p[k])), to) < 0 ? mul(a, -1) : a; });
      ch.across = qrot(ch.q[ch.base], [0, 1, 0]);
      // positive sideways = toward the pinky, for either hand
      if (ch.f && dot(cross(ch.across, sub(tip, ch.p[1])), toPinky) < 0) ch.across = mul(ch.across, -1);
      // positive thumb swing = across the palm, toward the pinky
      if (!ch.f && dot(cross(ch.across, sub(tip, ch.p[0])), toPinky) < 0) ch.across = mul(ch.across, -1);
      ch.end = len(sub(tip, ch.p[n - 2]));
    }
    this.reach = this.chains.map((ch) => ch.p.slice(ch.base + 1).reduce((s, p, i) => s + len(sub(p, ch.p[ch.base + i])), 0));
  }

  chain(ch, th, T, R) {
    const n = ch.p.length, off = ch.f ? 0 : 1, P = [], Q = [], axes = [], piv = [];
    let A = R, p = add(T, qrot(R, sub(ch.p[0], this.c)));
    P.push(p);
    for (let k = 0; k < n; k++) {
      if (k > 0) { p = add(p, qrot(A, sub(ch.p[k], ch.p[k - 1]))); P.push(p); }
      const j = k + off;
      if (k === ch.base) { axes.push(qrot(A, ch.across)); piv.push(p); A = qmul(A, qaxis(ch.across, th[0])); }
      if (j >= 1 && j <= 3 && k < n - 1) { axes.push(qrot(A, ch.hinge[k])); piv.push(p); A = qmul(A, qaxis(ch.hinge[k], th[j])); }
      Q[k] = A;
    }
    return { P, Q, axes, piv };
  }

  frame(goal) {
    const along = unit(goal.along), back = unit(sub(goal.back, mul(along, dot(goal.back, along))));
    return { A: [along, back, mul(cross(along, back), this.side === 'R' ? 1 : -1)], R: qframes(this.along, this.back, along, back), T: goal.at };   // A[2] points to the pinky
  }

  /**
   * goal: { at: where the middle knuckle belongs, along: the way straight fingers would point, back: the way the back
   *   of the hand faces, move, turn: how freely (m, radians) the hand may leave that place, as a number or
   *   [along, back, toward the pinky]; it never goes further than 4 times that,
   *   fingers: [thumb, index, middle, ring, pinky], each { tip: [x,y,z] of the tip joint (PAD inside the skin), want: 0..1
   *     (1 = exactly there), aim: unit vector the last bone should point along, aimW (default 2.5), rest: joint angles,
   *     free: how loosely it keeps them (scale, default 1) },
   *   solid(p, f, k): optional, [distance outside the instrument, outward unit normal] at joint k of finger f, or null }
   * Returns the angles: the hand's 6, then 4 per finger. Give them to shape().
   */
  solve(goal) {
    const { A, R: R0, T: T0 } = this.frame(goal), three = (x, d) => (Array.isArray(x) ? x : [x ?? d, x ?? d, x ?? d]);
    const play = [...three(goal.move, 0.012), ...three(goal.turn, 0.18)], F = goal.fingers;
    const v = new Float64Array(N), rest = F.map((g, f) => g.rest || REST[f]), lo = play.map((x) => -4 * x), hi = play.map((x) => 4 * x);
    for (let f = 0; f < 5; f++) { const k = f ? 1 : 0; for (let i = 0; i < 4; i++) { v[at(f) + i] = rest[f][i]; lo.push(Math.min(MIN[k][i], rest[f][i])); hi.push(Math.max(MAX[k][i], rest[f][i])); } }
    let T, R, C;
    const place = () => { T = add(T0, add(add(mul(A[0], v[0]), mul(A[1], v[1])), mul(A[2], v[2]))); R = qmul(qvec(add(add(mul(A[0], v[3]), mul(A[1], v[4])), mul(A[2], v[5]))), R0); C = this.chains.map((ch, f) => this.chain(ch, v.subarray(at(f), at(f) + 4), T, R)); };
    place();
    const H = new Float64Array(N * N), g = new Float64Array(N), row = new Float64Array(N);
    let used = [], cost = 0, tight = 0;
    const put = (i, a) => { if (row[i] === 0) used.push(i); row[i] += a; };
    const flush = (r, w) => { const k = w * w; cost += k * r * r; for (const i of used) { g[i] -= k * row[i] * r; for (const j of used) H[i * N + j] += k * row[i] * row[j]; } for (const i of used) row[i] = 0; used = []; };
    const slope = (f, k, d) => {                     // the derivative of d·(joint k of finger f)
      const c = C[f], p = c.P[k], m = cross(sub(p, T), d), off = f ? 0 : 1, base = f ? 1 : 0;
      for (let i = 0; i < 3; i++) { put(i, dot(d, A[i])); put(3 + i, dot(m, A[i])); }
      for (let i = 0; i < 4; i++) if (i < 2 ? k > base : k > i - off) put(at(f) + i, dot(c.axes[i], cross(sub(p, c.piv[i]), d)));
    };
    const measure = () => {
      H.fill(0); g.fill(0); cost = 0;
      for (let i = 0; i < 6; i++) { put(i, 1); flush(v[i], 1 / play[i]); }
      for (let f = 0; f < 5; f++) {
        const t = F[f], c = C[f], o = at(f), end = c.P.length - 1, free = FREE[f ? 1 : 0], loose = t.free ?? 1;
        if (t.tip && t.want > 0) { const w = 40 * (tight / 40) ** t.want * Math.min(1, t.want * 4); for (let i = 0; i < 3; i++) { slope(f, end, E[i]); flush(c.P[end][i] - t.tip[i], w); } }
        for (let i = 0; i < 4; i++) { put(o + i, 1); flush(v[o + i] - rest[f][i], 1 / (free[i] * loose)); }
        if (f) { put(o + 3, 1); put(o + 2, -0.5); flush(v[o + 3] - 0.5 * v[o + 2] - (rest[f][3] - 0.5 * rest[f][2]), 1 / (free[3] * loose)); }     // the end joint follows the middle one
        if (t.aim) { const L = this.chains[f].end; for (let i = 0; i < 3; i++) { slope(f, end, mul(E[i], 1 / L)); slope(f, end - 1, mul(E[i], -1 / L)); flush((c.P[end][i] - c.P[end - 1][i]) / L - t.aim[i], t.aimW ?? 2.5); } }
        if (goal.solid) for (let k = f ? 2 : 1; k <= end; k++) { const s = goal.solid(c.P[k], f, k); if (s && s[0] < 0) { slope(f, k, s[1]); flush(s[0], 400); } }
        if (f > 0 && f < 4) for (let k = 2; k <= 4; k++) {
          const d = qrot(R, qrot([-R0[0], -R0[1], -R0[2], R0[3]], A[2])), r = dot(sub(C[f + 1].P[k], c.P[k]), d) - ROOM[k] * this.size;
          if (r < 0) { slope(f + 1, k, d); slope(f, k, mul(d, -1)); flush(r, 300); }
        }
      }
      return cost;
    };
    for (tight of [150, 400, 1200]) {
      let now = measure(), damp = 0.02;
      for (let step = 0; step < 14 && damp < 1e4; step++) {
        const was = v.slice(), M = H.slice(), dx = g.slice(), H0 = H.slice(), g0 = g.slice();
        for (let i = 0; i < N; i++) M[i * N + i] *= 1 + damp;
        for (let i = 0; i < N; i++) if ((v[i] <= lo[i] && g[i] < 0) || (v[i] >= hi[i] && g[i] > 0)) { for (let k = 0; k < N; k++) M[i * N + k] = M[k * N + i] = 0; M[i * N + i] = 1; dx[i] = 0; }
        cholesky(M, dx, N);
        let big = 1; for (let i = 3; i < N; i++) big = Math.max(big, Math.abs(dx[i]) / 0.5);
        for (let i = 0; i < N; i++) v[i] = Math.min(hi[i], Math.max(lo[i], v[i] + dx[i] / big));
        place();
        const next = measure();
        if (next <= now) { const done = now - next < 1e-6 * now; now = next; damp = Math.max(1e-4, damp * 0.3); if (done) break; }
        else { v.set(was); H.set(H0); g.set(g0); place(); damp = Math.max(damp, 1e-3) * 8; }
      }
    }
    return Array.from(v);
  }

  /** The joints for the angles v of solve(): { T, R, wrist, fingers: [thumb..pinky] of { P: positions, Q: turns } }. */
  shape(goal, v) {
    const { A, R: R0, T: T0 } = this.frame(goal), T = add(T0, add(add(mul(A[0], v[0]), mul(A[1], v[1])), mul(A[2], v[2]))), R = qmul(qvec(add(add(mul(A[0], v[3]), mul(A[1], v[4])), mul(A[2], v[5]))), R0);
    return { T, R, wrist: add(T, qrot(R, sub(this.wristAt, this.c))), fingers: this.chains.map((ch, f) => this.chain(ch, v.slice(at(f), at(f) + 4), T, R)) };
  }
}
