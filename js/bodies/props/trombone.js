// The trombone: tenor with an F valve. The slide goes to the position of every note and is there when it begins; for the far ones the
// player turns the right shoulder after it.
import { V } from '../body.js';
import { lerp, smooth } from '../motion.js';
import { change, lily, turn, winds } from './sax.js';
import { AHEAD, brass, clayHorn, grip, tipsOf } from './trumpet.js';

export async function make({ body, info, tone, seed }) {
  let I;
  try {
    const T = await lily('lilyTrombone/web/js/trombone.js'), L = T.layout('f'), { trombone3d } = await lily('lilyTrombone/web/js/trombone3d.js'), B = await brass({ key: 'trombone', finish: tone?.finish, goal: 15000, build: (g, m) => trombone3d(g, m, L), poses: [{ x: 0, F: 0, G: 0 }, { x: 100, F: 1, G: 0 }] }), memo = new Map(), home = { x: T.HOME, F: 0 };
    // the usual position, but the F valve instead of the sixth and seventh, as players do
    const way = (n) => { if (!n) return home; if (!memo.has(n.m)) { let m = n.m; while (m < 34) m += 12; while (m > 77) m -= 12; const w = T.waysOf(m, 'f').map((v) => [T.alone(v, { d: 0.3, m }) + (v.pos > 5 ? 0.8 : 0), v]).sort((a, b) => a[0] - b[0])[0]?.[1]; memo.set(n.m, w ? { x: w.x, F: w.valve ? 1 : 0, pos: w.pos } : home); } return memo.get(n.m); };
    const places = [12, 170, 330, 490, 640].map((x) => ({ ...grip(T.slideHand(x)), x, set: (s) => { s.slide = s.reach = x; } })), hold = [T.holdHand(L, 0), T.holdHand(L, 1)];
    I = {
      root: B.root, lips: V(0.001, 0, 0), way,
      move(s) {
        const { notes, now } = s.perf, c = change(notes, now, 0.05), a = way(c.from), from = lerp(a.x, home.x, c.ease), b = c.to && way(c.to), far = b ? Math.abs(b.x - from) : 0, free = c.to && c.from ? c.to.t - c.from.t - c.from.d : 0.4;
        const m = change(notes, now, c.to?.art === 'slide' ? 0.35 : Math.max(0.07, far / 2600 + 0.03, Math.min(free * 0.7, 0.35))); s.change = c; s.slide = b ? lerp(from, b.x, m.k) : from; s.reach = lerp(s.reach ?? s.slide, s.slide, 1 - Math.exp(-(s.dt ?? 1) * 18)); s.valve = lerp(a.F * (1 - c.ease), b ? b.F : 0, c.k); B.update({ x: s.slide, F: s.valve, G: 0 });
      },
      hands: { L: { ...grip(hold[0]), out: [0.7, -1, 0.1], tips: (s) => tipsOf(s.valve ? T.holdHand(L, s.valve) : hold[0]) }, R: { out: [-0.7, -1, -0.1], places, where: (s) => { let i = 0; while (i < places.length - 2 && s.slide > places[i + 1].x) i++; return i + Math.min(1, Math.max(0, (s.slide - places[i].x) / (places[i + 1].x - places[i].x))); }, tips: (s) => tipsOf(T.slideHand(s.slide ?? 12)) } },
    };
    I.turn = AHEAD.clone().multiply(turn(0, 0, T.DROOP + 0.04)).multiply(turn(T.ROLL));
  } catch (e) { console.warn('trombone: clay instead', e); I = { ...clayHorn({ long: 0.75, bell: 0.1, hands: [[0.1, -0.05, -0.03], [0.2, -0.05, 0.05]] }), turn: turn(0.1).multiply(AHEAD) }; }
  const far = 0.55 + 4.5 * Math.max(0, 1 - body.k), out = (s) => far * smooth(((s.reach ?? 12) - 60) / 560) * (s.up ?? 1);
  return winds({ body, info, seed, ...I, face: 1, swing: 0.3, look: (s) => [-out(s), 0.0], stance: (s) => ({ lean: 0.02 + 0.1 * out(s), twist: 0.08 + out(s) }), away: { at: [-0.05, 0.31, 0.33], turn: turn(0.92, -0.05, 0).multiply(I.turn) } });
}
