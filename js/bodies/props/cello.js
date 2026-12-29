// The cello: the user's own model, on its end pin between the knees, the neck at the player's left ear.
import { V } from '../body.js';
import { lerp } from '../motion.js';
import { Bowing, FROM, Grip, Held, Score, bowHand, bowPose, bowedNeck, cached, fret, fretting, glance, lighten, setBow, sign, stance, stool, swell, wires } from './strings.js';

const HAIR = 0.6, models = async () => {
  const [{ classic, VARNISH }, { Neck, L }, { makeBow, HAIR_LENGTH }] = await Promise.all([import(FROM.cello + 'classic.js'), import(FROM.cello + 'strings.js'), import(FROM.cello + 'bow3d.js')]), neck = new Neck();
  const cello = await cached('cello', () => { const c = classic(neck, VARNISH.amber), { tail, pegs, pin } = c.userData, g = lighten(c, 15000); g.add(wires(neck.tuning.map((_, s) => [[tail[s], neck.string(s, 0), neck.string(s, L), pegs[s]], [0.0011, 0.0009, 0.0007, 0.0005][s], s < 2 ? '#a9abb0' : '#d6d8dc']))); g.userData = { pin }; return g; });
  return { cello, neck, L, bow: await cached('cello bow', () => lighten(makeBow(), 1300)), hair: Math.min(HAIR, HAIR_LENGTH - 0.03) };
};
const HOLD = [
  [6, { at: [0.04, 0.008, 0.034], along: [-0.46, -0.36, 0.81], back: [0.42, -0.33, 0.85], thumb: [0.008, 0.013, -0.04] }],
  [10, { at: [0.029, 0.016, 0.051], along: [-0.85, -0.3, 0.43], back: [0.23, 0.13, 0.97], thumb: [0.03, 0.053, -0.022] }],
  [14, { at: [0.025, 0.016, 0.049], along: [-0.76, -0.56, 0.32], back: [0.14, 0.2, 0.97], thumb: [0.008, 0.033, 0.01] }],
];
export async function make({ body, group, info, seed }) {
  const { cello, neck, bow, hair } = await models(), k = body.k, held = new Held(group, cello), L = new Grip(body, 'L'), R = new Grip(body, 'R'), geo = bowedNeck(4, (s, y) => neck.string(s, y), (s, f) => neck.press(s, f), (f) => neck.y(f));
  const score = new Score({ open: neck.tuning, top: 24, bowed: true, home: 3, loose: 0.35, stay: 0.4 }), strokes = new Bowing(hair); cello.add(bow); stool(group, info.sit); const pin = V(...cello.userData.pin), rod = wires([[[[0, 0, 0], [0, 1, 0]], 0.0045, '#b4b8bf']]); group.add(rod);
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, { now } = perf, st = stance(body, perf, seed, { sit: info.sit, lean: 0.15, twist: 0.1, move: 0.4, turn: 0.4 }); score.read(perf); const b = strokes.read(score, perf).at(now), h = fretting(score, now, { hover: 0.0105 });
      for (const [f, s] of [['L', 1], ['R', -1]]) body.step(f, [s * 0.27 * k, 0, 0.33 * k], { out: [s * 0.75, 0, 1] });
      // it stands on the floor and leans on the chest: the top goes along with the player, the pin stays
      const up = swell(g, 'raise'), dir = V(0.175 - 0.5 * st.side, 0.885, -0.455 + 0.25 * (st.lean - 0.15) - 0.05 * up).normalize(), face = V(-0.3 + 0.25 * st.twist, 0.4, 0.9), foot = V(-0.055, 0, 0.625 * k); held.place([0, 0, 0], dir, face); const low = held.p(pin), rise = 0.29 + (k - 1) * 0.6, long = rise / dir.y;
      held.place(foot.addScaledVector(dir, long).sub(low), dir, face); rod.position.copy(held.p(pin)).addScaledVector(dir, -long); rod.quaternion.setFromUnitVectors(V(0, 1, 0), dir); rod.scale.y = long;
      fret(L, held, geo, h, HOLD, [1, 0.1, -0.35], { shake: 0.0035 }); const B = bowPose(geo, b, { y: lerp(0.074, 0.044, b.v), dir: 1, hair }); setBow(bow, B); bowHand(R, held, B, [-0.9, 0.05, -0.1], { speed: b.speed, tip: b.u });
      glance(body, perf, seed, held.p(geo.at(1.5, h.p + 1, 0)), 0.35); sign(body, perf, L, h.note || score.known.some((e) => e.t > now && e.t < now + 0.5) ? 0 : 1);
    },
  };
}
