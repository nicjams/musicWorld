// The resonator guitar: square neck, face up on a strap, open G. The left hand carries a steel bar along the strings, the
// right one plays with a thumb pick and two finger picks.
import * as THREE from 'three';
import { lerp, smooth } from '../motion.js';
import { Grip, Held, Score, Strap, barHand, barMesh, cached, fingerpick, fretting, frets, glance, luthier, sign, stance, swell } from './strings.js';

const TOP = -0.024, build = () => luthier({
  strings: 6, scale: 0.635, join: 0.283, end: 0.2, nut: 0.046, saddle: 0.056, wide: [0.052, 0.058], head: [0.18, 0.074], heel: 0.05, thick: 0.03, top: TOP, high: 0.0105, deep: 0.085, edge: '#efe3c4', color: '#5c2f18', face: '#1c1411', dots: [3, 5, 7, 9, 12, 15], tail: [-0.2, -0.018], tailX: 0.9,
  body: [[-0.205, 0], [-0.203, 0.07], [-0.175, 0.145], [-0.1, 0.181], [-0.03, 0.18], [0.05, 0.158], [0.11, 0.137], [0.16, 0.133], [0.22, 0.14], [0.262, 0.115], [0.28, 0.06], [0.283, 0]],
  spruce: { base: '#8a4318', dark: '#3a1608', grain: 1.4, seed: 17 }, sides: { base: '#6b2f14', dark: '#260d06', flame: 0.4, grain: 1, seed: 19 },
  extra(L, M) {
    M.lathe('#d3d6db', [[0, -0.0085], [0.028, -0.0085], [0.034, -0.0125], [0.1, -0.0155], [0.128, -0.02], [0.134, TOP]], { turn: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 12; i++) for (const [r, d] of [[0.052, 0.0035], [0.07, 0.0048], [0.09, 0.006]]) { const a = (i + 0.5) / 12 * 2 * Math.PI; L.add(new THREE.CircleGeometry(d, 8), '#15100e', { at: [r * Math.cos(a), r * Math.sin(a), -0.0125 - (r - 0.034) * 0.0455 + 0.0006] }); }
    for (const s of [-1, 1]) { M.ring('#d3d6db', 0.028, 0.003, [s * 0.066, 0.196, TOP + 0.001]); L.add(new THREE.CircleGeometry(0.027, 24), '#4b4d52', { at: [s * 0.066, 0.196, TOP + 0.0012] }); }
    L.box('#c79a5c', 0.062, 0.004, 0.008, [0, 0, -0.0045]); M.box('#d3d6db', 0.1, 0.02, 0.002, [0, -0.004, -0.0065]).box('#d3d6db', 0.04, 0.05, 0.003, [0, -0.19, -0.02]);
  },
});

export async function make({ body, group, tone = {}, seed }) {
  const g = await cached('dobro', build), { scale, lines, tail } = g.userData, w = body.o.build, held = new Held(group, g), L = new Grip(body, "L"), R = new Grip(body, "R"), geo = frets(scale, lines), strap = new Strap(group, tone.strap || "#2a1d16", { build: w }), bar = barMesh(); g.add(bar);
  const score = new Score({ open: [43, 47, 50, 55, 59, 62], top: 19, fing: [1], home: 5, loose: 0.1, stay: 0.12 });
  const plucks = () => score.known.flatMap((e, k, E) => { e.by ??= [...e.notes].sort((a, b) => a.s - b.s).map((n, i, N) => ({ s: n.s, f: N.length > 1 ? (i === N.length - 1 ? 1 : i === N.length - 2 && N.length > 2 ? 0 : 4) : n.s < 3 ? (E[k - 1]?.by?.[0].f === 4 && e.t - E[k - 1].t < 0.2 ? 0 : 4) : E[k - 1]?.by?.[0].f === 1 ? 0 : 1 })); return e.by.map((q) => ({ ...q, t: e.t, v: e.v })); });
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, up = swell(g, 'raise'), { now } = perf; stance(body, perf, seed, { lean: 0.09, foot: 'R', turn: 0.6 }); score.read(perf); const h = fretting(score, now), P = plucks();
      held.place(body.at(-0.17, 0.15 + 0.03 * up, 0.115 * w + 0.19), [1, 0.05 + 0.25 * up, 0.05], [0, 1, -0.16], body.q);
      // the bar lies right over the fret, shakes for long notes, lifts for open strings, and only its nose is down for a high string alone
      const E = score.known, a = E.filter((e) => e.t <= now + 0.02).at(-1), b = E.find((e) => e.t > now + 0.02), open = (e) => (e && !e.stopped ? 1 : 0), lift = 0.014 * lerp(open(a), open(b), b ? smooth((now - b.t + 0.12) / 0.1) : 0), y = scale * 2 ** (-Math.max(0.6, h.p) / 12) + 0.0035 * h.shake, [x, , z] = geo.line(5, y);
      barHand(L, held, bar, { y, nose: x + 0.009, z: z + 0.0005, lift, out: [0.8, -0.35, -0.5] });
      fingerpick(R, held, geo, P, now, { y: 0.075, home: [3, 4, 5, 5, 1], over: [-0.062, -0.03, 0.05], out: [-1, 0.1, -0.5] });
      strap.draw(body, held, { horn: [-0.05, 0.27, -0.06], tail }); glance(body, perf, seed, held.p([0, y, 0]), 0.75); sign(body, perf, R, P.some((p) => p.t > now - 0.5 && p.t < now + 0.4) ? 0 : 1);
    },
  };
}
