// The Etherwave Standard on its microphone stand, and a glow in the air where the hands are. The cabinet is
// 457 mm wide, 152 deep and 83 high; the 9.5 mm antennas bring it to 700 mm across and 520 up. The shape of
// the loop and the slope of the lid are drawn by eye.
import * as THREE from 'three';
import { box, canvasTexture, grain, MAT, slab, std, tube, V, word } from '../../room3d.js';
import { heightOf, placeOf, rig } from './data.js';

const WIDE = 0.457, DEEP = 0.152, TALL = 0.083, R = 0.00475, ROD = [WIDE / 2 + 0.048, -0.082], LOOP = [-WIDE / 2 - 0.12, -0.082], AXIS = -0.05;   // [x, z] of the rod and of the middle of the loop; height of their fittings
const chrome = std({ color: 0xe4e7ec, roughness: 0.12, metalness: 1 }), nickel = std({ color: 0xb9bcc2, roughness: 0.28, metalness: 1 }), knob = std({ color: 0x121316, roughness: 0.42 });
/** A turned part; its outline runs from the top down. */
const turned = (points, mat, seg = 32) => { const m = new THREE.Mesh(new THREE.LatheGeometry(points.reverse().map(([r, y]) => new THREE.Vector2(r, y)), seg), mat); m.castShadow = m.receiveShadow = true; return m; };

function cabinet(G) {
  const wood = std({ map: grain('#d8ab6c', 'rgba(120,74,28,.30)'), roughness: 0.48 }), half = WIDE / 2; wood.map.wrapS = wood.map.wrapT = THREE.RepeatWrapping; wood.map.repeat.set(5, 2); wood.map.rotation = Math.PI / 2; wood.map.offset.set(0, 0.5);
  const base = slab([[-DEEP, -TALL], [0, -TALL], [0, -0.0205], [-DEEP, -0.0205]], -half, half, wood, 0.0025), q = base.geometry.attributes; for (let i = 0; i < q.uv.count; i++) q.uv.setXY(i, q.position.getX(i), q.position.getZ(i) - q.position.getY(i));   // the grain runs along the cabinet
  G.add(base);
  const lid = new THREE.Mesh(taper(half, DEEP, 0.0195), wood); lid.castShadow = lid.receiveShadow = true; G.add(lid);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.056), std({ roughness: 0.5, map: canvasTexture(1620, 336, (g) => {
    g.scale(6, 6); g.fillStyle = '#101113'; g.fillRect(0, 0, 270, 56); ['VOLUME', 'PITCH', 'WAVEFORM', 'BRIGHTNESS'].forEach((t, i) => word(g, t, 102 + 47 * i, 7, 5, '#f1f1f1', '700', 'center')); word(g, 'POWER', 26, 7, 5, '#f1f1f1', '700', 'center'); word(g, 'AUDIO', 62, 7, 5, '#f1f1f1', '700', 'center');
    g.fillStyle = '#f1f1f1'; g.fillRect(8, 43, 68, 8.5); word(g, 'ETHERWAVE', 42, 47.6, 7, '#101113', 'italic 800', 'center'); word(g, 'moog', 262, 48, 10, '#f1f1f1', '700', 'right');
  }) })); plate.position.set(0, -0.0515, 0.0008); plate.receiveShadow = true; G.add(plate);
  const at = (x, y) => [x / 1000 - 0.135, -0.0235 - y / 1000], jack = turned([[0.0032, 0.0015], [0.0036, 0.004], [0.0062, 0.004], [0.0066, 0]], nickel, 6); jack.rotation.x = Math.PI / 2; jack.position.set(...at(62, 25), 0.001); G.add(jack);
  const rocker = new THREE.Group(); rocker.position.set(...at(26, 25), 0.0015); rocker.add(box(0.019, 0.012, 0.004, MAT.rubber)); G.add(box(0.023, 0.016, 0.002, MAT.black, ...at(26, 25), 0.001), rocker);
  const knobs = ['volume', 'pitch', 'waveform', 'brightness'].map((k, i) => { const g = new THREE.Group(), m = turned([[0, 0.0155], [0.0085, 0.0155], [0.0098, 0.0145], [0.0118, 0.0035], [0.0118, 0]], knob); m.rotation.x = Math.PI / 2; g.add(m, box(0.0012, 0.0085, 0.0006, MAT.white, 0, 0.0052, 0.0158)); g.position.set(...at(102 + 47 * i, 26), 0.001); G.add(g); return [k, g]; });
  return { knobs, rocker };
}
/** The lid: its four edges slope inward toward the top, and most at the front. */
function taper(half, deep, h) {
  const a = 0.010, b = 0.014, p = [[-half, -h, 0.002], [half, -h, 0.002], [half, -h, -deep], [-half, -h, -deep], [-half + a, 0, -b], [half - a, 0, -b], [half - a, 0, -deep + 0.006], [-half + a, 0, -deep + 0.006]], v = [], uv = [];
  for (const q of [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) for (const i of [q[0], q[1], q[2], q[0], q[2], q[3]]) { v.push(...p[i]); uv.push(p[i][0], p[i][2] - p[i][1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/** Rod and loop in one group, so that a left-handed player gets the mirror image. */
function antennas() {
  const G = new THREE.Group(), [x, z] = ROD, e = WIDE / 2; G.add(tube(V(x, AXIS + 0.012, z), V(x, 0.407, z), R, chrome)); const cap = turned([[0, 0.411], [0.004, 0.411], [0.0056, 0.409], [0.0056, 0.397], [0.005, 0.397]], MAT.rubber, 20); cap.position.set(x, 0, z); G.add(cap);
  const bend = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(e, AXIS, z), V(x - 0.016, AXIS, z), V(x - 0.004, AXIS + 0.004, z), V(x, AXIS + 0.016, z), V(x, AXIS + 0.026, z)]), 24, 0.0072, 14), nickel); bend.castShadow = true; const nut = (a, b, r = 0.0095) => { const m = tube(a, b, r, nickel); m.geometry = new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6); G.add(m); };
  G.add(bend); nut(V(e, AXIS, z), V(e + 0.010, AXIS, z), 0.0105); nut(V(x, AXIS + 0.022, z), V(x, AXIS + 0.036, z));
  const front = -0.030, back = -0.128, far = -e - 0.236, y = AXIS, path = new THREE.CatmullRomCurve3([V(-e, y, back), V(-e - 0.05, y, back), V(-e - 0.13, y, back - 0.012), V(-e - 0.205, y, back + 0.006), V(far, y, LOOP[1]), V(-e - 0.205, y - 0.004, front - 0.002), V(-e - 0.13, y - 0.016, front + 0.022), V(-e - 0.06, y - 0.006, front + 0.008), V(-e, y, front)], false, 'centripetal'), loop = new THREE.Mesh(new THREE.TubeGeometry(path, 120, R, 14), chrome);
  loop.castShadow = true; G.add(loop); for (const q of [front, back]) { nut(V(-e, y, q), V(-e - 0.009, y, q), 0.0105); nut(V(-e - 0.013, y, q), V(-e - 0.026, y, q)); } return G;
}
function stand(G) {
  const floor = -rig.height, z = -DEEP / 2; const base = turned([[0, 0.034], [0.018, 0.034], [0.022, 0.028], [0.06, 0.022], [0.122, 0.012], [0.127, 0.006], [0.127, 0]], MAT.black, 48); base.position.set(0, floor, z);
  G.add(base, tube(V(0, floor + 0.03, z), V(0, floor + 0.62, z), 0.011, MAT.black), tube(V(0, floor + 0.60, z), V(0, -TALL - 0.006, z), 0.0079, chrome), tube(V(0, floor + 0.585, z), V(0, floor + 0.655, z), 0.0165, MAT.rubber), tube(V(0, -TALL - 0.028, z), V(0, -TALL - 0.004, z), 0.0135, MAT.black), tube(V(0, -TALL - 0.005, z), V(0, -TALL, z), 0.032, MAT.black));
}

