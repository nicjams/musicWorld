// Alto and tenor saxophone, on a strap, a little to the player's right. The first half of this file is what all the wind
// and brass props share: making the Lily models light enough for a stage, hands that find their keys, breath and posture.
import * as THREE from 'three';
import { Lump, SIZE, V } from '../body.js';
import { alive, around, clamp, hash, lerp, smooth } from '../motion.js';

/** The neighbors' models: the one place that says where they are. */
export const lily = (path) => import('../../../instruments/' + path);
const { PI } = Math, X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), quat = () => new THREE.Quaternion(), pause = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
export const turn = (x = 0, y = 0, z = 0, order = 'YXZ') => quat().setFromEuler(new THREE.Euler(x, y, z, order));
/** Turn that takes the axes x, y, z of a model to these directions. */
export const axes = (x, y, z) => quat().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));
export const mm = (p) => V(p[0], p[1], p[2]).multiplyScalar(0.001);

// ---------------------------------------------------------------- a light copy of a heavy model
/** Edges are folded away where that moves the surface least (Garland and Heckbert's quadrics), until about `goal` triangles are left. */
async function thin(P, F, goal) {
  const n = P.length / 3, Q = new Float64Array(n * 10), dead = new Uint8Array(F.length / 3), busy = new Uint8Array(n), start = new Int32Array(n + 1), at = new Int32Array(n), of = new Int32Array(F.length); let live = dead.length, clock = performance.now();
  const plane = (i, a, b, c, d, w) => { const q = i * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; };
  const cost = (i, j) => { const x = P[j * 3], y = P[j * 3 + 1], z = P[j * 3 + 2], q = i * 10, r = j * 10, s = (k) => Q[q + k] + Q[r + k]; return s(0) * x * x + s(4) * y * y + s(7) * z * z + s(9) + 2 * (s(1) * x * y + s(2) * x * z + s(3) * x + s(5) * y * z + s(6) * y + s(8) * z); };
  const N = [0, 0, 0], normal = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; N[0] = uy * vz - uz * vy; N[1] = uz * vx - ux * vz; N[2] = ux * vy - uy * vx; const l = Math.hypot(...N); if (l > 1e-12) { N[0] /= l; N[1] /= l; N[2] /= l; } return l; };
  const link = () => { start.fill(0); for (let f = 0; f < dead.length; f++) if (!dead[f]) for (let k = 0; k < 3; k++) start[F[f * 3 + k] + 1]++; for (let i = 0; i < n; i++) { start[i + 1] += start[i]; at[i] = start[i]; } for (let f = 0; f < dead.length; f++) if (!dead[f]) for (let k = 0; k < 3; k++) of[at[F[f * 3 + k]]++] = f; };
  const has = (f, i) => F[f * 3] === i || F[f * 3 + 1] === i || F[f * 3 + 2] === i;
  link();
  for (let f = 0; f < dead.length; f++) {
    const T = [F[f * 3], F[f * 3 + 1], F[f * 3 + 2]]; if (normal(...T) < 1e-9) { dead[f] = 1; live--; continue; } const [a, b, c] = N; for (const i of T) plane(i, a, b, c, -(a * P[i * 3] + b * P[i * 3 + 1] + c * P[i * 3 + 2]), 1);
    // an open edge holds its place
    for (let k = 0; k < 3; k++) { const i = T[k], j = T[(k + 1) % 3]; let m = 0; for (let e = start[i]; e < start[i + 1]; e++) if (has(of[e], j)) m++; if (m > 1) continue; let ex = P[j * 3] - P[i * 3], ey = P[j * 3 + 1] - P[i * 3 + 1], ez = P[j * 3 + 2] - P[i * 3 + 2]; const l = Math.hypot(ex, ey, ez) || 1; ex /= l; ey /= l; ez /= l; const x = ey * c - ez * b, y = ez * a - ex * c, z = ex * b - ey * a; for (const v of [i, j]) plane(v, x, y, z, -(x * P[i * 3] + y * P[i * 3 + 1] + z * P[i * 3 + 2]), 3); }
  }
  for (let limit = 1e-4, pass = 0; live > goal && pass < 40; limit *= 2, pass++) {
    if (performance.now() - clock > 14) { await pause(); clock = performance.now(); } link(); busy.fill(0);
    for (let f = 0; f < dead.length && live > goal; f++) for (let k = 0; k < 6 && !dead[f]; k++) {
      const i = F[f * 3 + k % 3], j = F[f * 3 + (k + (k < 3 ? 1 : 2)) % 3]; if (busy[i] || busy[j] || cost(i, j) > limit) continue; let ok = true;
      for (let e = start[i]; ok && e < start[i + 1]; e++) { const g = of[e]; if (dead[g] || has(g, j)) continue; const t = [F[g * 3], F[g * 3 + 1], F[g * 3 + 2]]; normal(...t); const [x, y, z] = N; ok = normal(...t.map((v) => (v === i ? j : v))) > 1e-7 && x * N[0] + y * N[1] + z * N[2] > 0.3; }
      if (!ok) continue; for (let e = start[i]; e < start[i + 1]; e++) { const g = of[e]; if (dead[g]) continue; if (has(g, j)) { dead[g] = 1; live--; } else for (let v = 0; v < 3; v++) if (F[g * 3 + v] === i) F[g * 3 + v] = j; }
      for (let q = 0; q < 10; q++) Q[j * 10 + q] += Q[i * 10 + q]; busy[i] = busy[j] = 1;
    }
  }
  return dead;
}
/**
 * All meshes under root as two (metal and the rest), each part of the model that moves a bone of its own.
 * parts: the groups that move. See-through extras are left out, but an engraving stays as it is.
 */
