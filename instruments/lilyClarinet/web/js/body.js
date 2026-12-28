// The clarinet as a solid thing: blackwood joints and rings, mouthpiece and reed, open holes with their ring keys, and
// the keywork. Everything stands where clarinet.js says; what moves is made as part of its key.
import * as THREE from 'three';
import { Maker, bar, blackwood, cylinder, matte, metal, put, rounded, turned } from '../../../lilyFlute/web/js/wind/build3d.js';
import { mouthpiece } from '../../../lilyFlute/web/js/wind/reeds.js';
import { fingerHole, hang, longRod, ringKey, spatula, woodwork } from '../../../lilyFlute/web/js/wind/wood.js';

export const FINISHES = { silver: { label: 'Black, silver keys', wood: 0x15110f, key: 'silver' }, gold: { label: 'Black, gold keys', wood: 0x15110f, key: 'gold' }, rosewood: { label: 'Rosewood', wood: 0x5a2a18, key: 'silver' } };

export function clarinet3d(sys, S) {
  const F = FINISHES[S.finish] || FINISHES.silver, { P, HOLE, JOINTS: J, body, keys } = sys, y0 = body.y0;
  const mats = { key: metal(F.key), trim: metal(F.key), steel: metal('steel'), body: blackwood(F.wood), hollow: matte(0x0b0908, 0.9), dark: matte(0x030303, 1), pad: matte(0xe6dcc6, 0.8), cork: matte(0xb98a5a, 0.95), brass: metal(F.key), reed: matte(0xd9b878, 0.62), ebonite: new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.15 }) };
  mats.hollow.side = THREE.DoubleSide;
  const m = new Maker(sys, mats), W = woodwork(m, sys), at = (s, phi, h = 0) => body.at(P(s), phi, h).p;

  // ---- wood and rings
  W.piece(P(J.barrel) + 0.4, P(J.upper) - 0.4); W.piece(P(J.upper) + 0.4, P(J.lower) - 0.4); W.piece(P(J.lower) + 0.4, P(J.bell) - 0.4);
  // the bell is open: turned as a wall
  m.add(turned([...Array.from({ length: 44 }, (_, i) => { const s = P(J.end) - 1 - (P(J.end) - P(J.bell) - 1.4) * i / 43; return [body.R(s), y0 - s]; })], 88), 'body');
  W.mouth(P(J.end) - 1, body.R(P(J.end)) - 1, 92); W.ring(P(J.end) - 1.6, 3.6, 0.9);
  for (const [s, wide] of [[J.barrel + 2.6, 5], [J.upper - 2.6, 5], [J.upper + 2.2, 4], [J.lower - 2.4, 4], [J.lower + 2.8, 5], [J.bell - 2.4, 4], [J.bell + 3.4, 6]]) W.ring(P(s), wide, 0.9);
  mouthpiece(m, { from: [0, y0 - P(J.barrel) + 1, 0], dir: [0, 1, 0], up: [0, 0, 1], wide: [-1, 0, 0], long: P(J.barrel) - 1, r: 13.2, tip: 6.6 });

  // ---- open holes and rings
  for (const id of ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'th']) fingerHole(m, sys, P(HOLE[id]), id === 'th' ? 180 : 0, keys[id].pad.d);
  for (const [key, id, r] of [['ra', 'L1', 6.6], ['rb', 'L2', 7.2], ['p0', 'R1', 7.2], ['p0', 'R2', 7.4], ['p0', 'R3', 7.9]]) ringKey(m, sys, key, P(HOLE[id]), 0, r, sys.FH - 0.8, id);
  ringKey(m, sys, 'ring', P(HOLE.th), 180, 7, sys.FH - 0.8, 'T');

  // ---- cups
  const cup = (id, more = {}) => m.cupOf(id, { r: keys[id].pad.d / 2 + 1.9, style: 'flat', armW: 1.5, ...more });
  for (const id of ['reg', 's1', 's2', 'a', 'gs', 's3', 'ra', 'rb', 'ebl', 's4', 'cs', 'p0', 'bs', 'gsr', 'fs', 'f', 'e']) cup(id, id === 'reg' ? { r: 4.6 } : {});
  // ---- rods in their posts
  for (const id of ['ring', 's1', 's2', 's3', 's4', 'ra', 'rb', 'ebl', 'cs', 'p0', 'bs', 'gsr', 'fs', 'f', 'e', 'lfs', 'le', 'lf']) hang(m, sys, id, { r: /^s\d|^l/.test(id) ? 1.4 : 1.6 });
  for (const id of ['reg', 'a', 'gs']) { hang(m, sys, id, { r: 1.7, posts: false }); for (const p of [keys[id].a, keys[id].b]) { const s = y0 - p[1], phi = Math.atan2(p[0], p[2]) * 57.3; m.add(cylinder(body.at(s, phi, -1).p, p, 1.5), 'key').add(put(turned(rounded([[0, -1.6], [2.2, -1.6], [2.2, 1.6], [0, 1.6]], 0.6), 16), p, keys[id].u), 'key'); } }
  for (const [id, list] of [['s1', [235, 290]], ['s2', [245, 300]], ['s3', [300]], ['p0', [390, 421]], ['lfs', [400, 445]], ['le', [410, 455, 500]], ['lf', [405, 450]], ['e', [510]], ['f', [500]]]) longRod(m, sys, id, list.map(P));

  // ---- touches
  const V = (id, o) => spatula(m, sys, id, o);
  V('R', { a: 9.5, b: 3.7, fat: 0.8 }); V('A', { a: 9, b: 3.7, fat: 0.8 }); V('GS', { a: 8.5, b: 3.7, fat: 0.8, turn: 12 });
  for (const id of ['S1', 'S2', 'S3', 'S4']) V(id, { a: 4.3, b: 4.4, fat: 0.55, thick: 2 });
  V('EbL', { a: 2.4, b: 6.5, fat: 0.7, thick: 1.4 }); V('BR', { a: 2.4, b: 7, fat: 0.7, thick: 1.4 });
  V('Cs', { a: 4.4, b: 7.4 }); V('LFs', { a: 6.6, b: 4.6 }); V('LE', { a: 8, b: 4.6 }); V('LF', { a: 5.4, b: 7 });
  V('RGs', { a: 6.4, b: 6.2 }); V('RFs', { a: 6.4, b: 6.2 }); V('RF', { a: 6.4, b: 6.6 }); V('RE', { a: 6.4, b: 6.6 });
  // where the left hand's levers reach the pads: an arm from each long rod across the back to the cup
  for (const [id, s] of [['lfs', 484], ['lf', 511], ['le', 539]]) { const k = keys[id], phi = k.rod.phi; m.add(bar([[...at(s, phi, k.rod.h), 1.7, 1.1], [...at(s + 1, phi + 60, 6), 1.6, 1], [...at(s + 2, 230, 6), 1.6, 1], [...at(s + 2, 280, 5.4), 1.6, 1], [...at(s + 2, 302, 5.4), 1.8, 0.9]], [phi, phi + 60, 230, 280, 302].map((q) => body.at(P(s), q).n)), 'key', { key: id }); }
  // the thumb rest
  const q = body.at(P(384), 180, 0.8); m.add(bar([[...at(396, 180, 0.8), 4.5, 1.2], [...at(376, 180, 0.8), 4, 1.2]], q.n), 'trim').add(bar([[...at(384, 180, 1), 5, 1.3], [...at(382.5, 181, 6), 5.5, 1.3], [...at(382.5, 182, 14), 6.4, 1.3], [...at(384.5, 183, 20), 5.6, 1.2]], [0, 1, 0]), 'trim');
  const out = m.weld(); out.breath = [[0, y0 + 2, 10], 90]; out.glow = []; return out;
}
