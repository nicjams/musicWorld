// What drums, keyboards, mallets and touch surfaces have in common: notes dealt out to two hands a moment before they
// sound, the way of a hand from one stroke to the next, fingertips that land where they are told, a stance that leans
// far enough, and instruments of the neighbors made light enough for a stage.
//
// Spaces: a "place" is a group with the player's feet at its origin, facing +z; the player's right is -x.
// An instrument of ../keysStation has x to the player's right and z toward the player, so it is turned half around.
import * as THREE from 'three';
import { Lump, SIZE, V } from '../body.js';
import { alive, clamp, lerp, smooth } from '../motion.js';

export const S = (h) => (h === 'R' ? -1 : 1);              // the side of the body a hand is on, along x
export const ease = (x) => { x = clamp(x); return Math.min(1, x * x * x * (x * (6 * x - 15) + 10)); }, arch = (k) => Math.sqrt(Math.max(0, Math.sin(Math.PI * k)));
export const mix = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
const AHEAD = 0.65, KEEP = 4;                              // a note is given to a hand this long before it sounds, and remembered this long after

// ---------------------------------------------------------------- who plays what
/**
 * Deals notes to hands as they come into view: only the next AHEAD seconds are decided, with everything known beyond
 * them taken into account, and what is decided stays. choose(group, state, next) lists the ways to play the notes that
 * start together: [{ cost, state, give: [[note, { h, ... }]] }].
 */
export class Share {
  constructor(start, choose, { beam = 16, chord = 0.03 } = {}) { Object.assign(this, { start, choose, beam, chord }); this.reset(); }
  reset() { this.state = this.start(); this.hits = []; this.seen = new Map(); this.last = null; }
  /** This player's hits from the last seconds to a moment ahead, by time: the notes with what choose gave them; h: null for those no hand is free for. */
  read(notes, now) {
    if (this.last !== null && (now < this.last - 0.02 || now > this.last + 1)) this.reset(); this.last = now;
    const fresh = [], here = new Set(); for (const n of notes) { const k = n.t.toFixed(4) + '|' + n.m, h = this.seen.get(k); here.add(k); if (h) { h.d = n.d; h.v = n.v; h.art = n.art; } else fresh.push(n); }
    if (this.hits.length && (this.hits[0].t < now - KEEP || this.hits.some((h) => h.t > now && !here.has(h.key)))) { this.hits = this.hits.filter((h) => h.t > now - KEEP && (h.t <= now || here.has(h.key))); this.seen = new Map(this.hits.map((h) => [h.key, h])); }
    if (fresh.length && fresh[0].t < now + AHEAD) this.deal(fresh, now + AHEAD); return this.hits;
  }
  deal(notes, until) {
    const groups = []; for (const n of notes) { const g = groups[groups.length - 1]; if (g && n.t - g[0].t < this.chord) g.push(n); else if (groups.length < 7 || n.t < until) groups.push([n]); else break; }
    let ways = [{ cost: 0, state: this.state, back: null }]; const start = ways[0];
    groups.forEach((g, i) => { const next = []; for (const w of ways) for (const c of this.choose(g, w.state, groups[i + 1])) next.push({ cost: w.cost + c.cost, state: c.state, give: c.give, back: w }); next.sort((a, b) => a.cost - b.cost); ways = next.slice(0, i < groups.length - 1 ? this.beam : 1); });
    const way = []; for (let w = ways[0]; w !== start; w = w.back) way.unshift(w);
    way.forEach((w, i) => { if (groups[i][0].t >= until) return; this.state = w.state; const left = groups[i].filter((n) => !w.give.some(([m]) => m === n)).map((n) => [n, { h: null }]); for (const [n, more] of [...w.give, ...left]) { const h = { ...n, ...more, key: n.t.toFixed(4) + '|' + n.m }; this.hits.push(h); this.seen.set(h.key, h); } }); this.hits.sort((a, b) => a.t - b.t);
  }
}
/** A rolled note as the single strokes it is made of. */
export const rolled = (notes, rate = 13) => (notes.some((n) => n.art === 'roll') ? notes.flatMap((n) => (n.art === 'roll' && n.d > 0.2 ? Array.from({ length: Math.floor(n.d * rate) }, (_, i) => ({ ...n, t: n.t + i / rate, d: 1 / rate, v: n.v * (i ? 0.6 : 1) })) : [n])).sort((a, b) => a.t - b.t) : notes);
/** The octave switch of an instrument with few keys or bars: it stays until a note lies off them, then that note comes to lie near the middle. */
export function octave(o, notes, { lo, hi }) { const a = Math.min(...notes.map((n) => n.m)), b = Math.max(...notes.map((n) => n.m)); return a - 12 * o >= lo && b - 12 * o <= hi ? o : Math.round(((a + b) / 2 - (lo + hi) / 2) / 12); }
export function keyOf(m, o, { lo, hi }) { let k = m - 12 * o; while (k < lo) k += 12; while (k > hi) k -= 12; return k; }
/** The last hit at or before now and the next one after it. */
export function pair(hits, now) { let a = null, b = null; for (const h of hits) { if (h.t <= now) a = h; else { b = h; break; } } return [a, b]; }

