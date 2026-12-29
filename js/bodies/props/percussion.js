// A standing percussionist with bare hands: two congas, the bongos above them, jam blocks, a cowbell and a tambourine on
// stands (all built by ../lilyDrums), and a shaker that is picked up when it is needed.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, pulse } from '../motion.js';
import { frameOf, tidy } from '../../../instruments/lilyDrums/web/js/kit.js';
import { along, arch, flight, pair, pose, rolled, S, Share, signAt, Signs, tap } from './hands.js';
import { buildKit, drumTargets, strikeCost } from './drums.js';

// as in the kit's data: x to the player's right, the player looks along -z; low sounds to the right
const PIECES = [
  { id: 'high', type: 'conga', x: -0.165, z: -0.41, y: 0.93, d: 11, depth: 28, look: 'sunburst' }, { id: 'low', type: 'conga', x: 0.185, z: -0.41, y: 0.93, d: 12, depth: 28, look: 'sunburst' },
  { id: 'macho', type: 'bongo', x: -0.095, z: -0.70, y: 1.12, d: 6.75, tilt: 16, look: 'red' }, { id: 'hembra', type: 'bongo', x: 0.115, z: -0.70, y: 1.12, d: 8, tilt: 16, look: 'red' },
  { id: 'block1', type: 'block', x: -0.50, z: -0.44, y: 1.06, d: 6.5, turn: 60, look: 'orange' }, { id: 'block2', type: 'block', x: -0.52, z: -0.22, y: 1.03, d: 7.5, turn: 70, look: 'red' }, { id: 'bell', type: 'cowbell', x: 0.54, z: -0.42, y: 1.06, d: 7 }, { id: 'tamb', type: 'tamb', x: 0.50, z: -0.68, y: 1.10, d: 9, tilt: 14 },
].map(tidy);
const PLAYS = { 54: 'tamb', 56: 'bell', 67: 'bell', 68: 'bell', 80: 'bell', 81: 'bell', 58: 'block2', 75: 'block1', 76: 'block1', 77: 'block2', 60: 'macho', 65: 'macho', 61: 'hembra', 66: 'low', 64: 'low', 69: 'shaker', 70: 'shaker', 82: 'shaker', 74: 'shaker', 73: 'shaker' };      // the rest goes to the high conga

