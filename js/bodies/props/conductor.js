// The conductor: beats time with a baton in the right hand and tells with the left what is wanted. perf.meter: beats in a bar (4),
// perf.sign: { kind: 'louder' | 'softer' | 'stop' | 'go' | 'sustain' | 'sharp' | 'cut', k: 0..1 }, perf.gesture as for everyone.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { alive, clamp, lerp, smooth } from '../motion.js';
import { lay, settleHead, turn } from './sax.js';

// where each beat strikes [toward the conductor's left, up] and how high the hand springs after it, meters
const BEAT = { 1: [[0, 0, 0.3]], 2: [[0, 0, 0.14], [-0.07, 0.05, 0.32]], 3: [[0, 0, 0.11], [-0.17, 0.03, 0.15], [0.0, 0.06, 0.32]], 4: [[0, 0, 0.1], [0.14, 0.03, 0.13], [-0.18, 0.03, 0.16], [0.0, 0.07, 0.33]] };
const FLAT = [[0.3, 0.05, 0.1], [0, 0.06, 0.12], [0, 0.05, 0.12], [0, 0.06, 0.14], [0, 0.08, 0.16]], LOOSE = [[0.1, 0.2, 0.3], [0, 0.22, 0.4], [0, 0.3, 0.45], [0, 0.36, 0.5], [0, 0.4, 0.55]], FIST = [[-0.6, 0.75, 0.9], [0, 1.3, 1.7], [0, 1.35, 1.75], [0, 1.35, 1.75], [0, 1.3, 1.7]], POINT = [[-0.6, 0.7, 0.8], [0, 0.0, 0.06], [0, 1.25, 1.6], [0, 1.3, 1.7], [0, 1.3, 1.7]], CUP = [[0.1, 0.1, 0.2], [0, 0.35, 0.4], [0, 0.35, 0.4], [0, 0.36, 0.42], [0, 0.4, 0.45]], PINCH = [[-0.35, 0.75, 0.3], [0, 0.75, 0.75], [0, 0.8, 0.85], [0, 0.95, 1.0], [0, 1.0, 1.1]], HOLD = [[-0.35, 0.55, 0.5], [0, 0.72, 1.15], [0, 1.02, 1.4], [0, 1.1, 1.5], [0, 1.12, 1.5]];
const facing = (palm, along) => { const z = along.clone().normalize(), y = palm.clone().negate(); y.addScaledVector(z, -y.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
/** The left hand of every sign at its moment k: { at (trunk's frame), palm, along, fingers }. */
const SIGN = {
  louder: (k) => ({ at: [0.24, lerp(0.1, 0.44, smooth(k)), 0.36], palm: [-0.1, 1, -0.25], along: [-0.35, 0.25, 1], fingers: LOOSE }),
  softer: (k) => ({ at: [0.2, lerp(0.42, 0.14, smooth(k)), 0.4], palm: [0, -1, 0.35], along: [-0.2, 0.35, 1], fingers: FLAT }),
  stop: () => ({ at: [0.2, 0.44, 0.44], palm: [0, 0.05, 1], along: [-0.08, 1, 0.05], fingers: FLAT }),
  go: (k) => ({ at: [lerp(0.12, 0.26, smooth(k * 2)), lerp(0.24, 0.36, smooth(k * 2)), lerp(0.24, 0.5, smooth(k * 2))], palm: [-0.45, 0.8, 0.1], along: [0.15, 0.2, 1], fingers: LOOSE }),
  sustain: (k) => ({ at: [lerp(0.14, 0.38, k), 0.32, 0.4], palm: [-0.15, 1, -0.05], along: [0.1, 0.12, 1], fingers: LOOSE }),
  sharp: (k, b) => ({ at: [0.18, 0.3 + 0.1 * Math.sin(Math.PI * (b * 2 % 1)) ** 0.6, 0.38], palm: [-0.35, -1, 0.1], along: [-0.35, -0.15, 1], fingers: PINCH }),
  cut: (k) => { const a = Math.min(1, k / 0.6) * Math.PI * 2; return { at: [0.2 + 0.075 * Math.sin(a), 0.36 + 0.075 * Math.cos(a), 0.42], palm: [0, -0.3, 1], along: [-0.25, 1, 0.3], fingers: k > 0.58 ? FIST : LOOSE }; },
};
export async function make({ body, group, seed }) {
  const L = new Lump(); L.lathe('#f3efe4', [[0.0016, 0.39], [0.0025, 0.2], [0.0036, 0.012]]); L.lathe('#b98a5a', [[0, 0.02], [0.0045, 0.014], [0.0085, -0.012], [0.0095, -0.026], [0.006, -0.036], [0, -0.038]]); const baton = L.mesh(0.5); baton.receiveShadow = false; baton.material.emissive.set('#57544a'); const k = body.k, soft = { on: 0, size: 0.6, left: null }; group.add(baton);
  const tall = body.S.ankle + (body.S.thigh + body.S.shin) * 0.984 + 0.05 * k - body.S.hips + 0.02, R = [], G = []; R.easy = HOLD.map((r) => [...r]); G.easy = LOOSE.map((r) => [...r]);
  return {
    baton,
    play(dt, perf) {
      const sign = perf.sign, g = perf.gesture, ease = 1 - Math.exp(-dt * 7), show = (q) => smooth(clamp(q) * 6) * (1 - smooth((clamp(q) - 0.84) * 6)), s = sign ? show(sign.k) : 0, w = g ? show(g.k) : 0, still = g?.kind === 'hold' ? w : sign?.kind === 'cut' ? smooth((sign.k - 0.6) * 8) : 0;
      soft.on += ((perf.playing === false ? 0 : 1) - soft.on) * ease; soft.size += (((0.45 + 0.75 * (perf.energy ?? 0.5)) * (perf.calm ? 0.6 : 1) * (sign?.kind === 'louder' ? 1.35 : sign?.kind === 'softer' ? 0.55 : 1)) - soft.size) * (1 - Math.exp(-dt * 3));
      alive(body, perf, seed, { lean: 0.03 + (sign?.kind === 'softer' ? 0.1 * s : sign?.kind === 'louder' ? -0.05 * s : sign?.kind === 'go' ? 0.08 * s : 0), move: 0.3, foot: null, hips: [0, tall - (sign?.kind === 'softer' ? 0.05 * s : 0), 0] }); if (sign?.kind === 'go') body.nod += 0.22 * s; settleHead(body, turn(0, 0, g?.kind === 'listen' ? -0.24 * w : 0));
      // the right hand: from strike to strike in arcs; the point of the baton trails the hand and snaps down on the beat
      const meter = BEAT[perf.meter] || BEAT[4], n = meter.length, b = ((perf.beat % n) + n) % n, i = Math.floor(b), f = b - i, a = meter[i], z = meter[(i + 1) % n], size = soft.size * soft.on * (1 - still), arc = Math.sin(Math.PI * f) ** 0.8, x = lerp(a[0], z[0], smooth(f)) * size, y = (lerp(a[1], z[1], f) + a[2] * arc) * size, fall = Math.cos(Math.PI * f) * a[2] / 0.33 * size;
      const at = body.at(-0.15 + x, lerp(0.04, 0.28, soft.on) + y + 0.16 * still, 0.4 - 0.05 * arc), dir = V(0.28 - 0.5 * x, 0.3 - 0.5 * fall, 1).normalize(), q = facing(V(0.42, -1, 0.05), dir.clone().add(V(-0.3, -0.12, 0))); lay(body, 'R', at, q, R, V(-0.65, -1, -0.2));
      baton.position.copy(V(0.017, -0.027, 0.046).multiplyScalar(k).applyQuaternion(q).add(at)); baton.quaternion.setFromUnitVectors(V(0, 1, 0), dir); baton.scale.setScalar(k);
      // the left hand: what it has to say, else quietly in front, echoing the beat when there is much energy
      const echo = clamp(((perf.energy ?? 0.5) - 0.55) * 2) * soft.on, idle = { at: [0.2 - 0.7 * x * echo, 0.12 + 0.12 * echo + y * echo * 0.8, 0.28 + 0.06 * echo], palm: [-0.35, -1, 0.05], along: [-0.5, 0.05, 1], fingers: LOOSE }; let want = idle, say = 0;
      if (g && w > 0 && /point|raise|hold|listen/.test(g.kind)) {
        say = w; if (g.kind === 'point') { const sh = body.at(0.188, 0.432, 0), d = (perf.gaze ? V().copy(perf.gaze) : V(0.6, 1.4, 2)).sub(sh).normalize(); d.z = Math.max(0.15, d.z); d.normalize(); want = { world: sh.addScaledVector(d, 0.56 * k), palm: [-0.35, -1, 0], along: d.toArray(), fingers: POINT }; }
        else if (g.kind === 'raise') want = SIGN.louder(g.k); else if (g.kind === 'hold') want = { at: [0.22, 0.46, 0.4], palm: [-0.15, 0.1, -1], along: [-0.05, 1, 0.1], fingers: FIST }; else want = { world: V(0.115, 0.115, 0.035).multiplyScalar(k).applyQuaternion(body.head.quaternion).add(body.head.position), palm: [-0.55, 0, 0.8], along: [-0.25, 1, 0.1], fingers: CUP };
      } else if (sign && SIGN[sign.kind]) { say = s; want = SIGN[sign.kind](clamp(sign.k), perf.beat || 0); }
      const place = (p) => p.world || body.at(...p.at), pos = place(idle).lerp(place(want), say), way = facing(V(...idle.palm), V(...idle.along)).slerp(facing(V(...want.palm), V(...want.along)), say); if (g?.kind === 'listen' && w > 0) pos.z += 0.12 * Math.sin(Math.PI * say) * k;
      G.easy.forEach((e, j) => { for (let c = 0; c < 3; c++) e[c] = lerp(e[c], lerp(idle.fingers[j][c], want.fingers[j][c], say), Math.min(1, dt * 16)); }); lay(body, 'L', pos, way, G, g?.kind === 'listen' ? V(1, -0.5, 0.1) : V(0.7, -1, -0.2));
    },
  };
}
