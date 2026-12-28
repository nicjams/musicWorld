// From the notes of a part to what the player's mouth does: one line of notes, where to breathe, what is tongued
// and what slurred, the pressure of the breath, and the pitch between the notes (bite vibrato, thumb bends, glides).
// Everything is a function of the song's time. Plain math. Shared by all the wind players (it began in ../../lilyEWI).

export const INHALE = 0.2;            // the quickest breath in, seconds
export const LONGEST = 11, EASY = 5.5; // longest time blowing on one breath, and how long is comfortable

/**
 * One note at a time out of a part that may have chords: the top note of notes struck together; a new note ends the
 * one before; in a part with inner voices a lower note under a higher one that goes on sounding is left out.
 * Returns { line, rest }: the notes played (with fresh lengths) and those that are not.
 */
export function topLine(notes, voices = 1) {
  const line = [], rest = [], sorted = notes.map((n) => ({ ...n })).sort((a, b) => a.t - b.t || b.m - a.m);
  for (const n of sorted) {
    const last = line[line.length - 1];
    if (last && n.t - last.t < 0.035) { rest.push(n); if (n.m > last.m) { rest.pop(); rest.push(line.pop()); line.push(n); } continue; }
    if (last && voices > 2 && n.m < last.m && last.t + last.d > n.t + n.d * 0.8 && last.t + last.d - n.t > 0.12) { rest.push(n); continue; }
    line.push(n);
  }
  line.forEach((n, i) => { const next = line[i + 1]; n.d = Math.max(0.03, Math.min(n.d, next ? next.t - n.t : Infinity)); });
  return { line, rest };
}

/** Notes longer than a breath become several, tongued again. */
const split = (line, longest) => line.flatMap((n) => {
  const k = Math.ceil(n.d / (longest - 1)); if (k < 2) return [n];
  return Array.from({ length: k }, (_, i) => ({ ...n, t: n.t + n.d * i / k, d: n.d / k, again: i > 0, curve: i ? undefined : n.curve, slide: i ? undefined : n.slide }));
});

/** How well the player can breathe between notes a and b: { cost, take: seconds stolen from the end of a }, or null. */
function pause(a, b, bars) {
  const gap = b.t - a.t - a.d, need = Math.max(0, INHALE + 0.06 - gap), room = Math.max(0, a.d - 0.09);
  if (need > room) return null;
  const take = Math.min(room * 0.5, Math.max(need, Math.min(0.32 - gap, a.d * 0.25)));
  let cost = gap > 0.45 ? -2 : gap > 0.2 ? 0.2 : 2.2 + 5 * Math.max(need, 0) / a.d;
  if (a.slur && a.slur === b.slur) cost += 7;
  if (a.d > 0.6) cost -= 0.8;                                      // after a long note a phrase is usually over
  if (bars.has(Math.round(b.t * 50))) cost -= 0.5;
  return { cost, take: Math.max(need, take, 0) };
}

/**
 * Where to breathe: the cheapest way to cut the line into phrases that last no longer than `longest` seconds (a tuba
 * has far less than an oboe; `easy` is how long is comfortable). Where notes run
 * on without a break for longer, one is left out to make room, or a few in a row if they are quick, as players do.
 * Returns { notes, left, phrases: [{ a, b (note numbers), t0, t1 (blowing), in0, in1 (breathing in) }] }.
 */
