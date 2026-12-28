// The harmonium in the room: a teak box with its bellows at the back, on a low folding stand. The bellows
// are hinged along the bottom and open at the top; stops, coupler and scale changer stand where they are set.
import * as THREE from 'three';
import { KEY, LONG } from '../../rig.js';
import { box, canvasTexture, Keybed, rand, slab, std, tube, V } from '../../room3d.js';
import { rig } from './data.js';
import { FULL, JALI, lotusLines, stopsOf, vineLines } from './panel.js';

const [WIDE, HIGH, DEEP] = rig.size, LID = 0.036, FLOOR = LID - HIGH, FRONT = LONG + 0.022, BACK = FRONT - DEEP + 0.03, HALF = WIDE / 2, PPM = 2600;
/** A flat piece of wood drawn w by h millimeters, grain running across, then whatever is carved on it. */
function plank(w, h, [base, dark, pale], seed, draw = () => {}, clear = false) {
  const W = Math.round(w * PPM), H = Math.round(h * PPM); return canvasTexture(W, H, (g) => {
    const r = rand(seed), k = PPM / 1000, mm = w * 1000, hh = h * 1000; g.scale(k, k); g.fillStyle = base; g.fillRect(0, 0, mm, hh);
    for (let i = 0; i < hh * 1.6 + 14; i++) { const wide = i < 14, y = r() * hh, a = wide ? 9 : 3; g.strokeStyle = r() < 0.75 ? dark : pale; g.globalAlpha = wide ? 0.13 : 0.12 + 0.3 * r(); g.lineWidth = wide ? 3 + 9 * r() : 0.2 + 0.5 * r(); g.beginPath(); g.moveTo(0, y); for (let x = 0; x < mm; x += mm / 4) g.bezierCurveTo(x + mm / 12, y + a * (r() - 0.5), x + mm / 6, y + a * (r() - 0.5), x + mm / 4, y); g.stroke(); }
    g.globalAlpha = 0.3; g.strokeStyle = dark; g.lineWidth = 0.18; for (let i = 0; i < mm * hh / 60; i++) { const x = r() * mm, y = r() * hh; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5 + 3 * r(), y); g.stroke(); } g.globalAlpha = 1; draw(g, mm, hh);
  });
}
const TEAK = ['#97531f', '#43190a', '#cf9250'], ROSE = ['#43190c', '#170703', '#7c3d22'];
const cut = (g, d, k = 0.7) => { const p = new Path2D(d); g.lineCap = 'round'; g.lineWidth = k; g.strokeStyle = 'rgba(35,12,3,.8)'; g.stroke(p); g.save(); g.translate(0.2, 0.45); g.lineWidth = k * 0.5; g.strokeStyle = 'rgba(245,195,130,.55)'; g.stroke(p); g.restore(); };
const inlay = (g, x, y, w, h, r = 3) => { g.strokeStyle = '#c9973f'; g.lineWidth = 0.7; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); g.strokeStyle = 'rgba(35,12,3,.7)'; g.lineWidth = 0.5; g.beginPath(); g.roundRect(x + 1.4, y + 1.4, w - 2.8, h - 2.8, r); g.stroke(); };
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2);   // turned about z, toward the player

