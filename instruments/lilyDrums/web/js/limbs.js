// Where the sticks and pedals are at any moment. Everything is a function of song time, so pausing,
// seeking and slow practice all show the same motion. A stick lands on its spot exactly as the note
// starts, rebounds, lifts over whatever stands between here and its next drum, and comes down again.
import { hitPoint, surface } from './kit.js';

export const STICK = { length: 0.406, reach: 0.285 };       // reach: from the fulcrum of the grip to the tip
const L = STICK.reach;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Index of the last item with t <= now, or -1. */
export function lastAt(list, now) {
  let lo = -1, hi = list.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (list[m].t <= now) lo = m; else hi = m - 1; }
  return lo;
}

/** The hold of the stick as it strikes: grip position, heading (yaw) and elevation of the tip. */
function strikePose(hit, hand) {
  const side = hand === 'R' ? 1 : -1, { p, n } = hitPoint(hit.piece, hit.note, hand);
  // the stick comes in from the hand's side; for a drum far out to the side, more along the arm
  const ax = side * 0.27, az = 0.02, yaw = Math.atan2(p[0] - ax, -(p[2] - az));
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  const slope = (n[0] * dx + n[2] * dz) / n[1];                        // how the surface rises back toward the hand
  const e = -Math.atan(Math.max(0.13, slope + 0.13));
  return { t: hit.t, v: hit.v, piece: hit.piece, tip: p, yaw, e, g: [p[0] - L * Math.cos(e) * dx, p[1] - L * Math.sin(e), p[2] - L * Math.cos(e) * dz] };
}

export class Hand {
  /** hits: this hand's own, in time order. */
  constructor(kit, hits, hand) {
    this.tops = kit.pieces.map((p) => surface(p, 0.02));
    const side = hand === 'R' ? 1 : -1;
    const rest = (t) => ({ t, rest: true, v: 0, yaw: -side * 0.42, e: 0.12, g: [side * 0.2, 0.84, -0.2] });
    const keys = this.keys = [rest(-1e6)];
    for (const h of hits) {
      const k = strikePose(h, hand), was = keys[keys.length - 1];
      if (!was.rest && k.t - was.t < 0.004) continue;                  // two notes, one stroke
      if (was.rest) keys.push(rest(k.t - 0.75));
      else if (k.t - was.t > 2.6) keys.push(rest(was.t + 0.9), rest(k.t - 0.75));
      keys.push(k);
    }
    const end = keys[keys.length - 1];
    if (!end.rest) keys.push(rest(end.t + 0.9));
    keys.push(rest(1e7));
    for (let i = 0; i + 1 < keys.length; i++) this.plan(keys[i], keys[i + 1]);
  }

  /** Between two strokes: how high to lift, and how much more to clear what is in the way. */
  plan(a, b) {
    const gap = b.t - a.t;
    a.lift = b.rest ? 0.3 : clamp(gap / 0.45, 0.16, 1) * (0.35 + 0.65 * b.v) * 0.95;      // radians
    a.lift = Math.max(a.lift, b.rest ? 0 : 0.1);
    a.over = 0;
    if (a.rest && b.rest) return;
    let need = 0;
    for (let i = 1; i < 14; i++) {
      const t = a.t + gap * i / 14, q = this.between(a, b, t);
      if (q.up < 0.2) continue;
      const tip = tipOf(q);
      for (const [x, y, z, room] of [[...tip, 0.035], [(tip[0] + q.g[0]) / 2, (tip[1] + q.g[1]) / 2, (tip[2] + q.g[2]) / 2, 0.035], [...q.g, 0.06]]) {
        for (const over of this.tops) {
          const top = over(x, z);
          if (top > y - 0.35 && top + room > y) need = Math.max(need, (top + room - y) / q.up);
        }
      }
    }
    a.over = Math.min(need, 0.45);
  }

