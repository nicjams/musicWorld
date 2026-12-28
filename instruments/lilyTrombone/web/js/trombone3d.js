// The drawn trombone, in millimeters, from the layout in trombone.js: bell section, slide, and the valves with their coils.
import * as THREE from 'three';
import { disc, lathe, mesh, turned, Maker } from '../../../lilyTrumpet/web/js/brass/metal.js';
import { link, rotor } from '../../../lilyTrumpet/web/js/brass/rotor.js';
import { waterKey } from '../../../lilyTrumpet/web/js/trumpet3d.js';
import { COIL, GRIP, SPAN, TIP, WIDE, coil } from './trombone.js';

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], IN = 7.55, OUT = 8.15, NECK = 8.9;
export function trombone3d(g, metals, L) {
  const k = new Maker(g, metals), m = metals, W = -WIDE;
  // inner slide: two chromed tubes, with the grips the outer slide comes to rest in, and the brace the left hand holds
  for (const y of [0, W]) {
    k.tube([[92, y, 0], [SPAN - 8, y, 0]], IN, m.chrome);
    mesh(lathe([[0, IN], [0, 10.4], [1.2, 11], [26, 11], [27.4, 10.2], [27.4, IN]], [TIP - 28, y, 0], X), m.trim, g); k.ring([TIP - 26, y, 0], X, 10.6, 5); k.ring([TIP - 4, y, 0], X, 10.6, 4);
  }
  k.tube([[58, 0, 0], [92, 0, 0]], OUT, m.body); mesh(turned([[0, 5.6], [0, 9], [1.6, 9.8], [20, 9.4], [23, 8.6]], [52, 0, 0], X), m.trim, g);
  k.brace([L.brace, -8, 0], [L.brace, W + 8, 0], 4.2, m.trim); k.mouthpiece([0, 0, 0], X, { rim: 19.3, cup: 22, long: 86, shank: 6.6 });
  // neck: the slide receiver with its nut, then back to the bow behind the player, and the bell
  k.tube(L.neck, NECK, m.body); mesh(lathe([[0, NECK], [0, 12.6], [2, 13.2], [19, 13.2], [21, 12.4], [21, IN]], [66, W, 0], X, { n: 8 }), m.trim, g); k.ring([60, W, 0], X, 10, 9);
  k.bell(L.tail, L.form); const [, bow] = L.tail, z1 = L.tail[3][2];
  for (const [z, r] of [[0, NECK + 0.9], [z1, 10.8]]) { k.ring([L.back + 8, W, z], X, r, 16, m.slide); k.ring([L.back - 16, W, z], X, r, 7, m.slide); }
  k.brace([L.back - 24, W, -10], [L.back - 24, W, z1 + 11], 2.6); k.brace([60, W, -10], [60, W, z1 + 14], 3); if (L.kind === 'tenor') k.brace([-84, W, -9], [-84, W, z1 + 12], 2.6);
  mesh(turned([[-9, 0], [-9, 17], [-7, 19], [7, 19], [9, 17], [9, 0]], [bow[0] - 6, W, z1 / 2], X), m.trim, g);                                  // counterweight
  // outer slide
  const o = new THREE.Group(); g.add(o);
  for (const y of [0, W]) { k.tube([[TIP, y, 0], [SPAN + 1, y, 0]], OUT, m.body, { group: o }); k.ring([TIP + 3, y, 0], X, OUT, 8, m.trim, o); k.ring([GRIP, y, 0], X, OUT + 0.3, 13, m.trim, o); k.ring([SPAN - 24, y, 0], X, OUT, 12, m.slide, o); }
  k.tube(L.turn, OUT + 0.3, m.body, { group: o, step: 5 }); k.brace([GRIP, -8, 0], [GRIP, W + 8, 0], 3.3, m.trim, o);
  mesh(turned([[0, 3.2], [4, 3.2], [5, 5], [8, 5.6], [10, 4.6], [10.6, 0]], [SPAN + 58 + 7, W / 2, 0], X), m.trim, o); waterKey(k, [SPAN + 30, W - 7, 0], [0.12, -1, 0], o);
  // valves
  const moves = L.rotors.map((at, i) => {
    const up = i ? -1 : 1, V = rotor(k, { at: [at[0], at[1], at[2]], axis: [0, 0, 1], r: 18, h: 30, arm: 15, rest: [0, up, 0], turn: up }), c = coil(at, up, 154 - i * 40);
    k.tube(c, COIL, m.body); k.ring([at[0] - 26, at[1], 0], X, NECK, 10); k.ring([at[0] + 26, at[1], 0], X, NECK, 10);
    for (const z of [c[2][2], c[3][2]]) k.ring([c[2][0] + 52, c[2][1], z], X, COIL, 12, m.slide);
    for (const z of [-34, -124]) k.brace([at[0] - 76, W + up * 1, z === -34 ? -12 : z - 2], [at[0] - 76, W + up * 12, z === -34 ? -28 : z + 3], 1.5);
    // lever: a paddle by the hand, turning about a post on the neck
    const [lx, ly, lz] = L.lever, G = new THREE.Group(), rod = link(k); g.add(G);
    if (i) {                                                            // the second valve: a paddle in front of the brace, on a shaft under the neck
      const [qx, qy, qz] = L.paddle, py = W - 17, pz = 13; G.position.set(qx - 2, py, pz);
      mesh(new THREE.CapsuleGeometry(5.6, 12, 6, 18).scale(0.28, 1, 1), m.trim, G).position.set(1.6, qy - py, qz - pz);
      k.tube([[0, 0, 0], [1, qy - py - 14, 0, 8], [1.6, qy - py - 6, qz - pz]], 2, m.trim, { group: G }); k.tube([[0, 0, 0], [0, -12, 0]], 2, m.trim, { group: G }); mesh(new THREE.CylinderGeometry(3, 3, 9, 18).rotateX(Math.PI / 2), m.steel, G);
      k.tube([[qx - 24, W, 7], [qx - 24, py, pz - 2, 5], [qx - 5, py, pz]], 2.2, m.trim);
      return { set(x) { V.set(x); const a = 0.115 * x; G.rotation.z = a; rod([qx - 2 + 12 * Math.sin(a), py - 12 * Math.cos(a), pz], V.end(x)); } };
    }
    const px = lx - 34, y = ly - 4; G.position.set(px, y, lz);
    const paddle = mesh(new THREE.CapsuleGeometry(6.2, 15, 6, 18).scale(1, 1, 0.28).rotateX(Math.PI / 2).rotateY(Math.PI / 2), m.trim, G); paddle.position.set(36, 0, 0);
    k.tube([[0, 0, 0], [28, -1, 0]], 2.1, m.trim, { group: G }); k.tube([[0, 0, 0], [-13, 0, 0]], 2, m.trim, { group: G }); mesh(new THREE.CylinderGeometry(3, 3, 9, 18).rotateX(Math.PI / 2), m.steel, G);
    k.tube([[px, W, -7], [px, y, lz + 5, 6], [px, y, lz + 1]], 2.2, m.trim);
    return { set(x) { V.set(x); const a = -0.24 * x; G.rotation.z = a; rod([px - 13 * Math.cos(a), y - 13 * Math.sin(a), lz], V.end(x)); } };
  });
  moves.forEach((v) => v.set(0)); void Y; void Z; void disc;
  return { update({ x, F, G }) { o.position.x = x; moves[0]?.set(F); moves[1]?.set(G); } };
}
