// Which string, finger and hand position plays each note of a double bass part, worked out for the whole part at once as
// the cheapest path through all the ways of playing it.
//
// The bass is not fingered like the cello: a half step in half position is 6 cm long, so the hand covers only a whole
// step, 1-2-4, a half step from finger to finger, the ring finger helping the little one (Simandl's system, and Bottesini's
// 1-3-4 counts the same). Past the heel of the neck the little finger gets too short and 3 takes its place; from the
// octave up the thumb comes round onto the strings and plays too, with the three frames Petracchi teaches.
//
// Sets on every note: s (string from the lowest), k (stop), finger (0 open, 1-4, 5 = thumb), hand (its position), and
// dim when it cannot be played. Returns the places of the hand: [{ t, p, kind }], p = stop of the first finger (of the
// thumb in thumb position).
import { L, TOP } from './strings.js';

export const OPEN = 0, THUMB = 5;
const near = 0.03;                                       // notes this close together are one chord (s)

/** The frames: at[d] = [finger, cost] for a stop d above the hand's position. */
const FRAMES = {
  neck: { from: 1, to: 10, cost: 0, at: { 0: [1, 0], 1: [2, 0], 2: [4, 0.03] }, wide: 2 },
  heel: { from: 9, to: 12, cost: 0.1, at: { 0: [1, 0], 1: [2, 0], 2: [3, 0] }, wide: 2 },
  chromatic: { from: 11, to: 24, cost: 0.5, at: { 0: [THUMB, 0.15], 1: [1, 0], 2: [2, 0], 3: [3, 0.05] }, wide: 3 },
  half: { from: 11, to: 23, cost: 0.4, at: { 0: [THUMB, 0.15], 2: [1, 0], 3: [2, 0], 4: [3, 0.05] }, wide: 4 },
  diatonic: { from: 11, to: 22, cost: 0.4, at: { 0: [THUMB, 0.15], 2: [1, 0], 3: [2, 0.05], 4: [2, 0.05], 5: [3, 0.05] }, wide: 5 },
};
const THUMBS = ['chromatic', 'half', 'diatonic'];
export const isThumb = (h) => THUMBS.includes(h.kind);
const HANDS = Object.entries(FRAMES).flatMap(([kind, f]) => Array.from({ length: f.to - f.from + 1 }, (_, i) => {
  const p = f.from + i; return { kind, p, f, cost: f.cost + 0.02 * Math.max(0, p - 2) + (kind === 'neck' ? 0.5 * Math.max(0, p - 8) : 0) };
}));
HANDS.forEach((h, i) => { h.i = i; h.at = 100 * L * (1 - 2 ** (-(h.p + (isThumb(h) ? 2 : 1)) / 12)); });      // the middle of the hand, cm from the nut
// a shift is ordinary business on the bass, more so than a stretch, but it takes the whole arm: it costs by its length
const MOVE = HANDS.map((a) => HANDS.map((b) => {
  if (a === b) return 0;
  if (a.p === b.p && isThumb(a) === isThumb(b)) return 0.15;                          // the frame opens or closes in its place
  return 0.46 + 0.052 * Math.abs(a.at - b.at) + (isThumb(a) !== isThumb(b) ? 0.9 : 0);
}));

/**
 * What part of the time from one note to the next a shift may take, out of a stopped note and out of an open string, and the
 * speed an arm can reach in one (m/s, at the middle of it). A shift that needs more is avoided wherever the notes allow it.
 */
export const LEAVE = 0.65, SPEED = 4.5, PEAK = 1.9;

/** All the ways to put a chord's notes (low to high) on neighboring strings: arrays of strings. */
function spread(notes, tuning) {
  const out = [];
  const go = (i, from, got) => {
    if (i === notes.length) { out.push(got); return; }
    for (let s = from; s < tuning.length; s++) { const k = notes[i].m - tuning[s]; if (k >= 0 && k <= TOP && !(got.length && s - got[got.length - 1] > 1)) go(i + 1, s + 1, [...got, s]); }
  };
  go(0, 0, []); return out;
}

