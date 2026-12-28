// The grand in the room: a case cut from the same outline as the panel's drawing, open to the strings. Model D
// and Model B are built when first shown; the keyboard and the lyre are the same for both.
import * as THREE from 'three';
import { box, canvasTexture, Keybed, rand, slab, std, tube, V } from '../../room3d.js';
import { KEY, LONG } from '../../rig.js';
import { ANGLE, MODELS, outline, rig, struts, wire } from './data.js';

const FLOOR = -rig.height, LOW = -0.135, TOP = 0.262, WALL = 0.045, SPLIT = -0.36, HALF = 26 * KEY + 0.002, WIRE = 0.158, OVER = 0.176;   // the case from LOW to TOP; the lid folds at SPLIT; plain strings at WIRE, bass strings over them at OVER
const satin = std({ color: 0x0c0c0e, roughness: 0.42 }), brass = std({ color: 0xd8a950, roughness: 0.2, metalness: 0.9 }), iron = std({ color: 0xc08f42, roughness: 0.38, metalness: 0.62 });
const steel = std({ color: 0xe6e7ea, roughness: 0.25, metalness: 0.85 }), copper = std({ color: 0xb8683a, roughness: 0.34, metalness: 0.8 }), felt = std({ color: 0xe9e4d6, roughness: 1 }), red = std({ color: 0x7e1420, roughness: 1 }), maple = std({ color: 0xb98a55, roughness: 0.45 });

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
/** A flat piece seen from above: points [x, z], from height y0 to y1, with holes. */
function plan(points, y0, y1, mat, bevel = 0, holes = []) {
  const at = ([x, z]) => new THREE.Vector2(x, -z), s = new THREE.Shape(points.map(at)); s.holes = holes.map((h) => new THREE.Path(h.map(at)));
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); return mesh(g, mat, 0, y0 + bevel, 0);
}
const behind = (p, z) => p.map((q) => [q[0], Math.min(q[1], z)]), ring = (m, a, b, z, y0, y1, mat, bevel) => plan([...behind(outline(m, a), z), ...behind(outline(m, b), z).reverse()], y0, y1, mat, bevel), disc = (x, z, r) => Array.from({ length: 14 }, (_, i) => [x + r * Math.cos(i / 14 * 6.2832), z + r * Math.sin(i / 14 * 6.2832)]);

/**
 * What black lacquer shows: a painted room, wall lights and a soft ceiling, for the page's own surroundings are
 * nearly black. Under the lid it is the golden inside of the piano instead of the floor.
 */
function lacquer(below) {
  const map = canvasTexture(1024, 512, (g) => {
    const r = rand(21), fade = (y0, y1, ...c) => { const f = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => f.addColorStop(i / (c.length - 1), v)); g.fillStyle = f; g.fillRect(0, y0, 1024, y1 - y0); };
    fade(0, 256, '#6d6258', '#37302b', '#4a3b30'); fade(256, 512, ...below); g.filter = 'blur(7px)';
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#ffe2b4' : '#f3f1ee'; g.fillRect(60 + i * 200, 92 + 20 * r(), 70 + 40 * r(), 92); } g.fillStyle = '#fff4e2'; g.fillRect(180, 18, 260, 26); g.fillRect(660, 18, 220, 26); g.filter = 'none';
  });
  map.mapping = THREE.EquirectangularReflectionMapping; return new THREE.MeshPhysicalMaterial({ color: 0x040405, roughness: 0.09, ior: 1.75, envMap: map, envMapIntensity: 0.9 });
}

