// What all string players share: a hand whose fingertips land where they are told, an instrument that hangs from the
// trunk, places for notes on a neck, the plectrum's path, the bow's strokes, and models made light enough for a stage.
//
// Every neck uses the same axes, in meters: x across the strings, + toward the highest one; y along them, + toward the
// nut; z out of the fingerboard. The fretting hand comes from +x on all of them, guitar, cello and violin alike.
import * as THREE from 'three';
import { V, Lump } from '../body.js';
import { wood } from '../../../instruments/lilyShell/js/stage3d.js';
import { alive, clamp, hash, lerp, smooth } from '../motion.js';

const MUSIC = new URL('../../../', import.meta.url).href;
/** Where the user's own models live. */
export const FROM = { bass: MUSIC + 'instruments/lilyBass/web/js/', cello: MUSIC + 'instruments/lilyCello/web/js/', violin: MUSIC + 'instruments/lilyViolin/web/js/', viola: MUSIC + 'instruments/lilyViola/web/js/', harp: MUSIC + 'instruments/lilyHarp/web/js/', steel: MUSIC + 'instruments/lilySteel/web/js/' };
export const v3 = (p) => (p?.isVector3 ? p.clone() : V(...p)), mix3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
export const share = (root) => { root.traverse((o) => { if (o.isMesh) { o.geometry.userData.shared = o.userData.shared = true; for (const m of [o.material].flat()) m.userData.shared = true; } }); return root; };
const store = new Map();
/** Built once, then cloned for everybody who asks: geometry and materials stay shared. */
export async function cached(key, build) { if (!store.has(key)) store.set(key, Promise.resolve().then(build).then(share)); const g = await store.get(key), data = g.userData; g.userData = {}; const c = g.clone(); g.userData = data; c.userData = data; return c; }

// ---------------------------------------------------------------- hands
/** A hand as a tool: put it somewhere, then send each fingertip to a point (body space). Fingers: 0 index .. 3 pinky, 4 thumb. */
export class Grip {
  constructor(body, h) {
    this.body = body; this.h = h; const { g, F } = this.hand = body.limb[h].hand; this.F = F; this.M = new THREE.Matrix4(); this.I = new THREE.Matrix4(); this.turn = new THREE.Quaternion(); this.gap = [0, 0, 0, 0, 0]; this.short = [V(), V(), V(), V(), V()];
    this.size = [0.038, 0.042, 0.04, 0.032, 0.034].map((b, i) => [F[i].q.position.z, b + 0.004]); this.scale = g.scale;
  }
  /** at: middle of the palm; palm: where it faces; along: where the fingers point; out: where the elbow goes. */
  set(at, palm, along, out) {
    const z = v3(along).normalize(), y = v3(palm).negate(); y.addScaledVector(z, -y.dot(z)).normalize();
    this.turn.setFromRotationMatrix(this.M.makeBasis(y.clone().cross(z), y, z)); this.M.scale(this.scale).setPosition(this.at = v3(at)); this.I.copy(this.M).invert();
    this.body.reach(this.h, this.at, { palm: v3(palm), along: z, out: v3(out) }); return this;
  }
  /** The same, but so that the point `local` of the hand comes to lie at `tip`. */
  hold(tip, local, palm, along, out) { this.set([0, 0, 0], palm, along, out); return this.set(v3(tip).sub(V(...local).applyMatrix4(this.M)), palm, along, out); }
  /** Bend finger i until its tip is at p; pad: how far the bone's end is from the skin that touches. */
  tip(i, p, pad = 0.006) {
    const { p: A, q: B } = this.F[i], [a, b] = this.size[i], d = v3(p).applyMatrix4(this.I).sub(A.position), far = i > 3 ? 1.3 : 0.5; d.y += pad;
    const yaw = clamp(Math.atan2(d.x, Math.max(0.012, d.z)), -far, far), w = d.x * Math.sin(yaw) + d.z * Math.cos(yaw), l = Math.hypot(w, d.y), L = clamp(l, 0.018, (a + b) * 0.999);
    const q = clamp(Math.acos(clamp((L * L - a * a - b * b) / (2 * a * b), -1, 1)), 0.04, 2.1), r = clamp(Math.atan2(-d.y, w) - Math.atan2(b * Math.sin(q), a + b * Math.cos(q)), -0.75, 1.7);
    A.rotation.set(r, yaw, 0); B.rotation.x = q;
    const t = V(0, -a * Math.sin(r) - b * Math.sin(r + q), a * Math.cos(r) + b * Math.cos(r + q)).applyAxisAngle(UP, yaw); this.gap[i] = this.short[i].copy(d).sub(t).length(); return this;   // what is still missing
  }
  /** Fingers that hold nothing: bend 0..1. */
  curl(i, bend, yaw = 0) { const { p, q } = this.F[i]; p.rotation.set((i > 3 ? 0.55 : 1.2) * bend, this.F[i].yaw + yaw, 0); q.rotation.x = 0.08 + (i > 3 ? 0.7 : 1.5) * bend; this.gap[i] = 0; return this; }
}
const UP = V(0, 1, 0);

/** Puts a hand down so that its fingers get where they must: it gives way toward those that fall short. T: [{ i: finger, p: point, w: how much it matters, pad }]; loose: how much the hand holds back. */
export function settle(grip, at, palm, along, out, T, loose = 0.15) {
  for (let k = 0; ; k++) { grip.set(at, palm, along, out); for (const t of T) grip.tip(t.i, t.p, t.pad); if (k === 5) return grip; const by = V(); let w = loose; for (const t of T) { w += t.w; by.addScaledVector(grip.short[t.i], t.w); } at = grip.at.clone().add(by.divideScalar(w).multiply(grip.scale).applyQuaternion(grip.turn)); }
}

/** An instrument in the player's space. After place(), p() and d() turn its own points and directions into the body's. */
export class Held {
  constructor(group, object) { this.o = object; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); group.add(object); }
  /** Its origin at `at`; its y axis along `neck`, its z axis toward `face`, both in the space that q turns (the trunk's, or none). */
  place(at, neck, face, q) {
    const y = v3(neck).normalize(), z = v3(face); z.addScaledVector(y, -z.dot(y)).normalize(); this.q.setFromRotationMatrix(this.m.makeBasis(y.clone().cross(z), y, z)); if (q) this.q.premultiply(q);
    this.o.position.copy(v3(at)); this.o.quaternion.copy(this.q); this.m.compose(this.o.position, this.q, V(1, 1, 1)); return this;
  }
  p(x) { return v3(x).applyMatrix4(this.m); }
  d(x) { return v3(x).applyQuaternion(this.q); }
}

/** How a player stands or sits with a string instrument: swaying, a soloist leaning into it and turning a little to the others. */
export function stance(body, perf, seed, o = {}) {
  const l = perf.lead && !perf.calm ? 1 : 0, s = hash(seed + 11) - 0.5, k = l * (0.6 + 0.4 * Math.sin(perf.now * 0.37 + seed)), side = s > 0 ? 1 : -1;
  return alive(body, perf, seed, { ...o, lean: (o.lean || 0) + k * (o.sit ? 0.05 : side > 0 ? 0.09 : -0.07), side: (o.side || 0) + k * 0.05, twist: (o.twist || 0) + k * 0.2 * side * (o.turn ?? 1), move: (o.move ?? 0.6) * (1 + 0.5 * l) });
}
/** Now and then a player looks at the hand, when there is nobody to look at. */
export const glance = (body, perf, seed, point, often = 0.45) => { if (!perf.gaze && !perf.calm && hash(Math.floor(perf.now / 3.1) + seed * 17) < often) body.look(point, body.nod); };
export const swell = (g, kind) => (g && (!kind || g.kind === kind) ? Math.sin(Math.PI * clamp(g.k)) : 0);
/** A free hand points at somebody, or is held up open; call after the hand is set. free: 0 busy .. 1 has time for it. */
export function sign(body, perf, grip, free) {
  const g = perf.gesture; if (!g || free <= 0 || (g.kind !== 'point' && g.kind !== 'hold')) return;
  const s = grip.h === 'R' ? -1 : 1, k = smooth(swell(g) * 1.6) * free, was = body.h[grip.h], sh = body.at(s * 0.2, 0.4, 0.05), d = v3(perf.gaze || [s, 1.3, 2]).sub(sh).normalize(), aim = g.kind === 'point', was3 = grip.F.map((f) => [f.p.rotation.x, f.p.rotation.y, f.q.rotation.x]);
  const at = aim ? sh.addScaledVector(d, 0.44) : body.at(s * 0.3, 0.5, 0.3), palm = aim ? V(0, -1, 0) : V(0, 0, 1), along = aim ? d : V(0, 1, 0.1);
  grip.set(was.at.clone().lerp(at, k), was.palm.clone().normalize().lerp(palm, k), was.along.clone().normalize().lerp(along, k), was.out);
  grip.F.forEach((f, i) => { const b = aim && i > 0 ? 0.85 : 0.06; f.p.rotation.set(lerp(was3[i][0], (i > 3 ? 0.4 : 1.2) * b, k), lerp(was3[i][1], f.yaw, k), 0); f.q.rotation.x = lerp(was3[i][2], 1.5 * b, k); });
}

