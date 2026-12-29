// The pedal steel guitar: the user's own model, played seated. The bar glides, the left foot works the pedals that turn one
// chord into the next, the right foot rests on a volume pedal, thumb and two fingers pick.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { lerp, smooth } from '../motion.js';
import { FROM, Grip, Held, Score, barHand, barMesh, cached, fingerpick, fretting, glance, lighten, sign, stance, stool, swell } from './strings.js';

const HIGH = 0.72;                                                          // the strings over the floor
/** Every note may be had with a pedal or two neighbors down; places without a pedal are cheaper. */
class Pedals extends Score {
  constructor(notes, pedals, o) { const alts = [[], ...pedals.map((_, k) => [k]), ...pedals.slice(1).map((_, k) => [k, k + 1])]; super({ ...o, open: notes }); this.alts = alts.map((A) => ({ A, open: notes.map((n, s) => n + A.reduce((a, k) => (Math.abs(pedals[k].by[s]) > Math.abs(a) ? pedals[k].by[s] : a), 0)) })); }
  options(e) {
    const plain = this.o.open, all = this.alts.flatMap(({ A, open }) => { this.o.open = open; return super.options(e).map((o) => { o.N.pedals = A; o.c += A.length * 0.12; return o; }); }); this.o.open = plain;
    const most = Math.max(...all.map((o) => o.N.length)); return all.filter((o) => o.N.length === most);
  }
}
const models = async () => {
  const [{ buildBody, PADS, DIP, FLOOR }, steel] = await Promise.all([import(FROM.steel + 'body3d.js'), import(FROM.steel + 'steel.js')]), T = steel.TUNINGS.classic;
  // its strings run from the nut on the player's left to the bridge; turned to the axes of all necks here, the bridge at the origin
  const guitar = await cached('steel', () => {
    const b = buildBody(); b.setFinish('sunburst'); b.setTuning(T.notes); b.setPedals([0, 0, 0, 0], null, false); const moving = b.group.children.filter((o) => o.isGroup && o.rotation.order === 'YXZ'), inner = new THREE.Group(), root = new THREE.Group(), boots = b.group.children.filter((o) => o.isGroup && !moving.includes(o) && !o.visible);
    for (const m of boots) b.group.remove(m); inner.add(b.group); inner.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, 1), V(-1, 0, 0)).setPosition(0, steel.L / 2, 0)); root.add(inner); root.updateMatrixWorld(true); const g = lighten(root, 17000, { skip: (o) => moving.includes(o.parent), size: 2048 });
    const feet = new THREE.Group(); feet.name = 'pedals'; feet.applyMatrix4(inner.matrix); for (const m of moving) feet.add(m); g.add(feet); return g;
  });
  return { guitar, steel, T, PADS, DIP, FLOOR };
};
export async function make({ body, group, seed }) {
  const { guitar, steel, T, PADS, DIP, FLOOR } = await models(), { L: SCALE, zOf } = steel, held = new Held(group, guitar), L = new Grip(body, 'L'), R = new Grip(body, 'R'), bar = barMesh(), sit = 0.45; guitar.add(bar); stool(group, sit);
  const pads = guitar.getObjectByName('pedals').children, long = pads.map((o) => o.children[1].position.z), line = (s, y) => [-zOf(7 - s, SCALE / 2 - y), y, 0], geo = { n: 8, line, pad: 0.006, at: (s,f) => line(s, SCALE * 2 ** (-f/12)) };
  const score = new Pedals([...T.notes].reverse(), T.pedals.map((p) => ({ by: [...p.by].reverse() })), { top: 22, fing: [1], home: 6, loose: 0.3, stay: 0.12 });
  const swellPedal = new Lump().box('#1a1a1d', 0.1, 0.03, 0.27, [0, 0.02, 0], [0, 0, 0]).box('#2b2b30', 0.09, 0.014, 0.26, [0, 0.052, 0], [0.14, 0, 0]).mesh(0.6), at = V(-SCALE / 2 - 0.02, HIGH, 0.4); swellPedal.position.set(-0.13, 0, 0.42); swellPedal.rotation.y = -0.1; group.add(swellPedal);
  const plucks = () => score.known.flatMap((e, k, E) => { e.by ??= [...e.notes].sort((a, b) => a.s - b.s).map((n, i, N) => ({ s: n.s, f: N.length > 1 ? (i === N.length - 1 ? 1 : i ? 0 : 4) : E[k - 1]?.by?.[0].f === 4 ? 0 : E[k - 1]?.by?.[0].f === 0 && e.t - E[k - 1].t < 0.25 ? 1 : 4 })); return e.by.map((q) => ({ ...q, t: e.t, v: e.v })); });
  return {
    notePoint: m => score.notePoint(m,held,geo),
    hands: [L, R],
    play(dt, perf) {
      const g = perf.gesture, { now } = perf; stance(body, perf, seed, { sit, lean: 0.17, move: 0.35, turn: 0.4 }); score.read(perf); const h = fretting(score, now), P = plucks(), E = score.known, i = E.findLastIndex((e) => e.t <= now + 0.02), a = E[i], b = E[i + 1];
      held.place(at, [1, 0, 0], [0, 1, 0]);
      // pedals go down just before their note, or while a long one sounds, squeezed
      const down = [0, 1, 2, 3].map((k) => { const u = (e) => +!!e?.notes.pedals?.includes(k), w = Math.min(0.14, (b ? b.t - (a?.t ?? now - 1) : 1) * 0.5), s = a && a.d > 0.7 && u(a) && !u(E[i - 1]) ? smooth((now - a.t - 0.12) / 0.22) : u(a); return lerp(s, u(b), b ? smooth((now - b.t + w) / w) : 0); });
      pads.forEach((o, k) => { o.rotation.x = DIP / long[k] * down[k]; });
      const want = b && (!a || b.t - now < 0.35) && b.notes.pedals?.length ? b : a?.notes.pedals?.length ? a : b, set = want?.notes.pedals?.length ? want.notes.pedals : [0, 1], m = set.reduce((q, k) => q + k, 0) / set.length; this.u = this.u === undefined ? m : lerp(this.u, m, 1 - Math.exp(-dt * 14)); const j = Math.min(2, Math.floor(this.u)), pad = PADS[j].map((x, q) => lerp(x, PADS[j + 1][q], this.u - j)), press = Math.max(...down);
      const ball = held.p([-pad[2], SCALE / 2 - pad[0], pad[1]]), out = V(0.12 - 0.12 * this.u, 0, 1).normalize(); body.step('L', ball.clone().addScaledVector(out, -0.095).setY(Math.max(0, HIGH + FLOOR) + 0.045 - DIP * press), { toe: 0.05 - 0.12 * press, out }); body.step('R', [-0.14, 0.062, 0.36], { toe: -0.1 + 0.12 * (h.note ? 0.6 + 0.4 * h.note.v : 0.2), out: [-0.1, 0, 1] });
      const open = (e) => (e && !e.stopped ? 1 : 0), lift = 0.013 * lerp(open(a), open(b), b ? smooth((now - b.t + 0.12) / 0.1) : 0), y = SCALE * 2 ** (-Math.max(0.5, h.p) / 12) + 0.003 * h.shake, x = line(7, y)[0];
      barHand(L, held, bar, { y, nose: x + 0.0095, z: 0.0005, lift, out: [0.9, -0.25, -0.35] }); fingerpick(R, held, geo, P, now, { y: 0.085, home: [5, 6, 7, 7, 3], over: [-0.062, -0.03, 0.048], out: [-1, 0, -0.4] });
      glance(body, perf, seed, held.p([0, y, 0]), 0.75); sign(body, perf, R, P.some((p) => p.t > now - 0.5 && p.t < now + 0.4) ? 0 : 1); if (g) body.nod -= 0.12 * swell(g, 'raise');
    },
  };
}
