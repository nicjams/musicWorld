// Somebody standing at the vibraphone, marimba or xylophone of ../keysStation. Which hand and which mallet strikes a bar,
// and the hold of the mallets, follow ../keysStation/js/mallets.js, for notes that only come into view a second ahead.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, lerp, pulse, smooth } from '../motion.js';
import { along, arch, ball, center, flight, fromStation, keyOf, octave, pair, pose, rolled, S, Share, signAt, Signs, Walk } from './hands.js';

// turn: heading in degrees; front: how far the longest bars end before the hips; pedal: the foot that dampens
const SPOT = { vibraphone: { turn: 16, front: 0.17, pedal: true, busy: { turn: 1, spin: 6 } }, marimba: { turn: 8, front: 0.15 }, xylophone: { turn: 16, front: 0.2 } };
const REACH = 0.31, LONG = 0.42, REST = 0.17, WIDE = 0.60, Y = V(0, 1, 0), DOWN = V(0, -1, 0);      // grip to head; the whole stick; how far a hand holds two mallets apart, and how far it can

function mallet({ r, color, stick }) { return new Lump().add(new THREE.CylinderGeometry(0.0036, 0.0046, LONG - r, 7).translate(0, -(LONG + r) / 2, 0), stick).ball(color, r, [0, 0, 0], [1, 0.92, 1], [0, 0, 0], 14).mesh(0.7); }

/** A bar as ../keysStation draws it (1 x 1 x 1, its top at y = 0, hollowed out below), with a tenth of the corners. */
function lightBar(old) {
  const s = new THREE.Shape([[-0.5, -1], [0.5, -1], [0.5, -0.16], [0.41, 0], [-0.41, 0], [-0.5, -0.16]].map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: 1, steps: 8, bevelEnabled: false }).translate(0, 0, -0.5), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (y < -0.5 && Math.abs(z) < 0.27) p.setY(i, y + 0.62 * Math.cos(z / 0.27 * Math.PI / 2) ** 0.7); uv.setXY(i, p.getX(i) + 0.5 + 0.3 * y, z + 0.5); } g.computeVertexNormals(); return g.setAttribute('own', old.attributes.own);
}

