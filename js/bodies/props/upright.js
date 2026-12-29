// The double bass: the user's own model on its end pin, turned toward the player, its back against the left hip. Plucked;
// long notes are bowed, and the bow stays in the hand as long as more of them may come.
import * as THREE from 'three';
import { V } from '../body.js';
import { lerp, smooth } from '../motion.js';
import { Bowing, FROM, Grip, Held, Score, bowHand, bowPose, bowedNeck, cached, fret, fretting, glance, lighten, near, pluck, settle, setBow, sign, stance, swell, turn, wires } from './strings.js';

const LEAN = 0.345, TURN = -0.62, models = async () => {
  const [{ bass, FINISH }, { BassNeck, L }, { makeBow }] = await Promise.all([import(FROM.bass + 'bass3d.js'), import(FROM.bass + 'strings.js'), import(FROM.bass + 'bow3d.js')]), neck = new BassNeck();
  const instrument = await cached('upright', () => { const c = bass(neck, FINISH.brown), { tail, pegs, pin, down } = c.userData, g = lighten(c, 16000); g.add(wires(neck.tuning.map((_, s) => [[tail[s], neck.string(s, 0), neck.string(s, L), pegs[s]], [0.0015, 0.0012, 0.001, 0.0008][s], '#b9bbc0']))); g.userData = { pin, down }; return g; });
  return { instrument, neck, bow: await cached('bass bow', () => lighten(makeBow('french'), 1300)), hair: 0.48 };
};
const HOLD = [
  [6, { at: [0.027, 0.007, 0.038], along: [-0.62, -0.43, 0.66], back: [0.45, 0.05, 0.89], thumb: [0.01, 0.013, -0.043] }],
  [9.5, { at: [0.038, 0.025, 0.044], along: [-0.78, -0.47, 0.41], back: [0.27, 0.03, 0.96], thumb: [0.042, 0.073, -0.032] }],
  [14, { at: [0.021, 0.021, 0.049], along: [-0.69, -0.71, 0.14], back: [0.09, 0.2, 0.98], thumb: [0.01, 0.043, 0.01] }],
];
const AT = 0.262;                                                             // the end of the board, where it is plucked
export async function make({ body, group, tone = {}, seed }) {
  const { instrument, neck, bow, hair } = await models(), k = body.k, held = new Held(group, instrument), L = new Grip(body, 'L'), R = new Grip(body, 'R'), geo = bowedNeck(4, (s, y) => neck.string(s, y), (s, f) => neck.press(s, f), (f) => neck.y(f), 0.007), score = new Score({ open: neck.tuning, top: 24, fing: [1, 2, 4], home: 2, loose: 0.1, stay: 0.35 }), strokes = new Bowing(hair, 0.85 - 2.4 * Math.max(0, 1 - body.k));
  group.add(bow); const { pin, down } = instrument.userData, axis = V(...down).negate(), rod = wires([[[[0, 0, 0], [0, 1, 0]], 0.005, '#b4b8bf']]); group.add(rod); const turnY = new THREE.Quaternion(), q = new THREE.Quaternion();
  const arco = (e, k, E) => (e.arco ??= tone.arco || e.d > 0.8 || (!!E[k - 1]?.arco && e.d > 0.3 && e.art !== 'mute'));
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, { now } = perf, E = score.read(perf).known, h = fretting(score, now, { rest: [0, 1, 1.6, 2], hover: 0.013 }); E.forEach(arco); const deep = smooth((h.p - 5) / 9), i = E.findLastIndex((e) => e.t <= now), a = E[i], b = E[i + 1], room = b ? Math.min(0.4, (b.t - (a?.t ?? now - 1)) * 0.6) : 1, bowed = lerp(+!!(a || b)?.arco, +!!(b || a)?.arco, b && a ? smooth((now - b.t + room + 0.02) / room) : 1);
      const st = stance(body, perf, seed, { hips: [-0.02, -0.035 - 0.03 * bowed, 0.03 * bowed], lean: 0.13 + 0.17 * deep + (0.17 + 1.6 * Math.max(0, 1 - k)) * bowed, twist: 0.36 + 0.12 * bowed, turn: 0.3, move: 0.45, foot: 'R' }); body.step('L', [0.17, 0, 0.1], { out: [0.5, 0, 1] });
      // the pin stays on the floor; the rest goes a little with the player
      const yaw = TURN + 0.3 * (st.twist - 0.36 - 0.12 * bowed), tip = V(st.sway * 0.5 + 0.02 * swell(g, 'raise'), 0, 0), rise = 0.945 * body.o.tall - 0.99 - 0.547 + 0.05; turnY.setFromEuler(new THREE.Euler(-LEAN, yaw, 0, 'YXZ')); q.copy(turnY); const y = V(0, 1, 0).applyQuaternion(q).add(tip), z = V(0, 0, 1).applyQuaternion(q);
      held.place([0, 0, 0], y, z); const p0 = held.p(pin), ax = held.d(axis), long = rise / ax.y, foot = V(0.115, 0, 0.39 * k); held.place(foot.clone().addScaledVector(ax, long).sub(p0), y, z); rod.position.copy(foot); rod.quaternion.setFromUnitVectors(V(0, 1, 0), ax); rod.scale.y = long;
      fret(L, held, geo, h, HOLD, [1, 0.25 - 0.3 * deep, -0.3], { shake: 0.006 });
      const s = strokes.read({ known: E.filter((e) => e.arco), E: score.E.filter((e) => !e.done || e.arco) }, perf).at(now), B = bowPose(geo, s, { y: lerp(0.128, 0.09, s.v), dir: 1, hair, cant: 0.2 }); bow.visible = bowed > 0 || E.some((e) => e.arco);
      const grab = () => { const h = body.h.R; return [h.at.clone(), h.palm.clone().normalize(), h.along.clone().normalize(), R.F.map((f) => [f.p.rotation.x, f.p.rotation.y, f.q.rotation.x])]; }; let one = null;
      if (bowed > 0) { bowHand(R, held, B, [-1, -0.1, -0.2], { high: 0.0255, speed: s.speed, tip: s.u }); one = grab(); } if (bowed < 1) { fingers(E, now); if (one) { const two = grab(), m = (x, y) => y.clone().lerp(x, bowed); R.set(m(one[0], two[0]).addScaledVector(held.d([0, 0, 1]), 0.05 * Math.sin(Math.PI * bowed)), m(one[1], two[1]), m(one[2], two[2]), [-1, 0, -0.2]); R.F.forEach((f, i) => { f.p.rotation.set(lerp(two[3][i][0], one[3][i][0], bowed), lerp(two[3][i][1], one[3][i][1], bowed), 0); f.q.rotation.x = lerp(two[3][i][2], one[3][i][2], bowed); }); } }
      if (bow.visible) {                                                      // on the string, or hanging from the hand along the leg
        const W = { o: held.p(B.o), a: held.d(B.a), n: held.d(B.n), w: held.d(B.w) }; setBow(bow, W); if (bowed < 1) { const o = V(-0.02, -0.03, 0.03).applyMatrix4(R.M), a = V(-0.35, -0.55, 0.75).transformDirection(R.M), n = V(0, 1, 0.6).transformDirection(R.M); n.addScaledVector(a, -n.dot(a)).normalize(); const P = bow.position.clone(), Q = bow.quaternion.clone(); setBow(bow, { o, a, n, w: a.clone().cross(n) }); bow.position.lerp(P, bowed); bow.quaternion.slerp(Q, bowed); }
      }
      glance(body, perf, seed, held.p(geo.at(1.5, h.p + 1, 0)), 0.35); sign(body, perf, R, a && now < a.t + 0.5 || b && b.t < now + 0.45 ? 0 : 1);
    },
  };
  /** The index finger lies along the string and pulls it sideways, in turn with the middle finger when it gets fast; the thumb leans on the board. */
  function fingers(E, now) {
    E.forEach((e, k) => { const p = E[k - 1]; e.f ??= p && e.t - p.t < 0.3 && p.f === 0 ? 1 : 0; }); const P = E.filter((e) => !e.arco).map((e) => ({ t: e.t, f: e.f, s: e.notes[0].s, v: e.v })), last = P.filter((p) => p.t <= now).at(-1), next = P.find((p) => p.t > now), s = lerp(last?.s ?? 1.5, next?.s ?? last?.s ?? 1.5, next ? smooth((now - next.t + 0.16) / 0.14) : 0), c = geo.line(lerp(1.5, s, 0.8), AT), al = V(0.5, -0.84, -0.05).normalize();
    settle(R, held.p(V(c[0] - 0.046, AT + 0.066, c[2] + 0.044).addScaledVector(al, -0.043)), held.d([-0.35, -0.18, -0.92]), held.d(al), [-1, 0.15, -0.2], [0, 1].map((f) => {
      const { a, b, ago, till, gap } = turn(P, f, now), at = b && till < 0.16 ? b.s : a && ago < 0.3 ? a.s : s, w = a || b ? pluck(ago, till, Math.min(gap, 0.6), { reach: 0.008, through: 0.02, up: 0.009 }) : { pull: -0.008, up: 0.009 }, p = geo.line(at, AT - 0.004 - 0.012 * f); return { i: f, p: held.p([p[0] + 0.002 - w.pull, p[1], p[2] + w.up - 0.001]), pad: 0.007, w: near(ago, till) };
    }), 0.3);
    R.curl(2, 0.45).curl(3, 0.5); R.tip(4, held.p([-neck.boardHalf(AT + 0.05) - 0.004, AT + 0.055, -0.008]));
  }
}
