// The hands: where every fingertip is at any moment of the song, as goals for the shared hand solver. Each finger
// has its own list of places in time, so the motion depends on nothing but the time. Plain math, runs in node.
import { PAD, vec } from '../../../lilyShell/js/handsolve.js';
import { BEND_DOWN, BEND_UP, DEPTH, GLIDE_X, M, ROLLER_BACK, ROLLER_X, THUMB_REST, WIDTH, gapY, pressAt } from './ewi.js';

const HOVER = 9.5;                                  // how high a finger waits above its key, mm
const HOME = [1, 3, 4, 5, 8, 9, 10, 11];            // the key each finger waits over when it has nothing coming
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));

/** A track is a list of { t, p: [x,y,z] mm, on: 0..1 } in time order; between two it moves smoothly. */
export function trackAt(track, t) {
  let lo = 0, hi = track.length - 1;
  if (t <= track[0].t) return track[0]; if (t >= track[hi].t) return track[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (track[m].t <= t) lo = m; else hi = m; }
  const a = track[lo], b = track[hi], k = smooth((t - a.t) / (b.t - a.t));
  return { p: a.p.map((x, i) => x + (b.p[i] - x) * k), on: a.on + (b.on - a.on) * k };
}

/**
 * spans: when each finger holds something: per finger a list of { t0, t1, h } (h as in ewi.js hold()).
 * Fingers arrive on the note and leave with it; a finger that stays on its key does not move.
 */
export function holds(notes, ways) {
  const spans = Array.from({ length: 8 }, () => []);
  notes.forEach((n, i) => {
    const w = ways[i]; if (!w) return;
    let next = i + 1; while (next < notes.length && !ways[next]) next++;
    // through a short rest the fingers stay down; in a long one they let go
    const gap = next < notes.length ? notes[next].t - n.t - n.d : 9, t1 = gap < 0.6 ? notes[next].t : n.t + n.d + 0.12;
    w.hold.forEach((h, f) => {
      if (!h) return;
      const s = spans[f], l = s[s.length - 1];
      if (l && l.h === h && l.t1 >= n.t - 1e-6) l.t1 = t1; else s.push({ t0: n.t, t1, h });
    });
  });
  return spans;
}

export function fingerTrack(spans, f) {
  const down = (h) => { const [x, y, z] = pressAt(h); return [x, y, z]; }, above = (h, up = HOVER) => { const [x, y, z] = pressAt(h); return [x, y, z + up]; };
  const track = [], put = (t, p, on) => { const l = track[track.length - 1]; if (l && t < l.t + 0.004) t = l.t + 0.004; track.push({ t, p, on }); };
  const list = spans.length ? spans : [];
  put(-9, above(list.length && list[0].t0 < 2 ? list[0].h : HOME[f]), 0);
  list.forEach((s, i) => {
    const last = list[i - 1], free = last ? s.t0 - last.t1 : 9, next = list[i + 1];
    if (free > 0.02 || !last) {                     // coming from the air
      const lead = Math.min(0.085, free * 0.45), up = HOVER * Math.min(1, free / 0.16);
      put(s.t0 - lead, above(s.h, up), 0);
      put(s.t0, down(s.h), 1);
    } else {                                        // straight from another key
      put(s.t0 + 0.012, down(s.h), 1);
    }
    const until = next ? next.t0 - s.t1 : 9;
    if (until > 0.02) {
      const len = s.t1 - s.t0, off = Math.max(s.t0 + 0.006, s.t1 - Math.min(0.012, len * 0.2)), up = HOVER * Math.min(1, until / 0.16);
      put(off, down(s.h), 1);
      put(s.t1 + Math.min(0.075, until * 0.45), above(s.h, up), 0);
      if (until > 0.5 && !next || until > 2.2) put(s.t1 + 0.55, above(HOME[f]), 0);
      if (until > 2.2 && next) put(next.t0 - 0.6, above(HOME[f]), 0);
    } else {                                        // slide or roll: leave a little before the next note
      const d = down(s.h), n = down(next.h), far = Math.hypot(d[0] - n[0], d[1] - n[1]), dt = Math.min(0.07, (s.t1 - s.t0) * 0.45);
      put(s.t1 - dt, d, 1);
      if (far > 9) put(s.t1 - dt / 2 + 0.006, d.map((x, k) => (x + n[k]) / 2 + (k === 2 ? 3.5 : 0)), 0.4);
    }
  });
  put(track[track.length - 1].t + 0.5, track[track.length - 1].p, track[track.length - 1].on);
  return track;
}

