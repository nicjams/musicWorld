// The oboe as a solid thing: blackwood joints with their swellings, the double reed on its cork, plates, keys and
// levers. Everything stands where oboe.js says; what moves is made as part of its key.
import * as THREE from 'three';
import { vec } from '../../../lilyShell/js/handsolve.js';
import { Maker, bar, blackwood, cylinder, lerp, matte, metal, put, rounded, turned } from '../../../lilyFlute/web/js/wind/build3d.js';
import { doubleReed } from '../../../lilyFlute/web/js/wind/reeds.js';
import { hang, longRod, spatula, woodwork } from '../../../lilyFlute/web/js/wind/wood.js';
const { add, mul } = vec;

export const FINISHES = { silver: { label: 'Black, silver keys', wood: 0x15110f, key: 'silver' }, gold: { label: 'Black, gold keys', wood: 0x15110f, key: 'gold' }, rosewood: { label: 'Rosewood', wood: 0x5a2a18, key: 'silver' } };

export function oboe3d(sys, S) {
  const F = FINISHES[S.finish] || FINISHES.silver, { HOLE, JOINTS: J, body, keys, touches } = sys, y0 = body.y0;
  const mats = { key: metal(F.key), trim: metal(F.key), steel: metal('steel'), body: blackwood(F.wood), hollow: matte(0x0b0908, 0.9), dark: matte(0x030303, 1), pad: matte(0xe6dcc6, 0.8), cork: matte(0xb98a5a, 0.95), brass: metal('gold'), reed: matte(0xd9b878, 0.62), thread: matte(0x7a1f2b, 0.7) };
  mats.hollow.side = THREE.DoubleSide;
  const m = new Maker(sys, mats), W = woodwork(m, sys), at = (s, phi, h = 0) => body.at(s, phi, h).p;

  // ---- wood: top, middle and bell joints, rings where they meet
  W.piece(0.3, J.lower - 0.3, { n: 90 }); W.piece(J.lower + 0.3, J.bell - 0.3, { n: 60 });
  m.add(turned([...Array.from({ length: 60 }, (_, i) => { const s = J.end - 0.5 - (J.end - J.bell - 0.9) * i / 59; return [body.R(s), y0 - s]; })], 80), 'body');
  W.mouth(J.end - 0.5, body.R(J.end), 60);
  for (const [s, w] of [[1.8, 3.2], [J.lower - 2, 3], [J.lower + 2, 3], [J.bell - 2, 3], [J.bell + 2.2, 3.4]]) W.ring(s, w, 0.7);
  doubleReed(m, { from: [0, y0, 0], dir: [0, 1, 0], wide: [1, 0, 0] });

  // ---- the plates of the fingers, each with its small hole; the first one has the half-hole plate below it
  for (const id of ['L1', 'L2', 'L3', 'R1', 'R2', 'R3']) m.cupOf(id, { r: keys[id].pad.d / 2 + 2.4, style: 'ring', hole: 1.3, touch: id, armW: 1.6 });
  { const t = touches.HH, q = body.at(t.s, 0, sys.PH); m.add(put(turned(rounded([[0, -1.7], [5.2, -1.7], [5.4, -0.2], [4.6, 0.1], [0, -0.2]], 0.35), 32), q.p, q.n), 'key', { key: 'L1', touch: 'HH' }); m.add(bar([[...at(HOLE.L1 + 4, 0, sys.PH - 1.1), 3.4, 0.7], [...at(t.s - 3, 0, sys.PH - 1.1), 3.4, 0.7]], q.n), 'key', { key: 'L1' }); }
  // ---- cups
  for (const id of ['o1', 'o2', 'cv', 'bbv', 'gs', 'f', 'eb', 'd', 'cs', 'c', 'b']) m.cupOf(id, { r: keys[id].pad.d / 2 + 1.7, style: 'flat', armW: 1.4 });
  // ---- rods in their posts
  for (const id of ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'cv', 'bbv', 'gs', 'gst', 'f', 'lf', 'eb', 'leb', 'd', 'cs', 'c', 'b']) hang(m, sys, id, { r: 1.45, ball: 1.8 });
  for (const id of ['o1', 'o1t', 'o2']) { hang(m, sys, id, { r: 1.5, posts: false }); for (const p of [keys[id].a, keys[id].b]) { const s = y0 - p[1], phi = Math.atan2(p[0], p[2]) * 57.3; m.add(cylinder(body.at(s, phi, -1).p, p, 1.3), 'key').add(put(turned(rounded([[0, -1.4], [1.9, -1.4], [1.9, 1.4], [0, 1.4]], 0.5), 16), p, keys[id].u), 'key'); } }
  for (const [id, list] of [['cv', [205, 250]], ['bbv', [250]], ['lf', [290]], ['leb', [300, 350]], ['c', [300, 360, 420]], ['b', [310, 380, 450]], ['cs', [408]]]) longRod(m, sys, id, list, 1.7);
  // arms from the rods of the little vents down to the first plate of the right hand, which opens them
  for (const [id, s] of [['cv', 290], ['bbv', 296]]) { const phi = keys[id].rod.phi, a = at(s, phi, keys[id].rod.h), b = at(s, -26, 3.4); m.add(bar([[...a, 1.4, 0.9], [...add(lerp(a, b, 0.5), mul(body.at(s, -50).n, 1.4)), 1.4, 0.9], [...b, 1.6, 0.8]], body.at(s, -48).n), 'key', { key: id }); }
  // and from the long levers of the left little finger round the front to the keys they open
  for (const [id, s, to] of [['lf', 343, -40], ['leb', 390, -26]]) { const phi = keys[id].rod.phi, h = keys[id].rod.h, mid = [0.33, 0.66].map((u) => phi + (to - phi) * u), rows = [phi, ...mid, to]; m.add(bar(rows.map((q, i) => [...at(s, q, i ? 8.2 : h), i ? 1.5 : 1.7, 1]), rows.map((q) => body.at(s, q).n)), 'key', { key: id }); }

  // ---- touches
  const V = (id, o) => spatula(m, sys, id, { wide: 1.6, ...o });
  V('O1', { a: 7.5, b: 5.4, fat: 0.7 }); V('O2', { a: 11, b: 4.2, fat: 0.8 });
  V('GS', { a: 4.6, b: 5.6 }); V('LF', { a: 6, b: 3.8 }); V('LB', { a: 5.4, b: 4.2 }); V('LBb', { a: 5.4, b: 4 }); V('LEb', { a: 4, b: 5.2 });
  V('RF', { a: 6, b: 3.8, turn: 14 }); V('Eb', { a: 5.6, b: 4.6 }); V('Cs', { a: 5.4, b: 4 }); V('C', { a: 4.4, b: 7.4 });
  // the thumb rest
  const q = body.at(318, 180, 0.7); m.add(bar([[...at(330, 180, 0.7), 4, 1.1], [...at(309, 180, 0.7), 3.6, 1.1]], q.n), 'trim').add(bar([[...at(318, 180, 1), 4.6, 1.2], [...at(316.5, 181, 5.5), 5, 1.2], [...at(316.5, 182, 13), 5.8, 1.2], [...at(318.5, 183, 18), 5, 1.1]], [0, 1, 0]), 'trim');
  const out = m.weld(); out.breath = [[0, y0 + 66, 0], 80]; out.glow = []; return out;
}