export function build() {
  const G = new THREE.Group(), body = cabinet(G), air = antennas(); stand(G); G.add(air);
  // the field: rings of equal pitch around the rod, a haze over the loop, and a light where each hand is
  const dot = canvasTexture(128, 128, (g) => { const s = g.createRadialGradient(64, 64, 0, 64, 64, 64); s.addColorStop(0, 'rgba(240,242,255,1)'); s.addColorStop(0.16, 'rgba(170,178,255,.75)'); s.addColorStop(0.5, 'rgba(129,140,248,.18)'); s.addColorStop(1, 'rgba(129,140,248,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); });
  const light = (o) => ({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...o });
  const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => V(Math.cos(i / 48 * Math.PI), 0, Math.sin(i / 48 * Math.PI)))), rings = Array.from({ length: 9 }, (_, i) => { const m = new THREE.LineLoop(circle, new THREE.LineBasicMaterial(light({ color: 0x9aa4ff }))); m.position.set(ROD[0], 0.02 + 0.045 * i, ROD[1]); return m; }), sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(light({ map: dot, side: THREE.DoubleSide }))), right = new THREE.Sprite(new THREE.SpriteMaterial(light({ map: dot }))), left = new THREE.Sprite(new THREE.SpriteMaterial(light({ map: dot })));
  const all = [...rings, sheet, right, left]; air.add(...all); const now = { d: 300, h: 200, on: 0, v: 0 }; for (const m of all) { m.visible = false; m.raycast = () => {}; }
  const update = (dev, dt) => {
    const st = dev.status || {}, p = dev.p, k = 1 - Math.exp(-dt / 0.05), hand = st.hand || st.keys, d = hand && st.hz > 5 ? placeOf(p, st.pitch) : null; air.scale.x = dev.sget('left', false) ? -1 : 1; body.rocker.rotation.x = dev.ui?.on ? 0.16 : -0.16; for (const [n, g] of body.knobs) g.rotation.z = (0.5 - p[n] / 10) * 4.712;
    now.on += ((hand ? 1 : 0) - now.on) * k; now.v += ((st.level || 0) - now.v) * k; if (d !== null) now.d += (d - now.d) * k; if (hand) now.h += (heightOf(p, Math.min(0.9, st.loud || 0)) - now.h) * k; const show = now.on > 0.01, v = Math.sqrt(Math.min(1, now.v)), r = Math.max(0.012, now.d / 1000), y = AXIS + now.h / 1000;
    for (const m of all) m.visible = show; if (!show) return;
    rings.forEach((m, i) => { m.scale.set(r, 1, r); m.material.opacity = now.on * (0.08 + 0.5 * v) * (1 - Math.abs(i - 3.5) / 6); }); right.position.set(ROD[0] - r, 0.17, ROD[1] + 0.02); right.scale.setScalar(0.09 + 0.07 * v); right.material.opacity = now.on * (0.35 + 0.65 * v);
    sheet.position.set(LOOP[0], y, LOOP[1]); sheet.material.opacity = now.on * (0.12 + 0.25 * v); left.position.set(LOOP[0], y, LOOP[1]); left.scale.setScalar(0.09 + 0.05 * v); left.material.opacity = now.on * (0.35 + 0.5 * v);
  };
  return { group: G, manuals: [], face: null, update };
}