/** The left thumb: in the gap of the rollers for each note, reaching onto the glide plate when the score slides. */
export function rollerTrack(notes, ways) {
  const first = ways.find(Boolean), track = [], at = (o, gl = 0) => [ROLLER_X - 1 + gl * (GLIDE_X + 1), gapY(o), ROLLER_BACK];
  const put = (t, p, on = 1) => { const l = track[track.length - 1]; if (l && t < l.t + 0.004) t = l.t + 0.004; track.push({ t, p, on }); };
  put(-9, at(first ? first.oct : 0));
  let was = null, was0 = null;
  notes.forEach((n, i) => {
    const w = ways[i]; if (!w) return;
    const p = notes[i - 1];
    if (was !== null && was !== w.oct) {
      const free = n.t - was0.t, dt = Math.min(0.05 + 0.03 * Math.abs(w.oct - was), free * 0.5);
      const l = track[track.length - 1], gliding = l.p[0] < ROLLER_X - 3;   // still on the glide plate: go straight to the next gap
      if (!gliding || l.t < n.t - dt - 0.02) put(n.t - dt, at(was)); put(n.t + 0.004, at(w.oct));
    }
    if (n.glide && p) { const l = track[track.length - 1]; if (l.t < n.t - 0.08) put(n.t - 0.08, at(w.oct)); put(n.t + 0.01, at(w.oct, 1)); put(n.glide.t1, at(w.oct, 1)); const back = Math.min(n.glide.t1 + 0.12, (notes[i + 1]?.t ?? 1e9) - 0.06); if (back > n.glide.t1 + 0.04) put(back, at(w.oct)); }
    was = w.oct; was0 = n;
  });
  put(track[track.length - 1].t + 0.5, track[track.length - 1].p);
  return track;
}

/** The right thumb: on its ground plate, rolling onto the upper or lower plate as the pitch bends (0..1 of the way). */
export const thumbRest = (bend) => {
  const k = Math.max(-1, Math.min(1, bend / 1.2)), [x, y, z] = THUMB_REST;
  return [x, y + (k > 0 ? (BEND_UP - y - 5) * k : (y - BEND_DOWN - 5) * k), z];
};

// ---------------------------------------------------------------- goals for the solver
const { unit } = vec, mm = (v) => v.map((x) => x / 1000);
const HAND = {
  L: { along: unit([-0.9, 0.36, -0.26]), back: unit([0.3, 0.05, 0.95]), rest: [48, 397, 25], aim: unit([-0.62, 0.12, -0.78]), side: 1 },
  R: { along: unit([0.9, 0.36, -0.26]), back: unit([-0.3, 0.05, 0.95]), rest: [-49, 262, 25], aim: unit([0.62, 0.12, -0.78]), side: -1 },
};
export const ELBOW = { L: mm([350, -120, -190]), R: mm([-350, -260, -190]) };

/** Distance outside the instrument, as a rounded slab, with the way out; keeps the joints off the body. */
const HX = WIDTH / 2, HZ = DEPTH / 2;
export function solid(p, f, k) {
  const r = f === 0 ? 0.0085 : k === 4 ? 0.0045 : 0.0072, x = p[0] * 1000, z = p[2] * 1000 + HZ;
  const dx = Math.abs(x) - HX + 4, dz = Math.abs(z) - HZ + 4, sx = Math.sign(x) || 1, sz = Math.sign(z) || 1;
  if (dx > 0 && dz > 0) { const l = Math.hypot(dx, dz) || 1; return [(l - 4) / 1000 - r, [sx * dx / l, 0, sz * dz / l]]; }
  return dx > dz ? [(dx - 4) / 1000 - r, [sx, 0, 0]] : [(dz - 4) / 1000 - r, [0, 0, sz]];
}

/**
 * tips: the four fingertips { p, on } of one hand in mm, thumb: [x, y, z] of its contact on the back.
 * Returns the goal in meters in the instrument's frame.
 */
export function handGoal(side, tips, thumb) {
  const H = HAND[side], s = H.side;
  // the hand follows its fingers and thumb a little
  const mean = tips.reduce((a, t) => a + t.p[1], 0) / 4, base = side === 'L' ? 389 : 255, y = H.rest[1] + 0.35 * (mean - base) + (side === 'L' ? 0.22 * (thumb[1] - gapY(1)) : 0);
  const out = (p) => { const q = M(p); return [q[0], q[1], q[2] + PAD]; };
  return {
    at: M([H.rest[0], y, H.rest[2]]), along: H.along, back: H.back, move: [0.012, 0.01, 0.012], turn: [0.25, 0.2, 0.25],
    fingers: [
      { tip: [thumb[0] / 1000, M(thumb)[1], thumb[2] / 1000 - PAD], want: 1, aim: unit([-s * 0.78, 0.42, 0.3]), aimW: 1.2 },
      ...tips.map((t) => ({ tip: out(t.p), want: 1, aim: H.aim, aimW: 1.4 })),
    ],
    solid,
  };
}
/** Both hands at time t of a plan: { L, R (goals), tips: eight { p, on }, thumbL, thumbR, bend }. */
export function goalsAt(plan, t, bend = 0) {
  const tips = plan.tracks.map((k) => trackAt(k, t)), thumbL = trackAt(plan.thumb, t).p, thumbR = thumbRest(bend);
  return { L: handGoal('L', tips.slice(0, 4), thumbL), R: handGoal('R', tips.slice(4), thumbR), tips, thumbL, thumbR };
}
