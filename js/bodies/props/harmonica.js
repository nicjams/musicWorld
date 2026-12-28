// The harmonica: the left hand has it between index finger and thumb, the right closes the cup behind it and opens for the wah.
// The harp slides along the lips to the hole of every note.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, hash, lerp, smooth } from '../motion.js';
import { change, lighten, lily, turn, winds } from './sax.js';

// places on the harp in meters (x along the holes, hole 1 at the player's left; z toward the player), after lilyHarmonica's grip.js
const LEFT = { at: [-0.0725, 0.0108, -0.0235], along: [0.985, 0.06, -0.06], back: [-0.1, 0.86, -0.5], tips: [[0.006, -0.02, 0], [0.034, 0.0182, -0.0032], [0.031, 0.0055, -0.03], [0.017, -0.01, -0.039], [-0.004, -0.021, -0.045]].map((p) => V(...p)) };
const SHUT = { at: [0.0388, -0.0014, -0.0689], along: [-0.24, 0.94, 0.06], back: [0.47, -0.01, -0.84], firm: 25 }, OPEN = { at: [0.082, -0.016, -0.1], along: [0.3, 0.88, -0.34], back: [0.9, -0.24, -0.34], firm: 25 };
const FRONT = 0.0135, PITCH = 0.0075;
export async function make({ body, info, seed }) {
  let root, hole = (m) => 1 + clamp((m - 60) / 36) * 9;
  try {
    const [{ Harmonica }, { waysTo, effort, C_HARP }] = await Promise.all([lily('lilyHarmonica/web/js/harmonica3d.js'), lily('lilyHarmonica/web/js/tuning.js')]), guess = hole, wood = new THREE.Color('#a4572f'); root = await lighten(new Harmonica('marine').group, { key: 'harmonica', goal: 5000, tint: (m) => (m.map && m.metalness < 0.5 ? wood : null) });
    hole = (m) => waysTo(m, C_HARP).sort((a, b) => effort(a) - effort(b))[0]?.hole ?? guess(m);
  } catch (e) { console.warn('harmonica: clay instead', e); root = new THREE.Group(); root.add(new Lump().box('#a4572f', 0.1, 0.008, 0.027, [0, 0, 0]).box('#d8dade', 0.096, 0.02, 0.022, [0, 0, -0.002]).mesh(0.4)); }
  const lips = V(0, 0, FRONT - 0.002), flat = [[0, 0.1, 0.2], [0, 0.3, 0.42], [0, 0.3, 0.45], [0, 0.32, 0.5], [0, 0.34, 0.55]], box = (p) => { const x = Math.abs(p.x) - 0.05, y = Math.abs(p.y) - 0.0105, z = Math.abs(p.z) - FRONT; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)); };
  return winds({
    body, info, seed, root, lips, solid: box, face: 0.9, swing: 0.12, look: [0, 0.08], turn: turn(0.12).multiply(turn(0, Math.PI)), stance: () => ({ lean: 0.05 }), away: { at: [0.0, 0.34, 0.22], turn: turn(0.35, 0.1, 0).multiply(turn(0, Math.PI)) },
    move(s) {
      const { notes, now } = s.perf, c = s.change = change(notes, now, 0.07), a = c.from ? hole(c.from.m) : 5.5, b = c.to ? hole(c.to.m) : a; lips.x = (lerp(lerp(a, 5.5, c.ease), b, c.k) - 5.5) * PITCH;
      // the cup: opens just after the note speaks; on long notes it opens and closes with the beat
      const n = s.on[s.on.length - 1], u = n ? now - n.t : 0, shut = n ? smooth((n.t + n.d - now) / 0.08) : 0, long = n && (n.d > 0.38 || /vib|bend/.test(n.art)) ? smooth((u - 0.12) / 0.25) : 0; s.wah = n ? shut * lerp(smooth(u / 0.13) * (0.15 + 0.75 * hash(Math.round(n.t * 8))), 0.5 - 0.5 * Math.cos(Math.PI * 2 * (s.perf.beat || 0) * 3), long) : 0;
    },
    hands: { L: { ...LEFT, firm: 4, out: [0.85, -1, 0.15], tips: () => LEFT.tips }, R: { out: [-0.7, -1, 0], easy: flat, places: [SHUT, OPEN], where: (s) => s.wah || 0, tips: (s) => [V(0.043, -0.0193, -0.0077).lerp(V(0.06, -0.026, -0.026), s.wah || 0), null, null, null, null] } },
  });
}
