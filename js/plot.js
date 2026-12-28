// The stage plot: where everybody stands. Each player has an ideal place (drums behind, big keyboards at the sides, the
// front line in a shallow arc); a short search then moves people until nobody stands in anybody else, everyone is on the
// stage, and faces are not hidden behind the ones in front. The audience is toward +z.
import { INSTRUMENTS } from './instruments.js';
import { clamp, dice } from './mind/theory.js';

/** Half the room somebody takes: [across, deep], meters. */
export function foot(id) { const i = INSTRUMENTS[id], w = i.wide / 2; return id === 'steinway' ? [1.35, 0.8] : i.prop === 'drums' ? [1.2, 0.95] : i.prop === 'percussion' ? [0.78, 0.6] : i.family === 'keys' ? [w * 0.95, 0.68] : i.family === 'mallets' ? [w * 0.95, 0.7] : i.prop === 'harp' ? [0.75, 0.6] : i.prop === 'steel' ? [0.62, 0.6] : i.wide > 1.4 ? [0.62, 0.5] : [0.46, 0.4]; }
const front = (i) => (i.prop === 'voice' ? 0 : i.roles[0] === 'lead' ? 1 : i.roles[0] === 'bass' ? 3 : 2);

/**
 * list: [{ id, instrument }]; room: { w: width of the stage, z0: its front edge, z1: its back, on(x, z): is that still stage? }.
 * Returns Map id -> { x, z, face }.
 */
export function plot(list, { w, z0, z1, on = () => true }, seed = 7) {
  const r = dice(seed), half = w / 2, P = list.map((p) => { const i = INSTRUMENTS[p.instrument], [a, b] = foot(p.instrument); return { p, i, a, b, back: i.family === 'drums', side: !(i.family === 'drums') && a > 0.78, head: p.instrument === 'steinway' ? -a * 0.62 : 0 }; }), deep = z0 - z1, line = z0 - Math.min(1.5, 0.3 * deep), rear = z1 + 1.0;
  // the ideal
  const B = P.filter((q) => q.back), Si = P.filter((q) => q.side), F = P.filter((q) => !q.back && !q.side).sort((a, b) => front(a.i) - front(b.i)), row = []; let x = -B.reduce((s, q) => s + q.a, 0); for (const q of B) { q.x = x + q.a; q.z = rear; x += 2 * q.a; } Si.forEach((q, k) => { q.x = (k % 2 ? 1 : -1) * Math.max(0, Math.min(half - q.a, 2.2 + 1.3 * (k >> 1) + q.a * 0.6)); q.z = line - 0.6 - 0.5 * (k >> 1); }); F.forEach((q, k) => (k % 2 ? row.push(q) : row.unshift(q))); const gap = Math.min(B.length ? 2.3 : 1.45, Math.max(0.95, (w - 1) / Math.max(1, row.length + 1.2 * Si.length))), rows = row.length * 0.95 > w - 0.6 ? 2 : 1, per = Math.ceil(row.length / rows); row.forEach((q, k) => { const n = Math.min(per, row.length - per * Math.floor(k / per)), u = (k % per) - (n - 1) / 2; q.x = u * gap + (Si.length === 1 ? 0.7 : 0) + (k >= per ? 0.45 : 0); q.z = line - 0.12 * Math.abs(u) - (k >= per ? 1.0 : 0); });
  for (const q of P) { q.ix = q.x; q.iz = q.z; }
  const lap = (a, A, b, B2) => Math.max(0, A + B2 - Math.abs(a - b)), cost = (q, X, Z) => { let c = 0.05 * Math.abs(X - q.ix) + 0.09 * Math.abs(Z - q.iz); c += 9 * Math.max(0, Math.abs(X) + q.a - half - 0.05) + 9 * Math.max(0, Z + q.b * 0.8 - z0) + 6 * Math.max(0, z1 + q.b * 0.7 - Z); if (!on(X, Z)) c += 6; if (!on(X - q.a * 0.8, Z) || !on(X + q.a * 0.8, Z)) c += 3; for (const o of P) { if (o === q) continue; const ox = lap(X, q.a, o.x, o.a), oz = lap(Z, q.b, o.z, o.b); if (ox && oz) c += 1.2 + 6 * ox * oz + Math.min(ox, oz) * 2.5; const d = Math.abs(X + q.head - o.x - o.head), near = 0.62; if (d < near && Math.abs(Z - o.z) > 0.25) c += 1.4 * (1 - d / near) * (q.back || o.back ? 0.8 : 1.1); } return c; };
  for (let k = 0; k < 5200 && P.length; k++) { const q = P[r.int(P.length)], T = 1 - k / 5200, s = 0.1 + 1.6 * T, X = clamp(q.x + s * (r() - 0.5) * 2, -half, half), Z = clamp(q.z + s * (r() - 0.5) * 1.3, z1, z0), d = cost(q, X, Z) - cost(q, q.x, q.z); if (d < 0 || r() < Math.exp(-d / (0.02 + 0.25 * T * T))) { q.x = X; q.z = Z; } }
  return new Map(P.map((q) => [q.p.id, { x: q.x, z: q.z, face: -clamp(q.x / Math.max(2.5, half), -1, 1) * 0.4 }]));
}
/** How good a plot is: worst overlap (m), people off the stage, hidden faces. For the test. */
export function judge(list, at, { w, z0, z1 }) { let over = 0, off = 0, hidden = 0; const l = list.map((p) => ({ ...at.get(p.id), f: foot(p.instrument), h: p.instrument === 'steinway' ? -0.84 : 0 })); l.forEach((q, i) => { if (Math.abs(q.x) + q.f[0] * 0.7 > w / 2 + 0.1 || q.z > z0 || q.z < z1) off++; for (const o of l.slice(i + 1)) { const x = q.f[0] + o.f[0] - Math.abs(q.x - o.x), z = q.f[1] + o.f[1] - Math.abs(q.z - o.z); if (x > 0 && z > 0) over = Math.max(over, Math.min(x, z)); if (Math.abs(q.x + q.h - o.x - o.h) < 0.33) hidden++; } }); return { over, off, hidden }; }
