// A block of piston valves: casings with caps, the tubes between them, and pistons whose stems and pearl buttons go down.
import * as THREE from 'three';
import { disc, lathe, mesh, turned } from './metal.js';

/**
 * at: [[x, y, z]] the middle of each valve at the height of the top cap's top; deep: from there to the bottom cap's end;
 * rise: how far the button stands above it; stroke: how far it goes down. Axis y. Returns { set(i, 0..1), tops: button groups }.
 */
export function pistons(maker, { at, deep, rise = 24, stroke = 17, r = 10.4, button = 8.6, knuckles = [] }) {
  const { g, m } = maker, up = [0, 1, 0], movers = [];
  for (const [x, y, z] of at) {
    const b = y - deep;
    // casing with its two rings (balusters) and the seam where the caps screw on
    mesh(turned([[b + 7, r], [b + 12, r], [b + 12.6, r + 0.7], [b + 14.6, r + 0.7], [b + 15.2, r], [y - deep * 0.36, r], [y - deep * 0.36 + 0.8, r + 0.7], [y - deep * 0.36 + 2.8, r + 0.7], [y - deep * 0.36 + 3.6, r], [y - 9, r]].map(([a, q]) => [a - b, q]), [x, b, z], up, { n: 44 }), m.body, g);
    // top cap: a knurled band and a neck around the stem
    mesh(lathe([[-9.2, r - 0.5], [-9.2, r + 1.1], [-8.6, r + 1.5], [-3.4, r + 1.5], [-2.8, r + 1.1], [-2.8, r - 0.2], [-1.2, r - 1.6], [-0.4, 6.4], [0, 5.6], [0, 3]], [x, y, z], up, { n: 44 }), m.trim, g);
    knurl(g, m.trim, [x, y - 6, z], r + 1.45, 4.6); knurl(g, m.trim, [x, b + 3.8, z], r + 0.95, 3.6);
    // bottom cap with its stepped end
    mesh(lathe([[0, 1.6], [0, 5.4], [0.5, 6], [1.6, 6.4], [1.6, r + 0.4], [2, r + 0.9], [6.6, r + 0.9], [7, r + 0.5], [7, r - 0.4]], [x, b, z], up, { n: 44 }), m.trim, g); disc(1.7, [x, b + 0.4, z], [0, -1, 0], m.dark, g, 0.1);
    disc(2.9, [x, y + 0.05, z], up, m.felt, g, 0.8);
    // what moves
    const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); movers.push(p);
    mesh(turned([[-stroke - 6, 1.9], [rise - 3.2, 1.9]], [0, 0, 0], up, { n: 18 }), m.chrome, p);
    mesh(turned([[rise - 5.4, 0], [rise - 5.4, 3.9], [rise - 3.6, 3.9], [rise - 3.6, 0]], [0, 0, 0], up, { n: 22 }), m.felt, p);
    mesh(turned([[rise - 3.6, 2.2], [rise - 3.2, 4.4], [rise - 2.4, button - 1.2], [rise - 1.9, button - 0.2], [rise - 1.2, button], [rise - 0.5, button - 0.15], [rise - 0.15, button - 0.7], [rise - 0.25, button - 1.35]], [0, 0, 0], up, { n: 44 }), m.trim, p);
    mesh(turned([[rise - 0.35, button - 1.3], [rise - 0.5, button * 0.5], [rise - 0.55, 0]], [0, 0, 0], up, { n: 40 }), m.pearl, p);
  }
  for (const [a, b, rad] of knuckles) maker.tube([a, b], rad, m.body);
  return { movers, set(i, d) { movers[i].position.y = at[i][1] - stroke * d; } };
}
/** Fine ridges around a cap. */
function knurl(g, mat, at, r, h) {
  const n = 64, o = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.34, h, 5), mat, n), k = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.setMatrixAt(i, k.makeTranslation(at[0] + r * Math.cos(a), at[1], at[2] + r * Math.sin(a))); }
  o.castShadow = false; g.add(o);
}
