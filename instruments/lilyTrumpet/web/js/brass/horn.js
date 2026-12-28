// A brass instrument as numbers: which notes a length of tube gives (its harmonics, or partials), what each valve adds,
// and how far from equal temperament each way of playing a note lies. Plain math, runs in node.
//
// The open tube has the length 1. A valve that lowers by c cents adds 2^(c/1200) - 1; two valves add their lengths, not
// their cents, which is why 1-3 and 1-2-3 come out sharp and need a slide pulled.

/** Harmonic number -> [semitones above the fundamental, cents off equal temperament]. 11 fits no note and is left out. */
export const PARTIAL = { 1: [0, 0], 2: [12, 0], 3: [19, 2], 4: [24, 0], 5: [28, -14], 6: [31, 2], 7: [34, -31], 8: [36, 0], 9: [38, 4], 10: [40, -14], 12: [43, 2], 16: [48, 0] };
export const PARTIALS = Object.keys(PARTIAL).map(Number);
/** Which chord note of the open tube a partial is: its color on the page. */
export const FAMILY_OF = { 1: 0, 2: 0, 4: 0, 8: 0, 16: 0, 3: 1, 6: 1, 12: 1, 5: 2, 10: 2, 7: 3, 9: 4 };
export const PARTIAL_COLOR = ['#ffd27a', '#74c7f0', '#8fdc9f', '#b9a2ff', '#f2a2d4'];
export const colorOf = (p) => PARTIAL_COLOR[FAMILY_OF[p]];
export const ordinal = (p) => p + (p % 10 === 1 && p !== 11 ? 'st' : p % 10 === 2 && p !== 12 ? 'nd' : p % 10 === 3 ? 'rd' : 'th');

export const added = (cents) => 2 ** (cents / 1200) - 1;
export const centsOf = (ratio) => 1200 * Math.log2(ratio);

/**
 * A valved horn. base: MIDI pitch (sounding) of its open fundamental; valves: cents each one lowers by, played alone;
 * chart: { MIDI: ['13', '4', ...] } sounding pitch -> published fingerings, the usual one first ('0' = open);
 * tube: acoustic length in mm; pulls: [{ valve (index), max (mm) }] slides that the left hand can move, first choice first.
 */
export class Horn {
  constructor({ base, valves, chart, tube, pulls = [], partials = PARTIALS }) {
    Object.assign(this, { base, valves, chart, tube, pulls, partials: partials.filter((p) => PARTIAL[p]) });
    this.extra = valves.map(added); this.memo = new Map();
  }
  get range() { const k = Object.keys(this.chart).map(Number); return [Math.min(...k), Math.max(...k)]; }
  /** Length of tube with these valves down (a string of digits). */
  ratio(v) { return [...v].reduce((s, c) => s + (this.extra[c - 1] || 0), 1); }
  /** The sounding pitch (MIDI, a real number) of partial p with these valves. */
  pitch(p, v) { return this.base + PARTIAL[p][0] + PARTIAL[p][1] / 100 - centsOf(this.ratio(v)) / 100; }

  /**
   * Every published way to play MIDI note m: { v: '13', valves: [1,0,1], p (partial), cents (how far off it is by itself),
   * pull: [mm per slide of `pulls`], lip (cents left for the lips: + means the lips must bring it down), alt: 0 = usual, 1, 2 ... }.
   */
  ways(m) {
    if (this.memo.has(m)) return this.memo.get(m);
    const out = (this.chart[m] || []).map((name, alt) => {
      const v = name === '0' ? '' : name;
      const p = this.partials.reduce((a, b) => (Math.abs(this.pitch(b, v) - m) < Math.abs(this.pitch(a, v) - m) ? b : a));
      const cents = (this.pitch(p, v) - m) * 100, R = this.ratio(v);
      // a sharp note: lengthen the slides in use, the first of `pulls` before the second
      let need = Math.max(0, cents) > 4 ? (R * 2 ** (cents / 1200) - R) * this.tube / 2 : 0; const whole = need;
      const pull = this.pulls.map(({ valve, max }) => { if (!v.includes(valve + 1)) return 0; const x = Math.min(max, need); need -= x; return x; });
      return { v, semis: this.base + PARTIAL[p][0] - m, name: v ? [...v].join('-') : 'open', valves: this.valves.map((_, i) => (v.includes(i + 1) ? 1 : 0)), p, cents, pull, lip: whole ? cents * need / whole : cents, alt };
    });
    this.memo.set(m, out); return out;
  }
}
/** A chart written for one pitch of instrument, moved by semitones. */
export const shifted = (chart, by) => Object.fromEntries(Object.entries(chart).map(([m, w]) => [+m + by, w]));