// ---------------------------------------------------------------- where the notes are
/**
 * Finds a string and a stop for every note, so that the hand travels sensibly. It decides about a second ahead, looking at
 * everything known after that, and keeps to it.
 * o: { open: [pitches from the lowest string], top: highest stop, fing: [finger for each stop above the hand's place], free: strings in any order,
 *      tops: the same for each string, home: where the hand likes to be, loose: price of an open string, bowed: chords on neighboring strings only, stay: price of a shift }
 */
export class Score {
  constructor(o) { this.o = { top: 21, fing: [1, 2, 3, 4], home: 5, loose: 0.5, stay: 0.5, ...o }; this.map = new Map(); this.E = []; this.sig = ''; this.now = 0; this.i = -1; }
  // A playable position near the nut. The animated hand may choose another string for a chord.
  notePoint(m,held,geo) {
    const {open,top,tops} = this.o;
    let best = null;
    open.forEach((pitch,i) => {
      const fret = m - pitch;
      if (fret >= 0 && fret <= (tops?.[i] ?? top) && (!best || fret < best.fret)) best = {i,fret};
    });
    return best && held.o.localToWorld(v3(geo.at(best.i,best.fret,0)));
  }
  read({ notes, now }) {
    if (now < this.now - 0.5 || now > this.now + 3) { this.map.clear(); this.sig = ''; } this.now = now;
    const n = notes.length, sig = n ? `${n}|${notes[0].t}|${notes[n - 1].t}|${notes[n - 1].m}` : '';
    if (sig !== this.sig) {
      this.sig = sig; const E = []; let e = null;
      for (const x of notes) { if (!e || x.t - e.t > 0.03) E.push(e = { t: x.t, all: [] }); e.all.push(x); }
      this.E = E.map(({ t, all }) => { const pitches = [...new Set(all.map((x) => x.m))].sort((a, b) => a - b), key = Math.round(t * 100) + ':' + pitches, old = this.map.get(key); if (old) return old; const e = { t, d: Math.max(...all.map((x) => x.d)), v: Math.max(...all.map((x) => x.v ?? 0.7)), art: all.find((x) => x.art)?.art, pitches, done: false }; this.map.set(key, e); return e; });
      for (const [k, x] of this.map) if (x.t < now - 4) this.map.delete(k);
    }
    if (this.E.some((e) => !e.done && e.t < now + 0.9)) this.decide(now + 0.9);
    this.i = this.E.length - 1; while (this.i >= 0 && this.E[this.i].t > now) this.i--; return this;
  }
  /** Every way to play an event: { N: [{ s: string, f: stop, g: finger (0 open) }], p: stop under the first finger or null, c: price }. */
  options(e) {
    const { open, top, tops, fing, loose, bowed, home, free } = this.o, most = (s) => tops?.[s] ?? top, span = fing.length - 1, low = Math.min(...open), high = Math.max(...open.map((o, s) => o + most(s))), out = [];
    let P = [...new Set(e.pitches.map((m) => { while (m < low) m += 12; while (m > high) m -= 12; return m; }))].sort((a, b) => a - b);
    const far = (p) => 0.03 * Math.abs(p - home) + (p > 12 ? 0.04 * (p - 12) : 0);
    if (P.length === 1) {
      open.forEach((o, s) => { const f = P[0] - o; if (f < 0 || f > most(s)) return; if (!f) out.push({ N: [{ s, f, g: 0 }], p: null, c: loose }); for (let r = 0; r <= span && f - r >= 1; r++) out.push({ N: [{ s, f, g: fing[r] }], p: f - r, c: far(f - r) + (fing[r] === 4 ? 0.12 : 0) + (r && fing[r] === fing[r - 1] ? 0.05 : 0) + (e.art === 'bend' && fing[r] !== 3 ? 0.4 : 0) }); });
      if (!out.length) { const s = open.reduce((a, o, i) => (o <= P[0] && (a < 0 || o + most(i) > open[a] + most(a)) ? i : a), -1), f = clamp(P[0] - open[Math.max(0, s)], 1, most(Math.max(0, s)) || 1); out.push({ N: [{ s: Math.max(0, s), f, g: 1 }], p: f, c: 5 }); }   // nowhere on this neck: as near as it gets
      return out;
    }
    const put = (k, N, lo, hi) => {
      if (out.length > 90) return;
      if (k === P.length) {
        const F = N.filter((n) => n.f).sort((a, b) => a.f - b.f || a.s - b.s), p = F[0]?.f ?? null, bar = F.filter((n) => n.f === p).length, S = N.map((n) => n.s), wide = Math.max(...S) - Math.min(...S) + 1 - N.length; let g = 1;
        if (bowed && wide) return; for (const n of F) n.g = bowed ? fing[n.f - p] : n.f === p && (bar > 2 || n === F[0]) ? 1 : Math.min(4, Math.max(++g, n.f - p));
        return out.push({ N: N.map((n) => ({ ...n, g: n.g || 0 })), p, c: far(p ?? home) + 0.12 * (F.length ? F.at(-1).f - p : 0) + 0.15 * wide + (F.length > 4 && bar < 3 ? 0.5 : 0) + loose * 0.4 * (N.length - F.length) });
      }
      open.forEach((o, s) => { const f = P[k] - o; if (f < 0 || f > most(s) || N.some((n) => n.s === s || (!free && n.s > s))) return; const a = f ? Math.min(lo, f) : lo, b = Math.max(hi, f); if (b && b - a > span) return; put(k + 1, [...N.map((n) => ({ ...n })), { s, f }], a, b); });
    };
    while (P.length > open.length) P.splice(1, 1);
    while (P.length > 1) { put(0, [], 99, 0); if (out.length) return out; P.splice(P.length > 2 ? 1 : 0, 1); }   // no hand can: leave an inner voice out
    return this.options({ ...e, pitches: P });
  }
  decide(until) {
    const L = this.E.filter((e) => !e.done), before = this.E.filter((e) => e.done && e.t < L[0].t).at(-1), { stay, home } = this.o, mid = (N) => N.reduce((a, n) => a + n.s, 0) / N.length;
    let last = [{ N: before?.notes || [], p: before?.p ?? home, sum: 0 }], pt = before?.t ?? -9;
    for (const e of L) {
      const hurry = clamp(0.35 / Math.max(0.06, e.t - pt), 0.4, 3);
      e.O = this.options(e).map((o) => {
        let best = Infinity, from = null; for (const l of last) { const shift = o.p === null ? 0 : Math.abs(o.p - l.p), a = o.N[0], b = l.N[0], c = l.sum + (shift ? (0.25 + stay * 0.45 * shift) * hurry : 0) + (b ? 0.09 * Math.abs(mid(o.N) - mid(l.N)) : 0) + (!shift && b && a.g && a.g === b.g && a.f !== b.f && o.N.length + l.N.length === 2 ? 0.3 : 0); if (c < best) { best = c; from = l; } }
        return { N: o.N, p: o.p ?? from.p, stopped: o.p !== null, from, sum: best + o.c };
      }); last = e.O; pt = e.t;
    }
    let o = last.reduce((a, b) => (b.sum < a.sum ? b : a));
    for (const e of L.reverse()) { if (e.t < until) Object.assign(e, { done: true, notes: o.N, p: o.p, stopped: o.stopped }); e.O = null; o = o.from; }
  }
  /** Events that have their places. */
  get known() { const k = this.E.findIndex((e) => !e.done); return k < 0 ? this.E : this.E.slice(0, k); }
}

