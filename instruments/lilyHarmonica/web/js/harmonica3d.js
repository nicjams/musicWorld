// The harmonica in 3D: comb, reed plates, twenty reeds that move, and engraved covers, in the look of a Marine Band
// 1896 or a Special 20. It can come apart into its layers to show the reeds at work.
import * as THREE from 'three';
import { wood } from '../../../lilyShell/js/stage3d.js';
import { BACK, COMB, COVER, DECK, FRONT, LENGTH, PLATE, PROFILES, SLOT, channel, holeX, reedLength, reedWidth } from './body.js';

const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const holes = Array.from({ length: 10 }, (_, i) => i + 1);
/** A flat shape in the x-z plane (given as x, -z) made `h` thick, its middle at height 0. */
const slab = (shape, h, bevel = 0.0003, segments = 2) => new THREE.ExtrudeGeometry(shape, { depth: h - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: 10 }).translate(0, 0, -h / 2 + bevel).rotateX(-Math.PI / 2);
const rounded = (x0, y0, x1, y1, r) => { const s = new THREE.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
const box = (x0, y0, x1, y1) => { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.closePath(); return p; };

// ---------------------------------------------------------------- engraving
const W = 2048, H = 600;                           // the cover's face: 82.4 mm along the holes, and its outline laid flat
function lily(c, x, y, r) {                        // a six-petaled lily in a ring of leaves
  const petal = (a, l, w) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(w, -l * 0.3, w * 0.9, -l * 0.75, 0, -l); c.bezierCurveTo(-w * 0.9, -l * 0.75, -w, -l * 0.3, 0, 0); c.stroke(); c.beginPath(); c.moveTo(0, -l * 0.12); c.lineTo(0, -l * 0.8); c.stroke(); for (const k of [-1, 1]) for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(k * w * 0.12, -l * (0.12 + i * 0.12)); c.lineTo(k * w * 0.42, -l * (0.22 + i * 0.12)); c.stroke(); } c.restore(); };
  c.lineWidth = 3.4; for (let i = 0; i < 3; i++) petal(i * 2.0944 + 1.0472, r * 0.66, r * 0.25);
  for (let i = 0; i < 3; i++) petal(i * 2.0944, r * 0.72, r * 0.3);
  c.lineWidth = 3; for (const q of [0.84, 0.88]) { c.beginPath(); c.arc(x, y, r * q, 0, 7); c.stroke(); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832; if (Math.abs(a - 4.712) < 0.2) continue; c.save(); c.translate(x + Math.cos(a) * r, y + Math.sin(a) * r); c.rotate(a + (a > 1.571 && a < 4.712 ? 0.7 : 2.4)); c.beginPath(); c.ellipse(0, 0, r * 0.12, r * 0.045, 0, 0, 7); c.stroke(); c.restore(); }
}
/** What is stamped into a cover, white on black. The front of the cover is at the bottom. */
function engraving(look, numbered) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), mm = W / (2 * COVER * 1000);
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.strokeStyle = c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineCap = 'round';
  if (look === 'marine') {
    lily(c, 300, 250, 128);
    c.save(); c.font = '700 178px "Source Serif 4", Georgia, serif'; c.textAlign = 'left'; const g = document.createElement('canvas'); g.width = 8; g.height = 7; const q = g.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 8, 4.4); c.fillStyle = c.createPattern(g, 'repeat');
    c.lineWidth = 4; const put = (s, x, big) => { c.font = `700 ${big}px "Source Serif 4", Georgia, serif`; c.fillText(s, x, 262); c.strokeText(s, x, 262); return x + c.measureText(s).width + 6; };
    let x = 520; x = put('L', x, 190); x = put('ILY', x, 142) + 56; x = put('H', x, 190); put('ARP', x, 142); c.restore();
    c.font = 'italic 500 82px "Source Serif 4", Georgia, serif'; c.fillText('Ten Holes, Twenty Reeds', 1180, 362);
    c.lineWidth = 3; c.beginPath(); c.moveTo(1560, 344); c.bezierCurveTo(1640, 372, 1700, 316, 1780, 342); c.stroke(); c.beginPath(); c.moveTo(800, 344); c.bezierCurveTo(740, 372, 680, 316, 600, 342); c.stroke();
  } else {
    c.font = 'italic 600 190px "Source Serif 4", Georgia, serif'; c.fillText('Lily  Twenty', W / 2, 270); c.lineWidth = 5;
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(W / 2 + k * 250, 318 + i * 11); c.lineTo(W / 2 + k * (820 - i * 90), 318 + i * 11); c.stroke(); }
    c.font = '700 48px "Atkinson Hyperlegible", sans-serif'; c.fillText('PROGRESSIVE', W / 2, 350); c.beginPath(); c.roundRect(W / 2 - 215, 302, 430, 66, 33); c.stroke();
  }
  if (numbered) { c.font = `700 ${Math.round(3.5 * mm)}px "Source Serif 4", Georgia, serif`; for (const n of holes) c.fillText(n, W / 2 + holeX(n) * 1000 * mm, H - 1.75 * mm); }
  return cv;
}
/** Stainless steel with the engraving in it: matt and darker in the cuts. */
function steelOf(look, numbered) {
  const cut = engraving(look, numbered), satin = look === 'special', map = document.createElement('canvas'), rough = document.createElement('canvas');
  for (const k of [map, rough]) { k.width = W; k.height = H; }
  const m = map.getContext('2d'), r = rough.getContext('2d'), tint = (c, base, color) => { c.fillStyle = base; c.fillRect(0, 0, W, H); const t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d'); x.drawImage(cut, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = color; x.fillRect(0, 0, W, H); const d = x.getImageData(0, 0, W, H), s = cut.getContext('2d').getImageData(0, 0, W, H).data; for (let i = 0; i < s.length; i += 4) d.data[i + 3] = s[i]; x.putImageData(d, 0, 0); c.drawImage(t, 0, 0); };
  tint(m, satin ? '#d3d6da' : '#e9ebee', '#3a3d44'); tint(r, satin ? '#5c5c5c' : '#262626', '#b0b0b0');
  const tex = (k, srgb) => { const t = new THREE.CanvasTexture(k); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  return new THREE.MeshStandardMaterial({ map: tex(map, true), roughnessMap: tex(rough), roughness: 1, metalness: 1, bumpMap: tex(cut), bumpScale: -0.6, envMapIntensity: 1.35, side: THREE.DoubleSide });
}

// ---------------------------------------------------------------- parts
/** A cover: sheet metal bent to its outline, open at the back, with vented ends and flanges to hold it down. */
function cover(look, mats, numbered) {
  const g = new THREE.Group(), curve = new THREE.SplineCurve(PROFILES[look].map(([z, y]) => new THREE.Vector2(z, y))), pts = curve.getSpacedPoints(56), n = pts.length, T = 0.00035, nx = 48;
  const pos = [], uv = [], index = [], end = (x) => { const k = Math.max(0, (Math.abs(x) - COVER + 0.0022) / 0.0022); return 1 - 0.13 * k * k; };      // the ends turn down a little
  for (const inside of [0, 1]) for (let i = 0; i <= nx; i++) for (let j = 0; j < n; j++) {
    const u = 0.5 - 0.5 * Math.cos(Math.PI * i / nx), x = (2 * u - 1) * COVER, p = pts[j], a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    pos.push(x, p.y * end(x) - inside * T * -dx / l, p.x - inside * T * dy / l); uv.push(u, j / (n - 1));
  }
  const at = (s, i, j) => s * (nx + 1) * n + i * n + j, quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  for (let i = 0; i < nx; i++) for (let j = 0; j < n - 1; j++) { quad(at(0, i, j), at(0, i + 1, j), at(0, i + 1, j + 1), at(0, i, j + 1)); quad(at(1, i, j), at(1, i, j + 1), at(1, i + 1, j + 1), at(1, i + 1, j)); }
  for (let i = 0; i < nx; i++) quad(at(0, i, n - 1), at(0, i + 1, n - 1), at(1, i + 1, n - 1), at(1, i, n - 1));
  for (const i of [0, nx]) for (let j = 0; j < n - 1; j++) quad(at(0, i, j), at(0, i, j + 1), at(1, i, j + 1), at(1, i, j));
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(index); geo.computeVertexNormals();
  g.add(mesh(geo, steelOf(look, numbered)));
  const vent = look === 'marine' ? 0.0012 : -0.0060;                     // the end wall reaches back this far; behind it is the side vent
  for (const k of [-1, 1]) {
    const wall = new THREE.Shape(); wall.moveTo(PROFILES[look][0][0], 0); for (const p of pts) if (p.x > vent) wall.lineTo(p.x, Math.max(0, p.y * 0.87 - 0.0001)); wall.lineTo(vent - 0.0012, 0); wall.closePath();
    g.add(mesh(new THREE.ExtrudeGeometry(wall, { depth: T, bevelEnabled: false }).rotateY(-Math.PI / 2), mats.steel, k * (COVER - 0.0003) + T / 2));
    const inner = k * (COVER - 0.0008), outer = k * (look === 'marine' ? 0.0468 : 0.0462), deep = look === 'marine' ? 0.0098 : 0.0088;
    g.add(mesh(slab(rounded(Math.min(inner, outer), -deep, Math.max(inner, outer), deep, 0.0022), 0.0004, 0.00012), mats.steel, 0, 0.0002));
    for (const z of look === 'marine' ? [-0.0062, 0.0062] : [0]) g.add(fastener(look, mats, k * 0.0441, 0.0004, z));
  }
  for (const x of look === 'marine' ? [-0.0142, 0.0142] : []) {          // the two tabs that keep the back open
    const y = PROFILES[look][8][1]; g.add(mesh(new THREE.BoxGeometry(0.0034, y, 0.00035), mats.steel, x, y / 2, -0.0098));
  }
  return g;
}
function fastener(look, mats, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  if (look === 'marine') { const m = mesh(new THREE.SphereGeometry(0.00115, 20, 10, 0, 7, 0, 1.45), mats.nail); m.scale.y = 0.5; g.add(m); return g; }
  g.add(mesh(new THREE.CylinderGeometry(0.0017, 0.0019, 0.0009, 28), mats.brass, 0, 0.00045)); const s = mesh(new THREE.BoxGeometry(0.0031, 0.0002, 0.0005), mats.dark, 0, 0.0009); s.rotation.y = 0.6; g.add(s); return g;
}

/** A reed plate with its ten slots. The blow reeds are riveted by the holes, the draw reeds at the back. */
function plate(look, mats, blow) {
  const small = look === 'special', x = small ? 0.0472 : LENGTH / 2 - 0.0002, z = small ? 0.0108 : FRONT - 0.0002, s = rounded(-x, -z, x, z, small ? 0.0022 : 0.0008);
  for (const n of holes) { const w = reedWidth(n) / 2 + 0.00016, [a, b] = span(n, blow); s.holes.push(box(holeX(n) - w, -Math.max(a, b), holeX(n) + w, -Math.min(a, b))); }
  return mesh(slab(s, PLATE, 0.00012, 1), mats.brass);
}
/** Where a reed's slot starts and ends, from its rivet to its tip (z). */
const span = (n, blow) => (blow ? [0.0068, 0.0068 - reedLength(n)] : [-0.0092, -0.0092 + reedLength(n)]);

const SEG = 16, mode = (s) => { const b = 1.8751 * s; return (Math.cosh(b) - Math.cos(b) - 0.7341 * (Math.sinh(b) - Math.sin(b))) / 2; };       // how a bar held at one end swings
const DARK = new THREE.Color(0, 0, 0);
class Reed {
  constructor(n, blow, mats) {
    const [a, b] = span(n, blow), len = Math.abs(b - a) - 0.0003, w = reedWidth(n); this.dir = Math.sign(b - a);
    this.group = new THREE.Group(); this.group.position.set(holeX(n), 0, a);
    this.mat = mats.reed.clone(); this.geo = new THREE.BoxGeometry(w, 0.00022, len, 1, 1, SEG).translate(0, 0, len / 2);
    const body = mesh(this.geo, this.mat); body.scale.z = this.dir; this.flat = this.geo.attributes.position.array.slice(); this.len = len;
    const root = mesh(new THREE.BoxGeometry(w + 0.0011, 0.0003, 0.0034), mats.reed, 0, 0, -this.dir * 0.0015), rivet = mesh(new THREE.CylinderGeometry(0.0008, 0.0009, 0.0007, 18), mats.nail, 0, blow ? -0.0003 : -0.0003, -this.dir * 0.0016);
    this.group.add(body, root, rivet);
    // the space it sweeps, as light
    const fan = new THREE.BufferGeometry(), p = [], ix = []; for (let i = 0; i <= SEG; i++) for (const y of [1, -1]) for (const x of [-0.5, 0.5]) p.push(x * w * 0.96, y * mode(i / SEG), this.dir * len * i / SEG);
    for (let i = 0; i < SEG; i++) { const q = i * 4; ix.push(q, q + 1, q + 5, q, q + 5, q + 4, q + 2, q + 6, q + 7, q + 2, q + 7, q + 3, q, q + 4, q + 6, q, q + 6, q + 2, q + 1, q + 3, q + 7, q + 1, q + 7, q + 5); }
    fan.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fan.setIndex(ix);
    this.fan = new THREE.Mesh(fan, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.fan.visible = false; this.group.add(this.fan);
    this.still = true;
  }
  /** amp: how far the tip swings (m), phase: where it is in its swing, color: of its light, k: how bright (0..1). */
  swing(amp, phase = 0, color = DARK, k = 0) {
    if (amp < 1e-6) { if (this.still) return; this.still = true; } else this.still = false;
    const p = this.geo.attributes.position, y = amp * Math.sin(phase);
    for (let i = 0; i < p.count; i++) p.array[i * 3 + 1] = this.flat[i * 3 + 1] + y * mode(this.flat[i * 3 + 2] / this.len);
    p.needsUpdate = true; this.fan.visible = !this.still; this.fan.scale.y = Math.max(1e-6, amp); this.fan.material.color.copy(color).multiplyScalar(0.4 * k);
    this.mat.emissive.copy(color); this.mat.emissiveIntensity = this.still ? 0 : 0.75 * k;
  }
}

/** The comb: ten channels from the holes back, between the plates. */
function comb(look, mats) {
  const g = new THREE.Group(), special = look === 'special', x = LENGTH / 2 + (special ? 0.0006 : 0), s = new THREE.Shape(), r = special ? 0.0022 : 0.0009, b = 0.0003;
  s.moveTo(-x, -FRONT + r);
  s.lineTo(-x, -BACK - r); s.quadraticCurveTo(-x, -BACK, -x + r, -BACK); s.lineTo(x - r, -BACK); s.quadraticCurveTo(x, -BACK, x, -BACK - r); s.lineTo(x, -FRONT + r); s.quadraticCurveTo(x, -FRONT, x - r, -FRONT);
  for (const n of [...holes].reverse()) { const a = holeX(n), w = SLOT / 2 + b, z = -FRONT + channel(n); s.lineTo(a + w, -FRONT); s.lineTo(a + w, z - 0.001); s.quadraticCurveTo(a, z + 0.0014, a - w, z - 0.001); s.lineTo(a - w, -FRONT); }
  s.lineTo(-x + r, -FRONT); s.quadraticCurveTo(-x, -FRONT, -x, -FRONT + r);
  const geo = slab(s, special ? 2 * DECK - 0.0002 : COMB, b, 3), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 9 + 0.5, (p.getZ(i) + p.getY(i) * 1.7) * 16);     // the grain runs along the comb
  g.add(mesh(geo, special ? mats.plastic : mats.wood));
  if (special) for (const k of [-1, 1]) g.add(mesh(slab(rounded(-x + 0.0006, -FRONT, x - 0.0006, -FRONT + 0.0026, 0.0011), 0.00125, 0.0005, 3), mats.plastic, 0, k * (DECK - 0.0007)));
  // the inside of the channels is dark; the light of a sounding hole is in here too
  const lamps = holes.map((n) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(SLOT - 0.0002, COMB - 0.0004), new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false })); m.position.set(holeX(n), 0, FRONT - 0.0062); g.add(m); return m; });
  return { group: g, lamps };
}