export function build({ dev }) {
  const ebony = lacquer(['#5c463a', '#3a2a20', '#1e140e']), under = lacquer(['#2a1c10', '#7a5424', '#94672c', '#4a3216']);
  const G = new THREE.Group(), add = (g, ...m) => { g.add(...m); return g; }, keys = new Keybed(rig), at = new THREE.Group(), T = new THREE.Object3D(); at.add(keys.group); G.add(at);

  // ---------------------------------------------------------------- the lyre, with pedals that go down
  const lyre = add(new THREE.Group(), box(0.4, 0.035, 0.13, ebony, 0, LOW - 0.0175, 0.02), box(0.46, 0.075, 0.13, ebony, 0, FLOOR + 0.105, 0.02)); G.add(lyre);
  for (const s of [-1, 1]) lyre.add(tube(V(s * 0.14, LOW - 0.03, 0.02), V(s * 0.14, FLOOR + 0.14, 0.02), 0.021, ebony, true), tube(V(s * 0.05, LOW - 0.03, 0.02), V(s * 0.05, FLOOR + 0.14, 0.02), 0.006, brass), tube(V(s * 0.17, FLOOR + 0.12, -0.04), V(s * 0.17, LOW + 0.01, -0.42), 0.007, brass));
  const toe = new THREE.Shape(); toe.moveTo(-0.012, 0); toe.lineTo(0.012, 0); toe.bezierCurveTo(0.012, 0.07, 0.03, 0.09, 0.029, 0.135); toe.bezierCurveTo(0.028, 0.165, -0.028, 0.165, -0.029, 0.135); toe.bezierCurveTo(-0.03, 0.09, -0.012, 0.07, -0.012, 0);
  const tread = new THREE.ExtrudeGeometry(toe, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 14 }).rotateX(Math.PI / 2), pedals = [-0.1, 0, 0.1].map((x) => { const p = add(new THREE.Group(), mesh(tread, brass)); p.position.set(x, FLOOR + 0.088, 0.075); G.add(p); return p; });

  // ---------------------------------------------------------------- one size of case
  const grain = canvasTexture(1024, 1024, (g) => { const r = rand(11); g.fillStyle = '#d3a062'; g.fillRect(0, 0, 1024, 1024); for (let x = 0; x < 1024; x += 3 + 4 * r()) { g.fillStyle = `rgba(${r() < 0.5 ? '96,52,16' : '255,214,150'},${0.08 + 0.16 * r()})`; g.fillRect(x, 0, 1 + 1.6 * r(), 1024); } }); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.rotation = -0.6;
  const spruce = std({ map: grain, roughness: 0.4 }), name = canvasTexture(1024, 96, (g) => { g.font = '600 62px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '9px'; g.fillStyle = '#e2b968'; g.fillText('STEINWAY & SONS', 512, 50); });
  const letters = new THREE.MeshStandardMaterial({ map: name, transparent: true, roughness: 0.3, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });

  function grand(k) {
    const m = MODELS[k], w = m.wide / 2, g = new THREE.Group(), tail = Math.min(...outline(m).map((p) => p[1])), inside = behind(outline(m, WALL + 0.004), -0.1); G.add(g);
    // rim, its lining, the arms beside the keys, the board under them
    g.add(ring(m, 0, WALL, -0.03, LOW, TOP, ebony, 0.002), ring(m, WALL - 0.001, WALL + 0.004, -0.09, 0.05, TOP - 0.004, maple));
    const arm = [[-0.031, LOW], [0.2, LOW], [0.2, 0.03]]; for (let i = 0; i <= 14; i++) { const t = i / 14, s = t * t * (3 - 2 * t); arm.push([0.19 - 0.17 * t, 0.055 + (TOP - 0.055) * s]); } arm.push([-0.031, TOP]);
    for (const s of [-1, 1]) g.add(slab(arm, s < 0 ? -w : w - WALL, s < 0 ? -w + WALL : w, ebony, 0.004), box(w - WALL - HALF, 0.05, LONG + 0.02, ebony, s * (w - WALL + HALF) / 2, -0.013, (LONG + 0.02) / 2));
    g.add(box(2 * (w - WALL), 0.095, 0.32, ebony, 0, LOW + 0.0475, 0.01), box(2 * (w - WALL), 0.115, 0.02, ebony, 0, LOW + 0.0625, LONG + 0.016));
    // fallboard with the name, a red felt along the keys
    g.add(slab([[-0.034, 0.002], [-0.005, 0.002], [-0.005, 0.02], [-0.038, 0.215], [-0.044, 0.227], [-0.054, 0.227], [-0.062, 0.215]], -w + WALL, w - WALL, ebony, 0.003), box(2 * HALF, 0.003, 0.004, red, 0, 0.002, -0.002));
    const plate = mesh(new THREE.PlaneGeometry(0.42, 0.0394), letters, 0, 0.098, -0.0168); plate.rotation.x = -0.166; plate.castShadow = false; g.add(plate);
    // soundboard, bridges, and the iron plate with its row of round holes
    g.add(plan(inside, 0.088, 0.098, spruce)); const holes = [behind(outline(m, 0.125), SPLIT)], edge = outline(m, 0.087); let gone = 0; for (let i = 1; i < edge.length; i++) { const [a, b] = [edge[i - 1], edge[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0.125 - gone; d < l; d += 0.125) { const x = a[0] + (b[0] - a[0]) * d / l, z = a[1] + (b[1] - a[1]) * d / l; if (z < SPLIT - 0.06) holes.push(disc(x, z, 0.02)); } gone = (gone + l) % 0.125; }
    g.add(plan(inside, 0.128, 0.142, iron, 0.002, holes));
    for (const [a, b] of struts(m)) g.add(tube(V(a[0], 0.147, a[1]), V(b[0], 0.147, b[1]), 0.009, iron, true));
    // strings: one to three for each key, on their pins; the bass ones cross over the rest
    const all = [], own = []; for (let n = rig.lo; n <= rig.hi; n++) { const { a, b, low } = wire(n, k), c = n < 29 ? 1 : n < (k ? 47 : 34) ? 2 : 3, y = low ? OVER : WIRE, dir = V(b[0] - a[0], 0, b[1] - a[1]), len = dir.length(); dir.normalize(); own.push([]); for (let i = 0; i < c; i++) { const d = (i - (c - 1) / 2) * 0.0024; own.at(-1).push(all.length); all.push({ from: V(a[0] + d, y, a[1]), to: V(b[0] + d, y, b[1]).addScaledVector(dir, Math.min(0.09, 0.05 + len * 0.03)), pin: V(a[0] + d * 1.6, y, -0.13 - 0.035 * i - 0.012 * (n % 3)), r: low ? 0.0011 : 0.00055, low }); } }
    const cord = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2), wires = new THREE.InstancedMesh(cord, steel, all.length), bass = new THREE.InstancedMesh(cord, copper, all.length), pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.034, 8), steel, all.length), lead = new THREE.InstancedMesh(cord, steel, all.length); for (const o of [wires, bass, pins, lead]) { o.frustumCulled = false; g.add(o); }
    const span = (o, i, a, b, wide, r) => { T.position.lerpVectors(a, b, 0.5); T.scale.set(1, 1, 1); T.up.set(0, 1, 0); T.lookAt(b); T.scale.set(wide, r, a.distanceTo(b)); T.updateMatrix(); o.setMatrixAt(i, T.matrix); }, none = new THREE.Matrix4().makeScale(0, 0, 0);
    /** Draw string i; a sounding one is blurred to a wider band. */
    const string = (i, v) => { const q = all[i]; span(q.low ? bass : wires, i, q.from, q.to, q.r * (1 + 2.2 * v * (q.low ? 1 : 1.6)), q.r); };
    all.forEach((q, i) => { (q.low ? wires : bass).setMatrixAt(i, none); string(i, 0); span(lead, i, q.pin, q.from, 0.0006, 0.0006); T.position.copy(q.pin); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix(); pins.setMatrixAt(i, T.matrix); });
    for (const low of [false, true]) { const p = []; for (let n = rig.lo; n <= rig.hi; n++) { const q = wire(n, k); if (q.low === low) p.push(V(q.b[0], (low ? OVER : WIRE) - 0.02, q.b[1])); } g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.filter((_, i) => i % 5 === 0 || i === p.length - 1)), 48, low ? 0.018 : 0.0155, 8), maple)); }
    // dampers, up to E6 or so: a black head on white felt
    const D = 69, head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0085, 0.02, 1).translate(0, 0.019, 0), satin, D), pad = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0075, 0.009, 0.96).translate(0, 0.0045, 0), felt, D); head.castShadow = true; for (const o of [head, pad]) { o.frustumCulled = false; g.add(o); }
    const damper = (i, v) => { const { a, b, low } = wire(rig.lo + i, k), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = Math.max(0.09, 0.078 / l) + 0.03 / l; T.position.set(a[0] + dx * t, (low ? OVER : WIRE) + 0.001 + 0.009 * v, a[1] + dz * t); T.rotation.set(0, Math.atan2(dx, dz), 0); T.scale.set(1, 1, 0.095 - 0.0008 * i); T.updateMatrix(); head.setMatrixAt(i, T.matrix); pad.setMatrixAt(i, T.matrix); };
    for (let i = 0; i < D; i++) damper(i, 0);
    // the lid turns on the bass side; its front flap folds back onto it
    const lid = new THREE.Group(), flap = new THREE.Group(), cut = outline(m).filter((p) => p[1] < SPLIT); lid.position.set(-w, TOP + 0.002, 0); flap.position.set(w, 0.019, SPLIT); g.add(lid); lid.add(flap);
    const top = plan([[w, SPLIT], ...cut, [-w, SPLIT]], 0, 0.019, under, 0.003), front = plan([[-w, 0], [w, 0], [w, -SPLIT + 0.012], [-w, -SPLIT + 0.012]], -0.019, 0, ebony, 0.003); top.position.x += w; lid.add(top); flap.add(front);
    for (const z of [-0.5, tail * 0.52, tail * 0.8]) g.add(mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 10).rotateX(Math.PI / 2), brass, -w - 0.002, TOP + 0.002, z));
    const stick = mesh(new THREE.BoxGeometry(0.02, 1, 0.012).translate(0, 0.5, 0), ebony, w - 0.025, TOP - 0.004, -0.47); g.add(stick);
    // music desk: up when the lid is open, folded under it when closed
    const desk = add(new THREE.Group(), slab([[-0.004, 0], [0.01, 0], [0.01, 0.2], [0.004, 0.212], [-0.004, 0.212]], -0.36, 0.36, ebony, 0.003), box(0.78, 0.012, 0.034, ebony, 0, 0.004, 0.014)); desk.position.set(0, 0.214, -0.1); g.add(desk, box(1.24, 0.012, 0.13, ebony, 0, 0.206, -0.13)); for (const s of [-1, 1]) g.add(box(0.012, 0.075, 0.12, ebony, s * 0.614, 0.174, -0.13));
    // legs on brass casters, and beams between them
    const post = new THREE.CylinderGeometry(0.083, 0.052, LOW - FLOOR - 0.1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); post.computeVertexNormals();
    for (const [x, z] of [[-w + 0.13, 0], [w - 0.13, 0], [-w * 0.42, tail + 0.36]]) g.add(box(0.15, 0.05, 0.15, ebony, x, LOW - 0.025, z), mesh(post, ebony, x, (LOW + FLOOR) / 2 + 0.03, z), box(0.08, 0.03, 0.08, brass, x, FLOOR + 0.088, z), box(0.045, 0.04, 0.03, brass, x, FLOOR + 0.06, z), ...[-1, 1].map((s) => mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.015, 24).rotateZ(Math.PI / 2), brass, x + s * 0.019, FLOOR + 0.03, z)));
    for (const [x0, z0, x1, z1] of [[-w + 0.13, -0.15, -w * 0.42, tail + 0.36], [w * 0.36, -0.15, -w * 0.3, tail + 0.4], [0, -0.15, -w * 0.38, tail + 0.36]]) g.add(tube(V(x0, -0.02, z0), V(x1, -0.02, z1), 0.04, maple, true));
    g.add(box(2 * (w - WALL), 0.09, 0.07, maple, 0, -0.02, -0.17));
    const was = new Float32Array(88), lifts = new Float32Array(D);
    return { g, pose(a, status) {
      const open = Math.min(1, a / ANGLE[1]), r = a * Math.PI / 180, short = a <= ANGLE[1] + 0.1, base = 2 * w - 0.025; lid.rotation.z = r; flap.rotation.x = Math.PI * -open; desk.rotation.x = -Math.PI / 2 + open * (Math.PI / 2 - 0.3);
      // the stick stands square to the lid; the short one leans less
      const d = short ? base * 0.97 : base * Math.cos(r), px = -w + d * Math.cos(r), py = TOP + d * Math.sin(r), dx = px - stick.position.x, dy = py - stick.position.y; stick.visible = a > 1; stick.rotation.z = -Math.atan2(dx, dy); stick.scale.y = Math.hypot(dx, dy);
      const ringing = status.ring || [], up = status.up || []; let s = false, t = false;
      for (let i = 0; i < 88; i++) { const v = ringing[i] || 0; if (Math.abs(v - was[i]) > 0.03 || (!v && was[i])) { was[i] = v; for (const j of own[i]) string(j, v); s = true; } } if (s) wires.instanceMatrix.needsUpdate = bass.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < D; i++) { const v = up[i] || 0; if (Math.abs(v - lifts[i]) > 0.02 || (!v && lifts[i])) { lifts[i] = v; damper(i, v); t = true; } } if (t) head.instanceMatrix.needsUpdate = pad.instanceMatrix.needsUpdate = true;
    } };
  }

  const built = []; let lid = ANGLE[dev.get('lid')];
  const update = (_, dt) => {
    const k = dev.get('model'), goal = ANGLE[dev.get('lid')]; built[k] ??= grand(k); built.forEach((b, i) => (b.g.visible = i === k));
    lid += (goal - lid) * Math.min(1, dt * 5); if (Math.abs(goal - lid) < 0.05) lid = goal; built[k].pose(lid, dev.status); pedals.forEach((p, i) => (p.rotation.x = 0.17 * Math.min(1, dev.depth(i))));
  };
  update(dev, 0); return { group: G, manuals: [{ keys, at }], face: null, update };
}
