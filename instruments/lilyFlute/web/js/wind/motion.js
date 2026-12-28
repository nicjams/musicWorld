// The hands: where every finger is at any moment of the song, and from that how far every key is pressed, as goals for
// the shared hand solver. Each finger has its own list of places in time, so the motion depends on nothing but the
// time. Plain math, runs in node.
import { PAD, vec } from '../../../../lilyShell/js/handsolve.js';
import { CONTACTS, LP, M, RS, idsOf } from './mech.js';
const { sub, add, mul, dot, len, unit } = vec;
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

/** A track is a list of { t, p, n (mm), up (height over the pressed key), h (what it touches) } in time order; between two it moves smoothly. */
export function trackAt(track, t) {
  let lo = 0, hi = track.length - 1;
  if (t <= track[0].t) return track[0]; if (t >= track[hi].t) return track[hi];
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (track[m].t <= t) lo = m; else hi = m; }
  const a = track[lo], b = track[hi], k = smooth((t - a.t) / (b.t - a.t));
  return { p: mix(a.p, b.p, k), n: unit(mix(a.n, b.n, k)), up: a.up + (b.up - a.up) * k, joint: k < 0.5 ? a.joint : b.joint, side: a.side + (b.side - a.side) * k };
}

/** spans: when each contact holds something: per contact a list of { t0, t1, h, last } (h as in mech.js holdOf, last: how long the last note of the span is). */
export function holds(notes, ways) {
  const spans = CONTACTS.map(() => []);
  notes.forEach((n, i) => {
    const w = ways[i]; if (!w) return;
    let next = i + 1; while (next < notes.length && !ways[next]) next++;
    // through a short rest the fingers stay down; in a long one they let go
    const gap = next < notes.length ? notes[next].t - n.t - n.d : 9, t1 = gap < 0.6 ? notes[next].t : n.t + n.d + 0.12;
    w.hold.forEach((h, f) => {
      if (!h) return;
      const s = spans[f], l = s[s.length - 1];
      if (l && l.h === h && l.t1 >= n.t - 1e-6) { l.t1 = t1; l.last = t1 - n.t; } else s.push({ t0: n.t, t1, h, last: t1 - n.t });
    });
  });
  return spans;
}
/** What a contact holds at t. */
export function spanAt(list, t) { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].t0 <= t) a = m + 1; else b = m; } const s = list[a - 1]; return s && t < s.t1 ? s : null; }

/** Where a contact goes for what it holds: the middle of the keys, or the place the instrument gives for the pair. */
export function placeOf(sys, h) {
  const own = sys.pairs?.[h], ts = idsOf(h).map((id) => sys.touches[id]);
  if (own) return { p: own.p, n: unit(own.n), joint: own.joint || 4, side: own.joint && own.joint < 4 ? 1 : 0 };
  const n = unit(ts.reduce((s, t) => add(s, t.n), [0, 0, 0])), joint = Math.min(...ts.map((t) => t.joint));
  return { p: mul(ts.reduce((s, t) => add(s, t.down), [0, 0, 0]), 1 / ts.length), n, joint, side: joint < 4 ? 1 : 0 };
}