/** The fretting hand at a moment: { p: stop under the first finger, s: string it is busy with, F: [{ s, f, up, down }] for four fingers, bend, shake }. */
export function fretting(score, now, { rest = [0, 1, 2, 3], hover = 0.011 } = {}) {
  const E = score.known, arrive = (e) => e.t + (e.art === 'slide' ? 0.09 : -0.012), mid = (e) => e.notes.reduce((x, n) => x + n.s, 0) / e.notes.length;
  let i = E.length - 1; while (i >= 0 && arrive(E[i]) > now) i--; const a = E[i] || E[0], b = i < 0 ? null : E[i + 1]; let p = a?.p ?? score.o.home, s = a ? mid(a) : (score.o.open.length - 1) / 2, move = 0, leave = 9e9;
  if (b) {
    const end = arrive(b), far = Math.abs(b.p - a.p), free = Math.min(a.stopped ? a.t + a.d : a.t, b.t - 0.02), from = Math.max(a.t + 0.35 * (end - a.t), Math.min(b.art === 'slide' ? b.t - 0.01 : 9e9, end - Math.max(0.09 + 0.02 * far, Math.min(0.5, (end - free) * 0.7)))), u = smooth((now - from) / Math.max(0.02, end - from)), w = Math.min(0.3, (end - a.t) * 0.7);
    p = lerp(a.p, b.p, u); s = lerp(s, mid(b), smooth((now - end + w) / w)); move = 4 * u * (1 - u) * Math.min(1, far / 4); if (far) leave = from;
  }
  const blend = (x, y, k, arc = 0) => ({ s: lerp(x.s, y.s, k), f: lerp(x.f, y.f, k), up: lerp(x.up, y.up, k) + arc * Math.sin(Math.PI * k) });
  const F = rest.map((r, g) => {
    let q = null, w = null, before = -9; for (const e of E) { const n = e.notes.filter((x) => x.g === g + 1).sort((x, y) => x.s - y.s)[0]; if (n && e.t - 0.012 <= now) q = { e, n }; else if (n) { w = { e, n }; break; } before = e.t; }
    let at = { s, f: Math.max(0.4, p + r), up: hover * (1 + 0.25 * g) + 0.006 * move }, down = 0; const end = q ? Math.min(q.e.t + q.e.d, w ? w.e.t - 0.05 : 9e9, leave) : 0, stays = q && w && q.n.s === w.n.s && q.n.f === w.n.f && w.e.t - q.e.t - q.e.d < 0.45;
    if (q) { down = stays ? 1 : 1 - smooth((now - end) / 0.07); at = blend(at, { s: q.n.s, f: q.n.f, up: stays && now > end ? 0.0012 : 0 }, down); }
    if (w && !stays) { const lead = Math.max(0.03, Math.min(0.15, (w.e.t - before) * 0.75)), k = smooth((now - w.e.t + 0.012 + lead) / lead); at = blend(at, { s: w.n.s, f: w.n.f, up: 0 }, k, 0.004); down = Math.max(down * (1 - k), k); }
    return { ...at, down };
  });
  const c = E.filter((e) => e.t <= now).at(-1), age = c ? now - c.t : 9, on = c && age < c.d;
  return { p, s, F, move, note: on ? c : null, bend: on && c.art === 'bend' ? smooth(age / 0.16) : 0, shake: on && (c.art === 'vib' || c.d > 0.5) && c.art !== 'mute' ? smooth((age - (c.art === 'vib' ? 0.05 : 0.22)) / 0.25) * Math.sin(age * 2 * Math.PI * 5.4) : 0 };
}

/** Values between the rows of a table [[at, { name: number or array }], ...]. */
export function between(T, x) { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, A] = T[i], [b, B] = T[Math.min(i + 1, T.length - 1)], k = b > a ? smooth((x - a) / (b - a)) : 0; return Object.fromEntries(Object.keys(A).map((n) => [n, Array.isArray(A[n]) ? mix3(A[n], B[n], k) : lerp(A[n], B[n], k)])); }
/**
 * Puts the fretting hand on the neck. geo: { at(s, f, up): a point over string s at stop f, n: strings, pad }. holds: a table over the hand's
 * place of { at: the knuckles' middle seen from the second finger's place, along, back, thumb: [across, along from the first finger, out of the board] }.
 */
export function fret(grip, held, geo, h, holds, out, { shake = 0.0022, across = false, follow = 0.75, wide = 1 } = {}) {
  const H = between(holds, h.p), mid = (geo.n - 1) / 2, ref = geo.at(lerp(mid, h.s, follow), h.p + wide, 0), dy = across ? 0 : shake * h.shake, dx = (across ? shake * h.shake : 0) - 0.0065 * h.bend * (h.s >= mid - 0.5 ? 1 : -1);
  const along = v3(H.along).normalize(), kn = V(ref[0] + H.at[0] + dx * 0.7, ref[1] + H.at[1] + dy * 0.7, ref[2] + H.at[2] + 0.004 * h.move);
  const at = held.p(kn.addScaledVector(along, -0.043)), palm = held.d(v3(H.back).negate()), way = held.d(along), T = h.F.map((f) => { const q = geo.at(f.s, f.f, f.up); q[0] += dx * f.down; q[1] += dy * f.down; return held.p(q); });
  settle(grip, at, palm, way, out, T.map((p, i) => ({ i, p, w: h.F[i].down ** 2 + 0.03, pad: geo.pad })), 0.15);
  grip.off = Math.max(0, ...h.F.map((f, i) => (f.down > 0.98 ? grip.gap[i] : 0)));   // how far a pressing finger is from its place
  const t = geo.at(mid, h.p + 0.5, 0); return grip.tip(4, held.p([H.thumb[0], t[1] + H.thumb[1], t[2] + H.thumb[2]]));
}

/** A steel bar and the hand on it, for instruments that lie face up: y: where it crosses the strings, nose: x just past the last string it covers, z: the strings' height, lift: off them (m). */
export const BAR = { r: 0.0105, long: 0.084 };
export function barMesh() { const L = new Lump(), { r, long } = BAR; L.pill('#d9dce2', r, long - 2 * r, [-long / 2, 0, r], [0, 0, Math.PI / 2]); const m = L.mesh(0.12); m.material.metalness = 0.55; return m; }
export function barHand(grip, held, mesh, { y, nose, z, lift = 0, turn = 0, out }) {
  const r = BAR.r, flesh = 0.0085, m = new THREE.Matrix4().makeRotationZ(turn).setPosition(nose, y, z + lift), at = (back, side, up) => held.p(V(-back, -side, r + up).applyMatrix4(m)), string = (back, side) => { const p = V(-back, -side, 0).applyMatrix4(m); return held.p([p.x, p.y, z + 0.002 + lift * 0.6]); };   // side: toward the bridge
  mesh.position.setFromMatrixPosition(m); mesh.rotation.z = turn; const d = (x) => held.d(V(...x).applyAxisAngle(V(0, 0, 1), turn * 0.6)), along = d([0.96, 0.04, -0.26]);
  grip.set(at(0.079, -0.012, 0.036).addScaledVector(along, -0.043), d([0.28, 0, -0.96]), along, out);
  grip.tip(0, at(0.013, -0.001, r + 0.001), 0.007).tip(1, string(0.006, -r - flesh - 0.001), 0.007).tip(2, string(0.012, -r - flesh - 0.0185), 0.007).tip(3, string(0.03, -r - flesh - 0.035), 0.007); return grip.tip(4, at(0.05, r + flesh - 0.001, 0.002), 0);
}

