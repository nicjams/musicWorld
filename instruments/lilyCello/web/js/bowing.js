// The bow: which way it goes on each note, how much of it, and on which strings. Slurs and bow marks in the score
// are kept. The rest follows what players do: down on the strong beats, up on the pick-ups, back and forth in
// between, long notes slow, loud ones fast, and never run out of hair.

export const HAIR = 0.60;                              // usable hair, frog to tip (m)
const near = 0.03, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const GRID = 15, at = (i) => 0.04 + 0.92 * i / (GRID - 1);

/** Strokes from fingered notes: { t0, t1, dir: 1 down | -1 up, a, b: bow place at start and end (0 frog .. 1 tip), notes, v }. */
export function bow(notes, bars = []) {
  const list = notes.filter((n) => !n.dim), strokes = [];
  for (const n of list) {
    const s = strokes[strokes.length - 1];
    if (s && (n.t - s.on < near || (n.slur && n.slur === s.slur && n.t - s.t1 < 0.25))) { s.notes.push(n); s.on = Math.max(s.on, n.t); s.t1 = Math.max(s.t1, n.t + n.d); s.v = Math.max(s.v, n.v); continue; }
    if (s) s.t1 = Math.min(s.t1, n.t);
    strokes.push({ t0: n.t, on: n.t, t1: n.t + n.d, slur: n.slur || 0, notes: [n], v: n.v, mark: n.stroke === 'down' ? 1 : n.stroke === 'up' ? -1 : 0 });
  }
  if (!strokes.length) return strokes;
  // how strong the beat is that each stroke starts on: 1 on a bar line, less on beats, 0 between
  let b = 0;
  for (const s of strokes) {
    while (b + 1 < bars.length && bars[b + 1].t <= s.t0 + 0.02) b++;
    const bar = bars[b], next = bars[b + 1], len = next ? next.t - bar?.t : 2, u = bar ? (s.t0 - bar.t) / len : 0;
    const on = (n) => Math.abs(u * n - Math.round(u * n)) < 0.04;
    s.beat = u < 0.02 ? 1 : on(2) ? 0.55 : on(4) || on(3) ? 0.3 : 0;
    s.pickup = u > 0.7 && next && s.t1 > next.t - 0.06;                 // the last thing before a bar line
  }
  // direction: cheapest path over down and up
  let cost = [0, 0]; const back = [];
  strokes.forEach((s, i) => {
    const was = strokes[i - 1], rest = was ? s.t0 - was.t1 : 9, now = [0, 0], from = [0, 0];
    [1, -1].forEach((dir, j) => {
      const again = !was ? 0 : rest > 0.3 ? 0.1 : rest > 0.12 ? 0.8 : 2.6;     // the same way twice needs the bow taken back
      const a = cost[j] + again, c = cost[1 - j];
      from[j] = !was || a < c ? j : 1 - j;
      now[j] = (was ? Math.min(a, c) : 0) + (s.mark ? (s.mark === dir ? 0 : 50) : dir === 1 ? (s.pickup ? 0.35 : 0) : s.beat * 0.75 + (s.notes.length > 2 && s.notes[2].t - s.t0 < near ? 0.6 : 0));
    });
    back.push(from); cost = now;
  });
  let j = cost[0] <= cost[1] ? 0 : 1;
  for (let i = strokes.length - 1; i >= 0; i--) { strokes[i].dir = j ? -1 : 1; j = back[i][j]; }

  // how much bow, and where: cheapest path over places along the hair
  let best = Array.from({ length: GRID }, (_, i) => 3 * (at(i) - 0.15) ** 2); const trail = [];
  strokes.forEach((s, i) => {
    const d = Math.max(0.03, s.t1 - s.t0), was = strokes[i - 1], rest = was ? s.t0 - was.t1 : 9;
    s.want = clamp((0.16 + 0.55 * s.v * s.v) * d / HAIR * (d > 1 ? 1 : 1.15), 0.035, 0.86);
    const zone = d < 0.16 ? 0.42 : 0.5, next = new Array(GRID).fill(Infinity), from = new Array(GRID).fill([0, 0]);
    // where the stroke can start: where the last one ended, or anywhere after a lift
    const start = best.map((c, q) => [c, q]);
    if (rest > 0.12 || (was && was.dir === s.dir)) for (let q = 0; q < GRID; q++) for (let r = 0; r < GRID; r++) { const far = Math.abs(at(q) - at(r)), c = best[r] + 0.25 * far + 0.05 + 3 * Math.max(0, far * HAIR / Math.max(0.09, rest) - 1.2) ** 2; if (c < start[q][0]) start[q] = [c, r]; }
    for (let q = 0; q < GRID; q++) for (let e = q + s.dir; e >= 0 && e < GRID; e += s.dir) {
      const len = Math.abs(at(e) - at(q)), mid = (at(e) + at(q)) / 2, c = start[q][0] + 2.2 * Math.log(len / s.want) ** 2 + 0.7 * (mid - zone) ** 2;
      if (c < next[e]) { next[e] = c; from[e] = [q, start[q][1]]; }
    }
    trail.push(from); best = next;
  });
  let e = best.indexOf(Math.min(...best));
  for (let i = strokes.length - 1; i >= 0; i--) { const [q, r] = trail[i][e]; strokes[i].b = at(e); strokes[i].a = at(q); e = r; }
  // short strokes need less than a step of the grid: shrink them around their middle, without losing the join
  strokes.forEach((s, i) => { s.i = i; for (const n of s.notes) n.bow = s; });
  return strokes;
}