/** given: the score's own fingers count. plucked: open strings ring as well as stopped ones, and a string crossing is easy. */
export function finger(notes, tuning, { given = false, plucked = false } = {}) {
  const events = [];
  for (const n of notes) {
    n.dim = false; n.finger = OPEN; n.s = -1; n.k = 0; n.hand = null;
    const e = events[events.length - 1]; if (e && n.t - e.t < near) e.notes.push(n); else events.push({ t: n.t, notes: [n] });
  }
  const drop = (n) => { n.dim = true; n.s = Math.max(0, tuning.findLastIndex((o) => o <= n.m)); n.k = Math.max(0, Math.min(TOP, n.m - tuning[n.s])); };
  const playable = [];
  for (const e of events) {
    e.notes.sort((a, b) => a.m - b.m);
    let keep = e.notes.filter((n, i) => n.m >= tuning[0] && n.m <= tuning.at(-1) + TOP && (i === 0 || n.m !== e.notes[i - 1].m)), ways = [];
    // what does not fit under one hand: a bass keeps the lowest note, and as many over it as fit
    for (; keep.length; keep = keep.slice(0, -1)) { ways = keep.length <= tuning.length ? options(keep, spread(keep, tuning), tuning, given) : []; if (ways.length) break; }
    for (const n of e.notes) if (!keep.includes(n)) drop(n);
    if (ways.length) playable.push(Object.assign(e, { keep, ways, long: Math.max(...keep.map((n) => n.d)) }));
  }
  if (!playable.length) return [];

  let prev = null; const back = [];
  playable.forEach((e, i) => {
    const before = playable[i - 1], gap = before ? e.t - before.t : 9, hurry = gap < 0.14 ? 2.6 : gap < 0.28 ? 2.1 : gap < 0.7 ? 1 : 0.65, slurred = before && e.keep[0].slur && e.keep[0].slur === before.keep[0].slur;
    const cost = new Float64Array(e.ways.length), from = new Int32Array(e.ways.length);
    e.ways.forEach((w, j) => {
      let best = before ? Infinity : 0, bi = 0;
      if (before) for (let q = 0; q < before.ways.length; q++) {
        const v = before.ways[q]; let c = prev[q]; if (c >= best) continue;
        c += MOVE[v.h][w.h] * (v.open ? Math.min(1, hurry) * 0.6 : hurry) * (slurred && !v.open ? 1.2 : 1);
        if (v.h !== w.h) { const fast = PEAK * Math.abs(HANDS[v.h].at - HANDS[w.h].at) / 100 / (gap * (v.open ? 1 : LEAVE)); if (fast > SPEED) c += 2 + 3 * (fast - SPEED); }
        const cross = w.lo > v.hi ? w.lo - v.hi : v.lo > w.hi ? v.lo - w.hi : 0;
        if (cross) c += (plucked ? 0.12 : 0.2) + 0.35 * (cross - 1) + (slurred ? 0.12 : 0);
        // the same finger again: across a fourth at one stop it lies flat, anywhere else it has to jump
        if (v.one && w.one && v.f0 === w.f0 && w.f0 && v.h === w.h) { if (v.k0 !== w.k0) c += 0.7; else if (v.s0 !== w.s0) c += Math.abs(v.s0 - w.s0) === 1 ? 0.15 : 0.5; }
        if (c < best) { best = c; bi = q; }
      }
      cost[j] = best + w.cost + (w.open && !plucked ? 0.3 * Math.min(1, Math.max(0, (e.long - 0.5) / 0.4)) : 0); from[j] = bi;
    });
    back.push(from); prev = cost;
  });
  let j = prev.indexOf(Math.min(...prev));
  for (let i = playable.length - 1; i >= 0; i--) { playable[i].way = playable[i].ways[j]; j = back[i][j]; }

  const places = [];
  for (const e of playable) {
    const w = e.way, h = HANDS[w.h], last = places.at(-1);
    e.keep.forEach((n, i) => { n.s = w.s[i]; n.k = w.k[i]; n.finger = w.f[i]; n.hand = h; });
    if (!last || last.p !== h.p || last.kind !== h.kind) places.push({ t: e.t, p: h.p, kind: h.kind });
  }
  return places;
}

function options(keep, ways, tuning, given) {
  const out = [];
  for (const s of ways) {
    const k = s.map((q, i) => keep[i].m - tuning[q]), stopped = k.filter((x) => x > 0);
    for (const h of HANDS) {
      if (stopped.length ? stopped.some((x) => x < h.p || x > h.p + h.f.wide) : isThumb(h) && h.p > 14) continue;
      let cost = h.cost, ok = true; const f = [];
      for (let i = 0; i < k.length && ok; i++) {
        if (k[i] === 0) { f.push(OPEN); cost += 0.02; continue; }
        const g = h.f.at[k[i] - h.p]; if (!g) { ok = false; break; }
        cost += g[1] + 0.012 * Math.max(0, k[i] - 7) * (tuning.length - 1 - s[i]); f.push(g[0]);       // high on a thick string: dull, and hard to press
        if (given && keep[i].lh && keep[i].lh !== g[0]) cost += 5;
        for (let q = 0; q < i; q++) if (f[q] === g[0]) { if (k[q] !== k[i] || s[i] - s[q] !== 1) ok = false; else cost += 0.35; }      // one finger flat across a fourth
      }
      if (!ok) continue;
      if (!stopped.length) cost = 0.01 * h.p;                               // an open string leaves the hand where it is
      out.push({ s, k, f, h: h.i, cost, open: !stopped.length, lo: s[0], hi: s.at(-1), one: s.length === 1, f0: f[0], k0: k[0], s0: s[0] });
    }
  }
  return out;
}

const POSITIONS = ['', '½', 'I', 'II', 'II–III', 'III', 'III–IV', 'IV', 'V', 'V–VI', 'VI', 'VI–VII', 'VII'];
/** Simandl's name of a hand position, from the stop of its first finger. */
export const positionName = (h) => (isThumb(h) ? 'thumb' : POSITIONS[h.p] || '');