// ---------------------------------------------------------------- plectrum and plucking fingers
const hermite = (a, va, b, vb, T, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * T * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * T * vb; };
/** Down on the beat, up between: sixteenths when notes come that close, else eighths. +1 down (low strings to high), -1 up. */
export function strokeOf(E, k, perf) {
  const e = E[k]; if (e.dir) return e.dir; const eighth = 30 / perf.bpm, gap = Math.min(E[k - 1] ? e.t - E[k - 1].t : 9, E[k + 1] ? E[k + 1].t - e.t : 9);
  return (e.dir = Math.round((perf.beat + (e.t - perf.now) * perf.bpm / 60) * (gap < 0.75 * eighth ? 4 : 2)) % 2 ? -1 : 1);
}
/** Where the plectrum is: { x: across the strings, up: off them, dir, v, busy: 0..1, ago, till }. x(s): place of string s. */
export function picking(score, perf, x, { swing = 0.006, high = 0.009, tremolo = false } = {}) {
  const { now } = perf, E = score.known; let k = E.length - 1; while (k >= 0 && E[k].t > now) k--;
  const info = (e, j) => { if (!e) return null; const S = e.notes.map((q) => x(q.s)), a = Math.min(...S), b = Math.max(...S); return { t: e.t, m: (a + b) / 2, h: (b - a) / 2 + swing * (0.7 + 0.8 * e.v), d: strokeOf(E, j, perf), v: e.v, e }; }, a = info(E[k], k), b = info(E[k + 1], k + 1), rest = x((score.o.open.length - 1) / 2), ago = a ? now - a.t : 9, till = b ? b.t - now : 9, close = till < ago ? b : a || b;
  const out = { busy: Math.max(1 - smooth((ago - 0.25) / 0.5), 1 - smooth((till - 0.1) / 0.4)), dir: close?.d ?? 1, v: close?.v ?? 0.5, ago, till, wide: close?.h ?? 0.01 };
  const gap = a && b ? b.t - a.t : 9, ta = Math.min(0.07, 0.35 * gap), tb = Math.min(0.1, 0.35 * gap), speed = (q, T) => q.d * Math.min(q.h / 0.03, 2.6 * q.h / T), far = gap > 0.6 || (a && b && a.d === b.d) ? 1 : 0.45;
  if (tremolo && a && a.e.d > 0.55 && ago < a.e.d - 0.1) { const w = ago * 2 * Math.PI * 6.5; return { ...out, x: a.m + a.d * a.h * 0.8 * Math.sin(w), up: high * 0.25 * Math.sin(w) ** 2, busy: 1 }; }   // long notes are kept alive
  if (a && ago < ta) { const u = ago / ta; return { ...out, x: hermite(a.m, speed(a, ta), a.m + a.d * a.h, 0, ta, u), up: high * far * smooth(u) }; }
  if (b && till < tb) { const u = 1 - till / tb; return { ...out, x: hermite(b.m - b.d * b.h, 0, b.m, speed(b, tb), tb, u), up: high * far * smooth(1 - u) }; }
  const from = a ? a.m + a.d * a.h : rest, to = b ? b.m - b.d * b.h : rest, T0 = a ? a.t + ta : now - 9, T1 = b ? b.t - tb : T0 + 0.5, len = Math.max(0.01, Math.min(0.4, T1 - T0));
  return { ...out, x: lerp(from, to, smooth((now - T1 + len) / len)), up: high * far };
}
/** A plucking finger's way, dt from the pluck: { pull: toward the palm, up } in meters; it touches the string at 0. */
export function pluck(ago, till, gap, { reach = 0.007, through = 0.013, up = 0.006 } = {}) {
  const lead = Math.min(0.09, gap * 0.4), back = Math.min(0.22, gap * 0.5);
  if (till < lead) { const u = smooth(1 - till / lead); return { pull: -reach * (1 - u), up: up * (1 - u) }; }
  if (ago < 0.045) { const u = ago / 0.045; return { pull: through * Math.sin(u * Math.PI / 2), up: up * 0.9 * u ** 1.5 }; }
  const u = smooth((ago - 0.045) / back); return { pull: lerp(through, -reach, u), up: up * lerp(0.9, 1, u) };
}
/**
 * A hand that plays with its fingers, thumb on the low strings. P: plucks [{ t, f, s, v }]; y: distance from the saddles; home: the string each
 * finger waits at, thumb last. The hand itself stays where it is.
 */
export function fingerpick(grip, held, geo, P, now, { y, home = [3, 4, 5, 5, 1], over = [-0.064, -0.03, 0.05], along = [0.86, 0.42, 0.02], back = [0.12, -0.1, 0.98], out = [-1, 0.2, -0.4], fan = [0.014, 0, -0.014, -0.026, 0.04], third = 0.6 } = {}) {
  const mid = geo.line((geo.n - 1) / 2, y), T = [];
  for (const f of [0, 1, 2, 4]) {
    const { a, b, ago, till, gap } = turn(P, f, now); if (!a && !b && f === 2) { grip.curl(2, third); continue; }
    const k = b ? smooth((now - Math.max(b.t - 0.2, a ? (a.t + b.t) / 2 : 0)) / 0.1) : 0, s = lerp(a && (ago < 0.5 || k > 0) ? a.s : home[f], b?.s ?? home[f], b ? k : smooth((ago - 0.5) / 0.3)), q = pluck(ago, till, Math.min(gap, 0.5), { reach: 0.006, through: f > 3 ? 0.01 : 0.013 }), p = geo.line(s, y + fan[f]), way = f > 3 ? 1 : -1;
    T.push({ i: f, p: held.p([p[0] + way * q.pull, p[1], p[2] - 0.001 + q.up]), pad: 0.005, w: near(ago, till) });
  }
  settle(grip, held.p([mid[0] + over[0], y + over[1], mid[2] + over[2]]), held.d(v3(back).negate()), held.d(along), out, T, 0.3);
  return grip.curl(3, third + 0.05);
}
/** How much a finger matters around its pluck: 1 at that moment. */
export const near = (ago, till) => Math.exp(-((Math.min(ago * 1.4, till) / 0.07) ** 2)) + 0.01;
/** The last and the next time finger `f` plays, from plucks [{ t, f, s, v }] in time order. */
export function turn(P, f, now) { let a = null, b = null; for (const p of P) { if (p.f !== f) continue; if (p.t <= now) a = p; else { b = p; break; } } return { a, b, ago: a ? now - a.t : 9, till: b ? b.t - now : 9, gap: a && b ? b.t - a.t : 9 }; }

// ---------------------------------------------------------------- the bow
/** Strokes for bowed notes: one for each note or slur, long ones for long and loud notes, staying around the middle of the hair; most: how far toward the tip this player's arm can go. */
export class Bowing {
  constructor(hair = 0.62, most = 0.97) { this.hair = hair; this.most = most; this.E = []; }
  /** Every decided event gets e.bow = { t0, t1, a, b (places on the hair, 0 frog .. 1 tip), dir: 1 down, v }. */
  read(score, perf) {
    const E = this.E = score.known, beat = 60 / perf.bpm;
    E.forEach((e, k) => {
      if (e.bow) return; const p = E[k - 1]?.bow, next = score.E[k + 1], end = Math.min(e.t + e.d, next ? next.t : 9e9);
      if (p && e.t - p.t1 < 0.03 && p.n < 4 && e.v < 0.85 && e.t - p.t0 < beat * 0.75 && end - p.t0 < beat * 2.2 && perf.now < p.t0) { p.t1 = end; p.n++; p.b = clamp(p.a + p.dir * this.length(end - p.t0, p.v), 0.03, this.most); e.bow = p; return; }   // a slur
      const dir = p ? -p.dir : 1, len = this.length(end - e.t, e.v), want = clamp(0.42 - dir * len / 2, 0.04, this.most), a = !p || e.t - p.t1 > 0.09 ? want : clamp(p.b + clamp(want - p.b, -0.02, 0.02), 0.03, this.most);
      e.bow = { t0: e.t, t1: end, a, b: a + dir * Math.min(len, dir > 0 ? this.most - a : a - 0.03), dir, v: e.v, n: 1 };
    });
    return this;
  }
  length(T, v) { return clamp(T * (0.22 + 0.55 * v) / Math.sqrt(Math.max(1, T)) / this.hair, 0.05, 0.9); }
  /** { u: place on the hair, s: string (between two at a crossing or a double stop), lift, speed, dir, v } */
  at(now) {
    const E = this.E, mid = (e) => e.notes.reduce((a, q) => a + q.s, 0) / e.notes.length; let i = E.length - 1; while (i >= 0 && E[i].t > now) i--; const e = E[i], n = E[i + 1];
    if (!e) return { u: n?.bow.a ?? 0.35, s: n ? mid(n) : 1, lift: 0.03 * smooth(n ? (n.t - now) / 0.35 : 1), speed: 0, dir: n?.bow.dir ?? 1, v: n?.v ?? 0.5 };
    const b = e.bow, T = Math.max(0.03, b.t1 - b.t0), x = clamp((now - b.t0) / T), r = 0.1; let u = lerp(b.a, b.b, x < r ? x * x / (2 * r * (1 - r)) : x > 1 - r ? 1 - (1 - x) ** 2 / (2 * r * (1 - r)) : (x - r / 2) / (1 - r)), s = mid(e), lift = 0;
    if (n) { const w = Math.min(0.09, (n.t - e.t) * 0.5); s = lerp(s, mid(n), smooth((now - n.t + w) / w)); }
    if (now > b.t1) { const gap = n ? n.t - b.t1 : 9, w = Math.min(0.25, gap / 2); lift = Math.min(0.035, 0.002 + gap * 0.07) * Math.min(smooth((now - b.t1) / w), n ? smooth((n.t - now) / w) : 1); if (n) u = lerp(b.b, n.bow.a, smooth((now - b.t1) / gap)); }
    return { u, s, lift, speed: (b.b - b.a) * this.hair / T * clamp(Math.min(x / r, (1 - x) / r)), dir: b.dir, v: b.v };
  }
}