async function bake(root, parts, goal, tint) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), bone = new Map([root, ...parts].map((b, i) => [b, i])), lists = [[], []], keep = [], v = V(), m3 = new THREE.Matrix3(), m = new THREE.Matrix4(), corners = (g) => (g.index || g.attributes.position).count;
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible) return; const mat = [o.material].flat()[0]; if (mat.alphaMap) keep.push(o); else if (!mat.transparent && !mat.isShaderMaterial) lists[mat.metalness > 0.5 ? 0 : 1].push([o, mat]); });
  const count = lists.map((l) => l.reduce((n, [o]) => n + corners(o.geometry), 0)), sets = [];
  for (const [which, list] of lists.entries()) {
    const n = count[which]; if (!n) { sets.push(null); continue; }
    // all corners in one frame; those at the same place, of the same part and color, are one. next: the chain of corners that share a place
    const at = new Float32Array(n * 3), nor = new Float32Array(n * 3), tag = new Int32Array(n), F = new Int32Array(n), first = new Int32Array(n), next = new Int32Array(n).fill(-1), paint = []; let size = 1024, i = 0, places = 0; while (size < n * 2) size *= 2; const table = new Int32Array(size).fill(-1), P = new Float64Array(n * 3), same = (a, b) => tag[a] === tag[b] && Math.abs(at[a * 3] - at[b * 3]) < 2e-5 && Math.abs(at[a * 3 + 1] - at[b * 3 + 1]) < 2e-5 && Math.abs(at[a * 3 + 2] - at[b * 3 + 2]) < 2e-5;
    for (const [o, mat] of list) {
      let b = o; while (!bone.has(b)) b = b.parent; m.multiplyMatrices(back, o.matrixWorld); m3.getNormalMatrix(m); const { position: p, normal: q } = o.geometry.attributes, ix = o.geometry.index, flip = m.determinant() < 0, id = paint.push([bone.get(b), tint?.(mat) || mat.color]) - 1;
      const shade = paint.findIndex((x) => x[0] === paint[id][0] && x[1].equals(paint[id][1]));
      for (let c = 0, N = corners(o.geometry); c < N; c++, i++) {
        const e = flip ? c - c % 3 + (3 - c % 3) % 3 : c, a = ix ? ix.getX(e) : e; v.fromBufferAttribute(p, a).applyMatrix4(m).toArray(at, i * 3); v.fromBufferAttribute(q, a).applyMatrix3(m3).normalize().toArray(nor, i * 3); tag[i] = shade;
        let h = (Math.imul(Math.round(at[i * 3] * 2e4), 73856093) ^ Math.imul(Math.round(at[i * 3 + 1] * 2e4), 19349663) ^ Math.imul(Math.round(at[i * 3 + 2] * 2e4), 83492791) ^ Math.imul(shade, 2654435)) & (size - 1); while (table[h] >= 0 && !same(first[table[h]], i)) h = (h + 1) & (size - 1);
        const j = table[h]; if (j < 0) { table[h] = F[i] = places; first[places] = i; for (let k = 0; k < 3; k++) P[places * 3 + k] = at[i * 3 + k] * 1000; places++; } else { F[i] = j; next[i] = next[first[j]]; next[first[j]] = i; }
      }
      if (i % 4 === 0) await pause();
    }
    const dead = await thin(P.subarray(0, places * 3), F, goal * n / (count[0] + count[1])), left = dead.reduce((a, d) => a + 1 - d, 0) * 3, pos = new Float32Array(left * 3), dir = new Float32Array(left * 3), col = new Float32Array(left * 3), own = new Uint8Array(left * 4), weight = new Uint8Array(left * 4), a = V(), b = V(), face = V(); let w = 0;
    for (let f = 0; f < dead.length; f++) {
      if (dead[f]) continue; a.fromArray(P, F[f * 3] * 3); b.fromArray(P, F[f * 3 + 1] * 3).sub(a); v.fromArray(P, F[f * 3 + 2] * 3).sub(a); face.crossVectors(b, v).normalize();
      // of the normals the place had, the one that fits this side
      for (let k = 0; k < 3; k++, w++) { const c = first[F[f * 3 + k]]; let best = 0.35; v.copy(face); for (let e = c; e >= 0; e = next[e]) { const d = nor[e * 3] * face.x + nor[e * 3 + 1] * face.y + nor[e * 3 + 2] * face.z; if (d > best) { best = d; v.fromArray(nor, e * 3); } } const [part, color] = paint[tag[c]]; for (let q = 0; q < 3; q++) pos[w * 3 + q] = at[c * 3 + q]; v.toArray(dir, w * 3); color.toArray(col, w * 3); own[w * 4] = part; weight[w * 4] = 255; }
    }
    const g = new THREE.BufferGeometry(); for (const [name, array, items, scaled] of [['position', pos, 3], ['normal', dir, 3], ['color', col, 3], ['skinIndex', own, 4], ['skinWeight', weight, 4, true]]) g.setAttribute(name, new THREE.BufferAttribute(array, items, scaled)); g.computeBoundingSphere(); g.userData.shared = true; sets.push(g);
  }
  return { sets, keep: keep.map((o) => { o.material.userData.shared = true; return [o.geometry.clone().applyMatrix4(m.multiplyMatrices(back, o.matrixWorld)), o.material]; }) };
}
// what brass reflects where a scene has no surroundings of its own: a dark room with a few soft lamps
let around360 = null; const surroundings = () => { if (around360) return around360; const w = 64, h = 32, d = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat, lamps = [[0.5, 0.88, 0.12, 0.1, 6, [1, 0.95, 0.87]], [0.25, 0.62, 0.05, 0.16, 3, [1, 0.85, 0.66]], [0.78, 0.6, 0.05, 0.16, 3, [0.7, 0.82, 1]], [0.02, 0.6, 0.04, 0.12, 2, [1, 1, 1]]]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = [0.1, 0.1, 0.12]; for (const [u, v, a, b, k, t] of lamps) { const e = Math.exp(-((((x + 0.5) / w - u) / a) ** 2) - (((y + 0.5) / h - v) / b) ** 2) * k; for (let i = 0; i < 3; i++) c[i] += e * t[i]; } c.forEach((q, i) => { d[(y * w + x) * 4 + i] = half(q); }); d[(y * w + x) * 4 + 3] = half(1); } around360 = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping); around360.minFilter = around360.magFilter = THREE.LinearFilter; around360.needsUpdate = true; return around360; };
let skins = null; const surfaces = () => (skins ||= [{ metalness: 0.95, roughness: 0.24 }, { metalness: 0, roughness: 0.42 }].map((o) => { const m = new THREE.MeshStandardMaterial({ ...o, vertexColors: true, side: THREE.DoubleSide, envMap: surroundings() }); m.userData.shared = true; return m; }));
/** A scene with surroundings of its own shows those. */
function meet(_, scene) { const m = this.material; if (scene.environment && m.envMap) { m.envMap = null; m.needsUpdate = true; } }
const baked = new Map();
/** Replaces the meshes under root by the light copy, which is made once for all players of the same kind (key). */
export async function lighten(root, { key, parts = [], goal = 17000, tint } = {}) {
  if (!baked.has(key)) baked.set(key, bake(root, parts,
    // Preserve small key cups, rods and valve details for close camera views.
    (globalThis.navigator?.hardwareConcurrency || 4) >= 6 ? Math.round(goal * 1.55) : goal, tint)); const { sets, keep } = await baked.get(key), old = [], add = (m) => { m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  root.traverse((o) => { if (o.isMesh) old.push(o); }); for (const o of old) { if (parts.includes(o)) { o.visible = false; continue; } o.removeFromParent(); if (!keep.some(([g]) => g === o.geometry)) o.geometry.dispose(); }
  root.updateMatrixWorld(true); const bones = [root, ...parts], inverse = bones.map((b) => b.matrixWorld.clone().invert().multiply(root.matrixWorld));
  sets.forEach((g, i) => { if (!g) return; const m = add(new THREE.SkinnedMesh(g, surfaces()[i])); m.userData.shared = true; m.bind(new THREE.Skeleton(bones, inverse), new THREE.Matrix4()); m.boundingSphere = g.boundingSphere.clone(); m.boundingSphere.radius *= 1.6; m.onBeforeRender = meet; });
  for (const [g, mat] of keep) { const m = add(new THREE.Mesh(g, mat)); m.userData.shared = true; m.castShadow = false; } return root;
}

// ---------------------------------------------------------------- hands
/** The measures of a drawn hand: root, bones and thickness of every finger, index to pinky, then the thumb. */
const measure = (hand) => hand.F.map(({ p, q, yaw }, i) => { const g = q.children[0].geometry; if (!g.boundingBox) g.computeBoundingBox(); const r = g.boundingBox.max.x; return { x: p.position.x, y: p.position.y, z: p.position.z, a: q.position.z, b: g.boundingBox.max.z - r * 0.9, r, yaw, free: i > 3 ? 0.8 : 0.24, low: i > 3 ? -0.5 : -0.45, high: 1.55 }; });
const S = { yaw: 0, p: 0, q: 0, miss: 0, x: 0, y: 0, z: 0 }; // what the last call of bend() found, and what is missing to the place
/** Bends finger f so that the middle of its tip is at (x, y, z), in the hand's own frame: the palm looks along -y. */
function bend(f, x, y, z) {
  x -= f.x; y -= f.y; z -= f.z; const yaw = S.yaw = clamp(Math.atan2(x, Math.max(z, 0.012)), f.yaw - f.free, f.yaw + f.free), u = x * Math.sin(yaw) + z * Math.cos(yaw), v = -y, l = Math.min(Math.hypot(u, v), (f.a + f.b) * 0.9999);
  const q = S.q = Math.min(2, Math.acos(clamp((l * l - f.a * f.a - f.b * f.b) / (2 * f.a * f.b), -1, 1))), p = S.p = clamp(Math.atan2(v, u) - Math.atan2(f.b * Math.sin(q), f.a + f.b * Math.cos(q)), f.low, f.high), w = f.a * Math.cos(p) + f.b * Math.cos(p + q), h = f.a * Math.sin(p) + f.b * Math.sin(p + q);
  S.x = x - w * Math.sin(yaw); S.y = h - v; S.z = z - w * Math.cos(yaw); S.miss = Math.hypot(S.x, S.y, S.z); return S;
}
/** Order of tips everywhere here: thumb, index, middle, ring, pinky; the drawn hand has its thumb last. */
const NTH = [4, 0, 1, 2, 3], frameOf = (palm, along, m = new THREE.Matrix4()) => { const z = along.clone().normalize(), y = palm.clone().negate(); y.addScaledVector(z, -y.dot(z)).normalize(); return m.makeBasis(y.clone().cross(z), y, z); };
/**
 * Where the palm goes so that all tips reach their places with easy fingers, a straight wrist and nothing inside the
 * instrument: a search from a first guess. Everything in the instrument's frame, meters.
 * goal: { tips: [Vector3 | null], at (knuckles), along, back, solid(p) -> distance to the surface, firm: how much the first guess counts }; arm: { shoulder, out }
 */
function fit(body, h, goal, arm) {
  const hand = body.limb[h].hand, k = hand.g.scale.x, F = measure(hand), B = body.S, rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5)(7), q0 = quat().setFromRotationMatrix(frameOf(V(...goal.back).negate(), V(...goal.along))), at0 = V(...goal.at).addScaledVector(V(0, 0, 1).applyQuaternion(q0), -0.045 * k), inv = quat(), p = V(), w = V(), e = V(), al = V(), o = V();
  const solid = (x, y, z, room, q, at) => { if (!goal.solid) return 0; p.set(x, y, z).multiplyScalar(k).applyQuaternion(q).add(at); const d = room - goal.solid(p); return d > 0 ? (d / 0.003) ** 2 : 0; };
  const cost = (at, q) => {
    let c = (goal.firm ?? 1) * (0.12 * at.distanceToSquared(at0) / 0.0009 + 0.6 * (1 - q.dot(q0) ** 2)); inv.copy(q).invert(); for (let i = 0; i < 5; i++) { const t = goal.tips[i], f = F[NTH[i]]; if (!t) continue; p.copy(t).sub(at).applyQuaternion(inv).divideScalar(k); const s = bend(f, p.x, p.y, p.z), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), pp = s.p; c += (i ? 1 : 0.5) * (s.miss / 0.0025) ** 2 + 0.25 * ((s.yaw - f.yaw) / f.free) ** 2 + (i ? 0.3 * ((s.p - 0.5) / 0.5) ** 2 + 0.3 * ((s.q - 0.75) / 0.6) ** 2 : 0.05 * s.q * s.q); c += solid(f.x + sy * f.a * Math.cos(pp), f.y - f.a * Math.sin(pp), f.z + cy * f.a * Math.cos(pp), f.r * 0.9, q, at); }
    c += solid(0, 0, 0.01, 0.017, q, at) + solid(0.026, 0, 0.03, 0.014, q, at) + solid(-0.026, 0, 0.03, 0.014, q, at) + solid(0, 0.002, -0.05, 0.02, q, at) + solid(0, 0.004, -0.12, 0.034, q, at) * 0.5;
    al.copy(Z).applyQuaternion(q); w.copy(at).addScaledVector(al, -B.palm * 1.15); e.copy(w).sub(arm.shoulder); const l = e.length(), full = B.upper + B.fore; if (l > full * 0.985) c += ((l - full * 0.985) / 0.004) ** 2; e.normalize(); o.copy(arm.out).addScaledVector(e, -arm.out.dot(e)).normalize();
    const m = Math.min(l, full * 0.998), x = (B.upper ** 2 - B.fore ** 2 + m * m) / (2 * m), r = Math.sqrt(Math.max(0, B.upper ** 2 - x * x)); o.multiplyScalar(r).addScaledVector(e, x).add(arm.shoulder); const fore = w.sub(o).normalize(); return c + 2.2 * (1 - fore.dot(al)) + 1.5 * Math.max(0, 0.6 - fore.dot(al)) ** 2 * 10;
  };
  let best = { c: Infinity }; for (let run = 0; run < 3; run++) { let at = at0.clone(), q = q0.clone(), c = cost(at, q); const N = 1500, a = V(), r = quat(), ax = V(); for (let i = 0; i < N; i++) { const s = (1 - i / N) ** 2; a.set(rnd(), rnd(), rnd()).multiplyScalar(0.09 * s + 0.003).add(at); ax.set(rnd(), rnd(), rnd()); r.setFromAxisAngle(ax.clone().normalize(), ax.length() * (1.6 * s + 0.05)).multiply(q); const d = cost(a, r); if (d < c) { c = d; at.copy(a); q.copy(r); } } if (c < best.c) best = { c, at, q }; }
  return { at: best.at, q: best.q, c: best.c };
}
const EASY = [[0.1, 0.5, 0.4], [0, 0.45, 0.6], [0, 0.5, 0.65], [0, 0.55, 0.7], [0, 0.6, 0.75]]; // a hand that holds nothing: sideways, root, joint
/** Hand h with the middle of its palm at `at`, turned by q, its tips at these places (body space); a tip of null hangs loose. */
export function lay(body, h, at, q, tips, out) {
  const hand = body.limb[h].hand, F = (hand.size ||= measure(hand)), k = hand.g.scale.x, inv = q.clone().invert(), p = V(), go = V(), E = tips.easy || EASY;
  // a key that is too far for the finger draws the whole hand along
  at = at.clone(); for (let n = 0; n < 6; n++) { let many = 0; go.set(0, 0, 0); for (let i = 0; i < 5; i++) if (tips[i]) { p.copy(tips[i]).sub(at).applyQuaternion(inv).divideScalar(k); const s = bend(F[NTH[i]], p.x, p.y, p.z), w = i ? 1 : 0.5; if (s.miss < 4e-4) continue; many += w; go.x += w * s.x; go.y += w * s.y; go.z += w * s.z; } if (go.lengthSq() < 1e-7) break; at.add(go.multiplyScalar(0.8 * k / many).applyQuaternion(q)); }
  body.reach(h, at, { palm: V(0, -1, 0).applyQuaternion(q), along: V(0, 0, 1).applyQuaternion(q), out });
  for (let i = 0; i < 5; i++) { const f = F[NTH[i]], j = hand.F[NTH[i]]; let s = null; if (tips[i]) { p.copy(tips[i]).sub(at).applyQuaternion(inv).divideScalar(k); s = bend(f, p.x, p.y, p.z); } j.p.rotation.y = s ? s.yaw : f.yaw + E[i][0]; j.p.rotation.x = s ? s.p : E[i][1]; j.q.rotation.x = s ? s.q : E[i][2]; if (s && tips.miss) tips.miss[i] = s.miss; }
}