// ---------------------------------------------------------------- the way between two strokes
/**
 * Where a hand is between stroke a and stroke b (either may be missing), as numbers to mix poses with:
 *   s     0 at a, 1 at b: it sets out at the last comfortable moment, so a stroke not known yet changes nothing
 *   lift  how high it is raised: 0 exactly at both strokes, higher for loud ones and when there is time
 *         (a stroke that is still, such as a visit to a tray, is approached quietly)
 *   idle  1 when nothing has happened for a while
 */
export function flight(a, b, now, { rest = 0.3, go = 0.5 } = {}) {
  const since = a ? now - a.t : 9, till = b ? b.t - now : 9, gap = since + till, land = Math.min(0.05, 0.2 * gap), way = Math.min(gap - Math.min(0.05, 0.12 * gap) - land, go);
  const s = b ? ease((way + land - till) / Math.max(1e-4, way)) : 0, rise = smooth(since / Math.min(0.17, 0.5 * gap)), fall = 1 - clamp(1 - till / Math.min(0.12, 0.5 * gap)) ** 2;
  const full = b && !b.still ? Math.max(0.1, clamp(gap / 0.45, 0.16, 1) * (0.35 + 0.65 * b.v) * 0.95) : rest, wind = 0.62 + 0.38 * smooth(1 - (till - 0.1) / 0.16);
  return { s, since, till, up: rise * fall, lift: rise * fall * (gap < 0.6 ? full : lerp(rest, full, smooth((0.6 - till) / 0.3))) * wind, idle: smooth((since - 1.7) / 0.9) * (1 - s) };
}
/** The pose (a list of numbers) for that flight: from a, or from home after a long rest, to b. */
export const along = (f, a, b, home) => { const from = a ? (f.idle ? mix(a, home, f.idle) : a) : home; return b ? mix(from, b, f.s) : [...from]; };

/** A sign to the others with a hand that has time for it (to point at somebody, rather the one on that side): { h, kind, k } or null. free(h): [seconds since, seconds till] its strokes. */
export class Signs {
  read(perf, free) {
    const g = perf.gesture; if (!g || !['raise', 'point', 'hold'].includes(g.kind)) { this.h = null; return null; }
    const room = (h) => { const [a, b] = free(h); return Math.min(a + 0.3, b); }; if (!this.h) { const near = g.kind === 'point' && perf.gaze?.x > 0.2 ? 'L' : 'R', far = near === 'R' ? 'L' : 'R'; this.h = Math.min(room(near), 0.8) >= Math.min(room(far), 0.8) - 0.1 ? near : far; }
    const [since, till] = free(this.h), k = Math.sin(Math.PI * clamp(g.k)) ** 0.6 * smooth((since - 0.06) / 0.3) * smooth((till - 0.12) / 0.35); return k > 0.001 ? { h: this.h, kind: g.kind, k } : null;
  }
}
/** Where a hand goes for a sign, and how it is held there. */
export function signAt(body, h, kind, gaze) {
  const s = S(h); if (kind === 'raise') return { at: body.at(s * 0.30, 0.86, 0.20), palm: V(0, -0.1, 1), along: V(s * 0.15, 1, 0.1) };
  if (kind === 'hold') return { at: body.at(s * 0.30, 0.62, 0.36), palm: V(0, 0, 1), along: V(s * 0.1, 1, 0) };
  const from = body.at(s * SIZE.shoulder, 0.42, 0), to = (gaze?.clone() || V(s * 0.6, 1.3, 2)).sub(from).normalize(); return { at: from.addScaledVector(to, 0.56), palm: V(0, -1, 0), along: to };
}