/** Places on a bowed instrument's neck: string(s, y) is the open string, press(s, f) a finger's place on the board. */
export const bowedNeck = (n, string, press, along, pad = 0.006) => {
  const real = (f) => (s, k) => { const i = clamp(Math.floor(s), 0, n - 2); return mix3(f(i, k), f(i + 1, k), clamp(s - i, -0.3, 1.3)); }, open = real(string), at = real(press), G = { n, pad, y: along, line: open, at(s, f, up) { const p = at(s, f), m = open((n - 1) / 2, p[1]), bow = p[0] - m[0]; return [p[0] + bow * up * 8, p[1], p[2] + up]; } };
  const slope = (i, y) => { const a = string(i, y), b = string(i + 1, y); return Math.atan2(b[2] - a[2], b[0] - a[0]); }, one = (i, y) => (i <= 0 ? 1.55 * slope(0, y) - 0.55 * slope(1, y) : i >= n - 1 ? 1.55 * slope(n - 2, y) - 0.55 * slope(n - 3, y) : (slope(i - 1, y) + slope(i, y)) / 2);
  /** The bow's angle on string s: on its own, or on two at once when s lies between them. */
  G.tilt = (s, y) => { const i = clamp(Math.floor(s), 0, n - 2), u = s - i; return u < 0.5 ? lerp(one(i, y), slope(i, y), u * 2) : lerp(slope(i, y), one(i + 1, y), u * 2 - 1); }; return G;
};
/** Where the bow is, in the instrument's space: b from Bowing.at(); y: from the bridge; dir: +1 the tip points to the high strings (cello), -1 to the low ones (violin). { o: the hair at the frog, a: to the tip, n: from hair to stick, w: a x n } */
export function bowPose(geo, b, { y, dir, hair, cant = 0.2 }) {
  const phi = geo.tilt(b.s, y), u = V(Math.cos(phi), 0, Math.sin(phi)), n = V(-Math.sin(phi), 0, Math.cos(phi)); let top = -9; for (let i = 0; i < geo.n; i++) top = Math.max(top, V(...geo.line(i, y)).dot(n));
  const o = u.clone().multiplyScalar(V(...geo.line(b.s, y)).dot(u)).addScaledVector(n, top + 0.0008 + b.lift).setY(y), a = u.multiplyScalar(dir); o.addScaledVector(a, -0.012 - b.u * hair); n.applyAxisAngle(a, cant * -dir); return { o, a, n, w: a.clone().cross(n) };
}
/** The bow in that pose: a mesh whose own x runs from the frog to the tip and y from the hair to the stick. */
export function setBow(mesh, B) { mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(B.a, B.n, B.w)); mesh.position.copy(B.o); }
/** The bow hold: fingers over the stick, thumb inside at the frog's corner. high: stick over hair; speed: the fingers trail behind the wrist. */
export function bowHand(grip, held, B, out, { high = 0.0225, speed = 0, tip = 0, knuckles = [0.008, 0.038, -0.011], along = [0.5, 0.06, 0.86], back = [0.09, 0.99, -0.03] } = {}) {
  const drag = clamp(speed * 0.4, -0.3, 0.3), P = (x) => held.p(B.o.clone().addScaledVector(B.a, x[0]).addScaledVector(B.n, x[1] + high).addScaledVector(B.w, x[2])), D = (x) => held.d(V().addScaledVector(B.a, x[0]).addScaledVector(B.n, x[1]).addScaledVector(B.w, x[2]).normalize()), al = D([along[0] + 0.2 * drag - 0.3 * tip, along[1], along[2]]);
  return settle(grip, P([knuckles[0] + 0.012 * drag, knuckles[1], knuckles[2]]).addScaledVector(al, -0.043), D([back[0] + 0.25 * tip, back[1], back[2]]).negate(), al, out, HOLDS.map((t, i) => ({ i, p: P(t), w: i > 3 ? 1.2 : 1, pad: i > 2 ? 0.005 : 0.003 })), 0.2);
}
/** Where the fingers touch the bow, from the stick's middle at the frog: toward the tip, up, across. */
const HOLDS = [[0.036, 0.001, 0.0085], [0.006, -0.006, 0.0095], [-0.014, -0.007, 0.0095], [-0.034, 0.002, 0.007], [0.003, -0.006, -0.006]];
// ---------------------------------------------------------------- guitars
/** Places on a fretted neck of this scale; lines: [x at the saddle, z there, x at the nut, z there] for each string. A finger stands just behind its fret. */
export const frets = (scale, lines, pad = 0.005) => {
  const n = lines.length, line = (s, y) => { const i = clamp(Math.floor(s), 0, n - 2), k = clamp(s - i, -0.5, 1.5), u = y / scale, [a, b] = [lines[i], lines[i + 1]].map(([x, z, X, Z]) => [lerp(x, X, u), lerp(z, Z, u)]); return [lerp(a[0], b[0], k), y, lerp(a[1], b[1], k)]; };
  return { n, pad, scale, line, y: (f) => scale * 2 ** (-f / 12), at(s, f, up) { const p = line(s, scale * 2 ** (-Math.max(0.2, f - 0.3) / 12)); p[2] += up - 0.0015; return p; } };
};
import { electric } from './electric.js';
export function guitarModel(id, {fretless=false}={}) {
  const bass = id === 'aerodyne';
  return cached('electric:'+id+fretless, () => electric(bass, fretless, id));
}
/** A strap over the left shoulder: from the horn up the chest, down across the back, to the tail. draw() lays it every frame. */
export class Strap {
  constructor(group, color = '#2a1d16', { wide = 0.048, build = 1 } = {}) {
    this.w = wide; this.b = build; const n = this.n = 30, g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array((n + 1) * 6), 3)); for (let i = 0; i < n; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); g.setIndex(idx);
    this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide })); this.m.castShadow = true; this.m.frustumCulled = false; group.add(this.m);
  }
  draw(body, held, { horn, tail }) {
    this.m.visible=!body.firstPerson;
    const b = this.b, T = [[0.102 * b, 0.27, 0.122 * b], [0.112 * b, 0.4, 0.112 * b], [0.098, 0.492, 0.045], [0.088, 0.497, -0.035], [0.065, 0.4, -0.122 * b], [-0.03, 0.24, -0.128 * b], [-0.115 * b, 0.1, -0.108 * b], [-0.178 * b, 0.02, -0.03]].map((p) => body.at(...p));
    const c = new THREE.CatmullRomCurve3([held.p(horn), ...T, held.p(tail)], false, 'centripetal'), P = this.m.geometry.attributes.position, N = this.m.geometry.attributes.normal, mid = body.at(0, 0.3, 0), iq = body.q.clone().invert();
    for (let i = 0; i <= this.n; i++) { const p = c.getPoint(i / this.n), t = c.getTangent(i / this.n), o = p.clone().sub(mid).applyQuaternion(iq); o.set(o.x * 0.5, Math.max(0, o.y - 0.14) * 3, o.z).applyQuaternion(body.q).normalize(); const w = t.cross(o).normalize().multiplyScalar(this.w / 2); P.setXYZ(2 * i, p.x + w.x, p.y + w.y, p.z + w.z); P.setXYZ(2 * i + 1, p.x - w.x, p.y - w.y, p.z - w.z); N.setXYZ(2 * i, o.x, o.y, o.z); N.setXYZ(2 * i + 1, o.x, o.y, o.z); }
    P.needsUpdate = N.needsUpdate = true;
  }
}
/** How the left hand holds a guitar neck: open position, the middle, and up at the body, where the wrist comes around the horn. */
export const NECK = [
  [1, { at: [0.056, -0.005, 0.006], along: [-0.45, 0.15, 0.88], back: [0.66, 0.1, 0.74], thumb: [0.008, 0.004, -0.036] }],
  [11, { at: [0.059, -0.003, 0.007], along: [-0.21, 0.29, 0.93], back: [0.51, 0.39, 0.77], thumb: [0.01, -0.003, -0.037] }],
  [18, { at: [0.047, 0.012, 0.027], along: [-0.66, -0.15, 0.74], back: [0.43, 0.16, 0.89], thumb: [0.026, 0.067, -0.034] }],
];
/** The right hand with a plectrum: s = picking(); the tip meets the strings `y` from the saddles. PINCH: where thumb and finger hold it. */
export const PINCH = [0.02, -0.04, 0.043], TIP = [0.018, -0.049, 0.05];
export function plectrum(grip, held, geo, s, y, out, { along = [0.68, 0.66, -0.3], back = [-0.1, -0.25, 0.96], rise = 0 } = {}) {
  const mid = geo.line((geo.n - 1) / 2, y), p = geo.line(0, y), off = clamp((s.x - mid[0]) * 5, -0.35, 0.35), a = v3(along).applyAxisAngle(V(0, 0, 1), -off * 0.6), b = v3(back).applyAxisAngle(V(0, 1, 0), off * 0.5);   // the wrist turns, the arm hardly moves
  p[0] = s.x; p[2] = lerp(p[2], mid[2], 0.7) - 0.0015 + s.up + rise; grip.hold(held.p(p), TIP, held.d(b.negate()), held.d(a), out);
  const at = (l) => V(...l).applyMatrix4(grip.M); grip.tip(4, at([PINCH[0] + 0.004, PINCH[1] + 0.003, PINCH[2]]), 0.004); grip.tip(0, at([PINCH[0] - 0.004, PINCH[1] - 0.001, PINCH[2] + 0.004]), 0.002); for (const i of [1, 2, 3]) grip.curl(i, 0.66 + 0.05 * i); return grip;
}
/** The plectrum itself, in the hand. */
export function pickMesh(grip, color = '#efe6d2') { const s = new THREE.Shape(); s.moveTo(0, -0.011); s.quadraticCurveTo(0.011, 0.006, 0.008, 0.012); s.quadraticCurveTo(0, 0.016, -0.008, 0.012); s.quadraticCurveTo(-0.011, 0.006, 0, -0.011); const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 5), new THREE.MeshStandardMaterial({ color, roughness: 0.4, side: THREE.DoubleSide })); m.position.set(...TIP).add(V(0, 0.008, -0.007)); m.rotation.set(-0.72, 0, 0); m.rotation.order = 'YXZ'; grip.hand.g.add(m); return m; }

