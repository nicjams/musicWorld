// Trumpet and flugelhorn. The first half serves the other brass too: the Lily brass models, made light, with whatever moves on them.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { lerp } from '../motion.js';
import { axes, change, lighten, lily, mm, turn, winds } from './sax.js';

export const AHEAD = axes([0, 0, 1], [0, 1, 0], [-1, 0, 0]); // brass models look along x, with z to the player's right
/**
 * A brass model in meters. make(group, metals) builds it in millimeters and returns { update(pose) }; poses: a few poses that
 * between them move everything that can move. size: scale against the real thing.
 */
export async function brass({ key, goal = 17000, finish = 'lacquer', size = 1, build, poses }) {
  const { Metals } = await lily('lilyTrumpet/web/js/brass/metal.js'), root = new THREE.Group(), inner = new THREE.Group(), metals = new Metals(); metals.finish(finish); inner.scale.setScalar(0.001 * size); root.add(inner); const inst = build(inner, metals), rest = new Map(), parts = [];
  inst.update(poses[0]); inner.traverse((o) => { o.updateMatrix(); rest.set(o, o.matrix.clone()); }); for (const p of poses.slice(1)) { inst.update(p); for (const [o, m] of rest) { o.updateMatrix(); if (!parts.includes(o) && !o.matrix.equals(m)) parts.push(o); } } inst.update(poses[0]);
  await lighten(root, { key: key + finish, parts, goal }); return { root, update: inst.update };
}
/** A hand goal of the Lily brass (meters, own frame) as winds() takes it. */
export const grip = (g, size = 1) => ({ at: g.at.map((x) => x * size), along: g.along, back: g.back, solid: (p) => (g.solid([p.x / size, p.y / size, p.z / size], 1, 1)[0] + 0.0076) * size });
export const tipsOf = (g, size = 1, up = null) => g.fingers.map((f, i) => (f.tip ? V(...f.tip).multiplyScalar(size).add(up && i && i < 4 ? up : V()) : null));
/** Valves now, 0..1 each: down exactly when the note begins. ways: a Horn of the Lily brass. */
export function valves(horn, count) {
  const memo = new Map(), none = Array(count).fill(0), [lo, hi] = horn.range, way = (n) => { if (!n) return none; let m = n.m; while (m < lo) m += 12; while (m > hi) m -= 12; if (!memo.has(m)) memo.set(m, horn.ways(m)[0]?.valves || none); return memo.get(m); };
  return { way, now(s) { const c = s.change = change(s.perf.notes, s.perf.now, 0.05), a = way(c.from), b = way(c.to); return none.map((_, i) => lerp(a[i] * (1 - c.ease), b[i], c.k)); } };
}
/** Stand-in when a model does not load: a clay tube with a bell, hands loosely on it. */
export function clayHorn({ long = 0.5, bell = 0.062, r = 0.012, hands, up = false }) {
  const L = new Lump(), turned = up ? [0, 0, 0] : [0, 0, -Math.PI / 2]; L.lathe('#d9a441', [[r, 0.02], [r, long * 0.7], [r * 1.8, long * 0.88], [bell, long]], { turn: turned, at: up ? [0.16, -0.5, -0.12] : [0, 0, 0] }); L.pill('#d9a441', r, long * 0.45, [long * 0.4, -0.07, 0], [0, 0, Math.PI / 2]); for (const x of [-0.025, 0, 0.025]) L.pill('#e8c078', 0.011, 0.09, [long * 0.4 + x, -0.03, 0]); const root = new THREE.Group(); root.add(L.mesh(0.4));
  const hand = (at, s) => ({ at, along: [0.2, 0.1, -s], back: [0, 0.4, s], tips: () => [null, null, null, null, null] }); return { root, lips: V(), hands: { L: hand(hands[0], -1), R: hand(hands[1], 1) }, move(s) { s.change = change(s.perf.notes, s.perf.now); } };
}
export async function make({ body, group, instrument, info, tone, seed }) {
  const flugel = instrument === 'flugelhorn'; let I;
  try {
    const T = await lily('lilyTrumpet/web/js/trumpet.js'), L = flugel ? (await lily('lilyFlugelhorn/web/js/flugelhorn.js')).layout() : T.layout('bb'), build = flugel ? (await lily('lilyFlugelhorn/web/js/flugelhorn3d.js')).flugelhorn3d : (await lily('lilyTrumpet/web/js/trumpet3d.js')).trumpet3d, V3 = valves(T.hornOf('bb'), 3), still = [0, 0, 0], pull = [0, 0];
    const B = await brass({ key: instrument, finish: tone?.finish || (flugel ? 'red' : 'lacquer'), build: (g, m) => build(g, m, L, 'open'), poses: [{ depth: still, pull }, { depth: [1, 1, 1], pull: [5, 5] }] }), cap = V(0, 0.002, 0), left = tipsOf(T.gripHand(L, pull));
    I = { root: B.root, way: V3.way, lips: flugel ? mm([L.mouth - 54, -84, 0]) : mm([L.mouth - 56, 0, 17]), move(s) { s.depth = V3.now(s); B.update({ depth: s.depth, pull }); }, hands: { L: { ...grip(T.gripHand(L, pull)), out: [0.55, -1, 0.05], tips: () => left }, R: { ...grip(T.valveHand(L, still, L.right)), out: [-0.75, -1, 0.05], tips: (s) => tipsOf(T.valveHand(L, s.depth || still, L.right), 1, cap) } } };
  } catch (e) { console.warn(instrument + ': clay instead', e); I = clayHorn({ hands: [[0.17, -0.07, -0.05], [0.18, 0.03, 0.05]] }); }
  return winds({ body, info, seed, ...I, face: 0.8, swing: 0.42, look: [0, 0.02], turn: turn(flugel ? 0.06 : 0.1).multiply(AHEAD), stance: () => ({ lean: 0.0 }), away: { at: [-0.12, 0.2, 0.19], turn: turn(0.5, 0.75, 0).multiply(AHEAD) } });
}