/** The path of one contact through the song. home: the key it waits over; hover: how high, mm. */
export function fingerTrack(sys, spans, f) {
  const hover = sys.hover ?? 11, slow = f === LP || f === RS ? 2.2 : 1 /* the whole hand has to go along */, home = sys.home[f] ? placeOf(sys, sys.home[f]) : null, track = [];
  if (!home && !spans.length) return null;
  const down = (h) => ({ ...placeOf(sys, h), up: 0 }), above = (h, up = hover) => ({ ...placeOf(sys, h), up }), rest = { ...(home || placeOf(sys, spans[0].h)), up: hover };
  const put = (t, x) => { const l = track[track.length - 1]; if (l && t < l.t + 0.004) t = l.t + 0.004; track.push({ t, ...x }); };
  put(-9, spans.length && spans[0].t0 < 2 ? above(spans[0].h) : rest);
  spans.forEach((s, i) => {
    const last = spans[i - 1], free = last ? s.t0 - last.t1 : 9, next = spans[i + 1];
    if (free > 0.02 || !last) {                       // coming from the air
      const lead = Math.min(0.085 * slow, free * 0.45), up = hover * Math.min(1, free / 0.16);
      if (free > 0.35 * slow && last) put(s.t0 - Math.min(0.3, free * 0.5), above(s.h, hover));
      put(s.t0 - lead, above(s.h, up)); put(s.t0, down(s.h));
    } else put(s.t0 + 0.012, down(s.h));              // straight from another key
    const until = next ? next.t0 - s.t1 : 9;
    if (until > 0.02) {
      const long = s.t1 - s.t0, off = Math.max(s.t0 + 0.006, s.t1 - Math.min(0.012, long * 0.2)), up = hover * Math.min(1, until / 0.16);
      put(off, down(s.h)); put(s.t1 + Math.min(0.075 * slow, until * 0.45), above(s.h, up));
      if ((until > 0.5 && !next) || until > 1.4) { put(s.t1 + 0.45, rest); if (next) put(next.t0 - 0.5, rest); }
    } else {                                          // slide or roll: leave a little before the next note
      const d = down(s.h), n = down(next.h), far = len(sub(d.p, n.p)), dt = Math.min(0.055, s.last * 0.38), keep = idsOf(s.h).some((k) => idsOf(next.h).includes(k));
      put(s.t1 - dt, d);
      if (far > 9 && !keep) put(s.t1 - dt / 2 + 0.006, { p: mix(d.p, n.p, 0.5), n: unit(mix(d.n, n.n, 0.5)), up: 3.5, joint: d.joint, side: (d.side + n.side) / 2 });
    }
  });
  put(track[track.length - 1].t + 0.5, track[track.length - 1]);
  return track;
}

/** How far each touch is pressed at t: the key goes with the finger over the last few millimeters. */
export function pressAt(sys, plan, t) {
  const out = {}, ease = 0.025; for (const id in sys.touches) out[id] = 0;
  plan.tracks.forEach((track, f) => {
    if (!track) return;
    const down = Math.max(0, Math.min(1, 1 - trackAt(track, t).up / 3)); if (!down) return;
    // a finger that goes straight to another key lets the one up while it takes the other down
    for (const s of near(plan.spans[f], t)) { const k = Math.min(1, Math.max(0, (t - s.t0 + ease) / ease)) * Math.min(1, Math.max(0, (s.t1 + ease - t) / ease)); for (const id of idsOf(s.h)) out[id] = Math.max(out[id], down * k); }
  });
  return out;
}
/** The spans at t and on either side of it. */
function near(list, t) { let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].t0 <= t) a = m + 1; else b = m; } return list.slice(Math.max(0, a - 2), a + 1); }

/**
 * Both hands at time t of a plan: { L, R: goals in meters for HandSolver.solve, tips: twelve tracks' places }.
 * sys.hands[side]: { at (mm, where the middle knuckle belongs), s (the height those fingers are at, mm), follow (how much the
 *   hand goes along with its fingers), along, back, move, turn, over (which way fingertips lean besides pressing),
 *   idle (how much a waiting finger counts next to one at work),
 *   thumb: { p, n, aim } where the thumb rests when it has no key, elbow (mm) }
 */
