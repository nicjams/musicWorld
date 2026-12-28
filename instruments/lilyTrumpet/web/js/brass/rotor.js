// A rotary valve: a drum in a casing that turns a quarter, with its bearing caps and the arm that turns it. Shared by the
// trombone and the tuba.
import * as THREE from 'three';
import { disc, lathe, mesh, turned } from './metal.js';

/**
 * at: the middle of the casing; axis: unit vector of its shaft, toward the side with the arm; r, h: radius and height;
 * arm: length of the arm, toward `rest` (a unit vector across the axis) when the valve is up; turn: +1 or -1.
 * Returns { set(k: 0..1), end(k): the arm's end, in the group's frame }.
 */
export function rotor(k, { at, axis, r, h, arm, rest, turn = 1, group = k.g }) {
  const m = k.m, A = new THREE.Vector3(...axis).normalize(), P = new THREE.Vector3(...at), foot = P.clone().addScaledVector(A, -h / 2).toArray(), top = P.clone().addScaledVector(A, h / 2 + 3.4);
  mesh(lathe([[-3, 0], [-3, r * 0.5], [-2, r * 0.82], [0, r * 0.95], [0, r + 1.2], [3, r + 1.2], [3, r], [h - 3, r], [h - 3, r + 1.2], [h, r + 1.2], [h, r * 0.9], [h + 1.4, r * 0.8], [h + 1.6, 5], [h + 3, 4.6]], foot, A.toArray(), { n: 48 }), m.body, group);
  disc(r * 0.34, P.clone().addScaledVector(A, -h / 2 - 3).toArray(), A.clone().negate().toArray(), m.trim, group, 1.4);
  const g = new THREE.Group(); g.position.copy(top); group.add(g); const R = new THREE.Vector3(...rest), a = A.toArray();
  mesh(turned([[-3, 3.4], [1.8, 3.4], [2.6, 2.6], [2.6, 0]], [0, 0, 0], a, { n: 22 }), m.steel, g);
  const bar = mesh(new THREE.BoxGeometry(arm, 1.8, 4.4), m.trim, g); bar.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, A, R.clone().cross(A))); bar.position.copy(R).multiplyScalar(arm / 2);
  mesh(new THREE.SphereGeometry(2.9, 18, 12), m.steel, g).position.copy(R).multiplyScalar(arm);
  // the stop that catches the arm at both ends of its quarter turn
  for (const q of [-0.38, Math.PI / 2 + 0.38]) { const s = R.clone().applyAxisAngle(A, q * turn).multiplyScalar(arm * 0.72); mesh(new THREE.CylinderGeometry(1.9, 1.9, 4, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), A)), m.cork, group).position.copy(top).add(s).addScaledVector(A, -0.6); }
  const angle = (x) => turn * x * Math.PI / 2;
  return { set(x) { g.quaternion.setFromAxisAngle(A, angle(x)); }, end: (x) => R.clone().multiplyScalar(arm).applyAxisAngle(A, angle(x)).add(top).toArray() };
}
/** A thin rod between two moving points. */
export function link(k, r = 1.3, mat = k.m.steel, group = k.g) {
  const o = mesh(new THREE.CylinderGeometry(r, r, 1, 10), mat, group), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return (p, q) => { a.set(...p); b.set(...q); o.position.copy(a).add(b).multiplyScalar(0.5); const l = a.distanceTo(b) || 1; o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(up, b.sub(a).divideScalar(l)); };
}
