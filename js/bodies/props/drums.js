// A drummer at the kit of ../lilyDrums: its pieces, their places and the way they are built, struck by a clay player.
// Lily Drums' player looks along -z; here everything is turned half around: (x, y, z) there is (-x, y, back - z) here.
import * as THREE from 'three';
import { Lump, V } from '../body.js';
import { clamp, lerp, pulse, smooth } from '../motion.js';
import { assign, frameOf, hitPoint, PRESETS, surface, TYPES } from '../../../instruments/lilyDrums/web/js/kit.js';
import { Kit3D } from '../../../instruments/lilyDrums/web/js/kit3d.js';
import { Hat, Pedal, STICK, swing } from '../../../instruments/lilyDrums/web/js/limbs.js';
import { along, arch, bake, ball, flight, pair, pose, rolled, S, seat, Share, signAt, Signs, tip } from './hands.js';

const L = STICK.reach, DOWN = V(0, -1, 0), std = (o) => new THREE.MeshStandardMaterial(o);
/** The toms of a song that nobody has heard yet: two notes for each of the kit's three; the other sounds find their piece by themselves. */
const TOMS = { 50: 'High tom', 48: 'High tom', 47: 'Mid tom', 45: 'Mid tom', 43: 'Floor', 41: 'Floor' };

/** The builder of Lily Drums without its page: no canvas, renderer, lights or hands. */
export function buildKit(pieces, kit, playable = false) {
  const K = Object.create(Kit3D.prototype), scene = new THREE.Group(), grain = grainOf(), groove = null;
  Object.assign(K, { scene, root: new THREE.Group(), pieces: new Map(), shells: {}, behind: {}, kit: { ...kit, pieces }, feet: {}, grain, groove, glow: null, show: { hand: false }, mat: {
    chrome: std({ color: 0xc9ccd4, metalness: 0.6, roughness: 0.3 }), stand: std({ color: 0xb9bcc4, metalness: 0.6, roughness: 0.36 }), black: std({ color: 0x15161a, roughness: 0.55 }), rubber: std({ color: 0x1a1b20, roughness: 0.75 }), felt: std({ color: 0xe8e4da, roughness: 1 }), wood: std({ color: 0xa8662f, roughness: 0.5 }), shoe: std({}), sock: std({}), sole: std({}) } });
  scene.add(K.root); K.lacquer(K.kit); for (const p of pieces) K.addPiece(p, K.pads); K.buildFeet(K.kit); K.buildRacks(K.kit);
  const live = new Set(); for (const it of K.pieces.values()) { if (playable) live.add(it.body); it.ring.removeFromParent(); it.light.removeFromParent(); if (TYPES[it.p.type].kind === 'cymbal') { live.add(it.body); it.head.color.set({ ride: '#c9983f', hihat: '#c08a45' }[it.p.type] || '#d2aa58'); } }      // brighter than bronze is: a stage has no studio around it to reflect
  for (const f of Object.values(K.feet)) { f.shoe.removeFromParent(); live.add(f.plate); if (f.arm) live.add(f.arm); }
  bake(scene, live); for (const o of live) bake(o); return K;
}
// Keep separate baked meshes for the visitor's kit, so picking follows the moving cymbals.
export function drumTargets(K, plays) {
  return [...K.pieces.values()].map(({ p, body }) => {
    const notes = [...plays].filter(([, piece]) => piece === p).map(([m]) => m);
    const m = TYPES[p.type].notes.find(n => notes.includes(n)) ?? notes[0] ?? TYPES[p.type].notes[0];
    body.traverse(o => { o.userData.drumNote = m; });
    return body;
  });
}
/** Maple, quietly: long waves around the shell. */
function grainOf() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f1e6d8'; g.fillRect(0, 0, 512, 128); let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) { const y = r() * 128, a = 1 + 3 * r(), k = 1 + Math.floor(3 * r()), f = 6.28 * r(); g.strokeStyle = r() < 0.65 ? `rgba(95,55,25,${0.04 + 0.1 * r()})` : 'rgba(255,250,240,.2)'; g.lineWidth = 0.6 + 1.6 * r(); g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + a * Math.sin(x / 512 * 6.2832 * k + f)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * What it costs a hand to strike at p (x to the player's right, as in the kit's data): from ../lilyDrums/web/js/sticking.js.
 * was, other: { p, t } of this hand and the other one; far: how far a hand travels in a second; keeps: extra for the hand that does not keep time.
 */
