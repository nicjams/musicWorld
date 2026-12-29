// The two instruments of ../keysStation without keys: the Haken Continuum, whose surface a finger never has to leave between
// two notes, and the theremin, which is not touched at all.
import * as THREE from 'three';
import { V } from '../body.js';
import { clamp, lerp, pulse, smooth } from '../motion.js';
import { ball, center, ease, foot, fromStation, pad, pair, pose, S, Share, signAt, Signs, tap, tip } from './hands.js';
import { SURF } from '../../../instruments/keysStation/js/kit/continuum/data.js';
import { heightOf, placeOf } from '../../../instruments/keysStation/js/kit/theremin/data.js';

/** Player and instrument together, turned from the house by some degrees. */
function place(group, body, kit, turn) { const set = new THREE.Group(); set.rotation.y = turn * Math.PI / 180; group.add(set); set.add(body.group, kit.group); center(set); }
const swell = (n, now, by) => by * smooth((now - n.t - 0.22) / 0.35) * Math.sin((now - n.t) * 2 * Math.PI * 5.6) * (n.art === 'vib' ? 1.6 : 1);      // vibrato comes in on notes that last

async function continuum({ body, group, info, seed }) {
  const WIDE = 1.33, DEEP = 0.19, far = 0.56, kit = await fromStation('continuum', { far, high: 0.98, busy: { touches: [{ x: 60, y: 0.5, z: 1 }], pedals: [1, 1] } }), x = (p) => ((clamp(p, SURF.lo, SURF.hi) - SURF.lo) / (SURF.hi - SURF.lo) - 0.5) * WIDE; place(group, body, kit, 38);
  const start = () => ({ R: { x: x(72), t: -9 }, L: { x: x(48), t: -9 } }), share = new Share(start, (g, st) => {
    const list = [...g].sort((a, b) => a.m - b.m), ways = list.length > 1 ? [['L', 'R']] : [['R'], ['L']], two = list.length > 1 ? [list[0], list.at(-1)] : list, t = g[0].t;
    return ways.map((way) => { const s = { ...st }, give = []; let cost = 0; way.forEach((h, i) => { const n = two[i], X = x(n.m), was = st[h]; cost += Math.min(0.4, Math.abs(X - was.x)) + (Math.abs(X - was.x) / Math.max(0.06, t - was.t) / 3) ** 2 + (h === 'L' ? 0.12 + 1.2 * Math.max(0, X + 0.05) : 1.2 * Math.max(0, -0.12 - X)); s[h] = { x: X, t }; give.push([n, { h, x: X }]); }); cost += 6 * Math.max(0, s.L.x + 0.09 - s.R.x); return { cost, state: s, give }; });
  });
  const signs = new Signs(), AT = { R: x(69), L: x(48) }, I = 1;                   // it is played with the middle finger, the others stay near
  return {
    notePoint: m => body.group.parent.localToWorld(kit.at(x(m),0,DEEP/2)),
    play(dt, perf) {
      const { now } = perf, hits = share.read(perf.notes, now), goals = {}, free = {}, touches = []; for (const h of ['R', 'L']) {
        const own = hits.filter((n) => n.h === h), [a, b] = pair(own, now), end = a ? a.t + a.d : -9, off = Math.min(9, now - end), till = b ? b.t - now : 9, gap = a && b ? b.t - a.t : 9;
        const tied = a && b && b.t - end < 0.09, s = b ? ease(1 - (till - 0.004) / Math.min(tied ? 0.13 : 0.45, 0.6 * gap)) : 0, wander = smooth((off - 1.6) / 1.2), from = a ? lerp(a.x, AT[h], wander) : AT[h], X = (b ? lerp(from, b.x, s) : from) + (a && off < 0 ? swell(a, now, 0.0045) * (1 - s) : 0);
        const on = a && (off < 0 || tied) ? Math.min(1, (now - a.t) / 0.04 + 0.35) : 0, touch = Math.max(on * (tied ? 1 : 1 - smooth(off / 0.03)), b ? ease(1 - (till - 0.002) / 0.02) * 0.4 : 0), v = (tied && s > 0.5 ? b : a)?.v ?? 0.5, z = touch * (0.25 + 0.75 * v) * (a ? 1 - 0.25 * smooth((now - a.t) / 2) : 1), depth = 0.5 + 0.22 * Math.sin(now * 0.7 + S(h)) * (1 - touch * 0.3);
        const up = tied ? 0 : (1 - touch) * (0.012 + 0.05 * smooth(Math.min(off, till) / 0.25)), press = 0.0015 + 0.0075 * z, spot = kit.at(X, up + (touch > 0.05 ? -press * touch : 0) + pad(I), DEEP * (0.95 - 0.9 * depth)); if (touch > 0.05) touches.push({ x: SURF.lo + (X / WIDE + 0.5) * (SURF.hi - SURF.lo), y: depth, z });
        const yaw = clamp(Math.atan2(spot.x - S(h) * 0.19, spot.z + 0.1) * 0.6, -0.5, 0.5), way = V(Math.sin(yaw), -0.10, Math.cos(yaw)); goals[h] = { spot, way, palm: V(0, -1, -0.05), at: spot.clone().add(V(0, 0.047, 0)).addScaledVector(way.clone().setY(0), -0.074), k: 1 }; free[h] = [off, till];
      }
      const sign = signs.read(perf, (h) => free[h]); if (sign) { const g = goals[sign.h], to = signAt(body, sign.h, sign.kind, perf.gaze); g.at.lerp(to.at, sign.k); g.way.lerp(to.along, sign.k).normalize(); g.palm.lerp(to.palm, sign.k).normalize(); g.k = 1 - sign.k; }
      const mid = (goals.R.at.x + goals.L.at.x) / 2; pose(body, perf, seed, { hips: [clamp(mid * 0.4, -0.15, 0.15), 0, 0], lean: 0.12 + (perf.lead ? 0.09 : 0), twist: clamp(mid * 0.6, -0.35, 0.35), move: 0.8, look: V(mid, kit.high, far), slide: 0.14 }, ['R', 'L'].map((h) => [h, goals[h].at, goals[h].way]));
      for (const h of ['R', 'L']) { const g = goals[h]; body.reach(h, g.at, { palm: g.palm, along: g.way, out: [S(h) * 0.9, -0.7, -0.3] }); body.fingers(h, g.k < 0.5 ? 0.1 : [0.30, 0.3, 0.32, 0.36], 0.3); if (g.k === 1) tip(body, h, I, g.spot); }
      const beat = perf.playing && !perf.calm ? 0.2 * (1 - smooth(pulse(perf.beat, 2.6) * 1.35)) : 0; ball(body, 'R', kit.at(0.14, 0, 0.29).setY(0.036), 0, V(-0.12, 0, 1)); tap(body, 'L', 0.15, 0, beat, V(0.2, 0, 1)); kit.dev.status.touches = touches; kit.dev.status.pedals = [0, 0.4 + 0.4 * (perf.energy ?? 0.5)]; kit.update(dt);
    },
    dispose() { kit.dispose(); },
  };
}