export function goalsAt(sys, plan, t) { return goalsFrom(sys, plan.tracks.map((k) => (k ? trackAt(k, t) : null)), (f) => !!spanAt(plan.spans[f], t)); }
/** A place for a fingertip moved out of the instrument, where it is in it. */
const clear = (sys, p, f, side) => { const s = sys.solid?.(p, f, 4, side); return s && s[0] < 0.006 ? add(p, mul(s[1], 0.006 - s[0])) : p; };
/** The same from twelve places (trackAt) and which contacts are holding something. */
export function goalsFrom(sys, at, busy) {
  const out = { tips: at };
  for (const [side, base] of [['L', 0], ['R', 5]]) {
    const H = sys.hands[side], four = [1, 2, 3, 4].map((i) => at[base + i]), ys = four.map((q) => q.p[1]), mean = ys.reduce((a, b) => a + b, 0) / 4;
    // a palm or side key carries the hand toward it, as far as the key is pressed
    const extra = at[side === 'L' ? LP : RS], near = extra ? 1 - smooth(extra.up / (sys.hover ?? 11)) : 0;
    const dy = (H.follow ?? 0.3) * (mean - H.s); let shift = add([0, dy, 0], mul(side === 'L' ? H.palm || [0, 0, 0] : H.side || [0, 0, 0], near));
    const thumb = at[base] || { p: H.thumb.p, n: unit(H.thumb.n), up: 0 }, pulls = [];
    const free = (q) => add(q.p, mul(q.n, q.up));
    const fingers = [{ tip: M(add(free(thumb), mul(thumb.n, PAD * 1000))), want: 1, aim: unit(H.thumbAim || H.thumb.aim), aimW: 1 }];
    four.forEach((q, i) => {
      const p = M(add(free(q), mul(q.n, PAD * 1000)));
      if (q.side > 0.02 && q.joint < 4) pulls.push({ f: i + 1, k: q.joint, p: M(add(free(q), mul(q.n, 7.5))), w: q.side });
      fingers.push({ tip: p, want: (busy(base + 1 + i) ? 1 : H.idle ?? 1) * (1 - q.side * 0.999), aim: unit(add(mul(q.n, -1), mul(H.over, H.lean ?? 0.55))), aimW: q.side > 0.5 ? 0 : 1.2, ...(H.rest ? { rest: H.rest[i + 1] } : {}) });
    });
    if (extra && near > 0.01) {                       // the root of the index finger on the palm or side key; its tip gives way
      // H.pip: where the middle joint of the index finger is from its fingertip when the hand is at rest, H.bone: from there back to
      // the knuckle. The hand goes over just as far as brings that bone against the key.
      const i = extra.joint === 5 ? 2 : 1, own = sys.home[base + i] && placeOf(sys, sys.home[base + i]).p, from = own && H.pip ? add(add(own, H.pip), [0, dy, 0]) : null, to = add(free(extra), mul(extra.n, from ? 9.5 : 8));
      let goal = to; if (from) { const L2 = dot(H.bone, H.bone), u = Math.max(0, Math.min(0.7, dot(sub(to, from), H.bone) / L2)); goal = sub(to, mul(H.bone, u)); }
      pulls.push({ f: i, k: 2, p: M(from ? mix(from, goal, near) : to), on: M(free(extra)), w: from ? Math.min(1, near * 2) : near });
      if (from) { const go = mul(sub(goal, from), near); shift = add(shift, mul(go, 0.6)); four.forEach((q, j) => { if (!busy(base + 1 + j)) { fingers[j + 1].tip = clear(sys, add(fingers[j + 1].tip, M(go)), j + 1, side); fingers[j + 1].want *= 1 - 0.45 * near; } }); }
      else if (!busy(base + 1)) fingers[1].want *= 1 - 0.95 * near;
    }
    out[side] = {
      at: M(add(H.at, shift)), along: unit(H.along), back: unit(H.back), pulls, move: H.move || [0.012, 0.012, 0.014], turn: H.turn || [0.25, 0.22, 0.25], fingers,
      solid(p, f, k) {
        // the solver keeps joints out of solids; a pull is one it can only leave by going to its place
        for (const q of pulls) if (q.f === f && q.k === k) { const d = sub(p, q.p), l = len(d); return l < 1e-5 ? null : [-l * q.w, mul(d, -q.w / l)]; }
        return sys.solid ? sys.solid(p, f, k, side) : null;
      },
    };
  }
  return out;
}

/** Distance from a tube of radius r (mm, may depend on y) around the y axis, less the flesh of the finger, with the way out. */
export function tubeSolid(R, y0, extra = 0) {
  return (p, f, k) => {
    const x = p[0] * 1000, z = p[2] * 1000, d = Math.hypot(x, z) || 1, flesh = f === 0 ? 7.5 : k === 4 ? 4.5 : 6.5;
    return [(d - R(y0 - p[1] * 1000) - extra - flesh) / 1000, [x / d, 0, z / d]];
  };
}