// ---------------------------------------------------------------- the player
/**
 * A stance (upright, the knees nearly straight) that brings the shoulders near enough for both hands. o: what alive() takes, and look: a point to watch when
 * nobody asks for a gaze, slide: how far the hips may move sideways. goals: [[h, middle of the palm, direction of the fingers]].
 */
export function pose(body, perf, seed, o, goals) {
  const st = alive(body, perf, seed, o.sit ? o : { ...o, hips: [o.hips[0], (o.hips[1] || 0) + 0.045, o.hips[2]] }), { aim, nod } = body, feet = { ...body.f }, max = (body.S.upper + body.S.fore) * 0.985, h0 = [...st.hips]; let slid = 0; body.stand(st);
  for (let i = 0; i < 7; i++) {
    let far = 0; for (const [h, at, way] of goals) {
      const sh = body.at(S(h) * SIZE.shoulder, 0.432, 0), d = at.clone().addScaledVector(way.clone().normalize(), -body.S.palm * 1.15).sub(sh), over = d.length() - max; if (over <= 0) continue; far = Math.max(far, over); d.normalize();
      const k = over / goals.length ** 0.3; st.lean = Math.min(0.75, st.lean + k * Math.max(0, d.z) * 1.6 + k * Math.max(0, -d.y) * 0.35); st.side = clamp(st.side - k * d.x * 1.3, -0.4, 0.4); st.twist = clamp(st.twist - S(h) * k * d.z * 1.5, -1.0, 1.0);
      slid = clamp(slid + k * d.x * 0.8, -(o.slide ?? 0.06), o.slide ?? 0.06); st.hips = [h0[0] + slid, st.hips[1] - (o.sit ? 0 : k * Math.max(0, -d.y) * 0.5), st.hips[2]];
    }
    if (far < 0.001) break; body.stand(st);
  }
  const g = perf.gesture?.kind; body.rest(); body.f = feet; body.aim = !perf.gaze && o.look && g !== 'no' ? aim.lerp(o.look, 0.25 + 0.45 * smooth(Math.sin(perf.now * 0.5 + seed * 2) * 1.5 + 0.6)) : aim; body.nod = nod; return st;
}
/** A foot whose ankle is at a point; pitch: toes down (+) or up (-), in radians. */
export function foot(body, h, ankle, pitch = 0, out) { const toe = pitch / 0.55; body.step(h, V(ankle.x, ankle.y - body.S.ankle - Math.sin(toe) * 0.1 * body.k, ankle.z), { toe, out }); }
/** The ball of a foot on a point (a pedal), heel raised by pitch. */
export function ball(body, h, on, pitch, dir) { const k = body.k, c = Math.cos(pitch), s = Math.sin(pitch), d = dir.clone().setY(0).normalize(); foot(body, h, V(on.x, on.y + (0.088 * c + 0.105 * s + 0.05 * Math.max(0, s)) * k, on.z).addScaledVector(d, -(0.105 * c - 0.088 * s) * k), pitch, d); }

/** A foot on the floor that beats time with its heel. */
export const tap = (body, h, x, z, up, dir) => ball(body, h, V(x, -0.003, z + 0.105 * body.k), up, dir);
/** Moves a place so that player and instrument together stand around the middle. */
export function center(set) { const b = new THREE.Box3().setFromObject(set), m = b.getCenter(V()); set.position.x -= m.x; set.position.z -= m.z; }

/** Feet of somebody who walks along an instrument: each stays where it is until the body has gone on. */
export class Walk {
  constructor(wide = 0.12) { this.wide = wide; this.f = {}; }
  go(body, x, z, dt, held = null) {
    for (const h of ['L', 'R']) {
      const s = S(h), goal = x + s * this.wide, q = this.f[h] ||= { x: goal, from: goal, to: goal, k: 1 }, other = this.f[h === 'L' ? 'R' : 'L']; if (h === held) continue;
      if (Math.abs(goal - q.x) > 0.5) Object.assign(q, { x: goal, to: goal, k: 1 }); else if (q.k >= 1 && Math.abs(goal - q.x) > 0.07 && (!other || other.k >= 1)) Object.assign(q, { from: q.x, to: goal + 0.4 * (goal - q.x), k: 0 });
      if (q.k < 1) { q.k = Math.min(1, q.k + dt / 0.27); q.x = lerp(q.from, q.to, smooth(q.k)); } const up = Math.sin(Math.PI * q.k); body.step(h, V(q.x, 0.045 * up, z), { toe: 0.35 * up, out: V(s * 0.22, 0, 1) });
    }
  }
}