// ---------------------------------------------------------------- instruments built here
const smoothLine = (P, n) => new THREE.CatmullRomCurve3(P.map(([y, h]) => V(h, y, 0)), false, 'centripetal').getPoints(n).map((p) => [Math.max(0, p.x), p.y]);
/** A body's outline from [y, half width] pairs, tail to neck. */
export function outline(P) { const L = smoothLine(P, 44), s = new THREE.Shape(); L.forEach(([h, y], i) => s[i ? 'lineTo' : 'moveTo'](h, y)); L.reverse().forEach(([h, y]) => s.lineTo(-h, y)); s.closePath(); return s; }
const veneer = new Map(), timber = (o) => { const k = JSON.stringify(o); if (!veneer.has(k)) { const t = wood({ w: 512, h: 512, ...o }); t.repeat.set(2.2, 2.2); t.center.set(0, 0); t.rotation = Math.PI / 2; veneer.set(k, t); } return veneer.get(k); };
const plank = (shape, z0, z1, map, rough = 0.42) => { const g = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, z0), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: rough, shadowSide: THREE.BackSide })); m.castShadow = m.receiveShadow = true; return m; };
/**
 * A fretted instrument: soundboard, ribs, neck, head and strings, at true size. o: { scale, body: outline pairs, top: height of the soundboard, deep, spruce, sides (woods),
 *   nut, saddle: string spread there, wide: [board at the nut, at its end], frets, end: where the board ends, head: [length, width], courses: 2 for double strings,
 *   gauge, dots, color: of the neck, board, face, nylon, short: { string: where it starts, if not at the nut }, edge: binding, extra(clay, metal, sizes): more parts }
 */