export function strikeCost(p, t, h, was, other, keeps = 0, far = 4.6) {
  const dt = Math.max(0.004, t - was.t), side = h === 'R' ? 1 : -1; let c = (Math.hypot(p[0] - was.p[0], p[1] - was.p[1], p[2] - was.p[2]) / dt / far) ** 2 + (h === 'L' ? keeps : 0);
  if (dt < 0.2) c += 6 * ((0.2 - dt) / 0.2) ** 2; if (dt < 0.09) c += 3 * (0.09 / dt) ** 2; c += 1.6 * Math.max(0, -side * p[0] - 0.12);
  if (h === 'L' && dt > 0.3 && t - other.t > 0.3) c += 0.12;
  if (t - other.t < 0.25) { const over = side * (other.p[0] - p[0]); if (over > 0.03) c += Math.abs(p[1] - other.p[1]) > 0.12 ? 0.15 : 0.5 + 2 * over; } return Math.min(c, 400);
}

/** Sticks, and brushes: tip at the origin, the shaft along -y. */
function sticks() {
  const wood = new Lump().lathe('#dcb67c', [[0, -L - 0.121], [0.0068, -L - 0.119], [0.0076, -L - 0.11], [0.0076, -0.105], [0.0062, -0.06], [0.0036, -0.017], [0.0052, -0.007], [0.0042, -0.001], [0, 0]]).mesh(0.5);
  const b = new Lump().lathe('#26272c', [[0, -L - 0.09], [0.008, -L - 0.088], [0.0085, -L + 0.06], [0.006, -0.15], [0, -0.149]]); for (let i = 0; i < 15; i++) { const a = (i - 7) / 7 * 0.32, up = 0.012 * Math.sin(i * 2.4); b.add(new THREE.CylinderGeometry(0.0007, 0.0007, 0.155, 3).translate(0, 0.0775, 0), '#d5d8de', { at: [0, -0.155, 0], turn: [up * 4, 0, a] }); }
  const g = new THREE.Group(), brush = b.mesh(0.4); brush.visible = false; g.add(wood, brush); return { g, wood, brush };
}

