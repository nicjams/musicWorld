// Somebody at a keyboard of ../keysStation: two hands that share the notes as they come, five fingers each that land on
// their keys as those go down, a foot on the pedal, and a seat or a stand of the right height.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, lerp, pulse, smooth } from '../motion.js';
import { ball, center, ease, fromStation, handFrame, keyOf, octave, pad, pair, pose, S, seat, Share, signAt, Signs, tap, tip } from './hands.js';
import { isBlack, KEY, keyX, LONG, SHORT } from '../../../instruments/keysStation/js/rig.js';

// Where each of them stands. turn: the player's heading in degrees, 0 = to the audience, 90 = to the audience's right (so the
// player's right side is toward the house). far: from the hips to the back edge of the keys. high: of the keys above the floor, for those played standing. foot: the sustain
// pedal, [x, z] in the instrument's space; without one, a small pedal is laid down.
const STAND = 0.97, SPOT = {
  steinway: { turn: 90, far: 0.62, set: { model: 1, lid: 2 }, foot: [0.1, 0.20, 0.088], bench: 'bench' },
  rhodes: { turn: 52, far: 0.60, foot: [0.06, 0.13, 0.036], bench: 'stool' },
  hammond: { turn: -62, far: 0.70, bench: 'bench', organ: true, busy: { rotor: [0, 0, 1.3, 1.1] } },
  clavinet: { turn: 45, far: 0.56, high: STAND, foot: [0.17, 0.12, 0.056] },
  harmonium: { turn: 40, far: 0.47, high: 0.80, bench: 'stool', pump: true, busy: { b: 0.2 } },
  nord: { turn: 42, far: 0.56, high: STAND, own: true }, modx: { turn: 42, far: 0.56, high: STAND, own: true },
  moog: { turn: 40, far: 0.56, high: 1.0, own: true, mono: true, wheels: [-0.262, 0.005, 0.055] }, virus: { turn: 42, far: 0.56, high: 1.0, own: true },
  prophet: { turn: 42, far: 0.56, high: STAND, foot: [0.05, 0.21, 0.040] }, jp8000: { turn: 42, far: 0.56, high: STAND, foot: [0.02, 0.15, 0.030] }, stage3: { turn: 42, far: 0.56, high: STAND, foot: [0.135, 0.17, 0.045] },
};
// a hand over the keys, in the instrument's space, thumb first: how far each fingertip lies from the middle of the palm across
// the keys (toward the little finger) and ahead of it
const ACROSS = [-0.048, -0.023, 0, 0.022, 0.044], AHEAD = [0.012, 0.064, 0.070, 0.066, 0.054], HIGH = 0.050, DIP = 0.0075, ORDER = [4, 0, 1, 2, 3], WAYS = [1, 2, 3, 4, 5].map((n) => Array.from({ length: 32 }, (_, m) => [0, 1, 2, 3, 4].filter((i) => m >> i & 1)).filter((w) => w.length === n));

/** The cheapest fingers for these keys. notes: new ones, held: those this hand still has down; was: { c, x, f, t } of the last stroke. */
function finger(h, notes, held, was, t, next) {
  const s = h === 'R' ? 1 : -1, all = [...held, ...notes].sort((a, b) => s * (a.x - b.x)), n = all.length; if (n > 5) return held.length ? finger(h, notes, held.slice(1), was, t, next) : null;
  const wide = s * (all[n - 1].x - all[0].x), gap = Math.max(0.05, t - was.t); if (wide > 0.225) return held.length ? finger(h, notes, held.slice(1), was, t, next) : null; let best = null;
  for (const w of WAYS[n - 1]) {
    let c = 0, cost = 0; all.forEach((q, i) => { c += (q.x - s * ACROSS[w[i]]) / n; }); all.forEach((q, i) => { cost += 9 * Math.max(0, Math.abs(q.x - c - s * ACROSS[w[i]]) - 0.012) + (q.f !== undefined && q.f !== w[i] ? 0.5 : 0) + (q.black ? [0.10, 0, 0, 0, 0.04][w[i]] : 0) + [0, 0, 0, 0.005, 0.02][w[i]]; });
    const move = Math.abs(c - was.c); cost += Math.min(0.05, move) + 0.35 * move + 0.4 * (move / gap / 1.6) ** 2;
    if (n === 1) { const q = all[0]; if (gap < 0.4 && was.f === w[0] && Math.abs(q.x - was.x) > 0.004) cost += 0.12; if (next) { const to = w[0] + s * (next.x - q.x) / KEY; cost += 0.03 * (Math.max(0, to - 4.4) + Math.max(0, -0.4 - to)); } }
    if (!best || cost < best.cost) best = { cost, c, w };
  }
  return { cost: best.cost, c: best.c, wide, f: new Map(all.map((q, i) => [q, best.w[i]])) };
}