// ---------------------------------------------------------------- time
/**
 * From one note's fingers to the next: { from, to, k, ease }. k reaches 1 exactly when the next note begins, after at most
 * `lead` seconds; ease: how far the hand has relaxed since the last note.
 */
export function change(notes, now, lead = 0.055) {
  const { last, next } = around(notes, now), ease = last ? smooth((now - last.t - last.d - 0.6) / 0.6) : 1; if (!next) return { from: last, to: null, k: 0, ease };
  const d = Math.min(lead, Math.max(0.015, (next.t - (last ? last.t : -9)) * 0.6)); return { from: last, to: next, k: smooth((now - next.t + d) / d), ease };
}
/** Between phrases: up (1 = at the lips), breath (a swell just before the first note), settle (into a long note), high and loud (around now, 0..1). */
export function phrase(perf, info) {
  const { notes, now } = perf, { last, next, on } = around(notes, now), end = last ? last.t + last.d : now - 9, rest = now - end, till = next ? next.t - now : 9, gap = Math.max(0, next ? next.t - end : 9), stay = 1 - smooth((rest - 0.25) / 0.7) * smooth((gap - 0.7) / 0.5), lift = smooth((1.1 - till) / 0.62), up = on.length ? 1 : Math.max(stay, lift);
  const span = Math.min(0.5, gap * 0.8), b = clamp((till - 0.03) / Math.max(span, 0.05)), breath = !on.length && till < span + 0.03 ? Math.sin(PI * b ** 0.7) * smooth((gap - 0.12) / 0.4) : 0, settle = on.length ? smooth((now - last.t - 0.4) / 1.6) : 0;
  let w = 0.2, high = 0.08, loud = 0.08; const [lo, hi] = info.range; for (const n of notes) { const e = 1 - Math.abs(clamp(now, n.t, n.t + n.d) - now) / 0.7; if (e <= 0) continue; w += e; high += e * clamp((n.m - lo) / (hi - lo)); loud += e * n.v; }
  return { up, breath, settle, on, last, next, high: high / w, loud: loud / w, sound: on.length ? on[on.length - 1].v : 0 };
}