export function breathe(line, bars = [], { longest = LONGEST, easy = EASY } = {}) {
  const onBar = new Set(bars.flatMap((b) => { const k = Math.round(b.t * 50); return [k - 1, k, k + 1]; }));
  let notes = split(line, longest).map((n) => ({ ...n })); const left = [];
  for (let round = 0, most = notes.length; round <= most; round++) {      // each round leaves one note out
    const n = notes.length; if (!n) return { notes, left, phrases: [] };
    const cut = notes.map((a, i) => (i + 1 < n ? pause(a, notes[i + 1], onBar) : { cost: 0, take: 0 }));
    const best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(-1); best[0] = 0;
    let stuck = -1;
    for (let i = 0; i < n; i++) {                                  // a phrase ends with note i
      if (!cut[i]) continue;
      for (let a = i; a >= 0; a--) {
        const end = notes[i].t + notes[i].d - cut[i].take, span = end - notes[a].t;
        if (span > longest) break;
        if (best[a] === Infinity) continue;
        const gap = i + 1 < n ? notes[i + 1].t - notes[i].t - notes[i].d : 1;
        const c = best[a] + 1.4 + cut[i].cost + (span > easy ? ((span - easy) / 2.2) ** 2 : 0) + (span < 1.2 && gap < 0.45 ? 2.5 * (1.2 - span) : 0);
        if (c < best[i + 1]) { best[i + 1] = c; from[i + 1] = a; }
      }
    }
    if (best[n] === Infinity) {                                    // no way through: make room in the longest run
      let ok = 0; for (let i = 0; i <= n; i++) if (best[i] < Infinity) ok = i;
      const since = (i) => notes[i].t - notes[ok].t, last = notes.findLastIndex((_, i) => i > ok && since(i) < longest - 0.3);   // the air is gone after that
      stuck = notes.findIndex((x, i) => i > ok && i <= last && since(i) > Math.min(easy, longest - 1) && !strong(x, onBar)); if (stuck < 0) stuck = last > ok ? last : Math.min(n - 1, ok + 1);
      let to = stuck + 1; while (to < n - 1 && stuck && !pause(notes[stuck - 1], notes[to], onBar)) to++;                      // as many in a row as one breath needs
      left.push(...notes.slice(stuck, to)); notes = notes.filter((_, i) => i < stuck || i >= to);
      continue;
    }
    const phrases = [];
    for (let i = n; i > 0; i = from[i]) phrases.unshift({ a: from[i], b: i - 1, take: cut[i - 1].take });
    phrases.forEach((p, i) => { const z = notes[p.b]; if (p.take > 0) z.d -= p.take; p.t0 = notes[p.a].t; p.t1 = z.t + z.d; });
    phrases.forEach((p, i) => {                                    // breathe in just before blowing, not longer than is natural
      const free = p.t0 - (i ? phrases[i - 1].t1 : -1), len = Math.min(free - 0.04, 0.75, 0.3 + 0.06 * (p.t1 - p.t0));
      p.in1 = p.t0 - 0.02; p.in0 = p.in1 - Math.max(INHALE, len);
      notes[p.a].breath = true;
    });
    return { notes, left, phrases };
  }
  throw new Error('no place to breathe');
}
const strong = (n, onBar) => onBar.has(Math.round(n.t * 50));

/** Tongue or slur: slurred notes go on in the same breath without the tongue, when the score says so and nothing is between. */
export function articulate(notes) {
  notes.forEach((n, i) => {
    const p = notes[i - 1], close = p && n.t - p.t - p.d < 0.045;
    n.slurred = !!(close && !n.breath && !n.again && ((p.slur && p.slur === n.slur) || n.slide || n.trill || (n.grace && p.grace)) && n.m !== p.m && !n.accent && !p.stacc);
    n.end = n.t + n.d * (n.stacc ? 0.55 : 1);
  });
  return notes;
}