export function luthier(o) {
  const g = new THREE.Group(), n = o.strings, L = new Lump(), M = new Lump(), { scale, top = -0.011, deep = 0.1, nut, saddle, wide, frets: F = 20, end, high = 0.004 } = o, at = (f) => scale * 2 ** (-f / 12), half = (y) => lerp(wide[0], wide[1], clamp((scale - y) / (scale - end))) / 2;
  const lines = Array.from({ length: n }, (_, i) => { const u = i / (n - 1) - 0.5; return [u * saddle, o.saddleZ ?? 0, u * nut, -0.0015]; }), slab = (color, y0, y1, h0, h1, z0, z1) => { const s = new THREE.Shape(); s.moveTo(-h0, y0); s.lineTo(h0, y0); s.lineTo(h1, y1); s.lineTo(-h1, y1); s.closePath(); L.add(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), color); };
  if (o.body) { const s = outline(o.body); g.add(plank(s, top - 0.004, top, timber(o.spruce)), plank(s, top - deep, top - 0.004, timber(o.sides))); if (o.edge) for (const z of [top - 0.002, top - deep + 0.002]) L.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smoothLine(o.body, 60).concat(smoothLine(o.body, 60).reverse().map(([h, y]) => [-h, y])).map(([h, y]) => V(h, y, z)), true), 130, 0.0024, 5, true), o.edge); }
  // fingerboard, frets, nut and dots; the neck behind them, round, with its heel
  slab(o.board || '#241a15', end, scale, half(end), half(scale), -high - 0.006, -high); for (let f = 1; f <= F; f++) if (at(f) > end) M.box('#c9ccd2', half(at(f)) * 2 - 0.001, 0.0014, 0.0016, [0, at(f), -high + 0.0004]); L.box('#efe8d6', half(scale) * 2, 0.005, 0.007, [0, scale + 0.0025, -0.0045]);
  for (const f of o.dots || [5, 7, 9, 12, 15]) for (const x of f === 12 ? [-0.011, 0.011] : [0]) if (at(f) > end) L.add(new THREE.CircleGeometry(0.0032, 10), '#eee8da', { at: [x, (at(f) + at(f - 1)) / 2, -high + 0.0003] });
  const root = o.join, rings = []; for (let i = 0; i <= 10; i++) { const y = lerp(root, scale + 0.006, i / 10), h = half(y) - 0.0008, d = (o.thick || 0.015) + 0.012 * smooth(1 - (y - root) / 0.05) ** 2; rings.push(Array.from({ length: 9 }, (_, j) => { const a = Math.PI * j / 8; return [h * Math.cos(a), y, -high - 0.005 - d * Math.sin(a)]; })); }
  const back = new THREE.BufferGeometry(), pos = [], idx = []; rings.flat().forEach((p) => pos.push(...p)); for (let i = 0; i < 10; i++) for (let j = 0; j < 8; j++) { const a = i * 9 + j; idx.push(a, a + 9, a + 1, a + 1, a + 9, a + 10); } back.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); back.setIndex(idx); back.computeVertexNormals(); L.add(back, o.color || '#7d4a2a');
  if (o.heel) L.add(new THREE.CylinderGeometry(half(root) * 0.95, half(root) * 0.45, o.heel, 14), o.color || '#7d4a2a', { at: [0, root + 0.012, -high - 0.008 - o.heel / 2], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.8] });
  // the head leans back; tuners on both sides
  const [hl, hw] = o.head, tilt = o.tilt ?? 0.24, H = (x, y, z = 0) => [x, scale + 0.004 + y * Math.cos(tilt) + z * Math.sin(tilt), -0.009 - y * Math.sin(tilt) + z * Math.cos(tilt)], side = Math.ceil(n * (o.courses || 1) / 2), total = n * (o.courses || 1), post = [];
  L.box(o.face || o.color || '#7d4a2a', hw, hl, 0.014, H(0, hl / 2 + 0.004, -0.007), [-tilt, 0, 0]); for (let i = 0; i < total; i++) { const l = i < side, k = l ? i : total - 1 - i, y = hl * (0.2 + 0.66 * k / Math.max(1, side - 1)), x = (l ? -1 : 1) * (hw / 2 - 0.013); post.push(H(x, y, 0.004)); M.add(new THREE.CylinderGeometry(0.003, 0.003, 0.014, 8), '#d2d5da', { at: H(x, y, 0.004), turn: [Math.PI / 2 - tilt, 0, 0] }); M.ball(o.button || '#dfe2e6', 0.0075, H((l ? -1 : 1) * (hw / 2 + 0.013), y, -0.007), [1.1, 0.8, 0.5], [0, 0, 0], 8); M.pill('#c4c8ce', 0.0024, 0.014, H((l ? -1 : 1) * (hw / 2 + 0.004), y, -0.007), [0, 0, Math.PI / 2]); }
  const wire = (a, b, r, c) => { const p = v3(a), q = v3(b), d = q.clone().sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); M.add(new THREE.CylinderGeometry(r, r, d.length(), 5, 1, true), c, { at: p.addScaledVector(d, 0.5).toArray(), turn: [e.x, e.y, e.z] }); };
  lines.forEach(([x, z, X, Z], i) => { for (let c = 0; c < (o.courses || 1); c++) { const dx = o.courses ? (c - 0.5) * 0.0028 : 0, y1 = o.short?.[i] ?? scale, u = y1 / scale, r = (o.gauge || [0.00065, 0.00055, 0.00045, 0.0004, 0.00035, 0.0003])[i], col = o.nylon && i > 2 ? '#e9e4d8' : i < n / 2 ? '#b99a63' : '#dcdee2', tip = [lerp(x, X, u) + dx * 0.7, y1, lerp(z, Z, u)]; wire([x + dx, 0, z], tip, r, col); if (!o.short?.[i]) wire(tip, post[i * (o.courses || 1) + c], r, col); wire([x + dx, 0, z], [x * (o.tailX ?? 1) + dx, o.tail?.[0] ?? -0.012, o.tail?.[1] ?? top], r, col); } });
  o.extra?.(L, M, { top, half, at }); const a = L.mesh(0.5), b = M.mesh(0.28); b.material.metalness = 0.5; b.castShadow = false; g.add(a, b);
  const w = o.body ? o.body[0][0] : 0; g.userData = { scale, lines, tail: [0, w - 0.004, top - deep / 2], horn: o.horn || [0, root + 0.03, top - deep * 0.6], back: top - deep }; return g;
}
/** Plain strings through the given points: [[[x, y, z], ...], radius, color]. */
export function wires(list) { const L = new Lump(); for (const [P, r, c] of list) for (let i = 1; i < P.length; i++) { const p = v3(P[i - 1]), d = v3(P[i]).sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); L.add(new THREE.CylinderGeometry(r, r, d.length(), 6, 1, true), c, { at: p.addScaledVector(d, 0.5).toArray(), turn: [e.x, e.y, e.z] }); } const m = L.mesh(0.3); m.material.metalness = 0.5; m.castShadow = false; return m; }
/** A round stool, and a little one for a foot. */
export function stool(group, h, { at = [0, 0, 0], r = 0.165, color = '#3a2a20' } = {}) { const L = new Lump(); L.lathe('#17171a', [[0, h], [r * 0.93, h], [r, h - 0.012], [r, h - 0.04], [0, h - 0.045]], { at }); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a), z = Math.cos(a), t = 0.09; L.add(new THREE.CylinderGeometry(0.013, 0.011, (h - 0.03) / Math.cos(t), 8), color, { at: [at[0] + x * r * 0.86, h / 2 - 0.015, at[2] + z * r * 0.86], turn: [z * -t, 0, x * t] }); } L.ring(color, r * 0.92, 0.008, [at[0], h * 0.35, at[2]], [Math.PI / 2, 0, 0]); const m = L.mesh(0.6); group.add(m); return m; }
export function footstool(group, x, z, h = 0.14) { const L = new Lump(); L.box('#2a2a2e', 0.13, 0.012, 0.25, [x, h - 0.006, z], [0.12, 0, 0]); for (const s of [-1, 1]) L.box('#8d9096', 0.012, h * 1.05, 0.02, [x + s * 0.055, h / 2 - 0.006, z], [0.5, 0, 0]).box('#8d9096', 0.012, h * 1.05, 0.02, [x + s * 0.045, h / 2 - 0.006, z], [-0.5, 0, 0]); group.add(L.mesh(0.6)); }
/** Rings of a rosette around a sound hole of radius r, and the dark inside. */
export function hole(L, y, r, z, rings = [['#2a1c14', 0.006, 0.0022], ['#d8c08c', 0.0095, 0.0014], ['#2a1c14', 0.0125, 0.0014]]) { L.add(new THREE.CircleGeometry(r, 36), '#120c09', { at: [0, y, z + 0.0005] }); rings.forEach(([c, d, w], i) => L.add(new THREE.RingGeometry(r + d - w, r + d + w, 40), c, { at: [0, y, z + 0.0006 + 0.0003 * i] })); return L; }

// ---------------------------------------------------------------- lighter models
const small = new Map();
/** A texture no larger than `size`. */
export function shrink(map, size = 1024) {
  const im = map?.image; if (!im || Math.max(im.width, im.height) <= size) return map; if (small.has(map)) return small.get(map);
  const k = size / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); for (const n of ['wrapS', 'wrapT', 'flipY', 'colorSpace', 'anisotropy']) t[n] = map[n]; t.repeat.copy(map.repeat); t.offset.copy(map.offset); small.set(map, t); map.dispose(); return t;
}
/**
 * The same object in fewer meshes and triangles. Surfaces of like material become one mesh; then the vertices whose loss is
 * seen least go (Garland's error measure), keeping creases and the seams of a texture, until `most` triangles are left.
 */
