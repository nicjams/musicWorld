// Smooth figures from soft blobs: a distance field of blended ellipsoids and limbs, turned into one mesh by surface nets.
import * as THREE from 'three';

/** Ellipsoid at p with radii r. */
export const ell = (p, r) => (x, y, z) => { x -= p[0]; y -= p[1]; z -= p[2]; const a = Math.hypot(x / r[0], y / r[1], z / r[2]), b = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2])); return b < 1e-9 ? -Math.min(...r) : a * (a - 1) / b; };
/** Limb from a to b, radius ra to rb. */
export const limb = (a, b, ra, rb = ra) => { const d = b.map((v, i) => v - a[i]), l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; return (x, y, z) => { x -= a[0]; y -= a[1]; z -= a[2]; const t = Math.max(0, Math.min(1, (x * d[0] + y * d[1] + z * d[2]) / l)); return Math.hypot(x - d[0] * t, y - d[1] * t, z - d[2] * t) - ra - (rb - ra) * t; }; };
/** Soft union of parts [f, softness]. */
export const blend = (parts, k0 = 0.08) => (x, y, z) => { let s = 1e9; for (const p of parts) { const f = Array.isArray(p) ? p[0] : p, k = Array.isArray(p) ? p[1] : k0, d = f(x, y, z), h = Math.max(k - Math.abs(s - d), 0) / k; s = Math.min(s, d) - h * h * k * 0.25; } return s; };
export const mirror = (f) => (x, y, z) => f(Math.abs(x), y, z);
/** Where a ray from o along d meets the figure. */
export function hit(f, o, d) { const l = Math.hypot(...d), u = d.map((v) => v / l), p = [...o]; for (let i = 0; i < 60; i++) { const s = f(...p); if (s < 0.004) break; for (let k = 0; k < 3; k++) p[k] += u[k] * s * 0.8; } return p; }

export function sculpt(f, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), pos = [], idx = [], id = new Int32Array(V.length).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const e = (a, b, c0, a1, b1, c1) => { const p = V[at(i + a, j + b, k + c0)], q = V[at(i + a1, j + b1, k + c1)]; if ((p < 0) === (q < 0)) return; const t = p / (p - q); x += a + (a1 - a) * t; y += b + (b1 - b) * t; z += c0 + (c1 - c0) * t; c++; };
    for (const a of [0, 1]) for (const b of [0, 1]) { e(0, a, b, 1, a, b); e(a, 0, b, a, 1, b); e(a, b, 0, a, b, 1); } if (!c) continue; id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = V[at(i, j, k)] < 0, q = (b, p, r, s, t) => { if (a === b) return; const w = [p, r, s, t].map((m) => id[m]); if (w.some((m) => m < 0)) return; if (a) idx.push(w[0], w[1], w[2], w[0], w[2], w[3]); else idx.push(w[0], w[2], w[1], w[0], w[3], w[2]); };
    q(V[at(i + 1, j, k)] < 0, at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k)); q(V[at(i, j + 1, k)] < 0, at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k), at(i, j, k - 1)); q(V[at(i, j, k + 1)] < 0, at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
  }
  // flip the winding if it came out inside-out, and take normals from the field so the surface shades smoothly
  const nor = new Float32Array(pos.length), E = h * 0.4, up = new THREE.Vector3(); for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]; up.set(f(x + E, y, z) - f(x - E, y, z), f(x, y + E, z) - f(x, y - E, z), f(x, y, z + E) - f(x, y, z - E)).normalize(); nor.set([up.x, up.y, up.z], i); }
  const P = (i) => new THREE.Vector3(...pos.slice(i * 3, i * 3 + 3)), A = P(idx[0]), g = P(idx[1]).sub(A).cross(P(idx[2]).sub(A)); if (g.dot(new THREE.Vector3(...nor.slice(idx[0] * 3, idx[0] * 3 + 3))) < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setIndex(idx); return G;
}
