// Mutes in the bell of a trumpet, as turned shapes that fit its bore. A mute's cork stands on the bell where both are as wide.
import * as THREE from 'three';
import { bell } from './brass/tube.js';
import { lathe, mesh, turned } from './brass/metal.js';

/** Profiles: [distance outward from the narrow end, radius]; cork: from, to along the profile. */
const SHAPES = {
  straight: { body: [[0, 9], [6, 9.6], [60, 17.5], [98, 25.5], [122, 32], [131, 35.5], [133, 36.5], [134.2, 36], [134.6, 33], [133.6, 26], [133, 0]], cork: [28, 60], strips: 3, metal: true },
  cup: { body: [[0, 9], [60, 17], [92, 23], [100, 26], [103, 36], [100, 46], [97, 51], [97.5, 53], [100, 53.6], [110, 48], [118, 38], [122, 26], [123, 12], [123, 0]], cork: [28, 60], strips: 3, fibre: true },
  harmon: { body: [[0, 10.5], [10, 12.2], [34, 15.5], [40, 18], [48, 26], [58, 32.5], [68, 35.5], [76, 35.3], [84, 32], [89, 27.5], [91, 24], [90, 17], [82, 13], [80, 12], [66, 11.5], [66, 0]], cork: [2, 32], strips: 0, metal: true },
};
export function mute3d(k, L, name) {
  const M = SHAPES[name], f = bell(...L.form), at = (s) => { let r = 0; for (let i = 1; i < M.body.length; i++) if (s <= M.body[i][0] || i === M.body.length - 1) { const [a, x] = M.body[i - 1], [b, y] = M.body[i]; r = x + (y - x) * Math.min(1, (s - a) / (b - a || 1)); break; } return r; };
  // slide it in until the cork (2.2 mm thick) meets the bell at the cork's wide end
  let deep = 200; while (deep > 0 && f(deep - M.cork[1]) < at(M.cork[1]) + 2.2) deep -= 0.5;
  // the cup itself stays clear of the flare: its neck is as long as that takes
  let neck = 0; if (name === 'cup') while (neck < 60 && M.body.some(([s, r]) => s > 95 && deep - s - neck > 0 && f(deep - s - neck) < r + 5)) neck += 0.5;
  const body = M.body.map(([s, r]) => [s > 95 ? s + neck : s, r]), x0 = L.rim - deep, g = new THREE.Group(); k.g.add(g);
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xd4d7dc, metalness: 1, roughness: 0.22, side: THREE.DoubleSide }), red = new THREE.MeshPhysicalMaterial({ color: 0x9d2f2b, metalness: 0.7, roughness: 0.3, clearcoat: 0.6 }), fibre = new THREE.MeshStandardMaterial({ color: 0x24221f, roughness: 0.75, side: THREE.DoubleSide });
  mesh(turned(body, [x0, 0, -17], [1, 0, 0], { n: 64 }), M.fibre ? fibre : alu, g).material.side = THREE.DoubleSide;
  if (name === 'straight') mesh(turned([[134.4, 27], [134.9, 26], [134.6, 0]], [x0, 0, -17], [1, 0, 0], { n: 48 }), red, g);
  if (name === 'cup') mesh(turned([[97.2, 50.2], [94.8, 51.5], [94.6, 53.2], [97.4, 54.4], [100, 54]], [x0 + neck, 0, -17], [1, 0, 0], { n: 64 }), new THREE.MeshStandardMaterial({ color: 0x8c6a48, roughness: 0.95 }), g);
  if (name === 'harmon') mesh(new THREE.TorusGeometry(25.6, 0.9, 10, 60).rotateY(Math.PI / 2), alu, g).position.set(x0 + 90.4, 0, -17);
  const [a, b] = M.cork;
  if (!M.strips) mesh(lathe([[a, at(a)], [a, f(deep - a) - 0.15], [b, f(deep - b) - 0.15], [b, at(b)]], [x0, 0, -17], [1, 0, 0], { n: 48 }), k.m.cork, g);
  for (let i = 0; i < M.strips; i++) {
    const w = 0.34, th = i / M.strips * Math.PI * 2 + 0.5, P = [], I = [], n = 6;
    for (const s of [a, b]) for (let j = 0; j <= n; j++) { const q = th + (j / n - 0.5) * 2 * w, r = Math.min(at(s) + 2.2, f(deep - s) - 0.1); P.push(x0 + s, r * Math.cos(q), -17 + r * Math.sin(q)); }
    for (let j = 0; j < n; j++) I.push(j, j + 1, j + n + 1, j + 1, j + n + 2, j + n + 1);
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setIndex(I); o.computeVertexNormals(); mesh(o, k.m.cork, g).material.side = THREE.DoubleSide;
  }
  return g;
}
