// The bow: pernambuco stick with its inward curve, ebony frog, hair. Its own space: x from frog to tip, y from the hair
// to the stick, 0 where the hair leaves the frog.
import * as THREE from 'three';
import { wood } from '../../../lilyShell/js/stage3d.js';
import { mix, loft, merge, turned, mesh, std, phys, EBONY } from './build.js';
import { STICK } from './motion.js';
import { HAIR_LENGTH } from './hair.js';

export { HAIR_LENGTH };
export function makeBow() {
  const g = new THREE.Group(), stick = phys({ map: wood({ base: '#7a3216', dark: '#3a1206', grain: 1.4, w: 1024, h: 64, seed: 13 }), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }), black = EBONY();
  const pearl = std({ color: 0xe9ecf0, roughness: 0.2, metalness: 0.2 }), silver = std({ color: 0xc6cad1, roughness: 0.25, metalness: 1 });
  const x0 = -0.058, x1 = HAIR_LENGTH + 0.006, mid = (u) => STICK - 0.0105 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 1.3), rings = [];
  for (let i = 0; i <= 60; i++) { const u = i / 60, r = mix(0.0046, 0.0029, Math.max(0, (u - 0.12) / 0.88)), y = mid(u), k = u < 0.12 ? 8 : 16; rings.push(Array.from({ length: 16 }, (_, j) => { const a = (k === 8 ? Math.round(j / 2) * 2 : j) / 16 * 2 * Math.PI + (k === 8 ? Math.PI / 8 : 0); return [mix(x0, x1, u), y + r * Math.sin(a), r * Math.cos(a)]; })); }
  g.add(mesh(loft(rings, { caps: true, uv: (a, b) => [a, b] }), stick));
  // head
  const head = new THREE.Shape(); head.moveTo(x1 - 0.004, STICK + 0.0022); head.bezierCurveTo(x1 + 0.008, STICK + 0.003, x1 + 0.018, STICK - 0.004, x1 + 0.020, 0.001); head.lineTo(x1 - 0.007, -0.0012); head.bezierCurveTo(x1 - 0.004, 0.007, x1 - 0.004, 0.013, x1 - 0.014, STICK - 0.006); head.closePath();
  g.add(mesh(new THREE.ExtrudeGeometry(head, { depth: 0.006, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 3 }).translate(0, 0, -0.003), stick));
  g.add(mesh(new THREE.BoxGeometry(0.026, 0.0012, 0.0105).translate(x1 + 0.0065, -0.0012, 0), std({ color: 0xf3efe4, roughness: 0.4 })));
  // frog
  const frog = new THREE.Shape(); frog.moveTo(0, -0.0015); frog.lineTo(-0.047, -0.0015); frog.lineTo(-0.049, 0.002); frog.lineTo(-0.049, STICK - 0.0045); frog.lineTo(0.002, STICK - 0.0045); frog.bezierCurveTo(-0.012, STICK - 0.007, -0.010, 0.0075, 0, 0.0055); frog.closePath();
  g.add(mesh(new THREE.ExtrudeGeometry(frog, { depth: 0.0125, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0008, bevelSegments: 2 }).translate(0, 0, -0.00625), black));
  g.add(mesh(new THREE.BoxGeometry(0.010, 0.0072, 0.0150).translate(-0.004, 0.0016, 0), silver), mesh(new THREE.BoxGeometry(0.006, STICK - 0.003, 0.0146).translate(-0.0475, (STICK - 0.006) / 2, 0), silver));
  for (const q of [-1, 1]) g.add(mesh(turned([-0.025, 0.0095, q * 0.0070], [0, 0, q], [[0, 0.0033], [0.0004, 0.0033], [0.0005, 0]]), pearl), mesh(turned([-0.025, 0.0095, q * 0.0069], [0, 0, q], [[0, 0.0045], [0.0003, 0.0045], [0.0003, 0.0036]]), silver));
  g.add(mesh(turned([x0 - 0.0005, STICK, 0], [-1, 0, 0], [[0, 0], [0, 0.0049], [0.013, 0.0049], [0.0145, 0.003], [0.0145, 0]]), silver));
  const grip = turned([0.004, STICK - 0.0006, 0], [1, 0, 0], [[0, 0.0050], [0.030, 0.0050], [0.031, 0.0046], [0.085, 0.0043]]); g.add(mesh(grip, std({ color: 0x1d1512, roughness: 0.6 })));
  g.add(mesh(new THREE.BoxGeometry(HAIR_LENGTH, 0.0007, 0.0098).translate(HAIR_LENGTH / 2, 0, 0), std({ color: 0xf1ead8, roughness: 0.75, emissive: 0x2a2822 })));
  return g;
}