// ---------------------------------------------------------------- playing
const LIPS = V(0, 0.079, 0.0965);
/** Puts the head where it will be this frame, tilted by `roll`, so that hands and instruments can follow it. Call before reaching. */
export function settleHead(body, roll) { if (body.tilt) body.gazeQ.multiply(body.tilt.invert()); body.done(); body.tilt = roll.clone(); body.gazeQ.multiply(roll); body.ease = 0; body.done(); }
/**
 * A wind player. o: {
 *   body, info, seed, root (the model, meters), lips: where the lips are on it (Vector3 in its frame), solid(p),
 *   turn: how it is held (model → body), face: how much it follows the head (0..1), swing: how far a soloist raises it (radians),
 *   away: { at: [x, y, z] of the lips point in the trunk's frame, turn } between phrases,
 *   hands: { L, R: { at, along, back (first guess), out (elbow), tips(s) → five places in the model's frame, free: false = never leaves to give a
 *     sign, places: several such guesses, each with set(s), and where(s) → which of them it is now, may be between two; shift(s): moves the palm } },
 *   move(s, perf): keys, valves, slide; stance(s) → options for alive(); legs(s); look: [yaw, pitch] while playing, frame(s): at the end }
 */
export function winds(o) {
  const { body, info, seed, root } = o, group = body.group, k = body.k, soft = { lead: 0 }, held = {}, lean = V(), M = new THREE.Matrix4(), mouth = V(), T = { L: [], R: [] }, tall = info.sit ? 0 : body.S.ankle + (body.S.thigh + body.S.shin) * 0.984 + 0.05 * k - body.S.hips + 0.02; let kept = null; group.add(root); // tall: the knees nearly straight
  const lipsNow = () => mouth.copy(LIPS).multiplyScalar(k).applyQuaternion(body.head.quaternion).add(body.head.position);
  const place = (q, at) => { root.quaternion.copy(q); root.position.copy(at).sub(lean.copy(o.lips).applyQuaternion(q)); root.updateMatrix(); return root; };
  // the hands find their places once, with the player standing at ease
  const s0 = { up: 1, breath: 0, settle: 0, on: [], high: 0.4, loud: 0.4, raise: 0, lead: 0, perf: { now: 0, notes: [], beat: 0 } };
  const look = () => (typeof o.look === 'function' ? o.look(s0) : o.look || [0, 0]), face = o.face ?? 0.5, elbow = (h) => V(...(o.hands[h].out || [h === 'R' ? -0.8 : 0.8, -0.8, -0.35]));
  for (const h of ['L', 'R']) held[h] = (o.hands[h].places || [o.hands[h]]).map((G) => {
    G.set?.(s0); body.stand({ sit: info.sit, hips: [0, tall, 0], ...o.stance?.(s0) }).rest(); body.look(ahead(body, look())); const e = body.ease; body.ease = 1; body.done(); body.ease = e; if (!G.set) o.move?.(s0); place(body.q.clone().slerp(body.head.quaternion, face).multiply(o.turn), lipsNow());
    return fit(body, h, { ...o.hands[h], ...G, tips: o.hands[h].tips(s0), solid: G.solid || o.hands[h].solid || o.solid }, { shoulder: body.at((h === 'R' ? -1 : 1) * SIZE.shoulder, 0.432, 0).applyMatrix4(root.matrix.clone().invert()), out: elbow(h).applyQuaternion(root.quaternion.clone().invert()) });
  });
  return {
    held, tips: T, root, lips: o.lips, lipsNow, state: s0, want: o.way,
    play(dt, perf) {
      // a long note, or the one before a long rest, is remembered when the list no longer has it
      const past = around(perf.notes, perf.now).last; if (past) kept = past; else if (kept && kept.t <= perf.now && perf.now - kept.t < 12) perf = { ...perf, notes: [kept, ...perf.notes] }; else kept = null;
      const s = Object.assign(s0, phrase(perf, info)), calm = perf.calm ? 0.25 : 1, g = perf.gesture, sign = g ? Math.sin(PI * clamp(g.k)) : 0; s.perf = perf; s.dt = dt; if (perf.playing === false && !s.on.length) s.up = 0; soft.lead += ((perf.lead ? 1 : 0) - soft.lead) * (1 - Math.exp(-dt * 2.5)); s.lead = soft.lead;
      s.raise = clamp((0.15 + 0.85 * s.lead) * calm * s.up * smooth((s.high - 0.35) / 0.55) * (0.35 + 0.75 * s.loud) * (0.5 + 0.7 * (perf.energy ?? 0.5)) + (g?.kind === 'raise' ? 0.9 * sign * s.up : 0), 0, 1.1); s.free = o.hands.R.free === false || !g || !/point|hold|raise/.test(g.kind) ? 0 : smooth(sign * 1.6) * (1 - smooth(s.up * 1.5));
      const st = o.stance?.(s) || {}, hips = st.hips || [0, 0, 0]; alive(body, perf, seed, { sit: info.sit, move: 0.45, foot: hash(seed + 5) < 0.5 ? 'L' : 'R', ...st, lean: (st.lean || 0) - 0.17 * s.raise + 0.035 * s.settle - 0.03 * s.breath, side: (st.side || 0) + (g?.kind === 'listen' ? 0.06 * sign : 0), hips: [hips[0], hips[1] + tall + (0.006 * s.breath - 0.01 * s.settle) * calm, hips[2] + 0.05 * s.raise * (info.sit ? 0 : 1)] });
      o.legs?.(s); body.trunk.scale.set(k * (1 + 0.012 * s.breath), k * (1 + 0.022 * s.breath), k * (1 + 0.075 * s.breath));                       // the chest fills
      // at the instrument the head keeps to it and only leans toward whom it listens to; without it, it looks round freely
      const aim = body.aim.clone(), d = aim.clone().sub(body.neck), yaw = clamp(Math.atan2(d.x, d.z) * 0.35, -0.22, 0.22) * (perf.gaze ? 1 : 0.4), [ly, lp] = look(); body.look(aim.lerp(ahead(body, [ly + yaw, lp - 0.22 * s.raise]), smooth(s.up * 1.2)), body.nod * lerp(1, 0.6, s.up));
      settleHead(body, g?.kind === 'listen' ? turn(0.1 * sign, 0, (seed % 2 ? 0.3 : -0.3) * sign) : quat());
      o.move?.(s, perf);
      // the instrument: at the lips whatever the head does, or down in the hands
      const lips = lipsNow().clone(), down = smooth(1 - s.up), goals = ['L', 'R'].map((h) => { const H = o.hands[h], P = held[h], w = P.length > 1 ? H.where(s) : 0, i = Math.min(P.length - 1, Math.floor(w)), a = P[i], b = P[Math.min(P.length - 1, i + 1)], pos = a.at.clone().lerp(b.at, w - i); return [h, H, H.shift ? pos.add(H.shift(s)) : pos, a.q.clone().slerp(b.q, w - i)]; });
      const hold = (raise) => { const q = body.q.clone().slerp(body.head.quaternion, face).multiply(o.turn).premultiply(turn(-(o.swing ?? 0.3) * raise - (st.tip || 0))), at = lips.clone(); if (down) { q.slerp(body.q.clone().multiply(o.away.turn), down); at.lerp(body.at(...o.away.at), down); at.z += 0.05 * Math.sin(PI * down) * k; } place(q, at); };
      const beyond = ([h, , pos, pq]) => { if (h === 'R' && s.free > 0.5) return null; const d = pos.clone().applyMatrix4(root.matrix).sub(V(0, 0, 1.15 * body.S.palm).applyQuaternion(pq).applyQuaternion(root.quaternion)).sub(body.at((h === 'R' ? -1 : 1) * SIZE.shoulder, 0.432, 0)), far = d.length() - (body.S.upper + body.S.fore) * 0.99; return far > 0 ? d.setLength(far) : null; };
      // it is raised no higher, and on its way down goes no farther, than both arms can follow
      hold(s.raise); if (down < 0.5 && s.raise > 0.01 && goals.some(beyond)) { let lo = 0, hi = s.raise; for (let n = 0; n < 6; n++) { const mid = (lo + hi) / 2; hold(mid); if (goals.some(beyond)) hi = mid; else lo = mid; } hold(lo); }
      if (down) for (let n = 0, w = smooth(down * 8); n < 6; n++) for (const goal of goals) { const d = beyond(goal); if (d) { root.position.addScaledVector(d, -w); root.updateMatrix(); } }
      s.down = 1 - s.up;
      for (const [h, H, pos, pq] of goals) {
        const tips = T[h]; tips.miss ||= []; tips.easy = H.easy; pos.applyMatrix4(root.matrix); pq.premultiply(root.quaternion); H.tips(s).forEach((t, j) => { tips[j] = t ? t.clone().applyMatrix4(root.matrix) : null; });
        if (h === 'R' && s.free > 0) wave(body, perf, s.free, pos, pq, tips); lay(body, h, pos, pq, tips, elbow(h));
      }
      o.frame?.(s, perf);
    },
    dispose() { root.traverse((m) => m.skeleton?.dispose()); },
  };
}
const ahead = (body, [yaw, pitch]) => body.neck.clone().add(V(Math.sin(yaw) * 2, 0.12 - 2 * Math.tan(pitch), Math.cos(yaw) * 2).applyQuaternion(turn(0, new THREE.Euler().setFromQuaternion(body.q, 'YXZ').y)));
/** The right hand leaves the instrument: points at somebody, holds up a fist, or lifts an open palm. */
function wave(body, perf, k, at, q, tips) {
  const { kind } = perf.gesture, sh = body.at(-SIZE.shoulder, 0.432, 0), to = perf.gaze ? V().copy(perf.gaze) : V(-0.6, 1.5, 2), d = to.sub(sh).normalize(); if (kind !== 'point') d.set(-0.35, kind === 'hold' ? 0.55 : 0.4, 0.7).normalize(); d.z = Math.max(d.z, 0.1); d.normalize();
  const p = sh.addScaledVector(d, (kind === 'point' ? 0.56 : 0.44) * body.k), along = kind === 'point' ? d : V(0, 1, 0.12), palm = kind === 'point' ? V(0.25, -1, 0) : kind === 'hold' ? V(0.1, 0, 1) : V(0.2, 0.7, -0.4), r = quat().setFromRotationMatrix(frameOf(palm, along)); at.lerp(p, k); q.slerp(r, k); const L = (x, y, z) => V(x, y, z).multiplyScalar(body.k).applyQuaternion(q).add(at);
  const fist = [L(0.012, -0.036, 0.03), L(0.024, -0.03, 0.022), L(0.008, -0.032, 0.022), L(-0.009, -0.03, 0.02), L(-0.024, -0.028, 0.016)], open = [L(0.06, -0.01, 0.02), L(0.034, -0.006, 0.112), L(0.01, -0.006, 0.124), L(-0.012, -0.006, 0.118), L(-0.034, -0.006, 0.09)], want = kind === 'raise' ? open : fist; if (kind === 'point') want[1] = open[1];
  want.forEach((t, i) => { tips[i] = tips[i] ? tips[i].lerp(t, k) : t; });
}