async function theremin({ body, group, seed }) {
  const far = 0.58, kit = await fromStation('theremin', { far, high: 1.12 }), p = kit.dev.p, rod = kit.at(0.2765, 0, -0.082), loop = kit.at(-0.3485, -0.05, -0.082), signs = new Signs(), share = new Share(() => 0, (g) => [{ cost: 0, state: 0, give: [[g.reduce((a, b) => (b.m > a.m ? b : a)), { h: 'R' }]] }]); place(group, body, kit, 22);
  const near = (m) => clamp((placeOf(p, clamp(m, 40, 91)) ?? 420) / 1000, 0.055, 0.46), away = V(0.05, 0, -1).normalize();                             // the hand comes from the player's side, never nearer than five centimeters
  let d = 0.35, high = 0.1;
  return {
    play(dt, perf) {
      const { now } = perf, hits = share.read(perf.notes, now).filter((n) => n.h), [a, b] = pair(hits, now), end = a ? a.t + a.d : -9, off = Math.min(9, now - end), till = b ? b.t - now : 9, gap = a && b ? b.t - a.t : 9, tied = a && b && b.t - end < 0.12;
      const s = b ? ease(1 - (till - 0.005) / Math.min(tied ? 0.11 : 0.4, 0.6 * gap)) : 0, from = a ? lerp(near(a.m), 0.38, smooth((off - 1.6) / 1.2)) : 0.38; d = (b ? lerp(from, near(b.m), s) : from) * (1 + (a && off < 0 ? swell(a, now, 0.035) * (1 - s) : 0));
      // the left hand lets the tone out as it rises, and dips into the loop between notes and before a note is struck again
      const on = a ? smooth((now - a.t + 0.03) / 0.07) * (1 - smooth(off / 0.12)) : 0, next = b ? smooth(1 - till / 0.05) * 0.5 : 0, loud = Math.max(tied ? Math.max(on, 0.55) : on, next), v = ((b && till < 0.05 ? b : a)?.v ?? 0.5); high = lerp(high, 0.045 + (heightOf(p, 0.25 + 0.55 * v) / 1000 + 0.03) * loud, 1 - Math.exp(-Math.max(0, dt) * 40));
      const open = clamp((0.30 - d) / 0.25), finger = rod.clone().addScaledVector(away, d).add(V(0, 0.19 + 0.03 * open, 0)), wrist = finger.clone().addScaledVector(away, 0.085).add(V(-0.004, -0.012, 0)), left = loop.clone().add(V(-0.03, high + 0.02, -0.03));
      const goals = { R: { at: wrist, way: V(0.12, 0.12, 1).normalize(), palm: V(0.75, -0.65, 0) }, L: { at: left, way: V(-0.05, -0.05 + 0.25 * (1 - loud), 1).normalize(), palm: V(0, -1, 0) } };
      const sign = signs.read(perf, () => [off, till]); if (sign) { const g = goals.L, to = signAt(body, 'L', sign.kind, perf.gaze); sign.h = 'L'; g.at.lerp(to.at, sign.k); g.way.lerp(to.along, sign.k).normalize(); g.palm.lerp(to.palm, sign.k).normalize(); }
      pose(body, perf, seed, { hips: [0, 0, 0], lean: 0.05 + (perf.lead ? 0.05 : 0), twist: 0, move: 0.2, look: V(-0.1, 1.35, 1.2), slide: 0.03 }, ['R', 'L'].map((h) => [h, goals[h].at, goals[h].way]));      // a swaying body would be heard
      body.reach('R', goals.R.at, { palm: goals.R.palm, along: goals.R.way, out: [-0.45, -1, -0.1] }).reach('L', goals.L.at, { palm: goals.L.palm, along: goals.L.way, out: [0.5, -0.9, -0.3] }); const c = 0.62 - 0.4 * open; body.fingers('R', [c * 0.75, c, c * 1.05, c * 1.1], 0.55).fingers('L', [0.14, 0.12, 0.14, 0.18], 0.1);
      for (const h of ['R', 'L']) foot(body, h, V(S(h) * 0.12, body.S.ankle, 0), 0, V(S(h) * 0.2, 0, 1)); kit.update(dt);
    },
    dispose() { kit.dispose(); },
  };
}

export const make = (o) => (o.instrument === 'theremin' ? theremin : continuum)(o);
