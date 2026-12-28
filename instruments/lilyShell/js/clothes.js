// What the player wears where the hand model ends: shirt sleeves, and shoes for the instruments with pedals.
import * as THREE from 'three';
import { vec } from './handsolve.js';
const V = (a) => new THREE.Vector3(...a), { sub, mul, cross, unit, dot } = vec;

/** A shirt sleeve, y running from the cuff (0) to the elbow (1); it hides where the hand model ends. */
export function sleeve() {
  const at = [[0.0265, 0.05], [0.0315, 0.004], [0.034, 0], [0.0358, 0.006], [0.0368, 0.1], [0.0372, 0.195], [0.0362, 0.205], [0.0372, 0.215], [0.041, 0.35], [0.046, 0.6], [0.051, 0.8], [0.054, 1]];
  const geo = new THREE.LatheGeometry(at.map(([r, y]) => new THREE.Vector2(r, y)), 48), y = geo.attributes.position, c = new Float32Array(y.count * 4);
  for (let i = 0; i < y.count; i++) c.set([1, 1, 1, 1 - THREE.MathUtils.smoothstep(y.getY(i), 0.6, 0.99)], i * 4);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x323850, roughness: 0.92, transparent: true, vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; m.matrixAutoUpdate = false; return m;
}
/** Put the sleeve on: from just before the wrist to the elbow, as wide and as flat as the wrist is. */
export function wear(m, hand, shape, elbow) {
  if (!shape) return;
  const y = unit(sub(elbow, shape.wrist)), across = sub(shape.fingers[4].P[1], shape.fingers[1].P[1]), x = unit(sub(across, mul(y, dot(across, y)))), z = cross(x, y), from = sub(shape.wrist, mul(y, 0.004)), long = 0.25;
  m.matrix.makeBasis(V(mul(x, 1.04)), V(mul(y, long)), V(mul(z, 0.86))).setPosition(V(from)); m.matrixWorldNeedsUpdate = true;
  hand.cuff.visible = hand.arm.visible = hand.knob.visible = false;
}

/** A plain leather shoe with a trouser leg, heel at the origin, toe along +z. */
export function shoe() {
  const group = new THREE.Group(), leather = new THREE.MeshPhysicalMaterial({ color: 0x2a1710, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  const S = [[0, 0.006, 0.03], [0.006, 0.022, 0.062], [0.02, 0.031, 0.076], [0.05, 0.033, 0.08], [0.085, 0.032, 0.079], [0.115, 0.034, 0.068], [0.15, 0.04, 0.056], [0.19, 0.046, 0.046], [0.225, 0.046, 0.038], [0.255, 0.039, 0.031], [0.275, 0.026, 0.024], [0.284, 0.007, 0.016]];
  const n = 20, pos = [], idx = [];
  S.forEach(([z, w, h], i) => { for (let k = 0; k <= n; k++) { const a = Math.PI * k / n, c = Math.cos(a), bend = 0.006 * Math.sin(z / 0.284 * Math.PI); pos.push(-bend + w * Math.sign(c) * Math.abs(c) ** 0.8, 0.011 + (h - 0.011) * Math.sin(a) ** 0.75, z); } if (i) for (let k = 0; k < n; k++) { const a = (i - 1) * (n + 1) + k, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flat = new THREE.Shape(); S.forEach(([z, w], i) => flat[i ? 'lineTo' : 'moveTo'](-0.006 * Math.sin(z / 0.284 * Math.PI) + w + 0.003, z)); [...S].reverse().forEach(([z, w]) => flat.lineTo(-0.006 * Math.sin(z / 0.284 * Math.PI) - w - 0.003, z)); flat.closePath();
  const sole = new THREE.Mesh(new THREE.ExtrudeGeometry(flat, { depth: 0.009, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, 0.0115, 0).scale(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.8 }));
  const leg = new THREE.CylinderGeometry(0.062, 0.049, 1, 32, 12, true).translate(0, 0.5, 0), y = leg.attributes.position, c = new Float32Array(y.count * 4); for (let i = 0; i < y.count; i++) c.set([1, 1, 1, 1 - THREE.MathUtils.smoothstep(y.getY(i), 0.55, 0.99)], i * 4); leg.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const trouser = new THREE.Mesh(leg, new THREE.MeshStandardMaterial({ color: 0x323850, roughness: 0.92, transparent: true, vertexColors: true, side: THREE.DoubleSide })), body = new THREE.Group(); body.add(new THREE.Mesh(g, leather), sole); group.add(body, trouser);
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  return { group, place({ heel, ball, knee }) {
    const h = new THREE.Vector3(...heel), d = new THREE.Vector3(...ball).sub(h).normalize(), right = Y.clone().cross(d).normalize(), up = d.clone().cross(right);
    body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, d)); body.position.copy(h);
    const ankle = h.clone().addScaledVector(d, 0.05).addScaledVector(up, 0.056), k = new THREE.Vector3(...knee).sub(ankle); trouser.position.copy(ankle); trouser.scale.set(1, k.length(), 1); trouser.quaternion.setFromUnitVectors(Y, k.normalize());
  } };
}
