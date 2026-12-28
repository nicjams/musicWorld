// What moves on a valved horn, as functions of the song's time: valves, tuning slides pulled by the left hand, and the
// smooth paths the hands follow. Plain math, runs in node.
import { lastAt } from './plan.js';

export const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));
export const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const DOWN = 0.045, UP = 0.05;                       // seconds a valve takes

/** When each valve is down: per valve a list of { t0, t1 }. Through a short rest the fingers stay. */
export function valveSpans(notes, ways, count) {
  const spans = Array.from({ length: count }, () => []);
  notes.forEach((n, i) => {
    const w = ways[i]; if (!w) return;
    let next = i + 1; while (next < notes.length && !ways[next]) next++;
    const gap = next < notes.length ? notes[next].t - n.t - n.d : 9, t1 = gap < 0.6 ? notes[next].t : n.t + n.d + 0.12;
    w.valves.forEach((on, v) => {
      if (!on) return; const s = spans[v], l = s[s.length - 1];
      if (l && l.t1 >= n.t - 1e-6) l.t1 = t1; else s.push({ t0: n.t, t1 });
    });
  });
  return spans;
}
/** How far a valve is down at t, 0..1: it arrives with the note and leaves when the next begins. */
export function depthAt(spans, t) {
  const i = lastAt(spans, t + DOWN, 't0'), s = spans[i], p = spans[i - 1]; if (!s) return 0;
  const on = (x, prev) => { const room = prev ? x.t0 - prev.t1 : 9, dn = Math.min(DOWN, room * 0.5 + 0.012); return smooth((t - x.t0 + dn) / dn) * (1 - smooth((t - x.t1) / UP)); };
  return Math.max(on(s, p), p ? on(p, spans[i - 2]) : 0);
}

/**
 * Slides moved by the left hand: per slide a list of { t, x (mm) }, where it is to be when. A note too short for it is
 * left to the lips. track: value at t, moving just before it is needed.
 */
export function pullTargets(notes, ways, count) {
  return Array.from({ length: count }, (_, k) => {
    const out = [{ t: -9, x: 0 }];
    notes.forEach((n, i) => {
      const w = ways[i]; if (!w) return; const l = out[out.length - 1], want = w.pull[k] > 1 ? w.pull[k] : 0;
      const x = n.d < 0.16 ? (want ? l.x : 0) : want;                // no time: leave the slide where it is, or let it come home
      if (Math.abs(x - l.x) > 0.5) out.push({ t: n.t, x });
    });
    return out;
  });
}
export function targetAt(list, t, lead = 0.13) {
  const i = lastAt(list, t + lead), a = list[Math.max(0, i - 1)], b = list[Math.max(0, i)]; if (a === b) return b.x;
  const len = Math.min(lead * 1.3, Math.max(0.06, (b.t - a.t) * 0.7)); return mix(a.x, b.x, smooth((t - (b.t + 0.3 * len) + len) / len));
}