export function lighten(root, most, { skip = () => false, size = 1024, metal = 0.55 } = {}) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), bags = new Map(), m4 = new THREE.Matrix4(), im = new THREE.Matrix4(), v = V(), c = new THREE.Color(), kc = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh || skip(o)) return; const g = o.geometry, M = o.material, map = M.map || null, key = map ? map.uuid + M.color.getHexString() : `${M.metalness > 0.5}${Math.round((M.roughness ?? 1) * 2.5)}${M.transparent}`, { position: P, normal: N, uv: U } = g.attributes, C = M.vertexColors && g.attributes.color, I = g.index, n = I ? I.count : P.count;
    if (!bags.has(key)) bags.set(key, { M, map, p: [], n: [], u: [], c: [], rough: 0, metal: 0, k: 0 }); const b = bags.get(key); b.rough += (M.roughness ?? 1) * n; b.metal += (M.metalness || 0) * n; b.k += n;
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      m4.multiplyMatrices(inv, o.matrixWorld); if (map) c.set(0xffffff); else c.copy(M.color); if (o.isInstancedMesh) { o.getMatrixAt(q, im); if (Math.abs(im.determinant()) < 1e-18) continue; m4.multiply(im); if (o.instanceColor) { o.getColorAt(q, kc); c.multiply(kc); } }
      const n3 = new THREE.Matrix3().getNormalMatrix(m4), back = m4.determinant() < 0;
      for (let i = 0; i < n; i++) { const w = back ? i - i % 3 + [0, 2, 1][i % 3] : i, j = I ? I.getX(w) : w; v.fromBufferAttribute(P, j).applyMatrix4(m4); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, j).applyMatrix3(n3).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(map ? U.getX(j) : 0, map ? U.getY(j) : 0); if (C) b.c.push(c.r * C.getX(j), c.g * C.getY(j), c.b * C.getZ(j)); else b.c.push(c.r, c.g, c.b); }
    }
  });
  const parts = [...bags.values()].map((b) => ({ ...b, s: new Thin(b) })); for (let e = 4e-5; e < 0.02 && parts.reduce((n, p) => n + p.s.count, 0) > most; e *= 1.5) for (const p of parts) p.s.pass(e * e);
  const g = new THREE.Group(); for (const p of parts) { const m = new THREE.Mesh(p.s.geometry(), new THREE.MeshStandardMaterial({ map: shrink(p.map, size), color: p.map ? p.M.color : 0xffffff, vertexColors: true, roughness: p.rough / p.k, metalness: Math.min(metal, p.metal / p.k), side: p.M.side, shadowSide: THREE.BackSide, alphaTest: p.M.alphaTest, transparent: p.M.transparent, opacity: p.M.opacity })); m.receiveShadow = true; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.getSize(V()); m.castShadow = Math.min(b.x, b.y, b.z) > 0.02; g.add(m); }   // strings and boards would only shade themselves
  g.userData = { ...root.userData }; return g;
}
class Thin {
  constructor({ p, n, u, c }) {
    const at = new Map(), corner = new Map(), count = p.length / 3, W = [], pos = [], r = Math.round; this.T = new Int32Array(count); this.src = { n, u, c };
    for (let i = 0; i < count; i++) {
      const j = 3 * i, k = `${r(p[j] * 5e4)},${r(p[j + 1] * 5e4)},${r(p[j + 2] * 5e4)}`; let a = at.get(k); if (a === undefined) { at.set(k, a = at.size); pos.push(p[j], p[j + 1], p[j + 2]); }
      const q = `${a}|${r(n[j] * 12)},${r(n[j + 1] * 12)},${r(n[j + 2] * 12)}|${r(u[2 * i] * 4e3)},${r(u[2 * i + 1] * 4e3)}|${r(c[j] * 60)},${r(c[j + 1] * 60)},${r(c[j + 2] * 60)}`; let w = corner.get(q); if (w === undefined) { corner.set(q, w = W.length); W.push([a, i]); } this.T[i] = w;
    }
    this.wp = Int32Array.from(W, (w) => w[0]); this.wi = Int32Array.from(W, (w) => w[1]); const N = this.N = at.size, P = this.pos = Float64Array.from(pos), Q = this.Q = new Float64Array(N * 11); this.clean();
    const T = this.T, seen = new Map(), plane = (x, y, z, d, w, on) => { for (const a of on) { const o = a * 11; Q[o] += w * x * x; Q[o + 1] += w * x * y; Q[o + 2] += w * x * z; Q[o + 3] += w * x * d; Q[o + 4] += w * y * y; Q[o + 5] += w * y * z; Q[o + 6] += w * y * d; Q[o + 7] += w * z * z; Q[o + 8] += w * z * d; Q[o + 9] += w * d * d; Q[o + 10] += w; } };
    for (let t = 0; t < T.length; t += 3) { const [a, b, d] = [0, 1, 2].map((k) => this.wp[T[t + k]]), m = this.normal(a, b, d), l = Math.hypot(...m) || 1e-12, [x, y, z] = m.map((q) => q / l); plane(x, y, z, -(x * P[3 * a] + y * P[3 * a + 1] + z * P[3 * a + 2]), l, [a, b, d]); for (const [q, s] of [[a, b], [b, d], [d, a]]) { const k = q < s ? q * N + s : s * N + q; seen.set(k, seen.has(k) ? null : [q, s, x, y, z]); } }
    for (const e of seen.values()) if (e) { const [a, b, x, y, z] = e, d = [0, 1, 2].map((k) => P[3 * b + k] - P[3 * a + k]), m = [d[1] * z - d[2] * y, d[2] * x - d[0] * z, d[0] * y - d[1] * x], l = Math.hypot(...m) || 1e-12; plane(m[0] / l, m[1] / l, m[2] / l, -(m[0] * P[3 * a] + m[1] * P[3 * a + 1] + m[2] * P[3 * a + 2]) / l, l * l * 2, [a, b]); }   // an open edge keeps its line
  }
  get count() { return this.T.length / 3; }
  normal(a, b, c) { const P = this.pos; a *= 3; b *= 3; c *= 3; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }
  clean() { const { T, wp } = this; let o = 0; for (let t = 0; t < T.length; t += 3) { const a = wp[T[t]], b = wp[T[t + 1]], c = wp[T[t + 2]]; if (a !== b && b !== c && a !== c) { T[o++] = T[t]; T[o++] = T[t + 1]; T[o++] = T[t + 2]; } } this.T = T.slice(0, o); }
  /** Every vertex moves onto a neighbor if that costs less than e, unless something next to it just moved. */
  pass(e) {
    const { T, wp, pos: P, Q, N } = this, first = new Int32Array(N + 1), best = new Float64Array(N).fill(Infinity), to = new Int32Array(N), hot = new Uint8Array(N), tri = new Int32Array(T.length);
    for (const w of T) first[wp[w] + 1]++; for (let i = 0; i < N; i++) first[i + 1] += first[i]; const fill = first.slice(); T.forEach((w, i) => { tri[fill[wp[w]]++] = i - i % 3; });
    const cost = (a, b) => { const x = P[3 * b], y = P[3 * b + 1], z = P[3 * b + 2], A = a * 11, B = b * 11, q = (k) => Q[A + k] + Q[B + k], far = (P[3 * a] - x) ** 2 + (P[3 * a + 1] - y) ** 2 + (P[3 * a + 2] - z) ** 2; return Math.abs(q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9)) / (q(10) || 1) + 3e-4 * far; };
    for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) { const a = wp[T[t + k]], b = wp[T[t + (k + 1) % 3]]; let c = cost(a, b); if (c < best[a]) { best[a] = c; to[a] = b; } c = cost(b, a); if (c < best[b]) { best[b] = c; to[b] = a; } }
    const list = []; for (let a = 0; a < N; a++) if (best[a] < e) list.push(a); list.sort((a, b) => best[a] - best[b]);
    move: for (const a of list) {
      const b = to[a]; if (hot[a] || hot[b]) continue; const pair = new Map(), mine = tri.subarray(first[a], first[a + 1]);
      for (const t of mine) { let wa = -1, wb = -1; for (let k = 0; k < 3; k++) { const p = wp[T[t + k]]; if (p === a) wa = T[t + k]; else if (p === b) wb = T[t + k]; } if (wb >= 0) pair.set(wa, wb); }
      for (const t of mine) {
        const c = [0, 1, 2].map((k) => wp[T[t + k]]); if (!pair.has(T[t + c.indexOf(a)])) continue move; if (c.includes(b)) continue;   // a crease or seam only gives way along itself
        const n = this.normal(...c), m = this.normal(...c.map((q) => (q === a ? b : q))); if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.3 * Math.hypot(...n) * Math.hypot(...m)) continue move;
      }
      for (const t of mine) for (let k = 0; k < 3; k++) { const w = T[t + k]; hot[wp[w]] = 1; if (wp[w] === a) T[t + k] = pair.get(w); } hot[a] = hot[b] = 1; for (let k = 0; k < 11; k++) Q[b * 11 + k] += Q[a * 11 + k];
    }
    this.clean();
  }
  geometry() {
    const { T, wp, wi, pos: P, src } = this, id = new Map(), idx = [], p = [], n = [], u = [], c = []; for (const w of T) { if (!id.has(w)) { id.set(w, id.size); const a = 3 * wp[w], i = wi[w]; p.push(P[a], P[a + 1], P[a + 2]); n.push(...src.n.slice(3 * i, 3 * i + 3)); u.push(src.u[2 * i], src.u[2 * i + 1]); c.push(...src.c.slice(3 * i, 3 * i + 3)); } idx.push(id.get(w)); }
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g;
  }
}
