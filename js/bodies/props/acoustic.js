// Two acoustic guitars: a steel-string dreadnought on a strap, played with a plectrum (or one of the user's own, tone.guitar:
// sc10e, tag3c, bt2), and a classical guitar, seated, on the left thigh, the left foot on a footstool, played with the fingers.
import * as THREE from 'three';
import { clamp, hash } from '../motion.js';
import { Grip, Held, NECK, Score, Strap, cached, fingerpick, footstool, fret, fretting, frets, glance, guitarModel, hole, luthier, pickMesh, picking, plectrum, sign, stance, stool, swell } from './strings.js';

const bridge = (L, z, w, saddle) => L.box('#2a1c14', w, 0.026, 0.008, [0, -0.006, z + 0.004]).box('#efe8d6', saddle + 0.012, 0.003, 0.005, [0, 0, z + 0.009]);
const steel = () => luthier({
  strings: 6, scale: 0.645, join: 0.287, end: 0.202, nut: 0.036, saddle: 0.054, wide: [0.043, 0.056], head: [0.18, 0.072], heel: 0.075, edge: '#efe3c4', deep: 0.108, face: '#2a1c14',
  body: [[-0.221, 0], [-0.219, 0.07], [-0.19, 0.15], [-0.12, 0.193], [-0.05, 0.197], [0.03, 0.17], [0.1, 0.142], [0.15, 0.139], [0.22, 0.146], [0.265, 0.12], [0.284, 0.06], [0.287, 0]],
  spruce: { base: '#e2b873', dark: '#a9743a', grain: 1.7, seed: 11 }, sides: { base: '#6b3420', dark: '#2c120a', grain: 1.3, seed: 5 },
  extra(L, M, { top }) { hole(bridge(L, top, 0.15, 0.056), 0.152, 0.0505, top); const s = new THREE.Shape(); s.moveTo(0.052, 0.165); s.quadraticCurveTo(0.05, 0.11, 0.03, 0.103); s.quadraticCurveTo(0.05, 0.06, 0.09, 0.045); s.quadraticCurveTo(0.122, 0.07, 0.108, 0.13); s.quadraticCurveTo(0.09, 0.185, 0.052, 0.165); L.add(new THREE.ShapeGeometry(s, 8), '#1c120e', { at: [0, 0, top + 0.0008] }); for (let i = 0; i < 6; i++) L.ball('#efe8d6', 0.0028, [(i - 2.5) * 0.0108, -0.012, top + 0.009], [1, 1, 0.7], [0, 0, 0], 8); },
});
const nylon = () => luthier({
  strings: 6, scale: 0.65, join: 0.325, end: 0.222, nut: 0.043, saddle: 0.058, wide: [0.052, 0.062], head: [0.19, 0.074], heel: 0.075, edge: '#3a2014', deep: 0.098, high: 0.0045, frets: 19, dots: [], nylon: true, button: '#efe6cf', gauge: [0.0006, 0.0005, 0.0004, 0.00055, 0.0005, 0.0004], tilt: 0.26,
  body: [[-0.165, 0], [-0.163, 0.065], [-0.135, 0.14], [-0.07, 0.182], [-0.01, 0.184], [0.06, 0.158], [0.125, 0.123], [0.17, 0.12], [0.235, 0.139], [0.285, 0.128], [0.318, 0.075], [0.325, 0]],
  spruce: { base: '#d9a35c', dark: '#9a6028', grain: 1.7, seed: 31 }, sides: { base: '#5a2a1c', dark: '#1f0c08', grain: 1.5, seed: 15 },
  extra(L, M, { top }) { hole(bridge(L, top, 0.19, 0.062), 0.178, 0.0425, top, [['#2a1c14', 0.004, 0.001], ['#b5532e', 0.010, 0.0042], ['#e3c98f', 0.010, 0.0014], ['#2f5a49', 0.0165, 0.0012], ['#2a1c14', 0.019, 0.001]]); for (const x of [-0.017, 0.017]) L.box('#120c09', 0.014, 0.12, 0.002, [x, 0.65 + 0.004 + 0.1 * Math.cos(0.26), -0.0084 - 0.1 * Math.sin(0.26)], [-0.26, 0, 0]); },
});
const SPAN = NECK.map(([p, h]) => [p, { ...h, at: [h.at[0] + 0.004, h.at[1], h.at[2]], thumb: [h.thumb[0], h.thumb[1], h.thumb[2] - 0.001] }]);

