// The electric bass, with frets or without: the user's Jazz Bass on a strap. Two fingers walk; loud short notes are slapped
// and popped when the player likes that (tone.slap).
import { Lump } from '../body.js';
import { electric } from './electric.js';

import { clamp, hash, lerp, smooth } from '../motion.js';
import { Grip, Held, Score, Strap, fret, fretting, frets, glance, guitarModel, near, pluck, settle, sign, stance, swell, turn } from './strings.js';

const PLUCK = 0.125;                                                         // where the fingers play, from the saddles: over the front pickup
const NECK = [
  [1, { at: [0.05, -0.008, 0.01], along: [-0.49, -0.28, 0.82], back: [0.68, -0.35, 0.64], thumb: [0.008, 0.013, -0.038] }],
  [9, { at: [0.056, -0.001, 0.016], along: [-0.38, 0, 0.93], back: [0.68, 0.24, 0.7], thumb: [0.01, 0.013, -0.038] }],
  [16, { at: [0.05, 0.008, 0.025], along: [-0.54, 0.2, 0.82], back: [0.49, 0.23, 0.84], thumb: [0.026, 0.013, -0.036] }],
];
export async function make({ body, group, instrument, tone = {}, seed }) {
  const less = instrument === 'fretless', g = (await guitarModel('aerodyne', { fretless: less })) || electric(true, less), { scale, lines, horn, tail, back } = g.userData, w = body.o.build, held = new Held(group, g), L = new Grip(body, 'L'), R = new Grip(body, 'R');
  if (less) { const line = new Lump(); for (let f = 1; f <= 20; f++) { const y = scale * 2 ** (-f / 12), z = lerp(lines[1][1], lines[1][3], y / scale); line.box('#8d8578', lerp(0.062, 0.039, y / scale), 0.0012, 0.0004, [0, y, z - 0.0032]); } g.add(line.mesh(0.6)); }
  const geo = frets(scale, lines, 0.006), score = new Score({ open: [28, 33, 38, 43], top: less ? 24 : 20, home: 3, loose: 0.12, stay: 0.4 }), strap = new Strap(group, tone.strap || '#1b1b1f', { build: w, wide: 0.058 }), low = (hash(seed + 5) - 0.5) * 0.06;
  if (less) { const at = geo.at; geo.at = (s, f, up) => { const p = at(s, f + 0.3, up); p[2] += 0.001; return p; }; }                 // without frets the finger is the fret
  // index and middle in turn; the same finger rakes across to a lower string
  const plucks = () => score.known.map((e, k, E) => { const n = e.notes[0], p = E[k - 1]; e.slap ??= tone.slap ? (n.s < 2 && e.v > 0.45 ? 'thumb' : n.s > 1 && e.v > 0.5 ? 'pop' : null) : null; e.f ??= p && p.f !== undefined && e.t - p.t < 0.6 ? (p.notes[0].s === n.s + 1 && e.t - p.t < 0.25 ? p.f : 1 - p.f) : 0; return { t: e.t, f: e.f, s: n.s, v: e.v, slap: e.slap }; });
  return {
    notePoint: m => score.notePoint(m,held,geo),
    strings: {model:g,score},
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, up = swell(g, 'raise'), { now } = perf; stance(body, perf, seed, { lean: 0.02, foot: 'L', twist: -0.08 }); score.read(perf);
      const h = fretting(score, now, { hover: 0.013 }), P = plucks(), last = P.filter((p) => p.t <= now).at(-1), next = P.find((p) => p.t > now), lift = 0.36 + 0.45 * up + 0.06 * swell(g, 'nod');
      held.place(body.at(-0.2, 0.05 + low + 0.03 * up, 0.112 * w - back + 0.008), [Math.cos(lift), Math.sin(lift), 0.2 + 0.1 * up], [-0.13, 0.13, 1], body.q);
      fret(L, held, geo, h, NECK, [0.6, -0.8, -0.1], { across: !less, shake: less ? 0.004 : 0.0022, wide: 1.1 });
      const k = next ? smooth((now - next.t + 0.14) / 0.12) : 0, s = lerp(last?.s ?? 1, next?.s ?? 1, last && next ? k : last ? 0 : 1), busy = Math.max(last ? 1 - smooth((now - last.t - 0.5) / 0.5) : 0, next ? 1 - smooth((next.t - now - 0.15) / 0.4) : 0), slap = (next && k > 0.5 ? next : last || next)?.slap;
      if (slap) thumbs(s, P, now); else fingers(s, P, now);
      strap.draw(body, held, { horn, tail }); glance(body, perf, seed, held.p(geo.at(1.5, h.p + 1, 0)), 0.3); sign(body, perf, R, 1 - clamp(busy * 1.4));
    },
  };
  /** The palm over the strings, the thumb resting on the pickup or the low string, two fingers walking. */
  function fingers(s, P, now) {
    const mid = geo.line(1.5, PLUCK), c = geo.line(lerp(1.5, s, 0.6), PLUCK), rest = geo.line(Math.min(-0.45, s - 2.4), PLUCK + 0.02);
    settle(R, held.p([c[0] - 0.066, PLUCK - 0.03, mid[2] + 0.046]), held.d([-0.12, 0.1, -0.98]), held.d([0.86, 0.42, 0.06]), [-1, 0.25, -0.4], [0, 1].map((f) => {
      const { a, b, ago, till, gap } = turn(P, f, now), at = b && till < 0.14 ? b.s : a && ago < 0.25 ? a.s : s, q = a || b ? pluck(ago, till, Math.min(gap, 0.5), { reach: 0.009, through: 0.015, up: 0.007 }) : { pull: -0.008, up: 0.006 }, p = geo.line(at, PLUCK + 0.012 - 0.02 * f); return { i: f, p: held.p([p[0] - q.pull, p[1], p[2] - 0.002 + q.up]), pad: 0.006, w: near(ago, till) };
    }), 0.3);
    R.curl(2, 0.55).curl(3, 0.6); R.tip(4, held.p([rest[0], rest[1], rest[2] - 0.004]));
  }
  /** The thumb falls on a low string at the end of the neck and bounces off; the index hooks a high one and snaps it. */
  function thumbs(s, P, now) {
    const y = scale * 0.29, T = P.filter((p) => p.slap === 'thumb'), O = P.filter((p) => p.slap === 'pop'), near = (Q) => { const b = Q.find((p) => p.t > now), a = Q.filter((p) => p.t <= now).at(-1); return { a, b, ago: a ? now - a.t : 9, till: b ? b.t - now : 9 }; }, t = near(T), o = near(O);
    const open = (q) => (q.till < 0.11 ? smooth(q.till / 0.11) : q.ago < 0.16 ? smooth(q.ago / 0.16) : 1), c = geo.line(((t.till < 0.2 ? t.b : t.a)?.s ?? 0.5), y), turnUp = 0.3 * open(t), hook = o.ago < 0.05 ? 1 - o.ago / 0.05 : 1 - smooth(o.till / 0.09), pop = geo.line((o.till < 0.2 ? o.b : o.a)?.s ?? 2.5, y);
    R.hold(held.p([c[0] - 0.004, y, c[2] + 0.002 + 0.03 * open(t)]), [0.052, -0.012, 0.028], held.d([0.9, -0.1, -0.42 + turnUp]), held.d([0.3, 0.9, 0.12]), [-1, 0.1, -0.3]);
    R.tip(4, held.p([c[0], y, c[2] + 0.004 + 0.034 * open(t)]), 0.004).tip(0, held.p([pop[0] + 0.004, y - 0.03, pop[2] - 0.006 * hook + 0.02 * (1 - hook) + (o.ago < 0.14 ? 0.02 * Math.sin(o.ago / 0.14 * Math.PI) : 0)])); for (const i of [1, 2, 3]) R.curl(i, 0.62 + 0.08 * i);
  }
}
