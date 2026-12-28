// The three mallet instruments in the room, at true size: graduated bars on cords, tubes in two rows, a frame on casters.
// style says how each of them is built; its own moving parts are added in its folder.
import * as THREE from 'three';
import { box, canvasTexture, MAT, rand, slab, std, tube, V } from '../../room3d.js';
import { column, HEADS, isSharp, odd, STUFF } from './bars.js';

const M4 = () => new THREE.Matrix4(), TINT = new THREE.Color(), WHITE = new THREE.Color(0xffffff), NODE = 0.276;      // where the cord runs, from the middle, as a part of the length
export const shade = (m) => { m.castShadow = m.receiveShadow = true; return m; }, mesh = (g, m) => shade(new THREE.Mesh(g, m));
/** n equal parts that are placed one by one. */
export function many(geo, mat, n, into) { const m = shade(new THREE.InstancedMesh(geo, mat, n)); m.frustumCulled = false; into.add(m); return { mesh: m, put(i, matrix) { m.setMatrixAt(i, matrix); m.instanceMatrix.needsUpdate = true; } }; }

// ---------------------------------------------------------------- bars
/** A bar of size 1 x 1 x 1 with its top at y = 0, rounded along the edges and hollowed out below. */
const barGeo = (() => {
  const s = new THREE.Shape(), r = 0.09, q = 0.16; s.moveTo(-0.5, -1); s.lineTo(0.5, -1); s.lineTo(0.5, -q); s.quadraticCurveTo(0.5, 0, 0.5 - r, 0); s.lineTo(-0.5 + r, 0); s.quadraticCurveTo(-0.5, 0, -0.5, -q); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, steps: 16, bevelEnabled: false, curveSegments: 3 }); g.translate(0, 0, -0.5); const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (y < -0.5 && Math.abs(z) < 0.27) p.setY(i, y + 0.62 * Math.cos(z / 0.27 * Math.PI / 2) ** 0.7); uv.setXY(i, p.getX(i) + 0.5 + 0.3 * y, z + 0.5); } g.computeVertexNormals(); return g;
})();
/** Grain or brushing runs along every bar; each bar shows another part of the picture. */
function skin(stuff) {
  const [base, dark, light] = stuff.look, map = canvasTexture(1024, 1024, (g, w, h) => {
    const r = rand(stuff.metal ? 11 : 23); g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (stuff.metal) for (let i = 0; i < 2600; i++) { g.strokeStyle = r() < 0.5 ? dark : light; g.globalAlpha = 0.05 + 0.12 * r(); g.lineWidth = 0.5 + r(); const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2 * (r() - 0.5), y + h * (0.2 + 0.6 * r())); g.stroke(); }
    else {
      for (let i = 0; i < 46; i++) { g.strokeStyle = r() < 0.55 ? dark : light; g.globalAlpha = 0.07 + 0.13 * r(); g.lineWidth = 8 + 34 * r(); const x = r() * w, s = 60 * (r() - 0.5); g.beginPath(); g.moveTo(x, -9); g.bezierCurveTo(x + s, h * 0.3, x - s, h * 0.7, x + s * 0.4, h + 9); g.stroke(); }
      for (let i = 0; i < 520; i++) { g.strokeStyle = r() < 0.72 ? dark : light; g.globalAlpha = 0.12 + 0.34 * r(); g.lineWidth = 0.5 + 1.9 * r() ** 2; const x = r() * w, s = 34 * (r() - 0.5); g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + s, h * 0.3, x - s, h * 0.7, x + s * 0.5, h + 5); g.stroke(); }
      g.fillStyle = dark; for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.25 + 0.4 * r(); g.fillRect(r() * w, r() * h, 1 + r(), 5 + 16 * r()); }      // open pores
    } g.globalAlpha = 1;
  }); map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const m = std({ map, roughness: stuff.metal ? 0.33 : 0.36, metalness: stuff.metal ? 0.82 : 0 });
  m.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float own;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vMapUv * vec2(0.24, 0.9) + vec2(own, own * 1.7);'); }; return m;
}
const SKINS = {}, skinOf = (id) => (SKINS[id] ||= skin(STUFF[id]));