// ---------------------------------------------------------------- pressure
/** Breath pressure 0..1 as a list of [time, pressure], straight lines between. */
export function pressure(notes, phrases) {
  const out = [];
  const put = (t, p) => { const l = out[out.length - 1]; out.push([l && t <= l[0] ? l[0] + 0.001 : t, Math.max(0, Math.min(1, p))]); };
  for (const p of phrases) {
    const list = notes.slice(p.a, p.b + 1), len = Math.max(0.4, p.t1 - p.t0), hi = Math.max(...list.map((n) => n.m)), lo = Math.min(...list.map((n) => n.m));
    // a phrase leans toward its highest long note and gives way after it
    const peak = list.reduce((b, n) => ((n.m - lo) / (hi - lo + 4) + Math.min(1, n.d) * 0.5 > (b.m - lo) / (hi - lo + 4) + Math.min(1, b.d) * 0.5 ? n : b), list[0]);
    const top = Math.max(0.2, Math.min(0.85, (peak.t + peak.d * 0.4 - p.t0) / len));
    const arch = (t) => { const x = (t - p.t0) / len; return x < top ? 0.8 + 0.2 * Math.sin(x / top * Math.PI / 2) : 0.72 + 0.28 * Math.cos((x - top) / (1 - top) * Math.PI / 2); };
    list.forEach((n, k) => {
      const level = (0.34 + 0.62 * (n.v ?? 0.7)) * (n.accent ? 1.12 : 1) * (n.ghost ? 0.7 : 1), at = (t) => level * arch(t), end = Math.min(n.end, p.t1), last = k === list.length - 1;
      if (!n.slurred) { if (k === 0) put(n.t - 0.015, 0); put(n.t, k ? 0.3 * at(n.t) : 0.12); put(n.t + Math.min(0.045, n.d * 0.3), at(n.t) * 1.04); }
      else put(n.t + Math.min(0.03, n.d * 0.3), at(n.t));
      if (n.d > 0.7) {                                             // a long note dips after the attack, swells, and sinks
        put(n.t + 0.22, at(n.t + 0.22) * 0.88); put(n.t + n.d * 0.6, at(n.t + n.d * 0.6) * 1.03);
      }
      const next = list[k + 1], tongue = last ? 0.07 : next.slurred ? 0 : Math.min(0.035, n.d * 0.25);
      if (last) { put(end - Math.min(0.12, n.d * 0.35), at(end) * 0.9); put(end, 0); }
      else if (tongue) { put(end - tongue, at(end)); put(end, 0.3 * at(end)); if (next.t - end > 0.06) { put(end + 0.02, 0); put(next.t - 0.015, 0); } }
      else put(end - Math.min(0.03, n.d * 0.3), at(end));
    });
  }
  return out;
}
/** The value of a list of [time, value] at t (0 outside unless `hold`). */
export function sample(list, t) {
  if (!list.length || t <= list[0][0] || t >= list[list.length - 1][0]) return !list.length ? 0 : t <= list[0][0] ? list[0][1] : list[list.length - 1][1];
  let lo = 0, hi = list.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m][0] <= t) lo = m; else hi = m; }
  const [a, x] = list[lo], [b, y] = list[hi];
  return b - a < 1e-6 ? y : x + (y - x) * (t - a) / (b - a);
}

// ---------------------------------------------------------------- pitch
export const BITE = 0.42, RATE = 5.4;             // the bite only bends upward (User Guide page 8): semitones, waves per second
/** Give notes vibrato: { from, depth }. all: also long notes that have no mark. */
export function vibrato(notes, all) {
  for (const n of notes) {
    n.bite = null;
    if (n.d < 0.28 || !(n.vib || (all && n.d > 0.85 && !(n.curve && n.d < 1.4)))) continue;
    n.bite = { from: n.t + (n.vib ? Math.min(0.12, n.d * 0.2) : Math.min(0.55, n.d * 0.42)), depth: BITE * (n.vib ? 1 : 0.62) };
  }
  return notes;
}
/** How hard the teeth close at t, 0..1, during note n. */
export function biteAt(n, t) {
  if (!n?.bite || t < n.bite.from || t > n.end) return 0;
  const u = t - n.bite.from, on = Math.min(1, u / 0.35) * Math.min(1, Math.max(0, (n.end - t) / 0.09));
  return on * n.bite.depth / BITE * (0.5 - 0.5 * Math.cos(u * RATE * 2 * Math.PI));
}
/** Thumb bend at t, semitones. */
export const bendAt = (n, t) => (n?.curve?.length ? sample(n.curve, Math.min(t, n.end)) : 0);
/** Glide into n at t: semitones away from it, moving to 0. */
export function glideAt(n, t) { if (!n?.glide || t > n.glide.t1) return 0; const x = Math.max(0, (t - n.t) / (n.glide.t1 - n.t)); return n.glide.from * (1 - x * x * (3 - 2 * x)); }
/** Slides become glides from the note before, on the glide plate. */
export function glides(notes) {
  notes.forEach((n, i) => {
    const p = notes[i - 1]; n.glide = null;
    if (!n.slide || !p || n.t - p.t - p.d > 0.12 || p.m === n.m) return;
    n.glide = { from: Math.max(-12, Math.min(12, p.m - n.m)), t1: n.t + Math.min(0.2, n.d * 0.5) };
  });
  return notes;
}
export const pitchAt = (n, t) => (n ? bendAt(n, t) + glideAt(n, t) + BITE * biteAt(n, t) : 0);