export async function make({ playable, body, group, info, tone = {}, seed }) {
  const kit = PRESETS.find((k) => k.name === tone.kit) || PRESETS[0], back = -0.42, sit = info.sit + 0.03, hipZ = back - 0.19, id = (n) => kit.pieces.find((p) => p.name === n || (n === 'Floor' && p.type === 'floor'))?.id;
  const K = buildKit(kit.pieces, kit, playable), plays = assign({ ...kit, map: { ...Object.fromEntries(Object.entries(TOMS).map(([n, name]) => [n, id(name)]).filter(([, i]) => i)), ...kit.map } }, new Set(Array.from({ length: 48 }, (_, i) => 35 + i)));
  // The third rototom has no dedicated GM pitch. Reserve the second high tom for it on the live kit.
  const lowRoto = kit.pieces.find(p => p.name === 'Low rototom');
  if (playable && lowRoto && !kit.map[48]) plays.set(48, lowRoto);
  const here = ([x, y, z]) => [-x, y, back - z], G = K.scene; G.rotation.y = Math.PI; G.position.z = back; group.add(G);
  const stool = seat('stool', sit); stool.position.set(0, 0, hipZ - 0.02); const rug = new Lump().add(new THREE.CylinderGeometry(1.12, 1.12, 0.006, 56).translate(0, 0.003, 0), '#34343d').add(new THREE.RingGeometry(1.02, 1.035, 64), '#7d7986', { at: [0, 0.0075, 0], turn: [-1.571, 0, 0] }).add(new THREE.RingGeometry(0.90, 0.91, 64), '#7d7986', { at: [0, 0.0075, 0], turn: [-1.571, 0, 0] }).mesh(1); rug.castShadow = false; rug.position.z = back + 0.45; group.add(stool, rug);
  const tops = kit.pieces.map((p) => surface(p, 0.02)), hold = { R: sticks(), L: sticks() }; group.add(hold.R.g, hold.L.g);

  // ---- the hold of a stick: where it is gripped, heading (0 = straight ahead, + to the left) and rise of the tip
  const direct = (yaw, e) => V(Math.sin(yaw) * Math.cos(e), Math.sin(e), Math.cos(yaw) * Math.cos(e));
  function strike(piece, note, h) {
    const hit = hitPoint(piece, note, h), p = here(hit.p), n = [-hit.n[0], hit.n[1], -hit.n[2]], yaw = clamp(Math.atan2(p[0] - S(h) * 0.29, p[2] - hipZ - 0.06), -1.9, 1.9), slope = (n[0] * Math.sin(yaw) + n[2] * Math.cos(yaw)) / n[1], cross = note === 37, e = -Math.atan(cross ? 0.05 : Math.max(0.13, slope + 0.13)), d = direct(yaw, e);
    return [p[0] - L * d.x, p[1] - L * d.y, p[2] - L * d.z, yaw, e];
  }
  const home = { R: [-0.20, 0.80, hipZ + 0.36, 0.42, 0.10], L: [0.20, 0.80, hipZ + 0.36, -0.42, 0.10] };
  /** How much higher the way from a to b has to be so that hand and stick clear what stands between. */
  function clear(a, b) {
    let need = 0; for (let i = 1; i < 12; i++) { const q = along({ s: i / 12, idle: 0 }, a, b), d = direct(q[3], q[4] + 0.12), up = arch(i / 12); for (const [k, room] of [[L, 0.03], [L / 2, 0.03], [0, 0.07], [-0.1, 0.07]]) { const x = q[0] + d.x * k, y = q[1] + d.y * k, z = q[2] + d.z * k; for (const top of tops) { const t = top(-x, back - z); if (t > y - 0.35 && t + room > y) need = Math.max(need, (t + room - y) / up); } } } return Math.min(need, 0.4);
  }

  // ---- who strikes what
  const start = () => ({ R: { p: [0.12, 0.75, -0.4], t: -5 }, L: { p: [-0.12, 0.75, -0.4], t: -5 } }), weight = (n) => n.v + ({ crash: 0.6, china: 0.6, snare: 0.5, splash: 0.4, ride: 0.3 }[plays.get(n.m)?.type] || 0) + (n.m === 46 ? 0.2 : 0);
  const share = new Share(start, (g, st) => {
    const feet = [], hands = []; for (const n of [...g].sort((a, b) => weight(b) - weight(a))) { const piece = plays.get(n.m); if (!piece) continue; if (n.m === 44) feet.push([n, { h: 'LF', piece }]); else if (piece.type === 'kick') feet.push([n, { h: 'RF', piece }]); else if (hands.length < 2 && !hands.some((q) => plays.get(q.m) === piece)) hands.push(n); else if (n.m === 42) feet.push([n, { h: 'LF', piece }]); }
    if (!hands.length) return [{ cost: 0, state: st, give: feet }];
    return (hands.length > 1 ? [['R', 'L'], ['L', 'R']] : [['R'], ['L']]).map((way) => {
      const s = { ...st }; let cost = 0; const give = [...feet]; way.forEach((h, i) => { const n = hands[i], piece = plays.get(n.m), { p } = hitPoint(piece, n.m, h); cost += strikeCost(p, n.t, h, st[h], i ? s[way[0]] : st[h === 'R' ? 'L' : 'R'], { hihat: 1.1, ride: 1.2 }[piece.type] || 0) + (h === 'R' && piece.type === 'snare' ? 0.2 : 0); s[h] = { p, t: n.t }; give.push([n, { h, piece, pose: strike(piece, n.m, h) }]); }); return { cost, state: s, give };
    });
  });

  const kick = new Pedal([]), step = new Pedal([], 0.9), hat = new Hat([]), signs = new Signs(), Y = V(0, 1, 0), dir = V(), feet = K.feet, cymbals = [...K.pieces.values()].filter((it) => TYPES[it.p.type].kind === 'cymbal'); let brushes = false;
  /** A foot on its pedal, 0 up to 1 down: the plate, the beater, and the ball of the foot that moves them. */
  function press(h, f, x, heel) {
    if (!f) return; const a = f.plate.rotation.x = lerp(0.36, 0.13, x); if (f.arm) f.arm.rotation.x = lerp(0.75, f.touch, x);
    const yaw = f.g.rotation.y, r = 0.19, z = 0.29 - r * Math.cos(a), y = 0.03 + r * Math.sin(a), at = here([f.g.position.x + Math.sin(yaw) * z, y, f.g.position.z + Math.cos(yaw) * z]); ball(body, h, V(...at), heel - a * 0.4, V(Math.sin(yaw) - S(h) * 0.12, 0, Math.cos(yaw)));      // toes and knees a little outward, past the snare
  }
  return {
    plays, get hits() { return share.hits; },
    targets: playable ? drumTargets(K, plays) : [],
    play(dt, perf) {
      const { now } = perf, hits = share.read(rolled(perf.notes, 16), now).filter((h) => h.h), mine = { R: [], L: [], RF: [], LF: [] }; for (const h of hits) mine[h.h].push(h); if (hits.length) brushes = hits.some((h) => h.art === 'brush');
      const q = {}, free = {}; for (const h of ['R', 'L']) {
        const [a, b] = pair(mine[h], now), f = flight(a, b, now, { rest: perf.calm ? 0.16 : 0.26 }); if (b && b.over === undefined) b.over = clear(a?.pose || home[h], b.pose); const p = along(f, a?.pose, b?.pose, home[h]), last = b && f.s > 0.5 ? b : a;
        const lift = f.lift * (last?.m === 37 ? 0.45 : brushes ? 0.6 : 1); p[4] += lift; p[1] += 0.05 * lift + (b ? f.up * (b.over || 0) * arch(f.s) : 0) + 0.02 * f.idle * (1 - pulse(perf.beat, 3)); p[2] -= 0.03 * lift;
        if (brushes && a?.piece.type === 'snare' && h === 'L') { const w = (1 - f.s) * (1 - f.idle) * smooth(f.since / 0.15), c = Math.PI * perf.beat; p[0] += 0.05 * w * Math.sin(c); p[2] += 0.05 * w * Math.cos(c); p[4] -= 0.7 * lift * w; }      // a brush goes on stirring
        q[h] = { p, lift, f }; free[h] = [f.since, f.till];
      }
      const sign = signs.read(perf, (h) => free[h]), goals = {}; for (const h of ['R', 'L']) {
        // the stick runs through the closed hand from the heel of the palm to the first joint of the index finger
        const { p, lift } = q[h], d = direct(p[3], p[4]), hand = p[4] - 0.45 * lift, turn = S(h) * 0.40, way = direct(p[3] + turn, hand), palm = V(0, -1, 0).addScaledVector(way, way.y).normalize().applyAxisAngle(way, S(h) * -0.32).normalize(); goals[h] = { g: V(p[0], p[1], p[2]), d, way, palm };
      }
      if (sign) { const g = goals[sign.h], to = signAt(body.stand({ sit, hips: [0, 0, hipZ] }), sign.h, sign.kind, perf.gaze), d = sign.kind === 'point' ? to.along : V(S(sign.h) * -0.5, 0.85, 0.1).normalize(); g.g.lerp(to.at, sign.k); g.d.lerp(d, sign.k).normalize(); g.way.lerp(sign.kind === 'point' ? to.along : V(S(sign.h) * -0.1, 0.8, 0.6), sign.k).normalize(); g.palm.lerp(sign.kind === 'point' ? DOWN : V(-S(sign.h) * 0.3, -0.3, 1), sign.k).normalize(); }
      for (const h of ['R', 'L']) { const g = goals[h], y = g.palm, thumb = g.thumb = V().crossVectors(g.way, y).multiplyScalar(-S(h)); g.at = g.g.clone().addScaledVector(y, -0.030).addScaledVector(g.way, -0.052).addScaledVector(thumb, -0.018); }
      const mid = goals.R.at.clone().add(goals.L.at).multiplyScalar(0.5), turn = clamp(Math.atan2(mid.x, mid.z - hipZ) * 0.7, -0.6, 0.6), last = hits.findLast((h) => h.t <= now + 0.25 && h.pose);
      const heads = last ? V(last.pose[0], last.pose[1], last.pose[2]).add(direct(last.pose[3], last.pose[4]).multiplyScalar(L)) : V(0, 0.8, 0.4);
      pose(body, perf, seed, { sit, hips: [0, 0, hipZ], lean: 0.10 + (perf.lead ? 0.09 : 0) + 0.05 * (perf.energy ?? 0.5), twist: turn, move: 0.55, look: heads.add(V(0, 0, 0.15)) }, ['R', 'L'].map((h) => [h, goals[h].at, goals[h].way]));
      for (const h of ['R', 'L']) {
        const g = goals[h], t = hold[h]; body.reach(h, g.at, { palm: g.palm, along: g.way, out: [S(h) * 0.9, -0.55, -0.35] }); const loose = 0.10 * clamp(q[h].lift * 1.5); body.fingers(h, [0.62 - loose, 0.74 - 1.5 * loose, 0.80 - 2 * loose, 0.82 - 2.4 * loose], 0.55); tip(body, h, 4, g.g.clone().addScaledVector(g.d, 0.014).addScaledVector(g.thumb, 0.017).addScaledVector(g.palm, -0.004));
        t.g.position.copy(g.g).addScaledVector(g.d, L); t.g.quaternion.setFromUnitVectors(Y, dir.copy(g.d)); t.wood.visible = !brushes; t.brush.visible = brushes;
      }
      // feet: the right one on the kick, the left one keeps the hi-hat shut and ticks along when nobody asks more of it
      kick.hits = mine.RF; step.hits = mine.LF; hat.marks = []; for (const h of hits) if (h.piece.type === 'hihat') hat.marks.push({ t: h.t, open: h.m === 46 ? 1 : 0 }); const open = hat.at(now), k = kick.at(now), [kb, kn] = pair(mine.RF, now), loud = kn && kn.t - now < 0.3 ? kn.v : kb?.v ?? 0.5;
      press('R', feet.RF, k, 0.16 + 0.20 * loud * (1 - k) * (k < 0.3 ? 1 : 0.6)); const tap = perf.playing && !perf.calm && !mine.LF.length ? 0.10 * (1 - smooth(pulse(perf.beat, 2.6) * 1.35)) : 0; press('L', feet.LH, (1 - open) * (mine.LF.length ? step.at(now) : 1), 0.10 + tap);
      for (const it of cymbals) { const own = hits.filter((h) => h.piece === it.p && h.pose); it.body.quaternion.setFromAxisAngle(it.tiltAxis, swing(own, now, it.p.type)).multiply(it.rest); if (it.p.type === 'hihat') it.body.position.set(it.p.x, it.p.y, it.p.z).addScaledVector(V(...frameOf(it.p).n), 0.002 + 0.02 * Math.max(open, mine.LF.length ? 1 - step.at(now) : 0)); }
    },
    dispose() { K.grain.dispose(); },
  };
}