// ---------------------------------------------------------------- keyed woodwinds
const FINGER = { L: 0, R: 5 };
/**
 * A woodwind of the Lily family (lilyFlute/web/js/wind/mech.js): `sys` says where its keys are, which finger presses them and
 * the fingering of every note. Returns what winds() wants of it: root with moving keys, move, hands.
 */
export async function woodwind(sys, build, { key, goal, hover = 7, hang = {} }) {
  const root = new THREE.Group(), inner = new THREE.Group(), ids = Object.keys(sys.keys); inner.scale.setScalar(0.001); root.add(inner);
  const made = baked.has(key) ? null : build(), parts = ids.map((id) => { const g = made?.keys[id] || new THREE.Group(); g.matrixAutoUpdate = false; inner.add(g); return g; }); if (made) for (const c of [...made.root.children]) if (!parts.includes(c)) inner.add(c);
  await lighten(root, { key, parts, goal });
  const axis = ids.map((id) => ({ u: V(...sys.keys[id].u), a: V(...sys.keys[id].a) })), nothing = sys.home.map(() => ''), up = sys.transpose || 0, { lo, hi, by } = sys.chart, ways = new Map();
  /** The twelve contacts' keys for a sounding pitch: the usual fingering, the same every time. */
  const way = (n) => { if (!n) return nothing; let m = n.m + up; while (m > hi) m -= 12; while (m < lo) m += 12; if (!ways.has(m)) ways.set(m, by.get(m)?.slice().sort((a, b) => a.cost - b.cost)[0].hold || nothing); return ways.get(m); };
  const list = (h) => (h ? h.split('+') : []), on = {}, last = [], spot = V(), rest = V();
  /** Middle of fingertip f (contact 0..9) for what it holds; free fingers wait above their own keys. */
  const tip = (f, hold, lift, r, out) => { const hs = list(hold); if (hs.length) { out.set(0, 0, 0); for (const id of hs) { const t = sys.touches[id]; out.add(rest.set(...t.down).addScaledVector(spot.set(...(t.n1 || t.n)), r)); } return out.divideScalar(hs.length).multiplyScalar(0.001); } const id = sys.home[f], t = id ? sys.touches[id] : null; if (!t) { const q = sys.hands[f < 5 ? 'L' : 'R'].thumb; return out.set(...q.p).addScaledVector(spot.set(...q.n), r).multiplyScalar(0.001); } return out.set(...t.up).addScaledVector(spot.set(...t.n), r + lift).multiplyScalar(0.001); };
  const tips = (h) => (s) => { const c = s.change || { from: null, to: null, k: 0, ease: 1 }, A = way(c.from), B = way(c.to), out = []; for (let i = 0; i < 5; i++) { const f = FINGER[h] + i, r = i ? 7.4 : 8.6, a = c.ease < 1 ? A[f] : '', p = tip(f, a, hover * (1 - c.ease), r, V()); if (c.ease > 0 && a) p.lerp(tip(f, '', 0, r, V()), c.ease); if (c.k > 0) p.lerp(tip(f, B[f], hover, r, V()), c.k); out.push(p); } return out; };
  const H = (h) => { const q = sys.hands[h]; return { at: q.at.map((x) => x / 1000), along: q.along, back: q.back, tips: tips(h), ...hang[h] }; }, flat = [0, 0, 0];
  return {
    root, way, hands: { L: H('L'), R: H('R') }, solid: (p) => (flat[0] = p.x, flat[1] = p.y, flat[2] = p.z, sys.solid(flat, 1, 1)[0] + 0.0065),
    move(s) {
      const c = s.change = change(s.perf.notes, s.perf.now); for (const id in sys.touches) on[id] = 0;
      way(c.from).forEach((h) => { for (const id of list(h)) on[id] = 1 - c.ease; }); if (c.k > 0) { const b = way(c.to).flatMap(list); for (const id in on) on[id] = lerp(on[id], b.includes(id) ? 1 : 0, c.k); }
      const v = sys.moved(on); s.keys = v; ids.forEach((id, i) => { if (last[i] === v[id]) return; last[i] = v[id]; const { u, a } = axis[i], m = parts[i].matrix.makeRotationAxis(u, sys.keys[id].at(v[id])); m.setPosition(spot.copy(a).sub(rest.copy(a).applyMatrix4(m))); parts[i].matrixWorldNeedsUpdate = true; });
    },
  };
}
/** Stand-in when a neighbor's model does not load: a clay tube along y with ten pads, that hands can hold. tube: [[radius, y] ...] in meters. */
export function clay(color, tube, { pads, thumb = -0.012, lips }) {
  const L = new Lump(); L.lathe(color, tube); const r = tube[Math.floor(tube.length / 2)][0]; for (const y of pads) L.ball('#e8dcc0', 0.007, [0, y, r], [1, 1, 0.5]); const m = L.mesh(0.45), root = new THREE.Group(); root.add(m);
  const tips = (ys, side) => (s) => { const c = s.change || { k: 0 }, n = c.k > 0.5 ? c.to : c.from, code = n ? Math.floor(hash(n.m) * 16) : 15; return [V(side * 0.004, ys[0] + thumb, -r - 0.009), ...ys.map((y, i) => V(0, y, r + 0.01 + (code >> i & 1 ? 0 : 0.007)))]; };
  const hand = (ys, s) => ({ at: [s * 0.08, (ys[1] + ys[2]) / 2, 0.01], along: [-s, 0.1, 0.1], back: [s * 0.5, 0.2, 0.8], tips: tips(ys, s) });
  return { root, lips, hands: { L: hand(pads.slice(0, 4), 1), R: hand(pads.slice(4), -1) }, solid: (p) => Math.hypot(p.x, p.z) - r, move(s) { s.change = change(s.perf.notes, s.perf.now); } };
}

