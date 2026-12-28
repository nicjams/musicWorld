// What all players do besides playing: breathe, sway, tap a foot, nod, look at each other, give a sign.
import { V } from './body.js';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** 1 on the beat, falling quickly. */
export const pulse = (beat, sharp = 5) => Math.exp(-(beat - Math.floor(beat)) * sharp);
/** The notes around now: { last, next, on: [sounding], since, till } in seconds. */
export function around(notes, now) { let last = null, next = null; const on = []; for (const n of notes) { if (n.t <= now) { last = n; if (n.t + n.d > now) on.push(n); } else { next = n; break; } } return { last, next, on, since: last ? now - last.t : 9, till: next ? next.t - now : 9 }; }

/**
 * The living part of a player's stance. Returns what body.stand() wants, and taps a foot. Call once a frame, before
 * reaching for the instrument. o: { sit, lean, side, twist, hips, foot: 'L' | 'R' | null (which one taps), move: how much he moves, 0..1 }
 */
export function alive(body, perf, seed, o = {}) {
  const { beat, energy = 0.5, calm } = perf, m = (calm ? 0.15 : 1) * (o.move ?? 0.6) * (0.4 + 0.8 * energy), t = perf.now, s = hash(seed) * 6.28, half = beat / 2 + hash(seed + 3) * 0.25;
  const stance = { sit: o.sit || 0, hips: o.hips || [0, 0, 0], lean: (o.lean || 0) + 0.012 * Math.sin(t * 1.4 + s) + 0.03 * m * (1 - pulse(beat, 3)), side: (o.side || 0) + 0.035 * m * Math.sin(Math.PI * half * 2 + s), twist: (o.twist || 0) + 0.06 * m * Math.sin(Math.PI * half + s), sway: o.sit ? 0 : 0.028 * m * Math.sin(Math.PI * half * 2 + s) };
  const g = perf.gesture; if (g?.kind === 'listen') stance.side += 0.1 * Math.sin(Math.PI * clamp(g.k)); body.stand(stance).rest();
  if (o.foot && !calm) { const up = perf.playing === false ? 0 : 0.35 * clamp(0.4 + energy) * (1 - smooth(pulse(beat, 2.6) * 1.35)), f = body.f[o.foot]; body.step(o.foot, f.at, { toe: up, out: f.out }); }
  const nodding = (calm ? 0.03 : 0.10) * (0.3 + energy) * pulse(beat, 3.2) * (hash(seed + 7) * 0.8 + 0.4); let nod = nodding, at = perf.gaze || null;
  if (g) { const k = Math.sin(Math.PI * clamp(g.k)); if (g.kind === 'nod') nod += 0.34 * k; else if (g.kind === 'raise') nod -= 0.2 * k; else if (g.kind === 'no') at = (at || V(0, 1.5, 2)).clone().add(V(0.5 * Math.sin(g.k * 25), 0, 0)); }
  body.look(at || V(0.25 * Math.sin(t * 0.23 + s), 1.1 + 0.25 * Math.sin(t * 0.17 + s * 2), 1.6), nod); return stance;
}
