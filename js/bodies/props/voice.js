// A singer: at a microphone on a stand, one hand on it, or with the microphone in the hand (tone.mic: 'stand' | 'hand'). The
// mouth opens with the notes, a breath comes before every phrase, and the free hand lives with the line.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, hash, lerp, smooth } from '../motion.js';
import { Grip, sign, stance, swell, v3 } from './strings.js';

/** The microphone, its head at the origin, the handle down along -y. */
function microphone() {
  const grille=new Lump().ball('#41434a',.0252,[0,0,0],[1,1.05,1]);
  // Woven grille, retaining collar, switch and XLR sleeve.
  for(let i=-8;i<=8;i++) {
    const angle=i*.165;
    grille.ring('#a8abb2',.0256*Math.cos(angle),.00055,[0,.0267*Math.sin(angle),0],[Math.PI/2,0,0]);
    grille.ring('#91959a',.0256,.00042,[0,0,0],[0,i*Math.PI/17,0],[1,1.05,1]);
  }
  return grille.ring('#c9ccd2',.0258,.002,[0,-.003,0],[Math.PI/2,0,0])
    .lathe('#1c1c20',[[.0225,-.02],[.0185,-.045],[.0125,-.17],[0,-.172]])
    .ring('#498483',.0195,.0019,[0,-.037,0],[Math.PI/2,0,0])
    .box('#44454a',.009,.022,.004,[0,-.069,.016])
    .lathe('#69686a',[[.012,-.17],[.011,-.183],[.006,-.19],[0,-.19]]).mesh(.36);
}
const up = V(0, 1, 0);
export async function make({ body, group, tone = {}, seed }) {
  const L = new Grip(body, 'L'), R = new Grip(body, 'R'), hand = tone.mic ? tone.mic === 'hand' : hash(seed + 21) > 0.55, mic = microphone(), k = body.k, mouth = new Lump().ball('#4a1518', 0.017, [0, 0, 0], [1, 1, 0.45], [0, 0, 0], 14).mesh(0.7); group.add(mic); mouth.position.set(0, 0.079, 0.0905); body.head.add(mouth);
  const base = V(-0.05, 0, 0.36); let top = null, top0 = null;   // top0: where the microphone stands, set to this singer's mouth
  if (!hand) { const s = new Lump(), h = 1.3 * k; s.lathe('#1b1b1e', [[0, 0.024], [0.03, 0.022], [0.13, 0.012], [0.135, 0], [0, 0]]).add(new THREE.CylinderGeometry(0.0095, 0.0095, h, 12), '#b9bdc4', { at: [0, h / 2, 0] }).add(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), '#1b1b1e', { at: [0, h * 0.62, 0] }); const m = s.mesh(0.4); m.position.copy(base); group.add(m); top = V(base.x, h, base.z); }
  const clip = !hand && new Lump().add(new THREE.CylinderGeometry(0.007, 0.007, 1, 8), '#1b1b1e', { at: [0, 0.5, 0] }).mesh(0.5); if (clip) group.add(clip);
  return {
    hands: [L, R],
    play(dt, perf) {
      const { now, notes } = perf, g = perf.gesture, rest = 0.28; let last = null, next = null, first = null; for (const n of notes) { if (n.t <= now) { if (!last || n.t - last.t - last.d > rest) first = n; last = n; } else { next = n; break; } }
      const on = last && now < last.t + last.d ? last : null, gap = next ? next.t - Math.max(last ? last.t + last.d : -9, now - 9) : 9, breath = next && gap > rest ? smooth(1 - Math.abs(next.t - now - 0.22) / 0.24) : 0, ago = last ? now - last.t - last.d : 9, busy = on ? 1 : Math.max(1 - smooth(ago / 0.8), next ? 1 - smooth((next.t - now - 0.2) / 0.5) : 0);
      const high = clamp(((on || next || last)?.m ?? 60) / 30 - 1.7), loud = on ? on.v * smooth((now - on.t) / 0.08) : 0, held = on ? smooth((now - on.t - 0.35) / 0.8) : 0, shake = on && (on.art === 'vib' || on.d > 0.6) ? held * Math.sin((now - on.t) * 34) : 0;
      stance(body, perf, seed, { lean: 0.05 - 0.07 * breath + 0.05 * loud * (1 - held) - 0.05 * held * loud, foot: 'R', move: hand ? 0.7 : 0.3, turn: hand ? 1 : 0.3, side: 0.02 * Math.sin(now * 0.7 + seed) });
      // on the stand the face stays with the microphone; in the hand the microphone goes along with the face
      const to = perf.gaze ? v3(perf.gaze) : V(0.25 * Math.sin(now * 0.31 + seed), 1.55 + 0.25 * high, 3); body.look(hand ? to : to.lerp(V(0, 1.5 + 0.2 * high, 3), 0.75 * busy), clamp(body.nod, -0.2, 0.2) * (1 - 0.6 * busy) - 0.1 * breath - 0.1 * held * loud + 0.05);
      const open = clamp(0.16 * breath + (on ? 0.35 + 0.5 * loud + 0.2 * high : 0)) * (on ? 0.75 + 0.25 * smooth((now - on.t) / 0.06) : 1); mouth.scale.set(0.85 + 0.3 * high * open, Math.max(0.12, open), 1); mouth.visible = open > 0.04;
      // the head as it is about to be drawn: where the lips are
      const q = body.q.clone(), d = body.aim.clone().sub(body.neck).applyQuaternion(q.clone().invert()), face = q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(clamp(-Math.atan2(d.y - 0.12, Math.hypot(d.x, d.z)), -0.75, 0.6), clamp(Math.atan2(d.x, d.z), -1.15, 1.15), 0, 'YXZ'))), qh = body.gazeQ.clone().slerp(face, body.ease ?? 1).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), body.nod)), lips = V(0, 0.079, 0.1).multiplyScalar(k).applyQuaternion(qh).add(body.neck), ahead = V(0, 0, 1).applyQuaternion(qh);
      if (hand) {
        const away = 0.034 + 0.05 * held * loud + 0.2 * (1 - busy), axis = V(0.14, 0.62 - 0.35 * held * loud, -0.72).applyQuaternion(body.q).normalize(), p = lips.clone().addScaledVector(ahead, away).addScaledVector(axis, -0.012).add(V(-0.05, -0.16, 0).multiplyScalar(1 - busy)); mic.position.copy(p); mic.quaternion.setFromUnitVectors(up, axis);
        const at = p.clone().addScaledVector(axis, -0.108), side = V(1, 0.1, 0.25).addScaledVector(axis, -V(1, 0.1, 0.25).dot(axis)).normalize(), palm = axis.clone().cross(side).normalize(); R.set(at.addScaledVector(palm, -0.031).addScaledVector(side, -0.022), palm, side, [-0.8, -0.9, 0.1]); for (const i of [0, 1, 2, 3]) R.curl(i, 0.86); R.tip(4, p.clone().addScaledVector(axis, -0.07).addScaledVector(palm, 0.012));
      } else {
        top0 ??= lips.clone().addScaledVector(ahead, 0.045); const axis = V(0, 0.5, -0.86); mic.position.copy(top0); mic.quaternion.setFromUnitVectors(up, axis); const c = top0.clone().addScaledVector(axis, -0.1), r = c.clone().sub(top); clip.position.copy(top); clip.quaternion.setFromUnitVectors(up, r.clone().normalize()); clip.scale.y = r.length();
        const y = 1.02 * k, p = V(base.x, y, base.z); R.set(p.clone().add(V(-0.03, 0, -0.026)), [1, 0, -0.3], [0.3, 0.1, 1], [-0.8, -0.7, -0.6]); for (const i of [0, 1, 2, 3]) R.curl(i, 0.84); R.tip(4, p.clone().add(V(0.01, 0.028, -0.008)));
      }
      // the free hand: it rises with the phrase and opens on long, loud notes
      const age = first ? now - first.t : 0, lift = busy * clamp(0.25 + 0.35 * high + 0.5 * held * loud + 0.12 * Math.sin(age * 1.7 + seed)) * (perf.calm ? 0.3 : 1), wave = 0.03 * Math.sin(perf.beat * Math.PI) * busy, rise = body.at(lerp(0.25, 0.36, lift) + 0.02 * shake, lerp(-0.11, 0.36, lift) + wave, lerp(0.06, 0.36, lift));
      L.set(rise, V(-0.7, 0.1 + 0.9 * lift, 0.2 * lift), V(0.15 * lift, lerp(-1, 0.35, smooth(lift * 1.5)), 0.15 + lift), [0.7, -0.8, -0.4]); for (const i of [0, 1, 2, 3]) L.curl(i, lerp(0.32, 0.1, held * loud) + 0.05 * i); L.curl(4, 0.2); sign(body, perf, L, 1); body.nod -= 0.1 * swell(g, 'raise');
    },
    dispose() { body.head.remove(mouth); mouth.geometry.dispose(); mouth.material.dispose(); },
  };
}