// ---------------------------------------------------------------- the saxophone
/** A strap round the neck and down the chest, its two ends running to the instrument's ring. */
export function strap(group, body, color = '#17171b') {
  const w = body.o.build, k = body.k, chest = 0.123 * w, way = [[0.05, 0.395, chest], [0.053, 0.45, chest - 0.012], [0.058, 0.488, 0.066], [0.06, 0.512, 0.02], [0.04, 0.522, -0.045], [0, 0.522, -0.066]], P = (s, p) => V(s * p[0], p[1], p[2]), L = new Lump();
  const band = (l, a, b) => { const d = b.clone().sub(a), n = d.length(), e = new THREE.Euler().setFromQuaternion(quat().setFromUnitVectors(Y, d.divideScalar(n))); l.pill(color, 0.0045, n, a.clone().lerp(b, 0.5).toArray(), [e.x, e.y, e.z], [1.3, 1, 1]); };
  for (const s of [1, -1]) way.slice(1).forEach((p, i) => band(L, P(s, way[i]), P(s, p))); const collar = L.mesh(0.9), one = new Lump().pill(color, 0.0045, 0.99, [0, 0.5, 0], [0, 0, 0], [1.3, 1, 1]).mesh(0.9), ends = [one, one.clone()]; group.add(collar, ...ends);
  return (at) => { collar.position.copy(body.hip); collar.quaternion.copy(body.q); collar.scale.copy(body.trunk.scale); ends.forEach((m, i) => { const a = P(i ? -1 : 1, way[0]).multiply(collar.scale).applyQuaternion(body.q).add(body.hip), d = at.clone().sub(a), l = d.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(Y, d.divideScalar(l)); m.scale.set(1, l, 1); }); };
}
export async function make({ body, group, instrument, info, tone, seed }) {
  const tenor = instrument === 'tenor'; let I, lips, ring;
  try {
    const [{ sax }, { sax3d }] = await Promise.all([lily('lilySax/web/js/sax.js'), lily('lilySax/web/js/body.js')]), sys = sax({ horn: instrument }), finish = tone?.finish || 'gold'; I = await woodwind(sys, () => sax3d(sys, { finish }), { key: 'sax' + instrument + finish, goal: 15000, hang: { R: { out: [-0.95, -0.55, -0.3] } } });
    const { end, dir } = sys.neck, long = { alto: 78, tenor: 88 }[instrument] - 14, m = sys.marks, r = sys.body.at((m.LH + m.RH) / 2 + 6, 180, 12).p; lips = mm(end).addScaledVector(V(...dir), long / 1000); ring = mm(r);
  } catch (e) { console.warn('sax: clay instead', e); I = clay('#d9a441', [[0.012, 0.2], [0.03, -0.35], [0.075, -0.5]], { pads: [0.12, 0.09, 0.06, 0.03, -0.09, -0.12, -0.15, -0.18] }); lips = V(-0.1, 0.24, -0.12); ring = V(0, 0, -0.03); }
  const hang = strap(group, body), at = V();
  return winds({
    body, info, seed, ...I, lips, face: 0.3, swing: 0.32, look: [0, 0.06],
    turn: tenor ? turn(0.2, -PI / 4 + 0.1, -0.2, 'ZXY') : turn(0.14, -PI / 4 + 0.1, -0.1, 'ZXY'), stance: () => ({ lean: 0.02, twist: -0.06 }),
    away: { at: [tenor ? -0.01 : -0.02, 0.5, 0.23], turn: tenor ? turn(0.2, -PI / 4 - 0.1, -0.2, 'ZXY') : turn(0.12, -PI / 4 - 0.1, -0.12, 'ZXY') },
    frame: () => hang(at.copy(ring).applyMatrix4(I.root.matrix)),
  });
}