export async function make({ body, group, instrument, info, tone = {}, seed }) {
  const seated = instrument === 'classical', g = (await cached(instrument, seated ? nylon : steel)), { scale, lines, horn, tail, back } = g.userData, w = body.o.build;
  const held = new Held(group, g), L = new Grip(body, 'L'), R = new Grip(body, 'R'), geo = frets(scale, lines), score = new Score({ open: [40, 45, 50, 55, 59, 64], top: 19, home: 2, loose: seated ? 0.1 : 0.02, stay: 0.6 }), fingers = seated || tone.fingers, soft = hash(seed) > 0.5;
  const strap = seated ? null : new Strap(group, tone.strap || (soft ? '#6b3a22' : '#1f1a18'), { build: w }), spot = seated ? 0.15 : 0.14; if (!fingers) pickMesh(R, '#6b3416'); if (seated) { stool(group, info.sit); footstool(group, 0.13, 0.42); }
  // thumb for the bass strings, then index, middle and ring; single notes above them alternate between index and middle
  const plucks = () => score.known.flatMap((e, k, E) => { e.by ??= e.notes.length > 1 ? [...e.notes].sort((a, b) => a.s - b.s).map((n, i, N) => ({ s: n.s, f: i < N.length - 3 || (!i && n.s < 3) ? 4 : i - Math.max(N.length - 3, N[0].s < 3 ? 1 : 0) })) : [{ s: e.notes[0].s, f: e.notes[0].s < 3 ? 4 : E[k - 1]?.by?.[0].f === 0 ? 1 : 0 }]; return e.by.map((q) => ({ ...q, t: e.t, v: e.v })); });
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, up = swell(g, 'raise'), { now } = perf; stance(body, perf, seed, seated ? { sit: info.sit, lean: 0.1, move: 0.35, twist: 0.06 } : { lean: 0.02, foot: 'R', twist: -0.05 }); score.read(perf); const h = fretting(score, now);
      if (seated) {                                                        // the guitar rests on the thigh and goes only a little with the trunk
        body.step('L', [body.hip.x + 0.13, 0.14, body.hip.z + 0.4]); body.step('R', [body.hip.x - 0.2, 0, body.hip.z + 0.33], { out: [-0.4, 0, 1] }); const lift = 0.66 + 0.25 * up, q = body.q.clone().slerp(new THREE.Quaternion(), 0.65);
        held.place([body.hip.x - 0.07, body.hip.y + 0.15, body.hip.z + 0.118 * w - back + 0.022], [Math.cos(lift), Math.sin(lift), 0.24], [-0.2, 0.06, 1], q);
      } else { const lift = 0.3 + 0.45 * up + 0.05 * swell(g, 'nod'); held.place(body.at(-0.14, 0.1 + 0.02 * up, 0.112 * w - back + 0.006), [Math.cos(lift), Math.sin(lift), 0.17 + 0.1 * up], [-0.14, 0.1, 1], body.q); }
      fret(L, held, geo, h, SPAN, [0.6, -0.8, 0]);
      let busy; if (fingers) { const P = plucks(); fingerpick(R, held, geo, P, now, { y: spot }); busy = P.some((p) => p.t > now - 0.5 && p.t < now + 0.4) ? 1 : 0; } else { const s = picking(score, perf, (q) => geo.line(q, spot)[0], { swing: 0.007 }); plectrum(R, held, geo, s, spot, [-1, 0.3, -0.3]); busy = s.busy; }
      strap?.draw(body, held, { horn, tail }); glance(body, perf, seed, held.p(geo.at(2.5, h.p + 1, 0)), seated ? 0.7 : 0.45); sign(body, perf, R, 1 - clamp(busy * 1.4));
    },
  };
}