// the fingers of body.js, index to little finger and thumb: length of both parts, and thickness
const LONG = [[0.040, 0.038, 0.0085], [0.044, 0.042, 0.0088], [0.041, 0.040, 0.0085], [0.032, 0.032, 0.0075], [0.036, 0.034, 0.0098]].map(([a, b, r]) => [a, b - r / 2, r]), M = new THREE.Matrix4(), P = V();
/** The frame of a hand that is asked for: x to the side of the palm, y out of its back, z along the fingers. */
export function handFrame(body, h, out = new THREE.Matrix4()) { const { at, palm, along: way } = body.h[h], z = way.clone().normalize(), y = palm.clone().negate(); y.addScaledVector(z, -y.dot(z)).normalize(); const k = body.k * 1.02; return out.makeBasis(y.clone().cross(z).multiplyScalar(k), y.multiplyScalar(k), z.multiplyScalar(k)).setPosition(at); }
/**
 * Bend finger i (0 index .. 3 little, 4 thumb) so that the ball of its tip is at a point. In the hand's own frame if
 * local. Returns how far it stays short, in meters.
 */
export function tip(body, h, i, p, local = false) {
  const { p: a, q } = body.limb[h].hand.F[i], [l1, l2] = LONG[i]; if (local) P.copy(p); else P.copy(p).applyMatrix4(handFrame(body, h, M).invert()); P.sub(a.position);
  const r = P.length(), l = clamp(r, 0.35 * (l1 + l2), (l1 + l2) * 0.999), bend = Math.acos(clamp((l * l - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1)), down = Math.atan2(-P.y, Math.hypot(P.x, P.z));
  a.rotation.y = Math.atan2(P.x, P.z); a.rotation.x = down - Math.atan2(l2 * Math.sin(bend), l1 + l2 * Math.cos(bend)); q.rotation.x = bend; return Math.abs(r - l) * body.k;
}
export const pad = (i) => LONG[i][2] * 1.02;               // from the middle of a fingertip to what it touches

// ---------------------------------------------------------------- lighter models
const many = (r, was) => Math.max(5, Math.min(was, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, 0.0009 / Math.max(r, 0.0018))))));     // sides of a round part that differ from round by under a millimeter
const PLAIN = {      // p: how it was made, k: how large it is drawn, r: how large it is on the stage
  CylinderGeometry: (p, k) => [p.radiusTop, p.radiusBottom, p.height, many(k * Math.max(p.radiusTop, p.radiusBottom), p.radialSegments), 1, p.openEnded || k * p.radiusTop < 0.0085, p.thetaStart, p.thetaLength], CircleGeometry: (p, k) => [p.radius, many(k * p.radius, p.segments), p.thetaStart, p.thetaLength],
  TorusGeometry: (p, k) => [p.radius, p.tube, Math.min(p.radialSegments, k * p.tube < 0.012 ? 5 : 8), many(k * p.radius, p.tubularSegments), p.arc], SphereGeometry: (p, k) => [p.radius, many(k * p.radius, p.widthSegments), Math.max(4, Math.min(p.heightSegments, many(k * p.radius, 99) >> 1)), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength],
  CapsuleGeometry: (p, k) => [p.radius, p.length, 2, many(k * p.radius, p.radialSegments)], ExtrudeGeometry: (p, k, r) => [p.shapes, { ...p.options, bevelSegments: 1, curveSegments: Math.min(p.options.curveSegments ?? 12, r < 0.1 ? 1 : 6) }],
  LatheGeometry: (p, k) => { const n = p.points.length, skip = Math.max(1, Math.round(n / 12)); return [p.points.filter((_, i) => i % skip === 0 || i === n - 1), many(k * Math.max(...p.points.map((q) => q.x)), p.segments), p.phiStart, p.phiLength]; },
  TubeGeometry: (p) => [p.path, Math.min(p.tubularSegments, 40), p.radius, Math.min(p.radialSegments, 7), p.closed],
};
const E = 1e-5;
/** The same solid with fewer sides, if it still is what its maker's parameters say, moved or stretched (and not painted anew). k0: how much larger it is shown. */
function thin(g, k0 = 1) {
  const p = g.parameters, make = p && PLAIN[g.type]; if (!make) return g; const A = g.attributes.position; if (A.count < 40) return g;
  const old = new THREE[g.type](...(g.type === 'ExtrudeGeometry' ? [p.shapes, p.options] : Object.values(p))), B = old.attributes.position; if (B.count !== A.count) return g;
  // four corners that span the solid tell how it was moved; every other point must agree
  const a = (i) => V().fromBufferAttribute(A, i), b = (i) => V().fromBufferAttribute(B, i), o = b(0), far = (f) => { let best = 0, at = 0; for (let i = 0; i < B.count; i++) { const v = f(b(i)); if (v > best) { best = v; at = i; } } return [at, best]; };
  const [i] = far((v) => v.distanceToSquared(o)), u = b(i).sub(o), [j] = far((v) => v.sub(o).cross(u).lengthSq()), w = b(j).sub(o), n = u.clone().cross(w), [k, deep] = far((v) => Math.abs(v.sub(o).dot(n))), flat = deep < 1e-9, third = flat ? n.clone() : b(k).sub(o);
  if (n.lengthSq() < 1e-20) return g; const F = new THREE.Matrix4().makeBasis(u, w, third), a0 = a(0), U = a(i).sub(a0), W = a(j).sub(a0), T = flat ? U.clone().cross(W) : a(k).sub(a0), m = new THREE.Matrix4().makeBasis(U, W, T).multiply(F.invert()).setPosition(0, 0, 0); m.setPosition(a0.sub(o.applyMatrix4(m)));
  for (let q = 0; q < B.count; q += 7) if (b(q).applyMatrix4(m).distanceToSquared(a(q)) > E * E || Math.abs((g.attributes.uv?.getX(q) ?? 0) - (old.attributes.uv?.getX(q) ?? 0)) > 1e-4) return g;
  g.computeBoundingSphere(); const made = new THREE[g.type](...make(p, k0 * Math.cbrt(Math.abs(m.determinant())), k0 * g.boundingSphere.radius)).applyMatrix4(m), I = made.index?.array;
  if (m.determinant() < 0) { if (!I) return g; for (let q = 0; q < I.length; q += 3) [I[q], I[q + 1]] = [I[q + 1], I[q]]; } return made;      // a mirrored one keeps its outside out
}

