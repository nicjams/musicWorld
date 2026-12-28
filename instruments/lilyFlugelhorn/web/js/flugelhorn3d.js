// The drawn flugelhorn, in millimeters, from the layout in flugelhorn.js: valves and slides as on the trumpet, round them the
// wide tube that grows all the way from the third valve to the bell.
import * as THREE from 'three';
import { Maker, mesh, turned } from '../../../lilyTrumpet/web/js/brass/metal.js';
import { pistons } from '../../../lilyTrumpet/web/js/brass/piston.js';
import { SPACE, STROKE, TUBE } from '../../../lilyTrumpet/web/js/trumpet.js';
import { fittings, valveSlides, waterKey } from '../../../lilyTrumpet/web/js/trumpet3d.js';

const X = [1, 0, 0];
export function flugelhorn3d(g, metals, L) {
  const k = new Maker(g, metals), m = metals, [vx1, , vx3] = L.valves.map((v) => v[0]);
  // the leadpipe slides in a sleeve with a clamp: that is how a flugelhorn is tuned
  k.tube([[L.mouth + 2, -84, 0], L.lead[1]], 5.4, m.slide); k.tube([[-96, -84, 0], L.lead[1]], 6.4, m.body);
  mesh(turned([[0, 6], [0, 7.6], [1, 8.1], [15, 8.1], [16, 7.6], [16, 6]], [-104, -84, 0], X), m.trim, g); mesh(turned([[6, 0], [6, 2.6], [15, 2.6], [15.5, 5.4], [18, 5.6], [18.6, 0]], [-96, -84, 0], [0, -0.5, 0.86], { n: 20 }), m.trim, g);
  mesh(turned([[0, 4.6], [0, 6.6], [1.5, 7], [17, 6.6], [19, 5.4]], [L.mouth, -84, 0], X), m.trim, g);
  k.mouthpiece([L.mouth - 55, -84, 0], X, { rim: 13.5, cup: 17, long: 78, shank: 4.6 });
  const B = k.bell(L.tail, L.form, { bead: 1.9 }), at = (s) => B.path.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a));
  for (const s of [6, 78, 268, B.L - 560]) { const q = at(s); k.ring(q.p, q.d, B.f(B.L - q.s) + 0.7, 8); }
  const V = pistons(k, { at: L.valves, deep: L.deep, rise: L.rise, stroke: STROKE, knuckles: [[[vx1, -26, 2], [0, -26, 2], TUBE - 0.4], [[0, -48, -3], [vx3, -48, -3], TUBE - 0.4], [[vx1, -92, -2], [vx3, -92, -2], TUBE - 0.4]] });
  const S = valveSlides(k, L); fittings(k, L, S);
  // the pinky hook stands on an arm from the third valve
  k.tube([[SPACE + 7, -4, 7], [SPACE + 14, 0, 17, 5], [43, 6, 17]], 2.6, m.trim, { step: 9 });
  k.brace([-70, -84 + 6, -1], [-70, -16, -27], 1.9); k.brace([60, -106, 4], [60, -160, -3], 1.9); k.brace([96, -106, 4], [96, -20, -28], 1.9); k.brace([-60, -90, 0], [-60, -158, -4], 1.9);
  waterKey(k, [L.front + 6, -150, -2], [0.75, -0.66, 0], g); waterKey(k, [L.third.to + 2, L.third.y[1] - 1, L.third.z], [0.7, -0.7, 0], S.third); void THREE;
  return { update({ depth, pull }) { depth.forEach((d, i) => V.set(i, d)); S.third.position.x = pull[0]; S.first.position.x = -pull[1]; } };
}
