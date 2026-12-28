// Which string, finger and hand position plays each note. A score for cello seldom says, and a part for another
// instrument never does, so it is worked out for the whole part at once, as the cheapest path through all the
// ways of playing it.
//
// The hand is a frame that gives each finger a stop. In the neck positions the four fingers lie a semitone apart
// (closed), or first and second a whole step apart (extended). Higher up, where the stops are close and the
// little finger too short, the first three play. Above that the thumb comes onto the strings as a movable nut.
//
// Sets on every note: s (string from the lowest), k (stop), finger (0 open, 1-4, 5 = thumb), hand (its position),
// and dim when it cannot be played. Returns the places of the hand: [{ t, p, kind }], p = stop of the first finger
// (of the thumb in thumb position).

export const OPEN = 0, THUMB = 5, TOP = 31;            // the highest stop there is board for
const near = 0.03;                                     // notes this close together are one chord (s)

/** The frames: at[d] = [finger, cost] for a stop d above the hand's position. */
const FRAMES = {
  closed: { from: 1, to: 11, cost: 0, at: { 0: [1, 0], 1: [2, 0], 2: [3, 0.05], 3: [4, 0.1] }, wide: 3 },
  extended: { from: 1, to: 9, cost: 0.45, at: { 0: [1, 0], 2: [2, 0], 3: [3, 0.1], 4: [4, 0.1] }, wide: 4 },
  high: { from: 9, to: 16, cost: 0.25, at: { 0: [1, 0], 1: [2, 0.05], 2: [2, 0], 3: [3, 0], 4: [3, 0.15] }, wide: 4 },
  thumb: { from: 11, to: 26, cost: 0.9, at: { 0: [THUMB, 0.2], 1: [1, 0.15], 2: [1, 0], 3: [2, 0], 4: [2, 0.1], 5: [3, 0], 6: [3, 0.35] }, wide: 6 },
};
const HANDS = Object.entries(FRAMES).flatMap(([kind, f]) => Array.from({ length: f.to - f.from + 1 }, (_, i) => ({ kind, p: f.from + i, f, cost: f.cost + 0.045 * Math.max(0, f.from + i - 2) })));
/** Where the middle of the hand is, in centimeters from the nut: what a shift has to travel. */
const place = (h) => 69.5 * (1 - 2 ** (-(h.p + (h.kind === 'thumb' ? 2 : 1.5)) / 12));
HANDS.forEach((h, i) => { h.i = i; h.at = place(h); });
const MOVE = HANDS.map((a) => HANDS.map((b) => {
  if (a === b) return 0;
  const d = Math.abs(a.at - b.at), swap = a.kind === b.kind ? 0 : (a.kind === 'thumb') !== (b.kind === 'thumb') ? 1.1 : 0.25;
  return a.p === b.p && swap < 1 ? swap : swap + 0.75 + 0.13 * d;
}));

/** All the ways to put a chord's notes (low to high) on neighboring strings: arrays of strings. */
function spread(notes, tuning) {
  const out = [], n = notes.length;
  const go = (i, from, got) => {
    if (i === n) { out.push(got); return; }
    for (let s = from; s < tuning.length; s++) {
      const k = notes[i].m - tuning[s];
      if (k < 0 || k > TOP || (got.length && s - got[got.length - 1] > 1)) continue;
      go(i + 1, s + 1, [...got, s]);
    }
  };
  go(0, 0, []);
  return out;
}

