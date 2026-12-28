// The tuba, seated: the bow rests on the front of the chair between the thighs, the bell stands up past the left side of the head.
import { Lump, V } from '../body.js';
import { lily, mm, turn, winds } from './sax.js';
import { AHEAD, brass, clayHorn, grip, tipsOf, valves } from './trumpet.js';

const SIZE = 0.9; // a three-quarter tuba: this body is a little short in the back for a full one
function chair(seat) {
  const L = new Lump(), wood = '#4a2f1f', cloth = '#26262c', leg = (x, z, h, y = 0) => L.pill(wood, 0.014, h, [x, y + h / 2 + 0.014, z]); L.box(cloth, 0.44, 0.045, 0.42, [0, seat - 0.022, 0.0]); L.box(wood, 0.45, 0.02, 0.43, [0, seat - 0.052, 0.0]);
  for (const s of [-1, 1]) { leg(s * 0.2, 0.18, seat - 0.08); leg(s * 0.2, -0.2, 0.86); } L.box(cloth, 0.38, 0.2, 0.03, [0, 0.76, -0.2], [-0.05, 0, 0]); return L.mesh(0.8);
}
export async function make({ body, group, info, tone, seed }) {
  let I;
  try {
    const T = await lily('lilyTuba/web/js/tuba.js'), { tuba3d } = await lily('lilyTuba/web/js/tuba3d.js'), L = T.layout('bbb'), V4 = valves(T.hornOf('bbb'), 4), still = [0, 0, 0, 0], B = await brass({ key: 'tuba', finish: tone?.finish, goal: 19000, size: SIZE, build: (g, m) => tuba3d(g, m, L), poses: [{ depth: still, pull: 0 }, { depth: [1, 1, 1, 1], pull: 9 }] }), left = tipsOf(T.slideHand(L, 0), SIZE);
    I = { root: B.root, way: V4.way, lips: mm(L.mouth).add(V(0.001, 0, 0)).multiplyScalar(SIZE), turn: AHEAD.clone().multiply(turn(0, 0, -0.05)).multiply(turn(T.LEAN)), move(s) { s.depth = V4.now(s); B.update({ depth: s.depth, pull: 0 }); }, hands: { L: { ...grip(T.slideHand(L, 0), SIZE), out: [1, -0.5, 0.1], tips: () => left }, R: { ...grip(T.leverHand(L, still), SIZE), out: [-1, -0.45, 0.1], tips: (s) => tipsOf(T.leverHand(L, s.depth || still), SIZE) } } };
  } catch (e) { console.warn('tuba: clay instead', e); I = { ...clayHorn({ long: 0.95, bell: 0.2, r: 0.07, up: true, hands: [[0.2, -0.15, -0.2], [0.2, -0.15, 0.05]] }), turn: AHEAD.clone() }; }
  group.add(chair(info.sit)); const k = body.k;
  return winds({ body, info, seed, ...I, face: 0.25, swing: 0.08, look: [0, 0.0], stance: () => ({ lean: 0.04, foot: null }), legs: () => { for (const [h, s] of [['L', 1], ['R', -1]]) body.step(h, V(s * 0.27 * k, 0, 0.4 * k), { out: V(s * 0.45, 0, 1), toe: body.f[h].toe }); }, away: { at: [-0.02, 0.6, 0.19], turn: turn(0.03).multiply(I.turn) } });
}