  between(a, b, t) {
    const gap = b.t - a.t, x = t - a.t;
    const wait = Math.min(0.05, 0.12 * gap), land = Math.min(0.05, 0.2 * gap), go = Math.min(gap - wait - land, b.rest ? 0.7 : 0.5);
    const s = smooth((x - wait) / Math.max(1e-4, go));
    const rise = a.rest ? 1 : smooth(x / Math.min(0.17, 0.5 * gap)), fall = b.rest ? 1 : 1 - clamp(1 - (gap - x) / Math.min(0.12, 0.5 * gap)) ** 2;
    let up = rise * fall;
    if (a.rest) up *= smooth(x / Math.min(0.5, gap * 0.6));
    if (b.rest) up *= 1 - smooth((x - 0.25) / 0.6);
    const level = 0.62 + 0.38 * smooth(1 - (gap - x - 0.1) / 0.16);        // a higher wind-up just before the stroke
    const lift = up * level * a.lift, over = up * a.over;
    return {
      yaw: a.yaw + wrap(b.yaw - a.yaw) * s, e: lerp(a.e, b.e, s) + lift, lift, up,
      g: [lerp(a.g[0], b.g[0], s), lerp(a.g[1], b.g[1], s) + over + 0.05 * lift, lerp(a.g[2], b.g[2], s) + 0.03 * lift],
    };
  }

  /** The stick at time t: grip g, tip, yaw, elevation e, and lift (0 as it strikes). */
  at(t) {
    const i = Math.max(0, lastAt(this.keys, t)), a = this.keys[i], b = this.keys[Math.min(i + 1, this.keys.length - 1)];
    const q = this.between(a, b, t);
    q.tip = tipOf(q);
    return q;
  }
}
const tipOf = (q) => [q.g[0] + L * Math.cos(q.e) * Math.sin(q.yaw), q.g[1] + L * Math.sin(q.e), q.g[2] - L * Math.cos(q.e) * Math.cos(q.yaw)];

/** A pedal's travel: 1 at the note, 0 fully back, resting in between. */
export class Pedal {
  constructor(hits, rest = 0.35) { this.hits = hits; this.rest = rest; }
  at(t) {
    const i = lastAt(this.hits, t), a = this.hits[i], b = this.hits[i + 1];
    const since = a ? t - a.t : 9, till = b ? b.t - t : 9, gap = a && b ? b.t - a.t : 9;
    const back = Math.min(0.13, gap * 0.5), pull = Math.min(0.15, gap * 0.5);
    let x = this.rest;
    if (since < back) x = lerp(1, gap < 0.3 ? 0.1 : this.rest, smooth(since / back));
    if (till < pull) {
      const k = 1 - till / pull, from = gap < 0.3 ? 0.1 : this.rest;
      x = k < 0.45 ? lerp(from, 0.02, smooth(k / 0.45)) : lerp(0.02, 1, ((k - 0.45) / 0.55) ** 2);
    }
    return x;
  }
}

/** How far the hi-hat is open, 0 to 1: it opens just before an open note and shuts on the next closed one. */
export class Hat {
  constructor(hits) {
    this.marks = [];
    for (const h of hits) {
      const open = h.note === 46 ? 1 : 0, was = this.marks[this.marks.length - 1];
      if (was && h.t - was.t < 0.004) { was.open = Math.max(was.open, open); continue; }
      this.marks.push({ t: h.t, open });
    }
  }
  at(t) {
    const i = lastAt(this.marks, t), a = this.marks[i], b = this.marks[i + 1];
    let x = a && a.open ? 1 - smooth((t - a.t - 1.2) / 0.3) : 0;
    if (b) {
      const k = Math.min(0.07, a ? (b.t - a.t) * 0.45 : 0.07), n = smooth(1 - (b.t - t) / k);
      x = lerp(x, b.open, n);
    }
    return x;
  }
}

/** A struck cymbal rocks and settles: its angle in radians, positive = pushed down where it was hit. */
export function swing(hits, t, type) {
  const i = lastAt(hits, t);
  if (i < 0) return 0;
  const [big, hz, slow] = { crash: [0.3, 1.7, 0.75], china: [0.3, 1.5, 0.75], splash: [0.34, 2.6, 0.45], ride: [0.07, 1.5, 0.5], hihat: [0.02, 5, 0.12] }[type] || [0, 1, 1];
  let sum = 0;
  for (let k = i; k >= Math.max(0, i - 3); k--) {
    const x = t - hits[k].t;
    sum += big * (0.4 + 0.6 * hits[k].v) * Math.exp(-x / slow) * Math.sin(2 * Math.PI * hz * x);
  }
  return clamp(sum, -0.42, 0.42);
}