/** The bars, lit and shaken one by one; what the page expects of a keyboard. */
class Bars {
  constructor(rig) {
    this.bars = rig.bars; this.group = new THREE.Group(); this.at = new Map(); this.mesh = {}; this.state = new Map(); this.busy = new Map(); const list = { w: [], b: [] }; for (const k of Object.keys(rig.bars).map(Number)) list[isSharp(k) ? 'b' : 'w'].push(k);
    for (const c of ['w', 'b']) { const g = barGeo.clone(); g.setAttribute('own', new THREE.InstancedBufferAttribute(Float32Array.from(list[c], (k) => 0.5 + 0.5 * odd(k, 50)), 1)); const m = this.mesh[c] = many(g, std({}), list[c].length, this.group).mesh; list[c].forEach((k, i) => { this.at.set(k, { c, i, x: rig.bars[k].x, tone: 0.93 + 0.09 * odd(k, 51) }); this.place(k); this.set(k, 0, null); }); m.instanceColor.needsUpdate = true; }
  }
  wear(id) { for (const m of Object.values(this.mesh)) m.material = skinOf(id); }
  place(k, y = 0, roll = 0) { const q = this.at.get(k), b = this.bars[k], m = this.mesh[q.c]; m.setMatrixAt(q.i, M4().makeTranslation(b.x, b.y + y, b.c).multiply(M4().makeRotationX(roll)).multiply(M4().makeScale(b.w, b.t, b.l))); m.instanceMatrix.needsUpdate = true; }
  set(k, amount, color, mix = 0.75) { const q = this.at.get(k); if (!q) return; const key = amount.toFixed(3) + (color || ''); if (this.state.get(k) === key) return; this.state.set(k, key); if (amount > 0) this.busy.set(k, Math.max(amount, this.busy.get(k) || 0)); TINT.copy(WHITE).multiplyScalar(q.tone); if (color && amount) TINT.lerp(new THREE.Color(color).multiplyScalar(1.9), mix * Math.min(1, amount * 1.4)); const m = this.mesh[q.c]; m.setColorAt(q.i, TINT); m.instanceColor.needsUpdate = true; }
  /** Bars that sound shiver: far less than a millimeter, so it is drawn a little larger than life. */
  shake(ring, up, dt) { for (let i = 0; i < ring.length; i += 2) if (this.at.has(ring[i] - up)) this.busy.set(ring[i] - up, Math.max(ring[i + 1], this.busy.get(ring[i] - up) || 0)); this.flip = -(this.flip || 1); for (const [k, v] of this.busy) { const a = v * v * 0.0011 * this.flip; this.place(k, a, a * 1.6); const left = v * Math.exp(-dt * 7); if (left < 0.06) { this.busy.delete(k); this.place(k); } else this.busy.set(k, left); } }
}

// ---------------------------------------------------------------- tubes, frame and tray
/** One way from the lowest to the highest bar of a row: at(b) says where it passes a bar, [y, z]. */
const along = (row, at, extra = 0) => { const a = row[0], b = row[row.length - 1], [ya, za] = at(a), [yb, zb] = at(b), s = (zb - za) / (b.x - a.x); return [V(a.x - a.w / 2 - extra, ya, za - s * (a.w / 2 + extra)), V(b.x + b.w / 2 + extra, yb, zb + s * (b.w / 2 + extra))]; };
const hollow = new THREE.CylinderGeometry(1, 1, 1, 22, 1, true).translate(0, -0.5, 0), bottom = new THREE.CylinderGeometry(1, 0.94, 1, 22).translate(0, -0.5, 0);

