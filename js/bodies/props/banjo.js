// The five-string banjo with a resonator, on a strap: open G tuning, the short fifth string nearest the player's face, played
// in rolls with a thumb pick and two finger picks, ring and little finger resting on the head.
import * as THREE from 'three';
import { Lump } from '../body.js';
import { hash } from '../motion.js';
import { Grip, Held, NECK, Score, Strap, cached, fingerpick, fret, fretting, frets, glance, luthier, sign, stance, swell } from './strings.js';

const SCALE = 0.67, MID = 0.052, flat = [Math.PI / 2, 0, 0], fifth = SCALE * 2 ** (-5 / 12);
const build = () => {
  const g = luthier({
    strings: 5, scale: SCALE, join: 0.185, end: 0.187, frets: 22, nut: 0.026, saddle: 0.042, wide: [0.032, 0.046], head: [0.16, 0.062], top: -0.016, high: 0.003, thick: 0.018, color: '#6a3a1e', face: '#1b1412', gauge: [0.00024, 0.00055, 0.0004, 0.0003, 0.00024], dots: [3, 5, 7, 10, 12, 15, 17], short: { 0: fifth }, tail: [-0.078, -0.011], tailX: 0.45,
    extra(L, M) {
      const at = [0, MID, 0], disc = (c, prof, on = L) => on.lathe(c, prof, { at, turn: flat });
      disc('#f1ede2', [[0, -0.0155], [0.139, -0.0155], [0.139, -0.02]]); disc('#5a2f18', [[0.145, -0.022], [0.145, -0.085]]); disc('#6a3a1e', [[0.168, -0.05], [0.171, -0.056], [0.168, -0.078], [0.14, -0.092], [0, -0.1]]);
      L.box('#c79a5c', 0.07, 0.004, 0.011, [0, 0, -0.0065]).box('#1c1411', 0.066, 0.003, 0.003, [0, 0, -0.0015]); for (const x of [-0.03, 0, 0.03]) L.box('#c79a5c', 0.009, 0.0045, 0.008, [x, 0, -0.0125]);
      M.ring('#d5d8dd', 0.1425, 0.0036, [0, MID, -0.0165]).add(new THREE.RingGeometry(0.143, 0.17, 40), '#c3c7cd', { at: [0, MID, -0.049] }); for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * 2 * Math.PI; M.add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.034, 6), '#d5d8dd', { at: [0.149 * Math.sin(a), MID + 0.149 * Math.cos(a), -0.033], turn: flat }); }
      M.box('#d5d8dd', 0.03, 0.055, 0.003, [0, -0.074, -0.0095], [0.08, 0, 0]).box('#d5d8dd', 0.014, 0.012, 0.02, [0, -0.095, -0.018]);
      L.ball('#e6e0d2', 0.0065, [-0.031, fifth + 0.004, -0.009], [1.2, 0.9, 0.7], [0, 0, 0], 8); M.add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.018, 8), '#d2d5da', { at: [-0.0225, fifth + 0.004, -0.004], turn: flat });
    },
  });
  g.userData.back = -0.1; g.userData.tail = [-0.02, MID - 0.17, -0.06]; g.userData.horn = [-0.11, MID + 0.12, -0.06]; return g;
};
const HOLD = NECK.map(([p, h]) => [p, { ...h, at: [h.at[0] - 0.004, h.at[1], h.at[2]] }]);

export async function make({ body, group, tone = {}, seed }) {
  const g = await cached('banjo', build), { scale, lines, horn, tail, back } = g.userData, w = body.o.build, held = new Held(group, g), L = new Grip(body, 'L'), R = new Grip(body, 'R'), geo = frets(scale, lines), strap = new Strap(group, tone.strap || '#3a2417', { build: w });
  const score = new Score({ open: [67, 50, 55, 59, 62], tops: [0, 22, 22, 22, 22], free: true, home: 2, loose: 0, stay: 0.6 });
  for (const [i, F] of [[4, R.F[4]], [0, R.F[0]], [1, R.F[1]]]) { const p = new Lump().pill(i > 3 ? '#e8dcc0' : '#c9ccd2', i > 3 ? 0.0112 : 0.0095, 0.008, [0, -0.0015, R.size[i][1] - 0.01], [Math.PI / 2, 0, 0]).mesh(0.3); F.q.add(p); }   // the picks
  // rolls: thumb on the fifth, fourth and third string, index on third and second, middle on the first; never the same finger twice in a hurry
  const WAY = [[4], [4, 0], [0, 4], [0, 1], [1, 0]], plucks = () => { let was = -1, t0 = -9; return score.known.flatMap((e) => { e.by ??= e.notes.length > 1 ? [...e.notes].sort((a, b) => a.s - b.s).map((n, i, N) => ({ s: n.s, f: i === N.length - 1 ? 1 : i === N.length - 2 ? 0 : 4 })) : [{ s: e.notes[0].s, f: WAY[e.notes[0].s].find((f) => f !== was || e.t - t0 > 0.22) ?? WAY[e.notes[0].s][0] }]; was = e.by.at(-1).f; t0 = e.t; return e.by.map((q) => ({ ...q, t: e.t, v: e.v })); }); };
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, up = swell(g, 'raise'), { now } = perf, lift = 0.4 + 0.42 * up + 0.05 * swell(g, 'nod') + 0.05 * (hash(seed) - 0.5); stance(body, perf, seed, { lean: 0.02, foot: 'R', twist: -0.05 }); score.read(perf); const h = fretting(score, now), P = plucks();
      held.place(body.at(-0.13, 0.08 + 0.02 * up, 0.112 * w - back + 0.006), [Math.cos(lift), Math.sin(lift), 0.17 + 0.1 * up], [-0.14, 0.12, 1], body.q); fret(L, held, geo, h, HOLD, [0.6, -0.8, 0]);
      fingerpick(R, held, geo, P, now, { y: 0.055, home: [2, 4, 4, 4, 1], over: [-0.06, -0.034, 0.046], fan: [0.01, -0.004, -0.018, -0.03, 0.034] }); const rest = (x, y) => held.p([x, y, -0.013]); R.tip(2, rest(0.036, 0.02)).tip(3, rest(0.034, 0.0));
      strap.draw(body, held, { horn, tail }); glance(body, perf, seed, held.p(geo.at(2, h.p + 1, 0))); sign(body, perf, R, P.some((p) => p.t > now - 0.5 && p.t < now + 0.4) ? 0 : 1);
    },
  };
}
