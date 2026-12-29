// The concert harp: the user's own model, tipped back on the player's right shoulder, a hand on each side of the strings.
// Harp and player are turned so that the hall sees both.
import * as THREE from 'three';
import { V } from '../body.js';
import { clamp, lerp, smooth } from '../motion.js';
import { FROM, Grip, Held, cached, lighten, near, pluck, settle, stance, stool, swell, turn, v3, wires } from './strings.js';

const TURN = -0.75, SIDE = -0.13, BACK_AT = 0.715, unit = (a) => V(...a).normalize();
// palms face each other across the strings, thumbs up, fingers toward the column; the way the harp itself is told in ../lilyHarp motion.js (s: +1 left hand, -1 right)
const ALONG = (s) => unit([-0.91, 0.3, -0.28 * s]), BACK = (s) => unit([-0.31, -0.95, 0]).cross(ALONG(s)).multiplyScalar(-s).normalize(), REL = [[-0.0552, -0.0633, 0.0658], [-0.0114, -0.0206, 0.0668], [0.0184, -0.0002, 0.0668], [0.0486, 0.0179, 0.0668]];
const models = async () => {
  const [{ buildHarp }, harp] = await Promise.all([import(FROM.harp + 'body3d.js'), import(FROM.harp + 'harp.js')]);
  return { harp, shape: await cached('harp', () => { const h = buildHarp(); h.setFinish('maple'); h.setPedals([0, 0, 0, 0, 0, 0, 0]); const g = lighten(h.group, 18000, { skip: (o) => o.isInstancedMesh && o.count === harp.COUNT });
    g.add(wires(Array.from({ length: harp.COUNT }, (_, i) => { const x = harp.xOf(i), y = harp.boardAt(x); return [[[x, y, 0], [x, y + harp.lengthOf(i) + 0.03, 0]], Math.max(0.0007, harp.radius(i) * 1.25), harp.wire(i) ? '#b9a78c' : { 0: '#e2402f', 3: '#3556c8' }[harp.letterOf(i)] || '#efe6d2']; }))); return g;   // a little thicker than life, to be seen
  }) };
};
export async function make({ body, group, info, seed }) {
  const { harp, shape } = await models(), held = new Held(body.group, shape), H = { L: new Grip(body, 'L'), R: new Grip(body, 'R') }, W = [[], []], known = new Map(); body.group.rotation.y = TURN; stool(body.group, info.sit);
  const stringFor = (m) => { let best = 0, d = 9; for (let i = 0; i < harp.COUNT; i++) { const e = m - harp.natural(i), c = e === 0 ? 0 : e === 1 ? 0.5 : e === -1 ? 0.6 : Math.abs(e); if (c < d) { d = c; best = i; } } return best; }, pivot = 0.33, lean = new THREE.Matrix4().makeRotationZ(-harp.LEAN), frame = new THREE.Matrix4().makeTranslation(pivot - 0.38, 0, 0).multiply(lean).multiply(new THREE.Matrix4().makeTranslation(-pivot, 0, 0)).premultiply(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(SIDE, 0, BACK_AT));
  const up = V(0, 1, 0).transformDirection(frame), face = V(0, 0, 1).transformDirection(frame), at0 = V().setFromMatrixPosition(frame);
  /** Which hand and finger play each note: chords from the top down with thumb, 1, 2, 3; lines walk through the fingers. */
  function share(notes, now) {
    const E = []; for (const n of notes) { if (!E.length || n.t - E.at(-1).t > 0.03) E.push({ t: n.t, N: [] }); E.at(-1).N.push(n); } W[0] = []; W[1] = []; let was = [null, null];
    for (const e of E) {
      const id = Math.round(e.t * 100) + ':' + e.N.map((n) => n.m); let A = known.get(id);
      if (!A) {
        const S = [...new Set(e.N.map((n) => stringFor(n.m)))].sort((a, b) => b - a), v = e.N[0].v; A = [];
        const cut = S.length > 1 ? S.filter((i, k) => (S.length > 4 ? k < S.length - 4 || k < S.length / 2 : i >= 21)).length : S[0] >= (was[0] && !was[1] ? 24 : was[1]?.t > e.t - 0.6 ? 18 : 22) ? 1 : 0;   // a line stays in a hand for a while
        S.forEach((i, k) => { const h = k < cut ? 1 : 0, j = h ? k : k - cut, p = was[h], alone = (h ? cut : S.length - cut) === 1; A.push({ t: e.t, s: i, h, v, f: alone ? (!p || e.t - p.t > 0.7 ? 1 : i > p.s ? Math.max(0, p.f - 1) : i < p.s ? (p.f + 1) % 4 : p.f ? 0 : 1) : Math.min(3, j) }); }); known.set(id, A);
      }
      for (const n of A) { W[n.h].push(n); was[n.h] = n; }
    }
    for (const [k, A] of known) if (Math.abs(A[0].t - now) > 5) known.delete(k);
  }
  const spot = (i, f, s) => { const p = harp.spot(i, f); return [p[0] + (f ? -0.003 : 0.003), p[1], 0.004 * s]; };
  /** Where the knuckles belong for the notes at t: under their fingers, already looking to the next ones. */
  function place(h, now) {
    const s = h ? -1 : 1, P = W[h], K = []; for (const n of P) { const q = spot(n.s, n.f, s).map((x, k) => x + REL[n.f][k] * (k > 1 ? s : 1)); if (K.length && K.at(-1).t === n.t) { K.at(-1).n++; K.at(-1).p = K.at(-1).p.map((x, k) => x + (q[k] - x) / K.at(-1).n); } else K.push({ t: n.t, p: q, n: 1 }); }
    let i = K.length - 1; while (i >= 0 && K[i].t > now) i--; const a = K[i], b = K[i + 1], home = [harp.xOf(h ? 28 : 17) + 0.05, 0.98, 0.075 * s], ago = a ? now - a.t : 9, A = a ? a.p.map((x, k) => lerp(x, x + (k > 1 ? 0.03 * s : 0), smooth((ago - 0.3) / 0.6))) : home; if (!b) return A;
    const w = Math.min(0.55, (b.t - (a?.t ?? now - 1)) * 0.8), u = smooth((now - b.t + 0.03 + w) / w); return A.map((x, k) => lerp(x, b.p[k], u) + (k > 1 ? s * 0.02 * Math.sin(Math.PI * u) * Math.min(1, Math.abs(b.p[0] - A[0]) / 0.08) : 0));
  }
  return {
    notePoint: m => held.o.localToWorld(v3(harp.spot(stringFor(m),1))),
    hands: [H.L, H.R],
    play(dt, perf) {
      const g = perf.gesture, { now } = perf; share(perf.notes, now); const T = [place(0, now), place(1, now)], reach = clamp((0.46 - Math.min(T[0][0], T[1][0])) / 0.3), un = (p) => p && v3(p).applyAxisAngle(V(0, 1, 0), -TURN);
      const st = stance(body, { ...perf, gaze: un(perf.gaze) }, seed, { sit: info.sit, lean: 0.06 + 0.34 * reach, side: -0.03 - 0.02 * reach, twist: 0.05 - 0.35 * reach, move: 0.25, turn: 0.2 }); for (const [f, s] of [['L', 1], ['R', -1]]) body.step(f, [SIDE * 0.6 + s * 0.24, 0, 0.34], { out: [s * 0.45, 0, 1] });
      held.place(at0.clone().add(V(st.side * 0.03, 0, 0)), up, face);
      for (const h of [0, 1]) {
        const s = h ? -1 : 1, G = h ? H.R : H.L, al = ALONG(s), kn = V(...T[h]), free = g && (g.kind === 'raise' || g.kind === 'point') && !W[h].some((n) => n.t > now - 0.4 && n.t < now + 0.5) ? swell(g) : 0; if (free) kn.y += 0.22 * free, kn.z += 0.1 * s * free;
        const F = [];
        for (const f of [0, 1, 2, 3]) {                                         // f: 0 thumb, then index, middle, ring
          const { a, b, ago, till, gap } = turn(W[h], f, now), i = f ? f - 1 : 4, n = b && till < Math.min(0.3, gap * 0.55) ? b : a && ago < 0.22 ? a : null; if (!n || free) { G.curl(i, i > 3 ? 0.35 : ago < 0.5 ? lerp(0.8, 0.42, smooth(ago / 0.5)) : 0.42); continue; }
          const w = pluck(ago, till, Math.min(gap, 0.6), { reach: -0.004, through: 0.028, up: 0.01 }), p = spot(n.s, f, s), far = n === b ? 1 - smooth((Math.min(0.3, gap * 0.55) - till) / 0.12) : 0; F.push({ i, p: held.p([p[0] + (f ? 1 : -0.7) * Math.max(0, w.pull), p[1], p[2] + s * (0.6 * Math.max(0, w.pull) + 0.022 * far)]), pad: 0.005, w: near(ago, till) });
        }
        settle(G, held.p(kn.addScaledVector(al, -0.043)), held.d(BACK(s).negate()), held.d(al), [s * 1, 0.1, -0.35], F, 0.12);
        G.curl(3, 0.5);
      }
      if (!perf.gaze && !perf.calm) body.look(held.p(harp.spot(24, 1)), body.nod);
    },
  };
}