export async function make({ body, group, instrument, info, tone = {}, seed }) {
  const at = SPOT[instrument], { rig } = await import(`../../../instruments/keysStation/js/kit/${instrument}/data.js`), bars = rig.bars, front = Math.max(...Object.values(bars).map((b) => b.z + b.l / 2)), far = front + at.front;
  const kit = await fromStation(instrument, { far, busy: at.busy }), keys = kit.manuals[0].keys, four = !!rig.four && tone.mallets !== 2, cap = four ? 2 : 1, r = rig.mallet.r, set = new THREE.Group(); set.rotation.y = at.turn * Math.PI / 180; group.add(set); set.add(body.group, kit.group);
  const sticks = Object.fromEntries(['R', 'L'].map((h) => [h, Array.from({ length: cap }, () => { const m = mallet(rig.mallet); set.add(m); return m; })])), middle = (a, b) => (a + b) / 2;

  for (const m of Object.values(keys.mesh)) m.geometry = lightBar(m.geometry); center(set);

  // ---- sticking: hand to hand, two bars at most for a hand with two mallets, arms do not cross
  const start = () => ({ oct: Math.min(0, Math.round((info.range[0] - rig.lo) / 12)), L: { t: -9, x: -0.15, z: 0, at: null }, R: { t: -9, x: 0.15, z: 0, at: null } });
  const effort = (s, b, t) => { const x = middle(b[0].x, b.at(-1).x), z = middle(b[0].z, b.at(-1).z), gap = Math.max(0.03, t - s.t), open = b.length > 1 ? Math.hypot(b[1].x - b[0].x, b[1].z - b[0].z) : REST; return ((Math.abs(x - s.x) + 0.6 * Math.abs(z - s.z)) / gap / 2.4) ** 2 + (0.19 / gap) ** 2 + (gap < 0.5 ? 0.25 : 0) + (open > WIDE ? 20 * (open - WIDE) + 3 : 0) + (b.length > 1 ? 0.15 : 0); };
  /** Which of a hand's two mallets are over which bars: [left one, right one], and where across the instrument. */
  function hold(h, keys, was) { let q = keys; if (four && keys.length === 1) { const x = bars[keys[0]].x, near = (j) => Math.abs((was?.[j] ?? x) - x) + (j === (h === 'L' ? 1 : 0) ? 0 : 0.05); q = near(0) < near(1) ? [keys[0], null] : [null, keys[0]]; } const x = q.map((k) => (k === null ? null : bars[k].x)); return { q, x: x.map((v, j) => v ?? x[1 - j] + (j ? REST : -REST)) }; }
  const share = new Share(start, (g, st) => {
    const oct = octave(st.oct, g, rig), t = g[0].t, all = [...new Map(g.map((n) => [keyOf(n.m, oct, rig), n]))].sort((a, b) => a[0] - b[0]), list = all.length <= 2 * cap ? all : [...all.slice(0, cap), ...all.slice(-cap)], out = [];
    for (let n = Math.max(0, list.length - cap); n <= Math.min(cap, list.length); n++) {
      const s = { oct }, give = []; let cost = 0; for (const [h, part] of [['L', list.slice(0, n)], ['R', list.slice(n)]]) { if (!part.length) { s[h] = st[h]; continue; } const b = part.map(([k]) => bars[k]); cost += effort(st[h], b, t); const p = hold(h, part.map(([k]) => k), st[h].at); s[h] = { t, x: middle(b[0].x, b.at(-1).x), z: middle(b[0].z, b.at(-1).z), at: p.x }; for (const [k, note] of part) give.push([note, { h, k, q: p.q, v: Math.max(...part.map(([, m]) => m.v)) }]); }
      const over = s.L.x - 0.06 - s.R.x; out.push({ cost: cost + (over > 0 ? 0.7 + 8 * over : Math.max(0, over + 0.06)) + 2 * Math.max(0, s.R.x - s.L.x - 1.3), state: s, give });
    } return out;
  });

  /** A hand as it strikes, seen from a body at x: the grip, then for each mallet its heading, rise and length to the head. */
  function strike(q, h, x) {
    const spots = q.map((k) => (k === null ? null : kit.at(bars[k].x, bars[k].y + r, bars[k].z))); spots.forEach((p, j) => { if (!p) spots[j] = spots[1 - j].clone().add(V(j ? -REST : REST, 0.05, -0.01)); });
    const n = spots.length, c = spots.reduce((v, p) => v.addScaledVector(p, 1 / n), V()), half = n > 1 ? Math.hypot(spots[1].x - spots[0].x, spots[1].z - spots[0].z) / 2 : 0, yaw = clamp(Math.atan2(c.x - x - S(h) * 0.27, c.z - 0.03), -0.9, 0.9), d = Math.sqrt(Math.max(0.03, REACH ** 2 - half ** 2)), e = -0.15;
    const g = c.sub(direct(yaw, e).multiplyScalar(d)); return [g.x, g.y, g.z, ...spots.flatMap((p) => { const v = p.clone().sub(g), l = v.length(); return [Math.atan2(v.x, v.z), Math.asin(v.y / l), l]; })];
  }
  const direct = (yaw, e) => V(Math.sin(yaw) * Math.cos(e), Math.sin(e), Math.cos(yaw) * Math.cos(e)), home = (h, x) => [x + S(h) * 0.17, kit.high + 0.12, 0.30, ...(four ? [0.27, -0.27] : [0]).flatMap((q) => [-S(h) * 0.35 + q, 0.10, REACH])];
  const signs = new Signs(), walk = new Walk(), rung = new Set(), room = at.pedal ? 0.22 : rig.size[0] / 2 - 0.35; let X = 0;
  return {
    notePoint(m) {
      const b = bars[keyOf(m,0,rig)];
      return b && set.localToWorld(kit.at(b.x,b.y,b.z));
    },
    play(step, perf) {
      const { now } = perf, dt = Math.max(0, step), notes = rolled(perf.notes), hits = share.read(notes, now); let w = 0.02, sum = 0.02 * X; for (const n of notes) { const q = 1 + Math.cos(Math.PI * clamp((n.t - now) / 1.1, -1, 1)), o = share.state.oct; w += q; sum += q * -bars[keyOf(n.m, o, rig)].x; } X = lerp(X, clamp(sum / w, -room, room), 1 - Math.exp(-dt * 4));      // the body follows the middle of what is played
      const goals = {}, free = {}; for (const h of ['R', 'L']) {
        const [a, b] = pair(hits.filter((n) => n.h === h), now), f = flight(a, b, now, { rest: perf.calm ? 0.14 : 0.22 }), pa = a && strike(a.q, h, X), pb = b && strike(b.q, h, X), p = along(f, pa, pb, home(h, X)), lift = f.lift * 0.75, away = pa && pb ? Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) : 0;
        p[1] += 0.07 * lift + f.up * Math.min(0.05, 0.12 * away) * arch(f.s) + 0.012 * f.idle * (1 - pulse(perf.beat, 3)); p[2] -= 0.02 * lift; const two = []; for (let i = 3; i < p.length; i += 3) two.push([p[i], p[i + 1] + lift, p[i + 2]]);
        const mean = (i) => two.reduce((s, q) => s + q[i] / two.length, 0), yaw = mean(0) + (four ? 0.08 : 0.38) * S(h), way = direct(yaw, mean(1) - 0.45 * lift), palm = V(0, -1, 0).addScaledVector(way, way.y).normalize().applyAxisAngle(way, S(h) * (four ? -0.15 : -0.3)).normalize(); goals[h] = { g: V(p[0], p[1], p[2]), two: two.map(([y, e, l]) => [direct(y, e), l]), way, palm, lift }; free[h] = [f.since, f.till];
      }
      const sign = signs.read(perf, (h) => free[h]); if (sign) { const g = goals[sign.h], to = signAt(body, sign.h, sign.kind, perf.gaze), up = sign.kind !== 'point'; g.g.lerp(to.at, sign.k); g.way.lerp(up ? V(0, 0.8, 0.6) : to.along, sign.k).normalize(); g.palm.lerp(up ? V(-S(sign.h) * 0.3, -0.3, 1) : DOWN, sign.k).normalize(); g.two.forEach(([d], j) => d.lerp(up ? V(-S(sign.h) * 0.4 + (j ? -0.25 : 0.25), 0.9, 0.1) : to.along, sign.k).normalize()); }
      for (const h of ['R', 'L']) { const g = goals[h]; g.at = g.g.clone().addScaledVector(g.palm, -0.028).addScaledVector(g.way, -0.045).addScaledVector(V().crossVectors(g.way, g.palm), S(h) * (four ? 0.004 : 0.018)); }
      const mid = middle(goals.R.at.x, goals.L.at.x), ahead = middle(goals.R.at.z, goals.L.at.z);
      pose(body, perf, seed, { hips: [X, 0, 0], lean: 0.13 + (perf.lead ? 0.08 : 0) + 0.25 * clamp(ahead - 0.36, 0, 0.4), twist: clamp((mid - X) * 0.9, -0.5, 0.5), move: 0.7, look: V(mid, kit.high, far - 0.05), slide: 0.1 }, ['R', 'L'].map((h) => [h, goals[h].at, goals[h].way]));
      for (const h of ['R', 'L']) { const g = goals[h], loose = 0.16 * clamp(g.lift * 1.5); body.reach(h, g.at, { palm: g.palm, along: g.way, out: [S(h) * 0.7, -0.8, -0.35] }); body.fingers(h, four ? [0.5, 0.72, 0.84, 0.86] : [0.62 - loose * 0.6, 0.74 - loose, 0.80 - loose, 0.82 - loose], 0.5); sticks[h].forEach((m, j) => { const [d, l] = g.two[j]; m.position.copy(g.g).addScaledVector(d, l); m.quaternion.setFromUnitVectors(Y, d); }); }
      for (const n of hits) { if (n.k === undefined) continue; if (n.t <= now && now < n.t + 0.06) { if (!rung.has(n)) { rung.add(n); keys.set(n.k, n.v, null); } } else if (rung.delete(n)) keys.set(n.k, 0, null); } for (const n of rung) if (!hits.includes(n)) rung.delete(n);
      // feet: he walks along; at the vibraphone the right foot holds the pedal and changes it with the harmony
      walk.go(body, X, -0.02, dt, at.pedal ? 'R' : null); if (at.pedal) { const [a, b] = pair(hits.filter((n) => hits.some((q) => q !== n && Math.abs(q.t - n.t) < 0.03)), now), s = a ? now - a.t : 9, down = smooth((s - 0.04) / 0.1) * (1 - smooth((s - 2.6) / 0.4)) * (b ? smooth((b.t - now + 0.02) / 0.08) : 1); kit.dev.status.lift = down; ball(body, 'R', kit.at(clamp(-X - 0.09 * S('R'), -0.10, 0.11), 0, 0.30).setY(0.112 - 0.045 * down), 0.02 - 0.12 * (1 - down), V(-0.1, 0, 1)); }
      kit.update(dt);
    },
    dispose() { kit.dispose(); },
  };
}