export async function make({ playable, body, group, seed }) {
  const K = buildKit(PIECES, { name: 'Percussion', finish: 'maple', double: false, map: {} }, playable), back = -0.30, G = K.scene; G.rotation.y = Math.PI; G.position.z = back; group.add(G); const here = (x, y, z) => V(-x, y, back - z), by = Object.fromEntries(PIECES.map((p) => [p.id, p]));
  const tray = V(-0.44, 0.955, back + 0.10), table = new Lump().lathe('#17181c', [[0, 0.93], [0.10, 0.93], [0.104, 0.936], [0.098, 0.922], [0.012, 0.915], [0.012, 0.03], [0.13, 0.012], [0.13, 0], [0, 0]].reverse(), { at: [tray.x, 0, tray.z] }).mesh(0.6), shaker = new Lump().lathe('#c8452f', [[0, -0.062], [0.02, -0.061], [0.0225, -0.056], [0.0225, 0.056], [0.02, 0.061], [0, 0.062]]).ring('#e9dcc0', 0.0227, 0.0025, [0, 0.03, 0], [1.571, 0, 0]).ring('#e9dcc0', 0.0227, 0.0025, [0, -0.03, 0], [1.571, 0, 0]).mesh(0.45); group.add(table, shaker);

  // ---- a hand that strikes: middle of the palm, heading, rise of the fingers, and how far they are bent
  const SHAKE = [-0.27, 1.13, back + 0.40, 0.55, 0.15, 0.7], TRAY = [tray.x, tray.y + 0.05, tray.z - 0.02, 0.1, -0.1, 0.45], home = { R: [-0.17, 1.03, back + 0.30, 0.15, 0.15, 0.2], L: [0.17, 1.03, back + 0.30, -0.15, 0.15, 0.2] };
  /** note 62: muted, low in the middle; bongos and small things: fingers only; else the open tone at the rim. */
  function strike(p, m, h) {
    const f = frameOf(p), n = V(-f.n[0], f.n[1], -f.n[2]), skin = p.type === 'conga', small = !skin, s = S(h), r = f.r, u = V(-f.u[0], f.u[1], -f.u[2]), c = here(p.x, p.y, p.z).addScaledVector(u, (m === 62 ? 0.25 : skin ? 0.62 : p.type === 'bongo' ? 0.45 : 0.2) * r); c.x += s * (skin ? 0.035 : p.type === 'bongo' ? 0.016 : 0);
    const yaw = clamp(Math.atan2(c.x - s * 0.30, c.z - back + 0.02), -0.9, 0.9), rise = -Math.atan((n.x * Math.sin(yaw) + n.z * Math.cos(yaw)) / n.y) - (small ? 0.16 : 0.02), d = direct(yaw, rise), to = small ? 0.088 : 0.062, up = small ? 0.026 : 0.0215; c.addScaledVector(d, -to).addScaledVector(n, up); return [c.x, c.y, c.z, yaw, rise, small ? 0.13 : 0.04];
  }
  const direct = (yaw, e) => V(Math.sin(yaw) * Math.cos(e), Math.sin(e), Math.cos(yaw) * Math.cos(e)), flat = (p) => [-p[0], p[1], back - p[2]];
  const start = () => ({ n: 0, R: { p: [0.17, 1, -0.3], t: -5, shaker: false }, L: { p: [-0.17, 1, -0.3], t: -5 } }), share = new Share(start, (g, st) => {
    const shakes = g.filter((n) => PLAYS[n.m] === 'shaker').slice(0, 1), hands = []; for (const n of [...g].sort((a, b) => b.v - a.v)) { const id = PLAYS[n.m] || 'high'; if (id !== 'shaker' && hands.length < 2 - shakes.length && !hands.some((q) => (PLAYS[q.m] || 'high') === id)) hands.push(n); }
    const ways = hands.length > 1 ? [['R', 'L'], ['L', 'R']] : hands.length ? (shakes.length ? [['L']] : [['R'], ['L']]) : [[]];
    return ways.map((way) => { const s = { ...st, n: st.n + 1 }, give = []; let cost = 0; for (const n of shakes) { const fore = st.n % 2 ? 1 : -1; s.R = { p: flat(SHAKE), t: n.t, shaker: true }; give.push([n, { h: 'R', shaker: true, pose: SHAKE.map((v, i) => v + [0.01, 0.02, 0.055, 0, 0.12, 0][i] * fore) }]); }
      way.forEach((h, i) => { const n = hands[i], pose = strike(by[PLAYS[n.m] || 'high'], n.m, h), p = flat(pose); cost += strikeCost(p, n.t, h, st[h], i ? s[way[0]] : st[h === 'R' ? 'L' : 'R'], 0.05, 3) + (h === 'R' && st.R.shaker ? 6 * clamp(1.4 - (n.t - st.R.t)) : 0); s[h] = { p, t: n.t, shaker: false }; give.push([n, { h, pose }]); }); return { cost, state: s, give }; });
  });

  /** The strokes around now for the right hand, with a visit to the tray where the shaker is taken or put back. */
  function visits(a, b, now) {
    const stop = (t) => ({ t, v: 0.2, still: true, pose: TRAY }); if (a?.shaker && now > a.t + 2.6) a = stop(a.t + 2.6); else if (a?.shaker && !b) return [a, now > a.t + 2.1 ? stop(a.t + 2.6) : null, true];      // not needed for a while: back it goes
    if (!!a?.shaker === !!b?.shaker) return [a, b, !!a?.shaker]; if (!b) return [a, b, false]; const s = stop(b.t - Math.min(0.25, a ? 0.5 * (b.t - a.t) : 9)); return now < s.t ? [a, s, !!a?.shaker] : [s, b, !!b.shaker];
  }
  const signs = new Signs(), Y = V(0, 1, 0);
  const shakerPiece = { id: 'shaker', type: 'multi', name: 'Shaker', d: 4, x: 0 };
  const plays = new Map(Array.from({length: 48}, (_, i) => [35 + i, by[PLAYS[35 + i] || 'high'] || shakerPiece]));
  shaker.userData.drumNote = 82;
  return {
    plays, get hits() { return share.hits; },
    targets: playable ? [...drumTargets(K, plays), shaker] : [],
    play(dt, perf) {
      const { now } = perf, hits = share.read(rolled(perf.notes, 15), now).filter((h) => h.h), goals = {}, free = {}; let holds = false;
      for (const h of ['R', 'L']) {
        let [a, b] = pair(hits.filter((n) => n.h === h), now); if (h === 'R') [a, b, holds] = visits(a, b, now); const f = flight(a, b, now, { rest: perf.calm ? 0.10 : 0.18, go: b?.still ? 0.38 : 0.5 }), p = along(f, a?.pose, b?.pose, home[h]), lift = f.lift * (a?.shaker && b?.shaker ? 0.15 : 1), away = a && b ? Math.hypot(a.pose[0] - b.pose[0], a.pose[2] - b.pose[2]) : 0;
        p[1] += 0.20 * lift + f.up * Math.min(0.10, 0.25 * away) * arch(f.s) + 0.015 * f.idle * (1 - pulse(perf.beat, 3)); p[2] -= 0.05 * lift; p[4] += 0.55 * lift; const way = direct(p[3], p[4]), palm = V(0, -1, 0).addScaledVector(way, way.y).normalize(); if (h === 'R' && holds) palm.applyAxisAngle(way, 0.5);
        goals[h] = { at: V(p[0], p[1], p[2]), way, palm, curl: p[5] + 0.12 * lift }; free[h] = [f.since, f.till];
      }
      const sign = signs.read(perf, (h) => free[h]); if (sign) { const g = goals[sign.h], to = signAt(body, sign.h, sign.kind, perf.gaze); g.at.lerp(to.at, sign.k); g.way.lerp(to.along, sign.k).normalize(); g.palm.lerp(to.palm, sign.k).normalize(); g.curl *= 1 - sign.k; }
      const mid = goals.R.at.clone().add(goals.L.at).multiplyScalar(0.5); pose(body, perf, seed, { hips: [clamp(mid.x * 0.3, -0.1, 0.1), 0, back + 0.02], lean: 0.14 + (perf.lead ? 0.08 : 0), twist: clamp(Math.atan2(mid.x, mid.z - back) * 0.6, -0.5, 0.5), move: 0.9, look: V(mid.x, 0.98, back + 0.45), slide: 0.1 }, ['R', 'L'].map((h) => [h, goals[h].at, goals[h].way]));
      for (const h of ['R', 'L']) { const g = goals[h], c = h === 'R' && holds ? 0.62 : g.curl; body.reach(h, g.at, { palm: g.palm, along: g.way, out: [S(h) * 0.5, -0.9, -0.45] }); body.fingers(h, [c, c * 0.95, c, c * 1.1], h === 'R' && holds ? 0.6 : 0.1); tap(body, h, S(h) * 0.15, back, h === 'L' && perf.playing && !perf.calm ? 0.2 * (1 - Math.min(1, 1.35 * pulse(perf.beat, 2.6))) : 0, V(S(h) * 0.25, 0, 1)); }
      if (holds) { const g = goals.R, side = V().crossVectors(g.way, g.palm); shaker.position.copy(g.at).addScaledVector(g.palm, 0.038).addScaledVector(g.way, 0.035); shaker.quaternion.setFromUnitVectors(Y, side); } else { shaker.position.copy(tray); shaker.quaternion.setFromAxisAngle(V(0, 0, 1), Math.PI / 2); }
    },
    dispose() { K.grain.dispose(); for (const m of Object.values(K.shells)) m.map?.dispose(); },
  };
}