/** style: metal, dark (materials of tubes and frame), wood (end boards), arch (least and most length of the tubes one sees), over (how far the ends stand out), wheel. */
export function build(dev, data, style, more) {
  const { rig, KIND } = data, G = new THREE.Group(), FLOOR = -rig.height, bars = rig.bars, keys = new Bars(rig), at = new THREE.Group(), rows = [false, true].map((s) => Object.keys(bars).map(Number).filter((k) => isSharp(k) === s).map((k) => ({ k, ...bars[k] }))), flat = Object.values(bars), half = Math.max(...flat.map((b) => b.x + b.w / 2)), edge = rig.size[0] / 2; at.add(keys.group); G.add(at);
  const { metal, dark, wood } = style, shine = metal.clone(); shine.side = THREE.DoubleSide; const rail = std({ color: 0x1a1512, roughness: 0.6 }), cordMat = std({ color: KIND.motor ? 0x202226 : 0xd9cfba, roughness: 0.9 }), inside = std({ color: 0x050505, roughness: 1 }), tubes = new THREE.Group(); G.add(tubes);

  // rails under the four lines where the cords run, the cords through the bars, and a post in every gap
  const posts = []; for (const row of rows) for (const side of [-1, 1]) {
    const line = (y) => along(row, (b) => [b.y - b.t / 2 + y, b.c + side * NODE * b.l], 0.022), [a, b] = line(-0.030); G.add(tube(a, b, 0.0075, rail, true), tube(...line(0), 0.0021, cordMat)); for (let i = 0; i <= row.length; i++) { const l = row[i - 1], r = row[i]; if (l && r && r.k - l.k > 2 && isSharp(l.k)) { for (const [q, e] of [[l, 1], [r, -1]]) posts.push([q.x + e * (q.w / 2 + 0.005), q.y - q.t / 2, q.c + side * NODE * q.l]); continue; } const q = l && r ? { x: (l.x + l.w / 2 + r.x - r.w / 2) / 2, y: l.y, t: l.t, z: (l.c + side * NODE * l.l + r.c + side * NODE * r.l) / 2 } : l ? { x: l.x + l.w / 2 + 0.006, y: l.y, t: l.t, z: l.c + side * NODE * l.l } : { x: r.x - r.w / 2 - 0.006, y: r.y, t: r.t, z: r.c + side * NODE * r.l }; posts.push([q.x, q.y - q.t / 2, q.z]); }
  }
  const pin = many(new THREE.CylinderGeometry(0.0014, 0.0014, 0.031, 5).translate(0, -0.0125, 0), MAT.silver, posts.length, G), sleeve = many(new THREE.CylinderGeometry(0.0031, 0.0031, 0.010, 6), MAT.rubber, posts.length, G); posts.forEach(([x, y, z], i) => { const m = M4().makeTranslation(x, y, z); pin.put(i, m); sleeve.put(i, m); });

  // the tubes: as long as their air column asks, and longer where the sweep of the arch wants it; the longest are folded
  const all = rows.flat(), cans = many(hollow, shine, all.length, tubes), caps = many(bottom, metal, all.length, tubes), wells = many(new THREE.CircleGeometry(0.97, 20).rotateX(-Math.PI / 2), inside, all.length, tubes), hold = many(new THREE.BoxGeometry(1, 0.018, 0.0025), metal, 2 * all.length, tubes), mouths = [];
  all.forEach((b, i) => {
    const r = 0.41 * b.w, top = b.y - b.t - 0.020, air = column(b.k, r), [least, most] = style.arch, room = rig.height + top - 0.10, long = Math.max(air + 0.015, least + (most - least) * Math.abs(b.x / half) ** 1.9), folded = air > room - 0.02, len = folded ? room - 2 * r : Math.min(long, room); mouths.push({ ...b, r, top });
    cans.put(i, M4().makeTranslation(b.x, top, b.c).multiply(M4().makeScale(r, len, r))); caps.put(i, M4().makeTranslation(b.x, top - (folded ? 0.02 : len), b.c).multiply(M4().makeScale(folded ? 1e-4 : r * 1.03, 0.012, folded ? 1e-4 : r * 1.03))); wells.put(i, M4().makeTranslation(b.x, top - Math.min(len, Math.max(0.03, air)) + 0.002, b.c).multiply(M4().makeScale(r, 1, r))); for (const q of [0, 1]) hold.put(2 * i + q, M4().makeTranslation(b.x, top - 0.020, b.c + (q ? 1 : -1) * (r + 0.002)).multiply(M4().makeScale(b.w + 0.009, 1, 1)));      // the strips the tubes hang from
    if (folded) { const s = isSharp(b.k) ? 1 : -1, bend = r * 1.08, back = Math.max(0.05, air - len - Math.PI * bend), t = mesh(new THREE.TorusGeometry(bend, r, 14, 18, Math.PI), metal); t.rotation.set(0, Math.PI / 2, Math.PI, 'YXZ'); t.position.set(b.x, top - len, b.c + s * bend); const c = mesh(new THREE.CylinderGeometry(r, r, back, 26), metal); c.position.set(b.x, top - len + back / 2, b.c + 2 * s * bend); tubes.add(t, c); }      // like the bent low tubes of large marimbas
  });

  // two ends, each a board on two legs that slide in one another, with a foot on casters; long beams between them
  const low = rows[0][0], high = rows[0][rows[0].length - 1], span = (n) => { const b = n < 0 ? low : high, s = n < 0 ? rows[1][0] : rows[1][rows[1].length - 1]; return [s.c - s.l / 2 - 0.02, b.c + b.l / 2 + 0.012]; }, under = -0.095, foot = FLOOR + style.wheel * 2 + 0.018;
  for (const n of [-1, 1]) {
    const [z0, z1] = span(n), x0 = n * (half + 0.016), x1 = n * edge, a = Math.min(x0, x1), b = Math.max(x0, x1), inner = (edge - half - 0.016) / 2, xm = n * (edge - inner), up = rows[1][0].y; G.add(slab([[z1, under], [z1, -0.012], [z1 - 0.012, 0.002], [0.08, 0.004], [0.04, up * 0.2 + 0.003], [-0.02, up * 0.9 + 0.002], [-0.05, up + 0.002], [z0 + 0.012, up], [z0, up - 0.014], [z0, under]], a, b, wood, 0.004));
    const w = z1 - z0, l0 = z0 + 0.12 * w, l1 = z1 - 0.12 * w; for (const z of [l0, l1]) { G.add(tube(V(xm, foot, z), V(xm, FLOOR + rig.height * 0.52, z), 0.021, dark), tube(V(xm, FLOOR + rig.height * 0.50, z), V(xm, under + 0.004, z), 0.0155, MAT.silver)); const collar = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.034, 24), dark); collar.position.set(xm, FLOOR + rig.height * 0.52, z); G.add(collar, tube(V(xm, FLOOR + rig.height * 0.52, z), V(xm + n * 0.04, FLOOR + rig.height * 0.52, z), 0.005, MAT.silver)); const nut = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12).rotateZ(Math.PI / 2), MAT.rubber); nut.position.set(xm + n * 0.042, FLOOR + rig.height * 0.52, z); G.add(nut); }
    G.add(box(0.045, 0.034, w + 0.02, dark, xm, foot, (z0 + z1) / 2)); for (const z of [z0 + 0.03, z1 - 0.03]) { const r = style.wheel, wheel = mesh(new THREE.CylinderGeometry(r, r, 0.022, 26).rotateZ(Math.PI / 2), MAT.rubber), hub = mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.024, 20).rotateZ(Math.PI / 2), MAT.alloy); for (const m of [wheel, hub]) m.position.set(xm, FLOOR + r, z); G.add(wheel, hub, box(0.034, 0.012, 0.05, MAT.alloy, xm, FLOOR + 2 * r + 0.003, z)); }
  }
  const tie = (y, f, r, m) => { const p = [-1, 1].map((n) => { const [z0, z1] = span(n); return V(n * (edge - (edge - half) / 2), y, z0 + (z1 - z0) * f); }); G.add(tube(p[0], p[1], r, m, true)); }; tie(foot, 0.5, 0.015, dark); if (style.tie) tie(under + 0.02, 0.985, 0.009, wood);

  // a small tray behind the high sharps with three pairs of mallets
  const tray = new THREE.Group(), last = rows[1][rows[1].length - 1], far = last.c - last.l / 2, back = rows[1][0].c - rows[1][0].l / 2, deep = Math.min(0.17, far - back - 0.03), wide = 0.44, list = [0, 1, 2].map((i) => HEADS[KIND.mallets[style.spare[i]]]);
  tray.position.set(half - wide / 2, last.y - 0.02, far - 0.035 - deep / 2); tray.add(box(wide, 0.006, deep, std({ color: 0x17302a, roughness: 1 })), ...[-1, 1].map((s) => box(wide, 0.018, 0.007, wood, 0, 0.004, s * deep / 2)), ...[-1, 1].map((s) => box(0.007, 0.018, deep + 0.007, wood, s * wide / 2, 0.004, 0))); G.add(tray, tube(V(half - 0.03, tray.position.y - 0.004, far - 0.05), V(edge - 0.03, under + 0.03, far + 0.01), 0.006, dark));
  list.forEach((h, i) => { for (const s of [0, 1]) { const z = (i - 1) * deep * 0.30 + (s - 0.5) * deep * 0.15, x = -wide / 2 + 0.015, y = 0.005 + h.r, m = std({ color: h.color, roughness: h.kind === 'ball' ? 0.3 : 0.95, metalness: h.name === 'Brass' ? 0.85 : 0 }), b = mesh(new THREE.SphereGeometry(h.r, 20, 14), m); if (h.kind !== 'ball') b.scale.set(1.15, 1, 1); b.position.set(x + 0.385 - 0.046 * s, y, z); tray.add(b, tube(V(x, 0.008, z), V(x + 0.385 - 0.046 * s, y, z), 0.0036, std({ color: h.stick, roughness: 0.55 }))); } });

  const extra = more?.({ G, rows, mouths, half, edge, FLOOR, foot, under, span, metal, dark, along }); let was = -1;
  return { group: G, manuals: [{ keys, at }], face: null, update(dev, dt) {
    if (dev.p.bar !== was) { was = dev.p.bar; keys.wear(KIND.bars[was]); const gold = KIND.bars[was] === 'gold'; if (KIND.motor) for (const m of [metal, shine]) m.color.set(gold ? 0xd0a850 : 0xb4b9c1); } tubes.visible = !!dev.p.tubes; keys.shake(dev.status?.ring || [], 12 * dev.octave, dt); extra?.(dev, dt);
  } };
}
/** End boards: grain along the board. */
export function boards(base, dark, light) {
  const map = canvasTexture(512, 512, (g, w, h) => { const r = rand(31); g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.strokeStyle = r() < 0.7 ? dark : light; g.globalAlpha = 0.1 + 0.25 * r(); g.lineWidth = 0.6 + 3 * r() ** 3; const y = r() * h, s = 26 * (r() - 0.5); g.beginPath(); g.moveTo(-5, y); g.bezierCurveTo(w * 0.3, y + s, w * 0.7, y - s, w + 5, y + s / 2); g.stroke(); } g.globalAlpha = 1; }); map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.repeat.set(1.6, 3.2); return std({ map, roughness: 0.4 });
}