/** How much larger than its geometry a mesh is, across its length. */
function sizeOf(o) { const e = o.matrixWorld.elements, i = o.instanceMatrix?.array, len = (a, q) => Math.hypot(a[q], a[q + 1], a[q + 2]), k = (a) => Math.min(Math.max(len(a, 0), len(a, 4)), Math.max(len(a, 4), len(a, 8)), Math.max(len(a, 0), len(a, 8))); let big = i ? 0 : 1; if (i) for (let q = 0; q < i.length; q += 16) big = Math.max(big, k(i.subarray(q, q + 16))); return big * k(e); }
const BINS = { basic: null, metal: { roughness: 0.36, metalness: 0.38 }, gloss: { roughness: 0.3, metalness: 0.04 }, matt: { roughness: 0.75 } };
/**
 * Everything under root in as few meshes as possible; what is in keep (with all below it) stays as it is, what is hidden goes.
 * bend(point): moves the points of root on the way, as when legs are made longer.
 */
export function bake(root, keep = new Set(), bend = null) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), bins = new Map(), gone = [], c = new THREE.Color(), p = V(), n = V();
  const holds = (o) => { let y = false; o.traverse((q) => { y ||= q !== o && keep.has(q); }); return y; };
  const visit = (o) => {
    if (o !== root) { if (keep.has(o)) return; if (!o.visible) { gone.push(o); return; } }
    if (o.isMesh && !holds(o)) {
      const g0 = thin(o.geometry, sizeOf(o)), g = g0.index ? g0.toNonIndexed() : g0, A = g.attributes, all = !A.position ? 0 : o.isInstancedMesh ? o.count : 1, T = new THREE.Matrix4(), N = new THREE.Matrix3();
      for (const [m, first, end] of !all ? [] : Array.isArray(o.material) ? g.groups.map((q) => [o.material[q.materialIndex], q.start, q.start + q.count]) : [[o.material, 0, A.position.count]]) {
        const flat = m.isMeshBasicMaterial, own = m.map || m.envMap || (m.transparent && m.opacity < 1), kind = own ? m.uuid : (flat ? 'basic' : m.metalness > 0.45 ? 'metal' : m.roughness < 0.45 ? 'gloss' : 'matt') + (m.side === THREE.DoubleSide ? 2 : ''); if (!bins.has(kind)) bins.set(kind, { m, own, kind, p: [], n: [], c: [], uv: [] }); const bin = bins.get(kind);
        for (let i = 0; i < all; i++) {
          T.multiplyMatrices(back, o.matrixWorld); if (o.isInstancedMesh) T.multiply(M.fromArray(o.instanceMatrix.array, i * 16)); if (Math.abs(T.determinant()) < 1e-18) continue; N.getNormalMatrix(T); c.copy(m.color); if (o.instanceColor) c.multiply(new THREE.Color().fromArray(o.instanceColor.array, i * 3));
          for (let j = first; j < end; j++) { p.fromBufferAttribute(A.position, j).applyMatrix4(T); if (bend) bend(p); n.fromBufferAttribute(A.normal, j).applyMatrix3(N).normalize(); bin.p.push(p.x, p.y, p.z); bin.n.push(n.x, n.y, n.z); if (own) bin.uv.push(A.uv?.getX(j) || 0, A.uv?.getY(j) || 0); else bin.c.push(c.r, c.g, c.b); }
        }
      }
      gone.push(o); return;
    }
    for (const q of [...o.children]) visit(q);
  };
  visit(root); for (const o of gone) o.removeFromParent();
  const f32 = (a, k) => new THREE.Float32BufferAttribute(a, k);
  for (const { m, own, kind, p: at, n: up, c: tint, uv } of bins.values()) {
    if (!at.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', f32(at, 3)); g.setAttribute('normal', f32(up, 3)); let mat = m;
    if (own) g.setAttribute('uv', f32(uv, 2)); else { g.setAttribute('color', f32(tint, 3)); const two = kind.endsWith('2'), o = { vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide }, b = BINS[two ? kind.slice(0, -1) : kind]; mat = b ? new THREE.MeshStandardMaterial({ ...o, ...b }) : new THREE.MeshBasicMaterial({ ...o, toneMapped: false }); }
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = !mat.transparent; root.add(mesh);
  }
  return root;
}

