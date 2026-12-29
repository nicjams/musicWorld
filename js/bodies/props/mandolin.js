// The mandolin: a carved A-style body with f-holes, four pairs of strings, high on the chest. A plectrum, chops on the
// off-beat, and tremolo to keep long notes alive.
import * as THREE from 'three';
import { clamp, hash } from '../motion.js';
import { Grip, Held, Score, Strap, cached, fret, fretting, frets, glance, luthier, pickMesh, picking, plectrum, sign, stance, swell } from './strings.js';

const build = () => luthier({
  strings: 4, courses: 2, scale: 0.353, join: 0.148, end: 0.098, frets: 24, nut: 0.0235, saddle: 0.037, wide: [0.0285, 0.041], head: [0.145, 0.062], heel: 0.03, top: -0.019, high: 0.0035, thick: 0.014, deep: 0.044, edge: '#efe3c4', color: '#7a3b1c', face: '#17110e', gauge: [0.0005, 0.0004, 0.0003, 0.00022], dots: [3, 5, 7, 10, 12], tail: [-0.15, -0.013], tailX: 0.75, button: '#efe9da',
  body: [[-0.182, 0], [-0.18, 0.04], [-0.155, 0.096], [-0.1, 0.126], [-0.045, 0.126], [0.02, 0.105], [0.08, 0.07], [0.125, 0.045], [0.148, 0.026], [0.149, 0]],
  spruce: { base: '#8a3d17', dark: '#3a1408', grain: 1.5, seed: 21 }, sides: { base: '#7a3216', dark: '#2c0f07', flame: 0.7, grain: 0.6, seed: 9 },
  extra(L, M, { top }) {
['#7d3614', '#94491a', '#ab5e20', '#c27428', '#cf8833'].forEach((c, i) => L.ball(c, 0.108 - 0.014 * i, [0, -0.045 + 0.004 * i, top - 0.0045 + 0.0011 * i], [1.02, 1.12, 0.075], [0, 0, 0], 32));   // a sunburst, in steps
    L.box('#1c1411', 0.075, 0.009, 0.017, [0, 0, -0.0095]).box('#efe8d6', 0.045, 0.003, 0.003, [0, 0, -0.0015]);
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0.052, 0.036], [0.044, 0.04], [0.042, 0.03], [0.054, 0.0], [0.066, -0.03], [0.064, -0.04], [0.056, -0.036]].map(([x, y]) => new THREE.Vector3(s * x, y, top + 0.0035))); L.add(new THREE.TubeGeometry(c, 30, 0.0026, 5), '#120a07', { size: [1, 1, 1] }); }
    const g = new THREE.Shape(); g.moveTo(0.022, 0.11); g.lineTo(0.045, 0.105); g.quadraticCurveTo(0.075, 0.06, 0.07, 0.0); g.lineTo(0.03, -0.002); g.closePath(); L.add(new THREE.ExtrudeGeometry(g, { depth: 0.002, bevelEnabled: false }), '#17110e', { at: [0, 0, -0.0105] }); M.box('#d5d8dd', 0.034, 0.05, 0.004, [0, -0.158, -0.0145], [0.08, 0, 0]);
  },
});
const HOLD = [
  [1, { at: [0.05, 0, 0], along: [-0.27, -0.05, 0.96], back: [0.66, 0, 0.75], thumb: [0.004, 0.012, -0.029] }],
  [12, { at: [0.044, 0.005, 0.017], along: [-0.4, -0.13, 0.9], back: [0.6, 0, 0.8], thumb: [0.01, 0.023, -0.03] }],
];

export async function make({ body, group, tone = {}, seed }) {
  const g = await cached('mandolin', build), { scale, lines, horn, tail, back } = g.userData, w = body.o.build, held = new Held(group, g), L = new Grip(body, 'L'), R = new Grip(body, 'R'), geo = frets(scale, lines, 0.0045), strap = new Strap(group, tone.strap || '#4a2a1a', { build: w, wide: 0.03 }), spot = 0.068; pickMesh(R, '#8a4a1c');
  const score = new Score({ open: [55, 62, 69, 76], top: 17, fing: [1, 2, 2, 3, 3, 4], home: 2, loose: 0.02, stay: 0.4 });
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, up = swell(g, 'raise'), lift = 0.42 + 0.45 * up + 0.06 * swell(g, 'nod') + 0.06 * (hash(seed) - 0.5); stance(body, perf, seed, { lean: 0.02, foot: 'R', twist: -0.05 }); score.read(perf);
      const h = fretting(score, perf.now, { rest: [0, 2, 3.4, 5], hover: 0.009 }), s = picking(score, perf, (q) => geo.line(q, spot)[0], { swing: 0.005, high: 0.008, tremolo: true });
      held.place(body.at(-0.09, 0.17 + 0.02 * up, 0.115 * w - back + 0.006), [Math.cos(lift), Math.sin(lift), 0.24 + 0.1 * up], [-0.18, 0.12, 1], body.q);
      fret(L, held, geo, h, HOLD, [0.6, -0.8, 0], { across: true, shake: 0.0015, wide: 2 }); plectrum(R, held, geo, s, spot, [-1, -0.1, -0.3]);
      strap.draw(body, held, { horn, tail }); glance(body, perf, seed, held.p(geo.at(1.5, h.p + 2, 0))); sign(body, perf, R, 1 - clamp(s.busy * 1.4));
    },
  };
}