export function build({ dev }) {
  const G = new THREE.Group(), brass = std({ color: 0xd9ac55, roughness: 0.3, metalness: 0.62 }), teak = std({ map: plank(0.6, 0.2, TEAK, 5), roughness: 0.42 }), rose = std({ map: plank(0.6, 0.12, ROSE, 8), roughness: 0.36 }), dark = std({ color: 0x140805, roughness: 0.8 }), bone = std({ color: 0xcdbd95, roughness: 0.42 }), knobWood = std({ color: 0x3c160b, roughness: 0.3 });
  for (const m of [teak, rose]) { m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; }
  const face = (w, h, map, x, y, z, flat = false) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map, roughness: 0.42 })); if (flat) m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; G.add(m); return m; };

  // ---------------------------------------------------------------- the box
  const side = [[FRONT, FLOOR + 0.01], [FRONT, -0.022], [FRONT - 0.012, -0.008], [LONG * 0.72, 0.004], [LONG * 0.36, 0.012], [0.012, LID - 0.004], [-0.002, LID + 0.002], [BACK, LID + 0.002], [BACK, FLOOR + 0.01]], keysHalf = 25 * KEY / 2 + 0.001;
  const uv = (m, s = 1.6) => { const p = m.geometry.attributes.position, u = m.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) * s, p.getY(i) * s * 3); return m; };   // the grain of extruded pieces, in meters
  for (const s of [-1, 1]) G.add(uv(slab(side, s < 0 ? -HALF : keysHalf, s < 0 ? -keysHalf : HALF, teak, 0.003)));
  G.add(box(WIDE + 0.012, 0.012, DEEP - 0.018, rose, 0, FLOOR + 0.006, (FRONT + BACK) / 2 + 0.002), box(2 * keysHalf, 0.006, FRONT - BACK - 0.004, dark, 0, -0.034, (FRONT + BACK) / 2), box(2 * keysHalf, -0.024 - FLOOR, 0.012, teak, 0, (FLOOR - 0.024) / 2, FRONT - 0.0065), box(2 * keysHalf, HIGH - 0.012, 0.012, teak, 0, (LID + FLOOR) / 2, BACK + 0.007));
  // the lid, with cloth behind fretwork; its front edge is the rail the scale changer slides on
  const lidDeep = -0.004 - BACK; G.add(box(2 * keysHalf, 0.012, lidDeep, teak, 0, LID - 0.007, -0.004 - lidDeep / 2), box(2 * keysHalf, LID + 0.012, 0.008, rose, 0, (LID - 0.016) / 2, -0.006));
  face(WIDE - 0.006, lidDeep - 0.002, plank(WIDE - 0.006, lidDeep - 0.002, TEAK, 21, (g, w, h) => {
    inlay(g, 5, 5, w - 10, h - 10); for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) cut(g, lotusLines(x, y, 6), 0.6); for (const x of [40, w - 40]) cut(g, lotusLines(x, h / 2, 21), 1.5);
    const x0 = 76, y0 = 15, W = w - 152, H = h - 30, t = 14; g.fillStyle = '#1c0803'; g.beginPath(); g.roundRect(x0 - 3, y0 - 3, W + 6, H + 6, 3); g.fill(); g.fillStyle = '#6a1322'; g.fillRect(x0, y0, W, H); g.fillStyle = 'rgba(215,160,65,.35)'; for (let x = x0; x < x0 + W; x += 1.6) g.fillRect(x, y0, 0.35, H); g.fillStyle = 'rgba(30,0,8,.45)'; for (let y = y0; y < y0 + H; y += 1.6) g.fillRect(x0, y, W, 0.6);
    g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); const lattice = new Path2D(JALI); for (let x = x0; x < x0 + W; x += t) for (let y = y0; y < y0 + H; y += t) { g.save(); g.translate(x, y); g.scale(t / 28, t / 28); g.save(); g.translate(1, 2.6); g.fillStyle = 'rgba(15,2,0,.7)'; g.fill(lattice, 'evenodd'); g.restore(); g.fillStyle = '#a3602b'; g.fill(lattice, 'evenodd'); g.strokeStyle = 'rgba(240,185,120,.5)'; g.lineWidth = 0.7; g.stroke(lattice); g.restore(); } g.restore();
  }), 0, LID + 0.0024, -0.004 - lidDeep / 2, true);
  // the shutter that slides over the grille
  const grilleW = WIDE - 0.158, shutter = box(1, 0.004, lidDeep - 0.03, rose, 0, LID + 0.0045, -0.004 - lidDeep / 2), pull = box(0.005, 0.007, 0.03, brass, 0, LID + 0.009, shutter.position.z); G.add(shutter, pull);
  // the front: names of the stops, redrawn when they change
  const fw = WIDE - 0.004, fh = -0.026 - FLOOR - 0.013, front = face(fw, fh, null, 0, -0.026 - fh / 2, FRONT + 0.0032), STOPY = -0.106, stops = []; let named = '';
  const letter = (list) => { front.material.map?.dispose(); front.material.map = plank(fw, fh, TEAK, 33, (g, w, h) => { inlay(g, 5, 5, w - 10, h - 10); for (const d of vineLines(40, w - 40, h - 19, 4, 30)) cut(g, d, 1); for (const d of vineLines(40, w - 40, 19, 4, 30)) cut(g, d, 1); g.textAlign = 'center'; g.fillStyle = '#f3dca4'; for (const [i, q] of list.entries()) { g.font = `700 ${list.length > 9 ? 5.2 : 7}px Helvetica, Arial, sans-serif`; g.fillText(q[1], w / 2 + stopX(i, list.length) * 1000, h / 2 - 18); } }); front.material.needsUpdate = true; };
  const stopX = (i, n) => (i - (n - 1) / 2) * (n > 9 ? 0.0465 : 0.059), knobGeo = lathe([[0.0001, 0.019], [0.006, 0.019], [0.0105, 0.0165], [0.012, 0.012], [0.0105, 0.007], [0.006, 0.004], [0.006, 0]]), cap = lathe([[0.0001, 0.0204], [0.0045, 0.0202], [0.0058, 0.0188]]), rod = new THREE.CylinderGeometry(0.0032, 0.0032, 0.04, 14).rotateX(Math.PI / 2).translate(0, 0, -0.019), ring = lathe([[0.0065, 0.0024], [0.0095, 0.0024], [0.0108, 0]]);
  for (let i = 0; i < 12; i++) { const s = new THREE.Group(), k = new THREE.Mesh(knobGeo, knobWood), c = new THREE.Mesh(cap, bone), r = new THREE.Mesh(rod, brass), e = new THREE.Mesh(ring, brass); k.castShadow = r.castShadow = true; const move = new THREE.Group(); move.add(k, c, r); s.add(move, e); s.position.set(0, STOPY, FRONT + 0.0034); G.add(s); stops.push({ s, move, k, c, at: 0 }); }
  // brass: corner plates, handles at both ends, latches for the bellows
  for (const x of [-1, 1]) {
    for (const y of [FLOOR + 0.022, -0.036]) G.add(box(0.02, 0.018, 0.0012, brass, x * (HALF - 0.011), y, FRONT + 0.0042), box(0.0012, 0.018, 0.02, brass, x * (HALF + 0.0003), y, FRONT - 0.0085)); G.add(box(0.0016, 0.05, 0.12, brass, x * (HALF + 0.0004), -0.075, -0.02));
    const grip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x * HALF, -0.066, 0.026), V(x * (HALF + 0.018), -0.069, 0.024), V(x * (HALF + 0.02), -0.092, 0.012), V(x * (HALF + 0.02), -0.092, -0.052), V(x * (HALF + 0.018), -0.069, -0.064), V(x * HALF, -0.066, -0.066)]), 36, 0.0038, 10), brass); grip.castShadow = true; G.add(grip);
    G.add(box(0.012, 0.018, 0.003, brass, x * 0.25, LID - 0.012, BACK - 0.0015));
  }
  // the scale changer's bone slide and the coupler's lever
  G.add(box(0.33, 0.007, 0.002, brass, 0, 0.0265, -0.0012)); const slide = box(0.022, 0.011, 0.006, bone, 0, 0.0265, 0.0015), lever = new THREE.Group(); lever.add(tube(V(0, 0, 0), V(0, 0.018, 0.004), 0.0018, brass)); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 18, 12), knobWood); ball.position.set(0, 0.02, 0.0045); ball.castShadow = true; lever.add(ball); lever.position.set(-HALF + 0.017, 0.006, LONG * 0.5); G.add(slide, lever, box(0.006, 0.0012, 0.044, brass, -HALF + 0.017, 0.0088, LONG * 0.5));

  // ---------------------------------------------------------------- bellows: a fan of folds between the box and a swinging board
  const N = 7, tall = HIGH - 0.026, hinge = [FLOOR + 0.014, BACK - 0.001], bw = HALF - 0.012, pos = new Float32Array((2 * N + 1) * 4 * 3), idx = []; for (let i = 0; i < 2 * N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const fan = new THREE.BufferGeometry(); fan.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fan.setIndex(idx); const leather = new THREE.Mesh(fan, std({ color: 0x701625, roughness: 0.62, flatShading: true, side: THREE.DoubleSide })); leather.castShadow = leather.receiveShadow = true; leather.frustumCulled = false;
  const flap = new THREE.Group(), plate = new THREE.Mesh(new THREE.PlaneGeometry(WIDE - 0.02, tall - 0.004), std({ map: plank(WIDE - 0.02, tall, TEAK, 47, (g, w, h) => { inlay(g, 8, 8, w - 16, h - 16); cut(g, lotusLines(w / 2, h / 2, 40), 2); for (const [a, b] of [[40, w / 2 - 50], [w / 2 + 50, w - 40]]) for (const d of vineLines(a, b, h / 2, 8, 7)) cut(g, d, 1.6); }), roughness: 0.42 })); plate.rotation.y = Math.PI; plate.position.set(0, tall / 2, -0.0132);
  flap.position.set(0, ...hinge); flap.add(box(WIDE - 0.012, tall, 0.012, teak, 0, tall / 2, -0.006), plate, box(0.16, 0.012, 0.014, brass, 0, tall - 0.012, -0.0195), box(0.012, 0.012, 0.012, brass, -0.074, tall - 0.012, -0.013), box(0.012, 0.012, 0.012, brass, 0.074, tall - 0.012, -0.013)); G.add(leather, flap);
  let b = 0.9; const swing = () => { const a = 0.05 + 0.50 * (1 - b); for (let i = 0; i <= 2 * N; i++) { const q = a * i / (2 * N), inn = i & 1 ? 0 : 0.009, r = tall - 0.003 - inn, x = bw - inn, y = hinge[0] + r * Math.cos(q), z = hinge[1] - r * Math.sin(q); pos.set([-x, hinge[0], hinge[1], -x, y, z, x, y, z, x, hinge[0], hinge[1]], i * 12); } fan.attributes.position.needsUpdate = true; flap.rotation.x = -a; }; swing();

  // ---------------------------------------------------------------- the stand: two crossed frames and a board
  const top = FLOOR, ground = -rig.height, wood = std({ map: rose.map, roughness: 0.5 }), mid = -0.012; G.add(box(WIDE - 0.03, 0.016, 0.30, wood, 0, top - 0.008, mid));
  for (const x of [-0.27, 0.27]) for (const s of [-1, 1]) { const q = x + s * 0.0115; G.add(tube(V(q, ground + 0.012, mid + s * 0.19), V(q, top - 0.018, mid - s * 0.13), 0.0105, wood, true), box(0.026, 0.012, 0.034, dark, q, ground + 0.006, mid + s * 0.19)); }
  for (const s of [-1, 1]) G.add(tube(V(-0.27, ground + 0.06, mid + s * 0.161), V(0.27, ground + 0.06, mid + s * 0.161), 0.008, wood)); G.add(tube(V(-0.295, (top + ground) / 2 - 0.047, mid + 0.0008), V(0.295, (top + ground) / 2 - 0.047, mid + 0.0008), 0.005, brass));

  const at = new THREE.Group(), keys = new Keybed(rig, { w: '#f1e6ca', b: '#171213' }); at.add(keys.group); G.add(at);
  return {
    group: G, manuals: [{ keys, at }], face: null,
    update(dev, dt) {
      const p = dev.p, st = dev.status || {}, k = 1 - Math.exp(-dt * 16), list = stopsOf(dev), names = list.map((s) => s[1]).join();
      if (names !== named) { named = names; letter(list); stops.forEach((q, i) => { q.s.visible = i < list.length; if (list[i]) { q.s.position.x = stopX(i, list.length); q.k.material = list[i][3] ? bone : knobWood; q.c.material = list[i][3] ? knobWood : bone; } }); }
      list.forEach(([path], i) => { const q = stops[i], out = (path ? p[path] : FULL.every((f) => p[f])) ? 0.022 : 0; q.at += (out - q.at) * k; q.move.position.z = q.at; });
      const goal = Number.isFinite(st.b) ? st.b : 0.92; if (Math.abs(goal - b) > 1e-4) { b += (goal - b) * k; swing(); }
      const w = Math.max(0.012, grilleW * (1 - p.lid / 100) * 0.94); shutter.scale.x = w; shutter.position.x = grilleW / 2 - w / 2; pull.position.x = grilleW / 2 - w + 0.007;
      slide.position.x += (p.scale * 0.0245 - slide.position.x) * k; lever.rotation.x += ([0, 0.7, -0.7][p.coupler] - lever.rotation.x) * k;
    },
  };
}
