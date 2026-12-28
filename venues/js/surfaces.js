// Every solid surface in a venue, sorted into a grid of boxes, so a ray finds what it hits in a few microseconds. The light
// show traces each beam and laser with it, every frame. Hair-thin things (truss, wires, rails) and leaves let light through.
import * as THREE from 'three';

export class Surfaces {
  /** list: [{ pos: Float32Array of world positions, idx: index array or null }]; far: how far from the stage to look. */
  constructor(list, far = 120) {
    const T = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
    for (const { pos: P, idx } of list) { const n = idx ? idx.length : P.length / 3; for (let i = 0; i + 2 < n; i += 3) {
      for (const [k, v] of [[0, a], [1, b], [2, c]]) { const j = (idx ? idx[i + k] : i + k) * 3; v[0] = P[j]; v[1] = P[j + 1]; v[2] = P[j + 2]; }
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (!(nx * nx + ny * ny + nz * nz > 1e-9)) continue; let out = false;
      for (let k = 0; k < 3; k++) { const m = Math.min(a[k], b[k], c[k]), M = Math.max(a[k], b[k], c[k]); if (m > far || M < -far) out = true; } if (out) continue;
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a[k], b[k], c[k]); hi[k] = Math.max(hi[k], a[k], b[k], c[k]); } T.push(a[0], a[1], a[2], ux, uy, uz, vx, vy, vz);
    } }
    this.n = T.length / 9; this.T = new Float32Array(T); if (!this.n) return; for (let k = 0; k < 3; k++) { lo[k] = Math.max(lo[k], -far) - 0.01; hi[k] = Math.min(hi[k], far) + 0.01; }
    const vol = (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]), h = this.h = Math.cbrt(vol / Math.min(260000, Math.max(4000, this.n * 2))), N = this.N = lo.map((v, k) => Math.max(1, Math.ceil((hi[k] - v) / h))); this.lo = lo; this.hi = hi; const cells = N[0] * N[1] * N[2], count = new Uint32Array(cells + 1), t = this.T, F = Math.floor;
    const each = (i, f) => { const o = i * 9, p = [t[o], t[o + 1], t[o + 2]], q0 = [0, 0, 0], q1 = [0, 0, 0]; for (let k = 0; k < 3; k++) { const x = p[k], y = x + t[o + 3 + k], z = x + t[o + 6 + k]; q0[k] = Math.max(0, F((Math.min(x, y, z) - lo[k]) / h)); q1[k] = Math.min(N[k] - 1, F((Math.max(x, y, z) - lo[k]) / h)); }
      const nx = t[o + 4] * t[o + 8] - t[o + 5] * t[o + 7], ny = t[o + 5] * t[o + 6] - t[o + 3] * t[o + 8], nz = t[o + 3] * t[o + 7] - t[o + 4] * t[o + 6], R = h * 0.501 * (Math.abs(nx) + Math.abs(ny) + Math.abs(nz)), one = (q1[0] - q0[0]) + (q1[1] - q0[1]) + (q1[2] - q0[2]) < 2;
      for (let z = q0[2]; z <= q1[2]; z++) for (let y = q0[1]; y <= q1[1]; y++) for (let x = q0[0]; x <= q1[0]; x++) { if (!one && Math.abs((lo[0] + (x + 0.5) * h - p[0]) * nx + (lo[1] + (y + 0.5) * h - p[1]) * ny + (lo[2] + (z + 0.5) * h - p[2]) * nz) > R) continue; f(x + N[0] * (y + N[1] * z)); } };
    for (let i = 0; i < this.n; i++) each(i, (q) => count[q + 1]++); for (let i = 0; i < cells; i++) count[i + 1] += count[i]; const at = count.slice(), L = new Uint32Array(count[cells]); for (let i = 0; i < this.n; i++) each(i, (q) => { L[at[q]++] = i; }); this.start = count; this.L = L; this.seen = new Uint32Array(this.n); this.tag = 0;
  }
  /** Distance along the unit direction d from o to the first surface past t0, or -1. Leaves the surface's normal, facing back along the ray, in n. */
  cast(o, d, n, t0 = 0, max = 1e9) {
    if (!this.n) return -1; const { lo, hi, h, N, T, L, start, seen } = this, O = [o.x, o.y, o.z], D = [d.x, d.y, d.z]; let a = t0, b = max; for (let k = 0; k < 3; k++) { if (Math.abs(D[k]) < 1e-9) { if (O[k] < lo[k] || O[k] > hi[k]) return -1; continue; } let p = (lo[k] - O[k]) / D[k], q = (hi[k] - O[k]) / D[k]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); } if (a > b) return -1;
    const c = [0, 0, 0], st = [0, 0, 0], nx = [0, 0, 0], dt = [0, 0, 0]; for (let k = 0; k < 3; k++) { c[k] = Math.max(0, Math.min(N[k] - 1, Math.floor((O[k] + D[k] * (a + 1e-6) - lo[k]) / h))); st[k] = Math.sign(D[k]); dt[k] = st[k] ? h / Math.abs(D[k]) : 1e30; nx[k] = st[k] ? (lo[k] + (c[k] + (st[k] > 0 ? 1 : 0)) * h - O[k]) / D[k] : 1e30; }
    const tag = ++this.tag; let best = max, hit = -1;
    for (;;) {
      const q = c[0] + N[0] * (c[1] + N[1] * c[2]); for (let i = start[q]; i < start[q + 1]; i++) { const m = L[i]; if (seen[m] === tag) continue; seen[m] = tag; const e = m * 9, ux = T[e + 3], uy = T[e + 4], uz = T[e + 5], vx = T[e + 6], vy = T[e + 7], vz = T[e + 8], px = D[1] * vz - D[2] * vy, py = D[2] * vx - D[0] * vz, pz = D[0] * vy - D[1] * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue; const f = 1 / det, sx = O[0] - T[e], sy = O[1] - T[e + 1], sz = O[2] - T[e + 2], u = f * (sx * px + sy * py + sz * pz); if (u < -1e-5 || u > 1.00001) continue; const rx = sy * uz - sz * uy, ry = sz * ux - sx * uz, rz = sx * uy - sy * ux, v = f * (D[0] * rx + D[1] * ry + D[2] * rz); if (v < -1e-5 || u + v > 1.00001) continue; const t = f * (vx * rx + vy * ry + vz * rz); if (t > t0 && t < best) { best = t; hit = e; } }
      const k = nx[0] < nx[1] ? (nx[0] < nx[2] ? 0 : 2) : nx[1] < nx[2] ? 1 : 2; if (hit >= 0 && best <= nx[k]) break; if (nx[k] > b) break; c[k] += st[k]; if (c[k] < 0 || c[k] >= N[k]) break; nx[k] += dt[k];
    }
    if (hit < 0) return -1; const e = hit; n.set(T[e + 4] * T[e + 8] - T[e + 5] * T[e + 7], T[e + 5] * T[e + 6] - T[e + 3] * T[e + 8], T[e + 3] * T[e + 7] - T[e + 4] * T[e + 6]).normalize(); if (n.dot(d) > 0) n.negate(); return best;
  }
}

/** The surfaces of a finished kit: its merged geometry, plus the single meshes a venue added (domes, screens, terrain). */
export function surfaces(kit, group, far) {
  const list = kit.solids; kit.solids = null; for (const m of group.children) { if (!m.isMesh || m.isInstancedMesh || m.userData.solid && m.userData.merged || !m.geometry.attributes.position) continue; const q = m.material; if (Array.isArray(q) || (q.transparent && !m.userData.water) || q.depthWrite === false && !m.userData.water) continue; m.updateMatrix(); const g = m.geometry, P = g.attributes.position, out = new Float32Array(P.count * 3), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrix); out.set([v.x, v.y, v.z], i * 3); } list.push({ pos: out, idx: g.index?.array || null }); }
  return new Surfaces(list, far);
}
