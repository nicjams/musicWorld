// The bow, drawn in its own frame: x from the start of the hair toward the tip, y from the hair to the stick, z sideways.
import * as THREE from 'three';
import { BOW as VIOLIN_BOW, stickAt as stickOf } from './right.js';
import { skin } from './violin3d.js';
import { ebonyPaint, hairPaint } from './wood.js';

const mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const ring = (x, y, r, n = 14, flat = 1) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI; return [x, y + r * Math.sin(a), r * flat * Math.cos(a)]; });

export class Bow3D {
  constructor(BOW = VIOLIN_BOW) {
    const HAIR = BOW.hair, stickAt = (p) => stickOf(p, BOW), fat = BOW.fat || 1; this.bow = BOW;
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false;
    const M = { wood: new THREE.MeshPhysicalMaterial({ color: 0x8a3c17, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.18 }), ebony: new THREE.MeshPhysicalMaterial({ map: ebonyPaint(), roughness: 0.34, clearcoat: 0.5, side: THREE.DoubleSide }), silver: new THREE.MeshStandardMaterial({ color: 0xdfe2e8, roughness: 0.24, metalness: 1 }), pearl: new THREE.MeshPhysicalMaterial({ color: 0xe9eef0, roughness: 0.2, iridescence: 1, iridescenceIOR: 1.6 }), ivory: new THREE.MeshStandardMaterial({ color: 0xf0e8d6, roughness: 0.5, side: THREE.DoubleSide }), grip: new THREE.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.8 }), hair: new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, emissive: 0x8a8678 }) };
    M.hair.map = M.hair.emissiveMap = hairPaint();
    for (const m of Object.values(M)) m.envMapIntensity = m.metalness > 0.5 ? 0.6 : 0.26;
    const add = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = true; x.receiveShadow = true; this.group.add(x); return x; };
    const end = HAIR + 0.018, r = (p) => fat * mix(0.0043, 0.00268, smooth((p + 0.02) / (HAIR + 0.02)) * 0.6 + 0.4 * Math.max(0, p / HAIR));
    // the stick, bent toward the hair, runs into the head
    const S = []; for (let i = 0; i <= 90; i++) { const p = mix(-BOW.frog - 0.004, HAIR + 0.004, i / 90); S.push(ring(p, stickAt(p), r(p))); } add(skin(S, { close: true, caps: true }), M.wood);
    const head = [[HAIR - 0.004, BOW.head, 0.0027, 0.0027], [HAIR + 0.004, BOW.head - 0.0002, 0.0036, 0.0032], [HAIR + 0.010, BOW.head - 0.002, 0.0062, 0.0040], [HAIR + 0.0135, BOW.head - 0.0065, 0.0090, 0.0046]];
    const H = [[HAIR - 0.006, BOW.head + 0.0026], [HAIR + 0.004, BOW.head + 0.0028], [HAIR + 0.0105, BOW.head + 0.0016], [HAIR + 0.0135, BOW.head - 0.004], [end - 0.001, 0.008], [end + 0.0045, 0.0012], [HAIR - 0.0065, 0.0012], [HAIR - 0.0045, 0.0085], [HAIR - 0.006, BOW.head - 0.006], [HAIR - 0.012, BOW.head - 0.0024]];
    add(prism(H, (x, y) => mix(0.0046, 0.0026, smooth(y / BOW.head)), true), M.wood); add(prism([[HAIR - 0.0065, 0.0013], [end + 0.0052, 0.0013], [end + 0.0062, -0.0002], [HAIR - 0.0065, -0.0002]], () => 0.0047), M.ivory);
    // frog, ferrule, eye, slide, button and grip
    const F = [...(BOW.round ? [[-BOW.frog + 0.0065, 0.0004], [-BOW.frog + 0.0033, 0.0011], [-BOW.frog + 0.0011, 0.0032], [-BOW.frog, 0.0066]] : [[-BOW.frog, 0.0004]]), [-BOW.frog + 0.0005, BOW.stick - 0.006], [-BOW.frog + 0.001, BOW.stick - 0.0035], [-0.0045, BOW.stick - 0.0035], [-0.0035, BOW.stick - 0.0055], [-0.0082, 0.0118], [-0.0090, 0.0082], [-0.006, 0.0050], [-0.0005, 0.0044], [-0.0005, 0.0004]];
    const fw = BOW.width / 0.0095, heel = BOW.round ? 0.0068 : 0; add(prism(F, () => 0.0062 * fw, true), M.ebony); add(prism([[-0.0105, -0.0003], [-0.0105, 0.0050], [0.0012, 0.0046], [0.0012, -0.0003]], () => 0.0066 * fw), M.silver); add(prism([[-BOW.frog + heel, -0.0004], [-BOW.frog + heel, 0.0008], [-0.0105, 0.0008], [-0.0105, -0.0004]], () => 0.0050), M.pearl); add(prism([[-BOW.frog - 0.0008, heel], [-BOW.frog - 0.0008, BOW.stick - 0.005], [-BOW.frog + 0.0035, BOW.stick - 0.005], [-BOW.frog + 0.0035, heel]], () => 0.0063 * fw), M.silver);
    for (const s of [1, -1]) { const eye = add(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0006, 28).rotateX(Math.PI / 2), M.pearl), rim = add(new THREE.TorusGeometry(0.0041, 0.0005, 8, 32), M.silver); for (const m of [eye, rim]) m.position.set(-0.030, 0.0088, s * 0.0063 * fw); }
    const x0 = -BOW.frog - 0.004, B = [[0, 0.0040], [0.0005, 0.0046], [0.004, 0.0046], [0.0045, 0.0040], [0.0095, 0.0041], [0.010, 0.0046], [0.0125, 0.0045], [0.0138, 0.003]]; add(skin(B.map(([x, q]) => ring(x0 - x, BOW.stick, q, 18)), { close: true, caps: true, crease: 0.5 }), M.silver);
    const sleeve = (a, b, d, m, wavy = 0) => { const R = [], n = wavy ? 130 : 10; for (let i = 0; i <= n; i++) { const p = mix(a, b, i / n); R.push(ring(p, stickAt(p), r(p) + d + (wavy ? 0.00014 * Math.sin(i * 2.4) : 0))); } return add(skin(R, { close: true, caps: true }), m); };
    sleeve(0.004, 0.030, 0.0007, M.grip); sleeve(0.030, 0.092, 0.00035, M.silver, 1);
    // the hair: a ribbon that gives where it lies on the string
    this.hair = new THREE.BufferGeometry(); this.hair.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3)); this.hair.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0.5, 0, 0.5, 1, 1, 0, 1, 1], 2)); this.hair.setAttribute('normal', new THREE.Float32BufferAttribute([0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], 3)); this.hair.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]);
    const h = add(this.hair, M.hair); h.frustumCulled = false;
  }
  /** B: from bowPose() (or parkedBow()); p: where on the hair the string is (0..1). */
  set(B, p = 0.5) {
    const V = (a) => new THREE.Vector3(...a); this.group.matrix.makeBasis(V(B.a), V(B.u), V(B.w)).setPosition(...B.o); this.group.matrixWorldNeedsUpdate = true;
    const P = this.hair.attributes.position, { width, hair: HAIR } = this.bow, w = width / 2, x = Math.min(0.98, Math.max(0.02, p)) * HAIR, y = B.press * 1.2, put = (i, a, b) => { P.setXYZ(i, a, b, -w); P.setXYZ(i + 1, a, b, w); }; put(0, 0, 0); put(2, x, y); put(4, HAIR, 0); P.needsUpdate = true;
  }
}
/** A flat outline in x, y with a thickness that may vary. */
function prism(outline, half, round = false) {
  const pts = outline.map(([x, y]) => new THREE.Vector2(x, y)), s = new THREE.Shape(pts), g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: round, bevelSize: 0.0004, bevelThickness: 0.08, bevelSegments: 2, bevelOffset: -0.0004 }), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, (Math.min(1.08, Math.max(-0.08, P.getZ(i))) - 0.5) * 2 * half(P.getX(i), P.getY(i)) / 1.16); g.computeVertexNormals(); return g;
}
