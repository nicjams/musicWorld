// The violin and the viola: the user's own models, on the collarbone and under the chin.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, lerp } from '../motion.js';
import { Bowing, FROM, Grip, Held, Score, bowHand, bowPose, bowedNeck, cached, fret, fretting, lighten, setBow, sign, stance, swell } from './strings.js';

// their model runs from the nut toward the chin; turned so that it has the axes of all necks here, the bridge at the origin
const models = async (viola) => {
  const [{ Violin3D }, { setup }, { Bow3D }, spec] = await Promise.all([import(FROM.violin + 'violin3d.js'), import(FROM.violin + 'violin.js'), import(FROM.violin + 'bow3d.js'), viola ? import(FROM.viola + 'viola.js') : null]), N = spec ? spec.makeViola() : setup(4), name = viola ? 'viola' : 'violin';
  const fiddle = await cached(name, () => { const v = new Violin3D(N, 'cremona'); N.open.forEach((_, s) => v.setString(s, null, 0, '#fff', 0)); const inner = new THREE.Group(), g = new THREE.Group(); inner.add(v.group); inner.rotation.z = -Math.PI / 2; inner.position.y = N.bridgeX; g.add(inner); return lighten(g, 15000, { skip: (o) => !o.visible || o.material === v.mat.under }); });
  // its silver winding is finer than a stage can show: a plain sleeve instead
  const stick = () => { const b = new Bow3D(N.spec.bow).group, g = lighten(b, 1600, { skip: (o) => o.geometry.attributes.position.count > 2000 }), L = new Lump().add(new THREE.CylinderGeometry(0.0049, 0.0049, 0.062, 10), '#c9ccd2', { at: [0.061, 0.0172, 0], turn: [0, 0, Math.PI / 2 - 0.03] }); g.add(L.mesh(0.35)); return g; };
  return { fiddle, N, bow: await cached(name + ' bow', stick), hair: 0.58 };
};
const turned = ([x, y, z], N) => [y, N.bridgeX - x, z];
const HOLD = [
  [2, { at: [0.046, 0.008, 0.018], along: [-0.2, -0.37, 0.91], back: [0.93, 0.11, 0.34], thumb: [-0.016, 0.013, -0.008] }],
  [9, { at: [0.042, 0.019, 0.032], along: [-0.42, -0.31, 0.85], back: [0.62, 0.4, 0.68], thumb: [-0.012, 0.033, -0.014] }],
  [15, { at: [0.042, 0.025, 0.046], along: [-0.84, -0.17, 0.51], back: [0.18, 0.25, 0.95], thumb: [0.02, 0.06, -0.02] }],
];
export async function make({ body, group, instrument, seed }) {
  const viola = instrument === 'viola', { fiddle, N, bow, hair } = await models(viola), held = new Held(group, fiddle), L = new Grip(body, 'L'), R = new Grip(body, 'R'), size = N.L / 0.328;
  const geo = bowedNeck(4, (s, y) => turned(N.stringAt(s, N.bridgeX - y), N), (s, f) => turned(N.press(s, f), N), (f) => N.bridgeX - N.along(f), 0.005), score = new Score({ open: N.open, top: 24, fing: [1, 2, 2, 3, 3, 4], bowed: true, home: 2, loose: 0.3, stay: 0.4 }), strokes = new Bowing(hair, (viola ? 0.8 : 0.88) - 2.4 * Math.max(0, 1 - body.k)); fiddle.add(bow);
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, { now } = perf, up = swell(g, 'raise'), rests = !perf.notes.some((n) => n.t + n.d > now - 1.2 && n.t < now + 1.1) ? 1 : 0; stance(body, perf, seed, { lean: perf.lead ? 0.05 : 0.02, side: 0.02, foot: null, twist: -0.12, turn: 0.6 }); score.read(perf); const b = strokes.read(score, perf).at(now), h = fretting(score, now, { rest: [0, 2, 3.4, 5], hover: 0.0085 });
      const lift = 0.1 + 0.22 * up - 0.06 * swell(g, 'nod'), at = body.at(0.128 + 0.05 * (size - 1), 0.517, 0.196 + 0.09 * (size - 1)); held.place(at, [0.685, lift, 0.72], [-0.25, 0.92, 0.3], body.q);
      fret(L, held, geo, h, HOLD, [0.25, -1, 0.05], { shake: 0.0022, wide: 2 }); const B = bowPose(geo, b, { y: lerp(0.04, 0.022, b.v) * size, dir: -1, hair, cant: 0.25 }); setBow(bow, B); bowHand(R, held, B, [-0.75, -0.55, 0.1], { high: 0.019, speed: b.speed, tip: b.u });
      const scroll = held.p([0, 0.25, 0.04]), to = perf.gaze ? V(...(perf.gaze.isVector3 ? perf.gaze.toArray() : perf.gaze)).lerp(scroll, rests ? 0 : 0.55) : scroll; body.look(to, clamp(body.nod, -0.1, 0.12) + 0.06);   // the chin stays on it
      sign(body, perf, R, rests);
    },
  };
}