export async function make({ body, group, instrument, info, seed }) {
  const at = SPOT[instrument], sit = info.sit, kit = await fromStation(instrument, { far: at.far, high: at.high, set: at.set, busy: at.busy }), { rig } = kit, set = new THREE.Group();
  set.rotation.y = at.turn * Math.PI / 180; group.add(set); set.add(body.group, kit.group);
  // manuals: the right hand on the first, the left on the second where there are two
  const beds = { R: kit.manuals[0], L: at.organ ? kit.manuals[1] : kit.manuals[0] }, spec = { R: rig.manuals?.[0] || rig, L: at.organ ? rig.manuals[1] : rig }, base = {}; for (const h of ['R', 'L']) { const p = beds[h].at.position; base[h] = at.organ && h === 'L' ? [p.y, p.z] : [0, 0]; }
  if (sit) { const s = seat(at.bench, sit, at.organ ? 1.0 : 0.72); s.position.z = at.organ ? -0.05 : -0.03; set.add(s); }
  if (at.own) set.add(standFor(rig, new THREE.Box3().setFromObject(kit.group).min.y, at.far)); const pedal = at.foot ? kit.at(at.foot[0], 0, at.foot[1]).setY(at.foot[2]) : at.organ ? null : V(-0.17, 0.03, at.far - 0.18); if (pedal && !at.foot) set.add(new Lump().box('#17181c', 0.075, 0.02, 0.15, [pedal.x, 0.01, pedal.z - 0.02]).box('#aeb2ba', 0.06, 0.006, 0.12, [pedal.x, 0.026, pedal.z], [-0.06, 0, 0]).mesh(0.5));

  center(set);

  // ---- who plays what: low notes left, high notes right, hands do not pass through each other
  const HOME = { R: 0.14, L: -0.2 }, start = () => ({ oct: 0, R: { c: HOME.R, x: 9, t: -9, f: null, down: [] }, L: { c: HOME.L, x: 9, t: -9, f: null, down: [] } }), back = (h, s, t) => (t - s.t > 1.5 ? { ...s, c: lerp(s.c, HOME[h], smooth((t - s.t - 1.5) / 1.2)) } : s);      // a hand with nothing to do goes back to its own half
  const share = new Share(start, (g, st, after) => {
    const oct = octave(st.oct, g, rig), t = g[0].t, list = [...new Map(g.map((n) => [keyOf(n.m, oct, rig), n]))].sort((a, b) => a[0] - b[0]).map(([k, n]) => ({ n, k, x: keyX(spec.R, k), black: isBlack(k) })), next = after?.length === 1 ? { x: keyX(spec.R, keyOf(after[0].m, oct, rig)) } : null, out = [];
    const held = (h) => st[h].down.filter((q) => q.n.t + q.n.d > t + 0.04 && !list.some((p) => p.k === q.k)).sort((a, b) => a.n.t - b.n.t);
    for (let i = 0; i <= list.length; i++) {
      const parts = { L: list.slice(0, i), R: list.slice(i) }, s = { oct }, give = []; let cost = 0;
      for (const h of ['L', 'R']) {
        const p = parts[h], own = held(h); if (!p.length) { s[h] = { ...st[h], down: own }; continue; } const q = finger(h, p, own, back(h, st[h], t), t, list.length === 1 ? next : null); if (!q) { cost = Infinity; break; }
        cost += q.cost + 0.02; for (const e of p) cost += h === 'L' ? 0.022 * Math.max(0, e.k - 57) + (at.pump || at.mono ? 0.5 : 0) : 0.03 * Math.max(0, (at.pump ? 40 : at.mono ? 30 : 57) - e.k);
        const deep = p.concat(own).map((e) => { const f = q.f.get(e) ?? e.f; return f === undefined ? 1 : (e.black ? (f ? 0.080 : 0.084) : f ? 0.122 : 0.129) + AHEAD[f]; });      // the palm goes in as far as its shortest finger needs
        const way = { c: q.c, z: Math.min(0.147, ...deep), y: HIGH - 0.018 * smooth((q.wide - 0.12) / 0.06) }; for (const e of p) { e.f = q.f.get(e); give.push([e.n, { h, k: e.k, x: e.x, black: e.black, f: e.f, ...way }]); }
        s[h] = { c: q.c, x: p[p.length - 1].x, t, f: p.length === 1 ? p[0].f : null, down: [...own.filter((e) => q.f.has(e)), ...p.map((e) => ({ ...e, f: q.f.get(e) }))] };
      }
      if (cost === Infinity) continue; if (parts.L.length && parts.R.length === 0 && !at.organ) cost += 1.5 * Math.max(0, s.L.c + 0.06 - st.R.c) * (t - st.R.t < 1); if (parts.R.length && !parts.L.length && !at.organ) cost += 1.5 * Math.max(0, st.L.c + 0.06 - s.R.c) * (t - st.L.t < 1); if (parts.L.length && parts.R.length && !at.organ) cost += 2 * Math.max(0, s.L.c + 0.09 - s.R.c); out.push({ cost, state: s, give });
    }
    return out.length ? out : [{ cost: 5, state: { ...st, oct }, give: list.map((q) => [q.n, { h: null, k: q.k }]) }];
  }, { beam: 10 });

  const signs = new Signs(), sound = new Set(), hips = [0, 0, 0], quiet = sit ? { R: V(-0.12, sit + 0.20, 0.24), L: V(0.12, sit + 0.20, 0.24) } : null, tips = [0, 1, 2, 3, 4].map(() => V()), F = new THREE.Matrix4(), spin = [0, 0, 1.2, 1.0]; let bellows = 0.9;
  /** How far key and finger are down: from 25 ms before the note, all the way at it, and up again after. */
  const depth = (n, now) => smooth((now - n.t + 0.025) / 0.025) * (1 - smooth((now - n.t - Math.max(0.05, n.d)) / 0.06)), point = (h, x, y, z) => kit.at(x, base[h][0] + y, base[h][1] + z);
  return {
    notePoint(m) {
      const k = keyOf(m,0,rig), black = isBlack(k);
      return set.localToWorld(point('R', keyX(spec.R,k), black ? .012 : 0, black ? SHORT*.5 : LONG*.88));
    },
    play(dt, perf) {
      const { now } = perf, hits = share.read(perf.notes, now), goals = {}, free = {}, calm = perf.calm ? 0.4 : 1;
      for (const h of ['R', 'L']) {
        const own = hits.filter((n) => n.h === h), [a, b] = pair(own, now), end = own.reduce((e, n) => (n.t <= now ? Math.max(e, n.t + n.d) : e), -9), off = Math.min(9, now - end), till = b ? b.t - now : 9, since = a ? now - a.t : 9, gap = b ? b.t - Math.max(a?.t ?? -9, Math.min(end, b.t - 0.12)) : 9;
        const s = b ? ease(1 - (till - 0.015) / clamp(gap - 0.02, 0.05, 0.5)) : 0, home = { c: HOME[h], z: 0.147, y: HIGH }, idle = smooth((off - 1.5) / 1.2), from = a ? { c: lerp(a.c, home.c, idle), z: lerp(a.z, home.z, idle), y: lerp(a.y, home.y, idle) } : home, c = b ? lerp(from.c, b.c, s) : from.c, z = b ? lerp(from.z, b.z, s) : from.z; let y = b ? lerp(from.y, b.y, s) : from.y;
        // the wrist: up between phrases, a small swing before each stroke and a give after it, more for loud ones
        const land = smooth(till / 0.16), v = b && till < 0.3 ? b.v : a?.v ?? 0.5; y += calm * (0.012 * smooth(off / 0.12) * land + 0.045 * smooth((off - 0.3) / 0.5) * smooth(till / 0.45) + (0.006 + 0.034 * v * v) * smooth(gap / 0.4) * Math.sin(Math.PI * clamp(1 - till / 0.24)) - 0.007 * v * Math.exp(-since / 0.05) * smooth(since / 0.02)) + 0.05 * Math.sin(Math.PI * s) * smooth((b ? Math.abs(b.c - from.c) : 0) / 0.5);
        const sh = V(S(h) * 0.19, 0, 0), p = point(h, c, y, z), yaw = clamp(Math.atan2(p.x - sh.x, p.z + 0.12) * 0.55, -0.5, 0.5), away = smooth((off - 2.4) / 1.0) * smooth((till - 0.12) / 0.6);
        const g = goals[h] = { own, a, b, at: p, way: V(Math.sin(yaw), -0.06, Math.cos(yaw)), palm: V(0, -1, -0.02), out: [S(h) * 0.9, -0.75, -0.3], away: 0 }; free[h] = [Math.min(since, off), till];
        const rest = h === 'L' && at.wheels ? kit.at(...at.wheels).add(V(0, 0.045, -0.055)) : h === 'L' && at.pump ? null : quiet?.[h]; if (rest && away) { g.at.lerp(rest, away).y += 0.10 * Math.sin(Math.PI * away) * (rest === quiet?.[h]); g.away = away; }
      }
      // the bellows of a harmonium: the left hand swings the board whenever it has no keys to play
      if (at.pump) { const g = goals.L, w = smooth((Math.min(free.L[0], free.L[1]) - 0.05) / 0.45); bellows = 0.55 + 0.4 * Math.cos(Math.PI * perf.beat * 0.5) * (hits.length ? 1 : 0.1); const q = kit.at(-0.17, 0.050, -0.165 - 0.21 * Math.sin(0.05 + 0.5 * (1 - bellows))); g.at.lerp(q, w); g.way.lerp(V(-0.25, -0.30, 1), w).normalize(); g.palm.lerp(V(-0.2, -0.75, -0.6), w).normalize(); g.away = Math.max(g.away, w); kit.dev.status.b = bellows; }
      const sign = signs.read(perf, (h) => free[h]); if (sign) { const g = goals[sign.h], to = signAt(body, sign.h, sign.kind, perf.gaze); g.at.lerp(to.at, sign.k); g.way.lerp(to.along, sign.k).normalize(); g.palm.lerp(to.palm, sign.k).normalize(); g.away = Math.max(g.away, sign.k); }

      const mid = (goals.R.at.x + goals.L.at.x) / 2, look = V(mid, kit.high, at.far - 0.05), lead = perf.lead ? 1 : 0; hips[0] = clamp(mid * 0.25, -0.12, 0.12);
      pose(body, perf, seed, { sit, hips, lean: (sit ? 0.07 : 0.10) + 0.10 * lead + 0.04 * (perf.energy ?? 0.5), twist: clamp(mid * 0.5, -0.3, 0.3), side: -0.12 * mid, foot: null, move: sit ? 0.55 : 0.7, look, slide: 0.14 }, ['R', 'L'].map((h) => [h, goals[h].at, goals[h].way]));
      for (const h of ['R', 'L']) {
        const g = goals[h]; body.reach(h, g.at, { palm: g.palm, along: g.way, out: g.out }); body.fingers(h, sign?.h === h && sign.kind === 'point' ? [0.05, 0.9, 0.95, 0.95] : 0.32, 0.25); if (g.away > 0.98) continue;
        // each fingertip: over the keys beside the others, or on its own key
        handFrame(body, h, F); for (let f = 0; f < 5; f++) {
          const i = ORDER[f], r = pad(i), q = tips[f].set(S(h) * ACROSS[f], -0.036 + 0.004 * (f % 2), AHEAD[f]).applyMatrix4(F);
          for (const n of g.own) { if (n.f !== f) continue; const pre = ease(1 - (n.t - now - 0.012) / 0.11), k = n.t > now ? pre : 1 - smooth((now - n.t - Math.max(0.05, n.d)) / 0.09); if (k <= 0) continue; const zed = clamp(n.z - AHEAD[f], 0.03, n.black ? SHORT - 0.010 : LONG - 0.008), d = depth(n, now) * DIP * (zed + 0.06) / (LONG + 0.06); q.lerp(point(h, n.x, (n.black ? 0.012 : 0) + r - d + 0.022 * (0.5 + n.v) * Math.sin(Math.PI * clamp(k)) * (n.t > now ? 1 : 0.5), zed), k); }
          if (!g.away) tip(body, h, i, q);
        }
      }

      // keys: every sounding note has its key down, also one no hand was free for
      for (const n of sound) if (!hits.includes(n)) { for (const h of ['R', 'L']) beds[h].keys.set(n.k, 0, null); sound.delete(n); } const deep = new Map(); for (const n of hits) { const d = depth(n, now), k = (n.h || 'R') + n.k; if (n.k === undefined) continue; if (d > 0 || sound.has(n)) { deep.set(k, Math.max(d, deep.get(k) || 0)); if (d > 0) sound.add(n); else sound.delete(n); } } for (const [k, d] of deep) beds[k[0]].keys.set(+k.slice(1), d, null);
      // the right foot: up as a new harmony comes, down again just after it. An organist's stands on the swell, the other over the pedals
      let down = 0; if (!info.hold && !at.organ && !at.mono) { const [a, b] = pair(hits.filter((n, i) => n.h === 'L' || hits.some((q, j) => j !== i && Math.abs(q.t - n.t) < 0.03)), now), s = a ? now - a.t : 9; down = smooth((s - 0.05) / 0.12) * (1 - smooth((s - 2.2) / 0.3)) * (b ? smooth((b.t - now + 0.03) / 0.08) : 1); }
      kit.dev.wheels.sustain = down; kit.dev.status.lift = down; if (kit.dev.status.ped) kit.dev.status.ped[2] = down;
      const beat = perf.playing && !perf.calm ? 0.22 * (1 - smooth(pulse(perf.beat, 2.6) * 1.35)) * (0.5 + (perf.energy ?? 0.5)) : 0;
      if (at.organ) { ball(body, 'R', kit.at(-0.045, 0, -0.235).setY(0.295), -0.30, V(-0.05, 0, 1)); ball(body, 'L', kit.at(-0.28, 0, -0.13).setY(0.122), 0.12 + beat * 0.6, V(0.1, 0, 1)); kit.dev.status.rotor = perf.lead || (perf.energy ?? 0.5) > 0.6 ? [0, 0, 6.6, 5.6] : spin; }
      else { const p = pedal.clone(); p.y += 0.004 - 0.012 * down; ball(body, 'R', p, sit ? -0.10 + 0.10 * down : -0.06 + 0.06 * down, V(-0.12, 0, 1)); tap(body, 'L', sit ? 0.17 : 0.14, sit ? 0.30 : 0.02, beat, V(0.2, 0, 1)); }
      kit.update(dt);
    },
    dispose() { kit.dispose(); },
  };
}

/** Two slanted legs on long feet with arms under the instrument, and a bar between them. */
function standFor(rig, top, far) {
  const L = new Lump(), c = '#1b1c21', w = rig.size[0] * 0.34, z = far + 0.06, bar = (a, b, r) => { const d = V(...b).sub(V(...a)), l = d.length(), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); L.add(new THREE.CylinderGeometry(r, r, l, 9), c, { at: V(...a).add(V(...b)).multiplyScalar(0.5).toArray(), turn: [q.x, q.y, q.z] }); };
  for (const x of [-w, w]) { bar([x, 0.03, z - 0.12], [x, top - 0.012, z + 0.10], 0.019); L.box(c, 0.045, 0.026, 0.46, [x, 0.018, z]); L.box(c, 0.045, 0.024, 0.30, [x, top - 0.012, z - 0.02]); for (const e of [-0.22, 0.22]) L.box('#08080a', 0.05, 0.03, 0.03, [x, 0.017, z + e]); } bar([-w, 0.46, z + 0.012], [w, 0.46, z + 0.012], 0.015); bar([-w, 0.24, z - 0.05], [w, 0.24, z - 0.05], 0.015); return L.mesh(0.5);
}
