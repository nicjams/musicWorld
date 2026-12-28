// The drawn tuba, in millimeters, from the layout in tuba.js: bell and bows, rotary valves with levers and links, slides.
import * as THREE from 'three';
import { Maker, disc, mesh, sweep, turned } from '../../../lilyTrumpet/web/js/brass/metal.js';
import { link, rotor } from '../../../lilyTrumpet/web/js/brass/rotor.js';
import { along } from '../../../lilyTrumpet/web/js/brass/tube.js';
import { ARM, BORE, PRESS, bodyRadius } from './tuba.js';

const X = [1, 0, 0], Y = [0, 1, 0], T = BORE + 0.9;
export function tuba3d(g, metals, L) {
  const k = new Maker(g, metals), m = metals, xR = L.rotors[0][0], zR = L.rotors[0][2];
  // bell with the bottom bow, and the tube that grows toward it
  const B = k.bell(L.bell, L.form, { bead: 3.6, n: 110, wall: 0.7 }), body = along(L.body.slice(0, -1).concat([[0, 45, -146]]), { step: 5 }), all = body[body.length - 1].s, end = B.f(B.L), rad = (s) => bodyRadius(s, all) * (end / bodyRadius(all, all));
  mesh(sweep(body, rad, { n: 36 }), m.body, g);
  const near = (p) => body.reduce((a, b) => (Math.hypot(...b.p.map((x, i) => x - p[i])) < Math.hypot(...a.p.map((x, i) => x - p[i])) ? b : a)), collar = (p, long = 14) => { const q = near(p); k.ring(q.p, q.d, rad(q.s), long); };
  const small = L.size === 'f';
  for (const p of [[0, L.top - 90, -290], [0, 200, -290], [0, L.top - 90, -130], ...(small ? [] : [[0, 170, -130], [0, 170, -188], [44, 170, -246]])]) collar(p, 16);
  { const q = B.path.reduce((a, b) => (Math.abs(b.p[1] - 215) + (b.p[2] < -20 ? 999 : 0) < Math.abs(a.p[1] - 215) + (a.p[2] < -20 ? 999 : 0) ? b : a)); k.ring(q.p, q.d, B.f(B.L - q.s) + 0.7, 18); }
  // the tuning slide is the bow behind the levers
  if (!small) for (const z of [-188, -246]) { const q = near([z === -246 ? 44 : 0, L.top - 120, z]); k.ring(q.p, q.d, rad(q.s) + 0.6, 26, m.slide); }
  // guard along the bottom bow, and the cap in the middle of it
  const guard = along([[0, 200, -290], [0, 45, -290, 144.9], [0, 45, 0, 144.9], [0, 200, 0]], { step: 6 }).filter((q) => q.d[2] > 0.45).map((q) => ({ ...q, p: [q.p[0], q.p[1] - 47 * q.d[2], q.p[2] + 47 * q.d[1]] })); mesh(sweep(guard, 5, { n: 14 }), m.trim, g);
  // leadpipe round the bell, with the mouthpiece
  k.tube(L.lead, (s) => 6.2 + Math.min(1, s / 420) * (T - 6.2), m.body, { step: 5 }); k.mouthpiece(L.mouth, X, { rim: 16.5, cup: 26, long: 72, shank: 6.8 }); mesh(turned([[0, 6.4], [0, 9], [1.5, 9.6], [22, 9.2], [26, 7]], L.lead[0], X), m.trim, g);
  const lead = along(L.lead, { step: 5 }), wall = (y) => { const q = B.path.reduce((a, b) => (b.p[2] > -5 && Math.abs(b.p[1] - y) < Math.abs(a.p[1] - y) ? b : a), B.path[B.path.length - 1]); return B.f(B.L - q.s); };
  for (const f of [0.42, 0.62]) {                                             // from the pipe straight in to the wall of the bell
    const [x, y, z] = lead[Math.round(f * (lead.length - 1))].p, r = wall(y) - 1, d = Math.hypot(x, z); k.brace([x, y, z], [x * r / d, y, z * r / d], 2.6);
  }
  // valves: the rotors one above the other with the tube running through them
  k.tube([[xR, 378, zR], [xR, 195, zR]], T, m.body); k.ring([xR, 382, zR], Y, T, 10); k.ring([xR, 186, zR], Y, T, 10);
  const back = L.levers[0][0], top = L.levers[0], bottom = L.levers[3];
  const parts = L.rotors.map((at, i) => {
    const V = rotor(k, { at, axis: X, r: 19.5, h: 30, arm: ARM, rest: [0, Math.SQRT1_2, Math.SQRT1_2], turn: -1 }), [px, py, pz] = L.levers[i], G = new THREE.Group(), rod = link(k, 1.5); G.position.set(px, py, pz); g.add(G);
    // lever: a paddle one way, the arm that draws the link the other
    k.tube([[0, 0, 0], [0, 0, L.paddle - 14]], 2.5, m.trim, { group: G }); k.tube([[0, 0, 0], [-37, 0, 0]], 2.2, m.trim, { group: G }); mesh(new THREE.SphereGeometry(2.9, 16, 12), m.steel, G).position.set(-37, 0, 0); mesh(new THREE.CylinderGeometry(4.6, 4.6, 15, 20), m.trim, G);
    const pad = mesh(new THREE.CapsuleGeometry(8.6, 17, 8, 22).scale(0.24, 1, 1).rotateX(Math.PI / 2), m.trim, G); pad.position.set(1.3, 0, L.paddle);
    return { set(x) { V.set(x); const a = PRESS * x; G.rotation.y = -a; rod([px - 37 * Math.cos(a), py, pz - 37 * Math.sin(a)], V.end(x)); } };
  });
  k.tube([[back, top[1] + 18, top[2]], [back, bottom[1] - 18, bottom[2]]], 3, m.steel); for (const y of [top[1] + 15, bottom[1] - 15]) { disc(5, [back, y - 2, top[2]], Y, m.trim, g, 4); k.tube([[back - 3, y, top[2]], [xR + 16, y, top[2], 6], [xR + 10, y, zR + 16]], 2.6, m.trim); }
  // thumb ring
  const R = mesh(new THREE.TorusGeometry(13.5, 2, 14, 44).rotateY(-0.7), m.trim, g); R.position.set(...L.ring); k.tube([[L.ring[0] - 9, L.ring[1], L.ring[2] - 11], [back, top[1] + 16, top[2] + 3]], 2.3, m.trim);
  // valve slides
  const slides = L.slides.map((s, i) => {
    const o = new THREE.Group(); g.add(o); const [za, zb] = s.z, dir = Math.sign(s.to - s.from), r = Math.abs(za - zb) / 2 - 0.01, mid = s.from + (s.to - s.from) * (i === 1 ? 0.45 : 0.55), y0 = s.from, side = Math.sign(za - zR), e = s.to;
    // from the rotor out to the two legs
    k.tube([[xR, y0 + dir * 6, zR + side * 15], [xR + 1, y0 + dir * 6, za, Math.min(11, Math.abs(za - zR) - 15.5)], [s.x, mid, za]], T - 0.9); k.tube([[xR - 6, y0 - dir * 8, zR + side * 15], [xR - 6, y0 - dir * 8, zb, 14], [s.x, mid, zb]], T - 0.9);
    for (const z of s.z) { k.tube([[s.x, mid - dir * 20, z], [s.x, mid + dir * 16, z]], T - 0.5, m.slide); k.ring([s.x, mid, z], Y, T, 10, m.slide, o); }
    k.tube([[s.x, mid, za], [s.x, e + dir * r * 0, za, r], [s.x, e, zb, r], [s.x, mid, zb]], T, m.body, { group: o, step: 6 });
    if (i === 0) for (const z of s.z) k.tube([[s.x, mid, z], [s.x, mid - 82, z]], T - 1.4, m.slide, { group: o });
    if (i !== 1) k.brace([s.x, mid + dir * 34, za + (zb > za ? T : -T)], [s.x, mid + dir * 34, zb + (zb > za ? -T : T)], 2, m.trim, o);
    mesh(turned([[0, 2.4], [4, 2.4], [5, 4.4], [8, 5], [9.6, 4], [10, 0]], [s.x, e + dir * T, (za + zb) / 2], [0, dir, 0], { n: 24 }), m.trim, o); return o;
  });
  k.brace([xR - 4, 240, zR - 4], [22, 240, -134], 2.6); k.brace([xR - 4, 330, zR], [22, 330, -134], 2.6); if (!small) k.brace([0, 300, -156], [0, 300, -172], 2.4); k.brace([0, 420, -103], [0, 420, 1 - wall(420)], 3); if (!small) { k.brace([0, 330, -205], [0, 330, -256], 3); k.brace([44, 480, -234], [14, 480, -196], 2.2); }
  parts.forEach((p) => p.set(0));
  return { update({ depth, pull }) { depth.forEach((d, i) => parts[i].set(d)); slides[0].position.y = pull; } };
}
