// The two bass bows. Their own space: x from frog to tip, y from the hair to the stick, 0 where the hair leaves the frog.
import * as THREE from 'three';
import { wood } from '../../../lilyShell/js/stage3d.js';
import { mix, loft, turned, mesh, std, phys, EBONY } from '../../../lilyCello/web/js/build.js';
import { BOWS } from './motion.js';

export function makeBow(kind) {
  const B = BOWS[kind], S = B.stick, g = new THREE.Group(), stick = phys({ map: wood({ base: '#7a3216', dark: '#3a1206', grain: 1.4, w: 1024, h: 64, seed: 13 }), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }), black = EBONY();
  const pearl = std({ color: 0xe9ecf0, roughness: 0.2, metalness: 0.2 }), silver = std({ color: 0xc6cad1, roughness: 0.25, metalness: 1 }), extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2 }).translate(0, 0, -depth / 2);
  const x0 = -B.back, x1 = B.long + 0.006, tip = Math.min(S, 0.0265), mid = (u) => mix(S, tip, u) - (mix(S, tip, 0.5) - B.low) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.80)), 1.35), rings = [];
  for (let i = 0; i <= 64; i++) { const u = i / 64, r = mix(0.0058, 0.0037, Math.max(0, (u - 0.14) / 0.86)), k = u < 0.14; rings.push(Array.from({ length: 16 }, (_, j) => { const a = (k ? Math.round(j / 2) * 2 : j) / 16 * 2 * Math.PI + (k ? Math.PI / 8 : 0); return [mix(x0, x1, u), mid(u) + r * Math.sin(a), r * Math.cos(a)]; })); }
  g.add(mesh(loft(rings, { caps: true, uv: (a, b) => [a, b] }), stick));
  const head = new THREE.Shape(); head.moveTo(x1 - 0.004, tip + 0.003); head.bezierCurveTo(x1 + 0.010, tip + 0.004, x1 + 0.021, tip - 0.005, x1 + 0.024, 0.001); head.lineTo(x1 - 0.008, -0.0012); head.bezierCurveTo(x1 - 0.004, 0.008, x1 - 0.005, 0.015, x1 - 0.016, tip - 0.007); head.closePath();
  g.add(mesh(extrude(head, 0.0075), stick), mesh(new THREE.BoxGeometry(0.030, 0.0014, 0.0125).translate(x1 + 0.008, -0.0013, 0), std({ color: 0xf3efe4, roughness: 0.4 })));
  // the frog: low and long, or tall with a deep curve for the fingers inside
  const f = new THREE.Shape(), l = B.frog, up = S - 0.0056, w = kind === 'german' ? 0.0155 : 0.0150;
  f.moveTo(0, -0.0018); f.lineTo(-l + 0.003, -0.0018); f.lineTo(-l, 0.002);
  if (kind === 'german') { f.bezierCurveTo(-l + 0.006, 0.010, -l + 0.006, 0.020, -l, up); f.lineTo(0.004, up); f.bezierCurveTo(-0.017, up - 0.003, -0.019, 0.010, 0, 0.0065); } else { f.lineTo(-l, up); f.lineTo(0.003, up); f.bezierCurveTo(-0.014, up - 0.003, -0.012, 0.0090, 0, 0.0065); }
  f.closePath(); g.add(mesh(extrude(f, w - 0.0016), black));
  g.add(mesh(new THREE.BoxGeometry(0.012, 0.0084, w + 0.002).translate(-0.005, 0.0020, 0), silver)); if (kind === 'french') g.add(mesh(new THREE.BoxGeometry(0.007, up + 0.001, w + 0.0014).translate(-l + 0.002, up / 2, 0), silver));
  for (const q of [-1, 1]) g.add(mesh(turned([-l * 0.55, up * 0.52, q * (w / 2 + 0.0002)], [0, 0, q], [[0, 0.0042], [0.0005, 0.0042], [0.0006, 0]]), pearl));
  g.add(mesh(turned([x0 - 0.0005, S, 0], [-1, 0, 0], [[0, 0], [0, 0.0062], [0.016, 0.0062], [0.018, 0.004], [0.018, 0]]), silver));
  g.add(mesh(turned([0.005, mid(0.13), 0], [1, 0, 0], [[0, 0.0064], [0.034, 0.0064], [0.036, 0.0058], [0.090, 0.0054]]), std({ color: 0x1d1512, roughness: 0.6 })));
  g.add(mesh(new THREE.BoxGeometry(B.long, 0.0008, B.wide).translate(B.long / 2, 0, 0), std({ color: 0xf1ead8, roughness: 0.75, emissive: 0x2a2822 })));
  return g;
}
