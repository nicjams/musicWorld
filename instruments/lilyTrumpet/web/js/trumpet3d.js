// The drawn trumpet, in millimeters, from the layout in trumpet.js.
import * as THREE from 'three';
import { Maker, disc, lathe, mesh, turned } from './brass/metal.js';
import { pistons } from './brass/piston.js';
import { mute3d } from './mute.js';
import { SLEEVE, SPACE, STROKE, TUBE } from './trumpet.js';

const X = [1, 0, 0];
/** A valve slide: fixed inner legs and an outer crook that can be drawn out along x (dir = 1 forward, -1 back). */
export function valveSlide(k, { from, to, y, z }, { cover = 0.42 } = {}) {
  const dir = Math.sign(to - from), out = new THREE.Group(), [a, b] = y, r = Math.abs(a - b) / 2, start = from + (to - from) * cover; k.g.add(out);
  for (const q of y) { k.tube([[from - dir * 4, q, z], [start + dir * 14, q, z]], TUBE - 0.55, k.m.slide); k.ring([from + dir * 3, q, z], X, TUBE - 0.1, 6); k.ring([start, q, z], X, SLEEVE - 0.2, 7, k.m.slide, out); }
  k.tube([[start, a, z], [to + dir * r * 0.0, a, z, r - 0.01], [to, b, z, r - 0.01], [start, b, z]], SLEEVE - 0.3, k.m.body, { group: out });
  return out;
}
/** The three valve slides; the first and third can be moved. */
export function valveSlides(k, L) {
  const { g, m } = k, first = valveSlide(k, L.first, { cover: 0.34 }), third = valveSlide(k, L.third, { cover: 0.3 }), s2 = L.second, so = new THREE.Group(), mid = (s2.y[0] + s2.y[1]) / 2, r = Math.abs(s2.y[0] - s2.y[1]) / 2 - 0.01; g.add(so);
  for (const y of s2.y) { k.tube([[0, y, 6], [0, y, s2.to - 9]], TUBE - 0.4); k.ring([0, y, 15], [0, 0, 1], TUBE, 5, m.slide, so); }
  k.tube([[0, s2.y[0], 17], [0, s2.y[0], s2.to, r], [0, s2.y[1], s2.to, r], [0, s2.y[1], 17]], SLEEVE - 0.3, m.body, { group: so });
  mesh(turned([[0, 1.8], [3.5, 1.8], [4.5, 3.6], [6.5, 4.1], [8, 3.4], [8.6, 0]], [0, mid, s2.to + 5], [0, 0, 1], { n: 24 }), m.trim, so);
  return { first, third };
}
/** What the hands hold: ring of the third slide, saddle of the first, and the hook for the pinky. */
export function fittings(k, L, { first, third }) {
  const { g, m } = k;
  // ring of the third slide, saddle of the first
  const ring = mesh(new THREE.TorusGeometry(12.2, 1.7, 14, 48), m.trim, third); ring.position.set(...L.ring); k.brace([L.ring[0], L.third.y[0] + 5.5, L.ring[2]], [L.ring[0], L.ring[1] - 11, L.ring[2]], 1.7, m.trim, third);
  const [sx, sy, sz] = L.saddle; k.tube([[sx - 10, sy + 14, sz], [sx - 10, sy - 5, sz, 9.9], [sx + 10, sy - 5, sz, 9.9], [sx + 10, sy + 14, sz]], 1.5, m.trim, { group: first, step: 10 });
  for (const dx of [-10, 10]) mesh(new THREE.SphereGeometry(1.9, 14, 10), m.trim, first).position.set(sx + dx, sy + 14, sz); k.brace([sx, L.first.y[0] + 5.5, sz], [sx, sy - 4, sz], 1.8, m.trim, first);
  // finger hook on the leadpipe, braces, water keys
  const [hx, hy, hz] = L.hook; k.tube([[hx - 11, 5.8, hz], [hx - 11, 13, hz, 4], [hx - 6, hy + 6, hz, 9], [hx + 9, hy + 6.5, hz, 7], [hx + 14, hy - 5, hz]], (s) => 2.2 - s * 0.012, m.trim, { step: 9 }); mesh(new THREE.SphereGeometry(2, 14, 10), m.trim, g).position.set(hx + 14, hy - 5, hz);
}
export function trumpet3d(g, metals, L, mute) {
  const k = new Maker(g, metals), m = metals, [vx1, , vx3] = L.valves.map((v) => v[0]);
  // leadpipe, tuning slide, tail and bell
  const F = L.front, B = L.back;
  k.tube([[L.mouth + 2, 0, 17], [F - 62, 0, 17]], (s) => 5.3 + Math.min(1, s / 200) * (TUBE - 5.3), m.body);
  k.tube([[F - 64, 0, 17], L.lead[1], L.lead[2], [F - 64, -71, 9]], SLEEVE - 0.25, m.body); k.tube([[F - 70, -71, 9], L.lead[3]], TUBE, m.body);
  for (const [y, z] of [[0, 17], [-71, 9]]) { k.ring([F - 66, y, z], X, SLEEVE - 0.1, 13, m.slide); k.ring([F - 34, y, z], X, SLEEVE - 0.1, 8, m.slide); }
  mesh(turned([[0, 4.9], [0, 7.2], [1.5, 7.6], [22, 7.3], [24, 6.6], [26, 5.6]], [L.mouth, 0, 17], X), m.trim, g);                       // receiver
  k.bell(L.tail, L.form); for (const x of [B + 34, L.rim - 214]) k.ring([x, 0, -17], X, x < 0 ? 7.2 : 8.2, 6);
  k.ring([B + 34, -71, -8], X, TUBE + 0.2, 7);
  // valves, with the short tubes between them and to the pipes
  const V = pistons(k, { at: L.valves, deep: L.deep, rise: L.rise, stroke: STROKE, knuckles: [[[vx1, -34, 2], [vx3, -34, 2], TUBE - 0.4], [[vx1, -88, -2], [0, -88, -2], TUBE - 0.4], [[0, -47, -3], [vx3, -47, -3], TUBE - 0.4]] });
  const S = valveSlides(k, L), { third } = S; fittings(k, L, S);
  for (const x of [-86, 88]) k.brace([x, 0.5, 11.5], [x, 0.5, x < 0 ? -10 : -9], 1.9); k.brace([F - 48, -7, 16.5], [F - 48, -64, 9.6], 1.7); k.brace([F - 84, -6, 16.5], [F - 84, -65, 9.6], 1.7);
  k.brace([B + 62, -8, -15.8], [B + 62, -65, -8.8], 1.6);
  waterKey(k, [F - 4, -62, 10], [0.55, -0.83, 0], g); waterKey(k, [L.third.to + 2, L.third.y[1] - 1, L.third.z], [0.7, -0.7, 0], third);
  k.mouthpiece([L.mouth - 57, 0, 17], X, { rim: 13.5, cup: 13, long: 87, shank: 4.9 });
  if (mute && mute !== 'open') mute3d(k, L, mute);
  return { update({ depth, pull }) { depth.forEach((d, i) => V.set(i, d)); third.position.x = pull[0]; S.first.position.x = -pull[1]; } };
}
/** A water key: a little lever with a cork over a nipple. */
export function waterKey(k, at, out, group) {
  const d = new THREE.Vector3(...out).normalize(), p = new THREE.Vector3(...at), q = (s) => p.clone().addScaledVector(d, s).toArray();
  mesh(lathe([[0, 2.6], [4, 2.4], [4, 0]], q(5), out, { n: 18 }), k.m.trim, group); mesh(turned([[0, 0], [0, 3], [2, 3], [2.4, 2]], q(9), out, { n: 18 }), k.m.cork, group); disc(3.2, q(11), out, k.m.trim, group, 1.1);
  const side = new THREE.Vector3(-1, 0, 0), a = p.clone().addScaledVector(d, 12), b = a.clone().addScaledVector(side, 20).addScaledVector(d, -1.5); k.tube([a.toArray(), b.toArray()], 1.3, k.m.trim, { group });
  mesh(new THREE.CylinderGeometry(1.7, 1.7, 9, 14).rotateX(Math.PI / 2), k.m.steel, group).position.copy(a.clone().lerp(b, 0.62)); disc(3.6, b.toArray(), out, k.m.trim, group, 0.9);
}