/** Which parts of a model move by themselves: those that differ between idle() and busy(). */
function movers(root, idle, busy) {
  const look = () => { const m = new Map(); root.traverse((o) => { o.updateMatrix(); m.set(o, [o.visible, ...o.matrix.elements.map((x) => x.toFixed(6)), o.instanceMatrix?.version, o.geometry?.attributes.position?.version].join()); }); return m; };
  idle(); const a = look(); busy(); const b = look(); idle(); return new Set([...a].filter(([o, s]) => b.get(o) !== s).map(([o]) => o));
}

// ---------------------------------------------------------------- instruments of Keys Station
const KEYS = '../../../instruments/keysStation/js/', quiet = new Proxy({}, { get: (_, k) => (k === 'ctx' || k === 'then' ? undefined : () => {}) });     // stands in for the rack: the sound is made elsewhere
/**
 * An instrument of ../keysStation as one light group in a place, the back edge of its keys (or its middle line) at z = far.
 *   high   what its playing surface should be above the floor; legs grow, pedals stay on the floor
 *   set    settings to change before it is built; busy: a status that makes its moving parts move
 * Returns { group, rig, dev, manuals, high, at(x, y, z): a point of the instrument in the place, update(dt), stage(p) }.
 */
export async function fromStation(id, { far = 0.6, high = 0, set = {}, busy = {}, wide = 1536 } = {}) {
  const [{ KIT, loadKit }, room, { RIG }] = await Promise.all([import(KEYS + 'kit/index.js'), import(KEYS + 'room3d.js'), import(KEYS + 'rig.js')]), kit = KIT[id] && await loadKit(id);
  let panel, data, make; if (kit) ({ panel, data, make } = kit); else { [panel, data] = await Promise.all([import(`${KEYS}panels/${id}.js`), import(`${KEYS}synths/${id}.js`)]); const { Device } = await import(KEYS + 'device.js'); make = (rack) => (panel.device ? panel.device(rack) : new Device(id, data, data.size || 128, rack)); }
  const rig = kit ? data.rig : { ...RIG[id], height: RIG[id].at[1] }, dev = make(quiet); panel.prepare?.(dev); dev.load(0, true); for (const [k, v] of Object.entries(set)) { const q = k.split('.'), last = q.pop(); q.reduce((o, x) => o[x], dev.p)[last] = v; }
  const built = kit ? kit.model.build({ dev }) : room.instrument(id), G = built.group, face = built.face?.raise ? built.face : built.face ? { material: built.face.material, mesh: built.face } : null; if (!kit) { G.position.set(0, 0, 0); G.rotation.set(0, 0, 0); }
  if (face) await picture(panel.build(dev), face, wide);
  const run = (status, sustain) => () => { dev.status = status; dev.wheels.sustain = sustain; for (let i = 0; i < 6; i++) built.update?.(dev, 0.5); };
  const keep = movers(G, run({}, 0), run({ lift: 1, ped: [0, 0, 1], ...busy }, 1)); built.manuals.forEach((m, i) => { if (rig.manuals?.[i]?.pedals) return; keep.add(m.keys.group); for (const q of Object.values(m.keys.mesh)) q.geometry = thin(q.geometry); });
  // legs longer by what is missing: everything lower than 20 cm under the keys goes down in proportion, what stands on the floor with it
  const floor = -rig.height, more = (high || rig.height) - rig.height, bend = more ? (p) => { if (p.y < -0.2) p.y -= more * (p.y + 0.2) / (floor + 0.2); } : null; const tops = [...keep].filter((o) => { for (let q = o.parent; q; q = q.parent) if (keep.has(q)) return false; return true; });
  if (more) { G.updateMatrixWorld(true); for (const o of tops) { const y = V().setFromMatrixPosition(o.matrixWorld).y; if (y < -0.2) o.position.y -= more * (y + 0.2) / (floor + 0.2); } }
  bake(G, keep, bend); for (const o of tops) if (!built.manuals.some((m) => m.keys.group === o) && !o.isMesh) bake(o, keep);
  const group = new THREE.Group(), y = rig.height + more; group.add(G); group.rotation.y = Math.PI; group.position.set(0, y, far);
  return { group, rig, dev, high: y, manuals: built.manuals, at: (x, up, z) => V(-x, y + up, far - z), update(dt) { built.update?.(dev, Math.max(0, dt)); }, dispose() { group.traverse((o) => { for (const m of [o.material || []].flat()) { m.map?.dispose(); m.envMap?.dispose(); } }); } };
}
/** The drawing of a front panel on the face of its model. */
async function picture(p, face, W) {
  const img = new Image(), H = Math.round(W * p.h / p.w), c = document.createElement('canvas'); c.width = W; c.height = H;
  try { p.mount(document.createElement('div'), null); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(p.picture()); await img.decode(); c.getContext('2d').drawImage(img, 0, 0, W, H); } catch (e) { console.warn('No picture of the panel', e); return; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; face.material.map = t; face.material.color.set(0xffffff); face.raise?.(p);
}

/** A round stool ('stool') or a bench ('bench', wide), its seat at height y. */
export function seat(kind, y, wide = 0.7) {
  const L = new Lump(), dark = '#15161a', soft = '#24202a', steel = '#8f939b';
  if (kind === 'stool') { L.lathe(soft, [[0, y], [0.15, y - 0.004], [0.172, y - 0.02], [0.175, y - 0.06], [0.16, y - 0.08], [0, y - 0.08]]); L.pill(steel, 0.014, y - 0.2, [0, y / 2, 0]); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, s = Math.sin(a), c = Math.cos(a), l = 0.31; L.add(new THREE.CylinderGeometry(0.01, 0.01, l, 7), steel, { at: [s * 0.125, 0.125, c * 0.125], turn: [-0.82, a, 0, 'YXZ'] }); L.ball(dark, 0.018, [s * 0.235, 0.018, c * 0.235], [1, 1, 1], [0, 0, 0], 10); } }
  else { L.box(soft, wide, 0.05, 0.33, [0, y - 0.025, 0]); L.pill(soft, 0.02, wide - 0.03, [0, y - 0.022, 0.16], [0, 0, 1.571]); L.pill(soft, 0.02, wide - 0.03, [0, y - 0.022, -0.16], [0, 0, 1.571]); L.box(dark, wide - 0.03, 0.055, 0.30, [0, y - 0.078, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) L.add(new THREE.CylinderGeometry(0.024, 0.017, y - 0.1, 10), dark, { at: [x * (wide / 2 - 0.05), (y - 0.1) / 2, z * 0.115] }); }
  return L.mesh(0.5);
}