/**
 * The cheapest way through a part. ways(note, i): the ways to play each note; change(a, b, how): how awkward it is to go
 * from one to the next, how = { quick: 0 with time to spare .. 1 in a fast run, gap (seconds from note to note), slurred, slide, n };
 * alone(w, n): what a way costs by itself. Returns one way per note, or null where there is none.
 */
export function cheapest(notes, ways, change, alone) {
  const steps = []; let before = null;
  notes.forEach((n, i) => {
    const W = ways(n, i); if (!W.length) return;
    const gap = before ? n.t - before.n.t : 9, quick = Math.max(0, Math.min(1, (0.42 - gap) / 0.3)), free = before ? n.t - before.n.t - before.n.d : 9;
    const how = { quick, gap, free, slurred: n.slurred, slide: n.slide, n }, cost = [], from = [];
    W.forEach((w, k) => {
      let best = 0, arg = -1;
      if (before) { best = Infinity; before.W.forEach((p, j) => { const c = before.cost[j] + change(p, w, how) * (free > 0.2 ? 0.35 : 1); if (c < best - 1e-9) { best = c; arg = j; } }); }
      cost[k] = best + alone(w, n); from[k] = arg;
    });
    steps.push(before = { i, n, W, cost, from });
  });
  const out = notes.map(() => null);
  let k = before ? before.cost.indexOf(Math.min(...before.cost)) : -1;
  for (let s = steps.length - 1; s >= 0; s--) { out[steps[s].i] = steps[s].W[k]; k = steps[s].from[k]; }
  return out;
}
/** Going from one valve fingering to another: fingers that move, more so when some rise while others fall, and jumps of the lips. */
export function valveChange(a, b, { quick, slurred }) {
  let down = 0, up = 0, cost = 0;
  a.valves.forEach((x, i) => { if (b.valves[i] > x) down++; else if (b.valves[i] < x) up++; else return; if (i >= 2) cost += 0.25 * (1 + quick); });   // ring finger and pinky are slower
  if (down + up) cost += 0.6 + 0.35 * (down + up - 1);
  if (down && up) cost += 0.5 * (1 + 1.5 * quick);
  const jump = Math.abs(a.p - b.p); cost += 0.12 * jump * (slurred ? 1.6 : 1);
  a.pull.forEach((x, i) => { cost += Math.abs(x - b.pull[i]) / 25 * (1 + 2 * quick); });                                             // a slide to throw in the same time
  return cost;
}
/** A fingering by itself: the usual one is free, an alternate costs, and so does what the lips have to correct on a long note. */
export const valveAlone = (w, n) => 0.62 * Math.min(w.alt, 2) + Math.min(1.6, Math.abs(w.lip) / 22) * Math.min(1, 0.25 + n.d) + 0.05 * w.v.length;

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'], SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Note name, spelled for a key signature (sharps > 0, flats < 0). */
export const noteName = (m, key = 0, oct = true) => (key < -1 ? FLAT : key > 2 ? SHARP : NAMES)[((m % 12) + 12) % 12] + (oct ? Math.floor(m / 12) - 1 : '');
/** The key signature a transposing player reads: the key that sounds, `up` semitones higher. */
export const keyUp = (key, up) => { let k = key + up * 7; while (k > 6) k -= 12; while (k < -6) k += 12; return k; };