export function finger(notes, tuning, { given = false } = {}) {
  const events = [];
  for (const n of notes) {
    n.dim = false; n.finger = OPEN; n.s = -1; n.k = 0;
    const e = events[events.length - 1];
    if (e && n.t - e.t < near) e.notes.push(n); else events.push({ t: n.t, notes: [n] });
  }
  const drop = (n) => { n.dim = true; n.s = Math.max(0, Math.min(tuning.length - 1, tuning.findLastIndex((o) => o <= n.m))); n.k = Math.max(0, Math.min(TOP, n.m - tuning[n.s])); };
  const playable = [];
  for (const e of events) {
    e.notes.sort((a, b) => a.m - b.m);
    // too many notes, or none that go together: keep the top one, and as many under it as fit
    let keep = e.notes.filter((n, i) => n.m >= tuning[0] && n.m <= tuning[tuning.length - 1] + TOP && (i === 0 || n.m !== e.notes[i - 1].m));
    let ways = [];
    for (; keep.length; keep = keep.length > 1 ? (keep.length > 2 ? [keep[0], ...keep.slice(2)] : keep.slice(1)) : []) {
      ways = keep.length <= tuning.length ? options(keep, spread(keep, tuning), tuning, given) : [];
      if (ways.length) break;
    }
    for (const n of e.notes) if (!keep.includes(n)) drop(n);
    if (ways.length) playable.push(Object.assign(e, { keep, ways, long: Math.max(...keep.map((n) => n.d)) }));
  }
  if (!playable.length) return [];

  // the cheapest path
  let prev = null; const back = [];
  playable.forEach((e, i) => {
    const before = playable[i - 1], gap = before ? e.t - before.t : 9;
    const hurry = gap < 0.14 ? 2.6 : gap < 0.28 ? 1.6 : gap < 0.7 ? 1 : 0.6, slurred = before && e.keep[0].slur && e.keep[0].slur === before.keep[0].slur;
    const cost = new Float64Array(e.ways.length), from = new Int32Array(e.ways.length);
    e.ways.forEach((w, j) => {
      let best = Infinity, bi = 0;
      if (!before) best = 0;
      else for (let q = 0; q < before.ways.length; q++) {
        const v = before.ways[q]; let c = prev[q];
        if (c >= best) continue;
        // a shift while an open string sounds is free of hurry
        c += MOVE[v.h][w.h] * (v.open ? Math.min(1, hurry) * 0.7 : hurry) * (slurred && !v.open ? 1.15 : 1);
        const cross = w.lo > v.hi ? w.lo - v.hi : v.lo > w.hi ? v.lo - w.hi : 0;
        c += cross ? 0.22 + 0.4 * (cross - 1) + (slurred ? 0.1 : 0) : 0;
        // the same finger on another string at another stop has to jump
        if (v.one && w.one && v.f0 === w.f0 && w.f0 && v.k0 !== w.k0 && v.h === w.h) c += 0.6;
        if (v.one && w.one && v.f0 === w.f0 && w.f0 && v.k0 === w.k0 && v.s0 !== w.s0) c += 0.35;
        if (c < best) { best = c; bi = q; }
      }
      cost[j] = best + w.cost + (w.open && e.long > 0.55 ? 0.35 : 0); from[j] = bi;
    });
    back.push(from); prev = cost;
  });
  let j = prev.indexOf(Math.min(...prev));
  for (let i = playable.length - 1; i >= 0; i--) { playable[i].way = playable[i].ways[j]; j = back[i][j]; }

  const places = [];
  for (const e of playable) {
    const w = e.way, h = HANDS[w.h];
    e.keep.forEach((n, i) => { n.s = w.s[i]; n.k = w.k[i]; n.finger = w.f[i]; n.hand = h; });
    const last = places[places.length - 1];
    if (!last || last.p !== h.p || last.kind !== h.kind) places.push({ t: e.t, p: h.p, kind: h.kind });
  }
  return places;
}

function options(keep, ways, tuning, given) {
  const out = [];
  for (const s of ways) {
    const k = s.map((q, i) => keep[i].m - tuning[q]);
    const stopped = k.filter((x) => x > 0);
    for (const h of HANDS) {
      if (stopped.length ? stopped.some((x) => x < h.p || x > h.p + h.f.wide) : h.kind === 'thumb' && h.p > 14) continue;
      let cost = h.cost, ok = true; const f = [];
      for (let i = 0; i < k.length && ok; i++) {
        if (k[i] === 0) { f.push(OPEN); cost += 0.05; continue; }
        const g = h.f.at[k[i] - h.p];
        if (!g) { ok = false; break; }
        cost += g[1]; f.push(g[0]);
        if (given && keep[i].lh && keep[i].lh !== g[0]) cost += 5;
        for (let q = 0; q < i; q++) if (f[q] === g[0]) {               // one finger for two notes: only flat across a fifth
          if (k[q] !== k[i] || s[i] - s[q] !== 1) ok = false; else cost += g[0] === THUMB ? 0.1 : g[0] === 4 ? 1.6 : 0.8;
        }
      }
      if (!ok) continue;
      if (!stopped.length) cost = 0.03 + 0.02 * h.p;                    // an open string leaves the hand where it is
      out.push({ s, k, f, h: h.i, cost, open: !stopped.length, lo: s[0], hi: s[s.length - 1], one: s.length === 1, f0: f[0], k0: k[0], s0: s[0] });
    }
  }
  return out;
}

/** The usual name of a hand position, from the stop of its first finger. */
export function positionName({ p, kind }) {
  if (kind === 'thumb') return 'thumb';
  return ['', '½', 'I', 'II', 'II', 'III', 'III', 'IV', 'V', 'V', 'VI', 'VI', 'VII', 'VII', 'VIII', 'VIII', 'IX'][p] || '';
}