/** A letter stamped into the end of a cover: the harp's key. */
function stamp() {
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 128; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0054, 0.0036).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.write = (s) => { const c = cv.getContext('2d'); c.clearRect(0, 0, 192, 128); c.fillStyle = '#26282d'; c.font = '700 104px "Source Serif 4", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 96, 70, 180); t.needsUpdate = true; };
  return m;
}

export const LIFT = 0.0165, DROP = 0.0185;         // how far the reed plates move away from the comb

export class Harmonica {
  constructor(look = 'marine') {
    const mats = this.mats = {
      steel: new THREE.MeshStandardMaterial({ color: look === 'special' ? 0xcfd2d6 : 0xe4e6ea, metalness: 1, roughness: look === 'special' ? 0.36 : 0.17, envMapIntensity: 1.35, side: THREE.DoubleSide }),
      brass: new THREE.MeshStandardMaterial({ color: 0xcda04c, metalness: 1, roughness: 0.34, envMapIntensity: 1.25 }), reed: new THREE.MeshStandardMaterial({ color: 0xe9c777, metalness: 1, roughness: 0.26, envMapIntensity: 1.5 }),
      nail: new THREE.MeshStandardMaterial({ color: 0xb99b5e, metalness: 1, roughness: 0.4 }), dark: new THREE.MeshStandardMaterial({ color: 0x17130e, roughness: 0.9 }),
      plastic: new THREE.MeshPhysicalMaterial({ color: 0x121214, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
      wood: new THREE.MeshPhysicalMaterial({ map: look === 'marine' ? wood({ base: '#a4572f', dark: '#5a2611', grain: 1.5, seed: 11 }) : null, roughness: 0.55, clearcoat: 0.45, clearcoatRoughness: 0.32 }),
    };
    this.look = look; this.group = new THREE.Group();
    const c = comb(look, mats); this.lamps = c.lamps; this.comb = c.group;
    this.upper = new THREE.Group(); this.lower = new THREE.Group(); this.lid = new THREE.Group(); this.base = new THREE.Group();
    const y = COMB / 2 + PLATE / 2 + (look === 'special' ? 0.00012 : 0), top = plate(look, mats, true), low = plate(look, mats, false); top.position.y = y; low.position.y = -y;
    this.upper.add(top); this.lower.add(low);
    this.blow = holes.map((n) => { const r = new Reed(n, true, mats); r.group.position.y = y - PLATE / 2 - 0.0001; this.upper.add(r.group); return r; });
    this.draw = holes.map((n) => { const r = new Reed(n, false, mats); r.group.position.y = -y - PLATE / 2 - 0.0001; this.lower.add(r.group); return r; });
    const a = cover(look, mats, true), b = cover(look, { ...mats, steel: mats.steel.clone(), nail: mats.nail.clone(), brass: mats.brass.clone() }, false); a.position.y = DECK + 0.0001; b.position.y = -DECK - 0.0001; b.rotation.z = Math.PI; this.lid.add(a); this.base.add(b);
    this.key = stamp(); this.key.position.set(look === 'marine' ? 0.0440 : 0.0440, DECK + 0.00056, look === 'marine' ? 0 : 0.0055); this.lid.add(this.key);
    this.group.add(this.comb, this.upper, this.lower, this.lid, this.base);
  }
  setKey(name) { this.key.write(name); }
  /** k = 0: put together, 1: taken apart into its layers, without the lower cover. */
  open(k) {
    if (k === this.apart) return; this.apart = k;
    this.upper.position.y = LIFT * k; this.lower.position.y = -DROP * k; this.lid.position.y = 0.041 * k; this.lid.position.z = -0.012 * k; this.base.position.y = -0.05 * k; this.base.visible = k < 0.98;
    this.base.traverse((o) => { if (!o.isMesh) return; const m = o.material, clear = k > 0; if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true; } m.opacity = 1 - Math.min(1, 1.4 * k); });
  }
  dispose() { this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) { m.map?.dispose(); m.dispose(); } } }); }
}
