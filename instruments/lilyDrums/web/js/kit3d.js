// The kit in three dimensions: builds every piece from its data (kit.js), moves cymbals, pedals and
// sticks (limbs.js) for a moment of the song, and tells the editor what is under the pointer.
import * as THREE from 'three';
import { bow, FINISHES, frameOf, INCH, padOf, PADS, PRESETS, soundOf, thick, TYPES } from './kit.js';
import { Hand, Hat, Pedal, lastAt, swing } from './limbs.js';
import { Sticks } from './hands3d.js';

const V = (...a) => new THREE.Vector3(...a);
const UP = V(0, 1, 0);

const T0 = (p) => TYPES[p.type].kind;
export const VIEWS = {
  player: { label: 'Player', from: [0.03, 1.90, 0.72], to: [0.11, 0.76, -0.66], fov: 52 },
  above:  { label: 'Above', from: [0.10, 3.05, -0.30], to: [0.10, 0.60, -0.62], fov: 42 },
  front:  { label: 'Audience', from: [-0.85, 2.15, -3.25], to: [0.10, 0.62, -0.60], fov: 37 },
};
export const EDIT_VIEW = { from: [0.10, 2.75, 1.05], to: [0.10, 0.55, -0.60], fov: 42 };

// fine circular grooves for cymbals, drawn once
function grooves() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 512; y++) { const v = 120 + 110 * rnd() * (0.5 + 0.5 * Math.sin(y * 0.9)); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, 4, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}
// the figure of maple, running around the shell, or the staves of a conga; light, to be tinted by the finish
function woodGrain(staves = 0, paint = null) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d'); let seed = 11 + staves; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#f1e6d8'; g.fillRect(0, 0, 1024, 256);
  if (staves && !paint) for (let i = 0; i < staves; i++) { const x = i * 1024 / staves, v = 205 + 45 * rnd(); g.fillStyle = `rgb(${v},${v * 0.96},${v * 0.9})`; g.fillRect(x, 0, 1024 / staves, 256); g.fillStyle = 'rgba(60,35,15,.45)'; g.fillRect(x, 0, 1.5, 256); }
  for (let i = 0; i < (staves ? 420 : 150); i++) {
    const w = 0.5 + 1.6 * rnd(), dark = rnd() < 0.65; g.strokeStyle = dark ? `rgba(95,55,25,${(0.05 + 0.13 * rnd()) * (staves ? 0.6 : 0.55)})` : `rgba(255,250,240,${0.1 + 0.2 * rnd()})`; g.lineWidth = w; g.beginPath();
    if (staves) { const x = rnd() * 1024, y = rnd() * 256; g.moveTo(x, y); g.lineTo(x + 3 * (rnd() - 0.5), y + 60 + 150 * rnd()); }
    else { const y = rnd() * 256, a = 1 + 5 * rnd(), k = 1 + Math.floor(3 * rnd()), f = 6.283 * rnd(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + a * Math.sin(x / 1024 * 6.2832 * k + f)); }
    g.stroke();
  }
  if (paint) {                                             // colors from the rim down
    const r = g.createLinearGradient(0, 0, 0, 256); for (const [at, color] of paint) r.addColorStop(at, color);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = r; g.fillRect(0, 0, 1024, 256);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const SHELLS = {
  red: [[0, '#7d0c18'], [0.3, '#b5142a'], [1, '#8e0f1e']], black: [[0, '#1c1c20'], [1, '#1c1c20']],
  sunburst: [[0, '#0d0708'], [0.09, '#2a0a0a'], [0.19, '#8f1c10'], [0.29, '#f07a1c'], [0.40, '#ffb440'], [0.60, '#ffbe4a'], [0.73, '#fb9420'], [0.82, '#b8300f'], [0.91, '#3a0d0b'], [1, '#0d0708']],
};
// a round charcoal rug with a light key pattern near its edge
function rugWeave() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'), n = 72; g.fillStyle = '#34343d'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(190,190,215,.05)'; g.fillRect(Math.random() * 1024, Math.random() * 1024, 9, 2); }
  g.translate(512, 512); g.strokeStyle = '#6d6a75';
  for (const [r, w] of [[492, 3], [474, 5], [414, 5], [400, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.lineWidth = 6;
  for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * 2 * Math.PI); const w = 444 * Math.PI / n; g.beginPath(); g.moveTo(-w * 0.8, -424); g.lineTo(-w * 0.8, -462); g.lineTo(w * 0.45, -462); g.lineTo(w * 0.45, -438); g.lineTo(-w * 0.2, -438); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// soft boxes of light around the room, for metal and lacquer to reflect
function studio(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x07070a);
  const box = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(0, 6, 1, 6, 3, 0xfff0dc, 5); box(-6, 3, -2, 2, 5, 0xffc890, 3); box(6, 3, -2, 2, 5, 0xaec4ff, 3); box(0, 2.5, 7, 7, 2, 0xffffff, 1.4); box(0, 2, -7, 8, 1.4, 0xffd9b0, 1.6);
  box(0, -4, -3, 9, 5, 0xffb878, 0.55);                    // a little from below, for the undersides of cymbals
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}
function glowSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

export class Kit3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = this.scene = new THREE.Scene();
    s.environment = studio(this.renderer);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 30);
    this.key = new THREE.SpotLight(0xfff1de, 34, 9, 0.62, 0.7, 2);
    this.key.position.set(-0.9, 3.7, 0.5); this.key.target.position.set(0.1, 0.4, -0.65);
    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.012; this.key.shadow.camera.near = 1; this.key.shadow.camera.far = 6;
    this.rim = new THREE.SpotLight(0xffffff, 26, 8, 0.7, 0.8, 2); this.rim.position.set(1.9, 2.5, -2.7); this.rim.target.position.set(0.1, 0.6, -0.6);
    s.add(this.key, this.key.target, this.rim, this.rim.target, new THREE.HemisphereLight(0xdfe6ff, 0x1a1210, 0.35));
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.92 }));
    this.rug = new THREE.Mesh(new THREE.CircleGeometry(1.75, 96).rotateX(-Math.PI / 2).translate(0.1, 0.003, -0.5), new THREE.MeshStandardMaterial({ color: 0x2a1715, roughness: 1 }));
    this.floor.receiveShadow = this.rug.receiveShadow = true;
    this.weave = new THREE.Mesh(new THREE.CircleGeometry(1.12, 96).rotateX(-Math.PI / 2).translate(0.08, 0.005, -0.42), new THREE.MeshStandardMaterial({ map: rugWeave(), roughness: 1 }));
    this.weave.receiveShadow = true;
    s.add(this.floor, this.rug, this.weave);
    // the seat
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.165, 0.09, 40).translate(0, 0.49, 0.14), new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.6 }));
    seat.castShadow = true; this.seat = seat; s.add(seat);

    this.mat = {
      chrome: new THREE.MeshStandardMaterial({ color: 0xd6d9e0, metalness: 0.82, roughness: 0.24, envMapIntensity: 1.5 }),
      stand: new THREE.MeshStandardMaterial({ color: 0xcfd2d9, metalness: 0.72, roughness: 0.36, envMapIntensity: 1.4 }),
      black: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.55 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0x1a1b20, roughness: 0.75 }),
      felt: new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 1 }),
      shoe: new THREE.MeshStandardMaterial({ color: 0x3a4a72, roughness: 0.75, side: THREE.DoubleSide }), sock: new THREE.MeshStandardMaterial({ color: 0x20222b, roughness: 0.95 }), sole: new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.8 }),
      wood: new THREE.MeshStandardMaterial({ color: 0xa8662f, roughness: 0.5 }),
    };
    this.grain = woodGrain(); this.shells = {}; this.behind = {}; this.across = null;
    this.groove = grooves(); this.glow = glowSprite();
    this.pieces = new Map();                               // id -> { p, group, ... }
    this.root = new THREE.Group(); s.add(this.root);
    this.sticks = new Sticks(s);
    this.feet = {};
    this.colors = { R: '#ffb23e', L: '#ff4763', RF: '#efe8dc', LF: '#c97bff' };
    this.show = { hand: true, effects: true };
    this.orbit = { ...this.angles(VIEWS.player) }; this.goal = { ...this.orbit };
    this.ray = new THREE.Raycaster();
  }

  setTheme(t) {
    this.scene.background = new THREE.Color(t.bg); this.scene.fog = new THREE.Fog(t.bg, 3.6, 8);
    this.floor.material.color.set(t.floor); this.rug.material.color.set(t.rug);
    this.colors = t.limbs;
  }

  // ---------------------------------------------------------------- building
  cylinder(r0, r1, h, mat, seg = 48, open = false) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), mat); m.castShadow = m.receiveShadow = true; return m; }
  /** A tube from a to b. */
  tube(a, b, r, mat) {
    const d = b.clone().sub(a), m = this.cylinder(r, r, d.length(), mat || this.mat.stand, 12);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
  }
  tripod(g, x, z, top, spread = 0.27, face = 0) {
    g.add(this.tube(V(x, 0.05, z), V(x, top, z), 0.0095));
    if (top > 0.7) g.add(this.tube(V(x, 0.05, z), V(x, top * 0.55, z), 0.0135));
    for (let i = 0; i < 3; i++) {
      const a = face + i * 2.094, X = x + Math.sin(a) * spread, Z = z + Math.cos(a) * spread, foot = V(X, 0.012, Z);
      g.add(this.tube(V(x, 0.27, z), foot, 0.0075), this.tube(V(x, 0.10, z), V(x, 0.27, z).lerp(foot, 0.52), 0.005));
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), this.mat.black); cap.position.copy(foot); g.add(cap);
    }
  }

  /** The lacquered shell of a conga or bongo. */
  shellOf(look = 'natural') {
    return this.shells[look] ??= new THREE.MeshPhysicalMaterial({ color: look === 'natural' ? 0xd9a666 : 0xffffff, map: woodGrain(18, look === 'natural' ? null : SHELLS[look]), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15, side: THREE.DoubleSide });
  }

  build(kit) {
    this.kit = kit; this.weave.visible = kit.rug === 'charcoal'; this.weave.rotation.y = kit.frame ? Math.PI : 0; this.weave.position.z = kit.frame ? 0.28 : 0;      // one rug, laid under the acoustic kit
    this.discard(this.root); this.root.clear(); this.pieces.clear();
    if (this.shell) this.shell.dispose();
    this.lacquer(kit);
    for (const p of kit.pieces) this.addPiece(p, this.pads);
    this.buildFeet(kit); this.buildRacks(kit); this.buildBehind(kit);
  }
  lacquer(kit) {
    const fin = FINISHES[kit.finish] || FINISHES.red, pads = this.pads = kit.finish === 'pads';
    this.shell = fin.satin ? new THREE.MeshPhysicalMaterial({ color: fin.shell, map: this.grain, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.42 })
      : new THREE.MeshPhysicalMaterial({ color: fin.shell, map: kit.finish === 'maple' ? this.grain : null, roughness: kit.finish === 'maple' ? 0.35 : 0.22, metalness: pads ? 0 : 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });
    this.matched = !!fin.satin;                            // these are sold with a snare in the same wood
  }

  /** Another kit across the stool, facing it: turn around and play. Built once each, only to look at. */
  buildBehind(kit) {
    for (const g of Object.values(this.behind)) g.visible = false;
    this.across = null;
    const other = PRESETS.find((k) => k.name === kit.behind); if (!other) return;
    this.across = this.behind[other.name];
    if (this.across) return;
    const mine = { root: this.root, pieces: this.pieces, kit: this.kit, shell: this.shell, matched: this.matched, pads: this.pads, racks: this.racks };
    const g = this.across = this.behind[other.name] = new THREE.Group();
    Object.assign(this, { root: g, pieces: new Map(), kit: other, racks: null }); this.lacquer(other);
    for (const p of other.pieces) this.addPiece(p, this.pads);
    this.buildRacks(other); g.add(this.racks);
    for (const p of other.pieces) if (p.type === 'kick' || p.type === 'hihat') { const f = this.pedal(p.x, p.z + 0.025, Math.atan2(-p.x * 0.32, 0.9), p.type === 'kick' ? { r: p.d * INCH / 2, y: p.y } : null); f.shoe.visible = false; f.plate.rotation.x = 0.3; if (f.arm) f.arm.rotation.x = 0.6; g.add(f.g); }
    g.rotation.y = Math.PI; g.position.z = 2 * 0.14; this.scene.add(g);
    Object.assign(this, mine);
  }

  discard(g) { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.userData.own) { if (o.material.map && o.material.map !== this.glow) o.material.map.dispose(); o.material.dispose(); } }); }
  /** Redraw one piece after a change, as while it is being dragged. */
  replace(p) {
    const old = this.pieces.get(p.id);
    if (old) { this.root.remove(old.group); this.discard(old.group); }
    this.addPiece(p, this.pads);
    if (old) this.pieces.get(p.id).hits = old.hits;
    if (p.type === 'kick' || p.type === 'hihat') this.buildFeet(this.kit);
    if (['roto', 'block', 'bongo', 'conga', 'kick'].includes(p.type) || this.kit.frame) this.buildRacks(this.kit);
  }

  addPiece(p, pads) {
    const T = TYPES[p.type], R = p.d * INCH / 2, f = frameOf(p);
    const group = new THREE.Group(), body = new THREE.Group(), stand = new THREE.Group();     // body tilts with the head; the stand stays upright
    const it = { p, group, body, stand, R, hits: [], flash: 0 };
    body.position.set(p.x, p.y + (T.kind === 'kick' ? 0.018 : 0), p.z);        // a kick stands on its hoops
    if (T.kind === 'kick') body.quaternion.setFromUnitVectors(UP, V(0, 0, 1));
    else body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...f.w), V(...f.n), V(...f.u)));
    it.rest = body.quaternion.clone();
    it.tiltAxis = V(...f.w);
    if (T.kind === 'cymbal') this.cymbal(it, pads); else if (T.kind === 'bell') this.bell(it); else if (T.kind === 'roto') this.roto(it, pads); else if (T.kind === 'multi') this.multi(it); else if (T.kind === 'skin') this.handDrum(it); else this.drum(it, pads);
    this.stands(it, f);
    // the ring that closes in on what is about to be played
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.011, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    ring.userData.own = true; ring.visible = false;
    ring.position.y = T.kind === 'kick' ? -p.depth * INCH * 0.5 : 0.012;
    it.ring = ring; body.add(ring);
    // light spreading over the head when it is struck
    const light = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glow, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 }));
    light.userData.own = true; light.visible = false; light.scale.setScalar(R * (T.kind === 'kick' ? 1.6 : 1.05));
    if (T.kind === 'kick') { light.position.set(0, 0.01, 0); light.scale.setScalar(R * 1.5); } else light.position.y = T.kind === 'cymbal' ? 0.008 : T.kind === 'bell' ? 0.03 : 0.004;
    it.light = light; body.add(light);
    group.add(body, stand);
    group.traverse((o) => { o.userData.id = p.id; });
    this.root.add(group);
    this.pieces.set(p.id, it);
  }

  drum(it, pads) {
    const { p, R, body } = it, D = p.depth * INCH, kick = p.type === 'kick', M = this.mat;
    const shell = this.cylinder(R, R, D, p.type === 'snare' && !pads && !this.matched ? M.chrome : this.shell, 64, true);
    shell.position.y = -D / 2; shell.material.side = THREE.DoubleSide; body.add(shell);
    const white = new THREE.MeshStandardMaterial({ color: pads && p.look !== 'mesh' ? 0x2b2d33 : p.look === 'skin' ? 0xb7966e : p.look === 'mesh' ? 0xd9dbe0 : 0xefece4, roughness: pads ? 0.95 : 0.62, emissive: 0x000000 });
    const head = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 64).rotateX(-Math.PI / 2), white);
    head.userData.own = true; head.receiveShadow = true; body.add(head); it.head = white;
    const under = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 64).rotateX(Math.PI / 2), kick ? this.front(pads) : new THREE.MeshStandardMaterial({ color: pads ? 0x1b1c20 : 0xd8d5cd, roughness: 0.6 }));
    under.userData.own = true; under.position.y = -D; body.add(under); it.front = under;
    const hoop = kick ? this.shell : pads ? M.rubber : M.chrome, w = kick ? 0.02 : pads ? 0.013 : 0.0065;
    for (const y of [kick ? 0 : 0.004, -D - (kick ? 0 : 0.004)]) {
      const h = new THREE.Mesh(kick ? new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.038, 64, 1, true) : new THREE.TorusGeometry(R + 0.004, w, 10, 72).rotateX(Math.PI / 2), hoop);
      h.position.y = y; h.castShadow = true; body.add(h);
      if (!kick && !pads) { const b = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.006, R + 0.006, 0.014, 64, 1, true), hoop); b.position.y = y + (y < -0.01 ? 0.006 : -0.006); body.add(b); }
    }
    if (pads) return;
    const split = D > 0.17 || this.matched;                // lugs of their own for either head, or one for both
    const n = kick ? 10 : p.d >= 14 ? 8 : p.d >= 10 ? 6 : 5, lug = new THREE.CapsuleGeometry(0.0075, Math.min(0.05, D * (split ? 0.17 : 0.3)), 4, 10), long = split ? D * 0.24 : D * 0.96, rod = new THREE.CylinderGeometry(0.003, 0.003, long, 8);
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * 2 * Math.PI, x = Math.cos(a) * (R + 0.011), z = Math.sin(a) * (R + 0.011);
      if (kick) {                                          // claws over the hoops, each drawn in by a rod with a handle
        const X = Math.cos(a) * (R + 0.02), Z = Math.sin(a) * (R + 0.02);
        for (const [y, s] of [[0, -1], [-D, 1]]) {
          const c = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, 0.022), M.chrome); c.position.set(X * 0.995, y, Z * 0.995); c.rotation.y = Math.PI / 2 - a; c.castShadow = true; body.add(c);
          body.add(this.tube(V(X, y, Z), V(X, y + s * D * 0.24, Z), 0.0032, M.chrome));
        }
      } else for (const y of split ? [-long / 2, -D + long / 2] : [-D / 2]) { const r = new THREE.Mesh(rod, M.chrome); r.position.set(x, y, z); body.add(r); }
      for (const y of split ? [-D * 0.26, -D * 0.74] : [-D / 2]) { const l = new THREE.Mesh(lug, M.chrome); l.position.set(x * 0.985, y, z * 0.985); l.castShadow = true; body.add(l); }
    }
  }

  front(pads) {                                            // the kick's front head, seen by the audience
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = pads ? '#1b1c20' : '#efece4'; g.fillRect(0, 0, 512, 512);
    g.translate(256, 256); g.fillStyle = pads ? '#8d93ff' : '#1b1c22'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = g.fillStyle;
    if (this.kit.front) {                                  // a maker's name: small, near the top, after a round mark
      g.font = '700 40px Helvetica, Arial, sans-serif'; g.letterSpacing = '3px'; g.fillText(this.kit.front, 24, -164, 300);
      const x = 24 - g.measureText(this.kit.front).width / 2 - 28; g.lineWidth = 3; g.beginPath(); g.arc(x, -165, 17, 0, 7); g.stroke();
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.094; g.beginPath(); g.moveTo(x, -165); g.lineTo(x + 17 * Math.cos(a), -165 - 17 * Math.sin(a)); g.stroke(); }
    } else {
      g.font = '500 86px "Source Serif 4", Georgia, serif'; g.fillText('LilyDrums', 0, -6, 400);
      g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 226, 0, 7); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.center.set(0.5, 0.5); t.rotation = Math.PI;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  }

  cymbal(it, pads) {
    const { p, R, body } = it, pts = [];
    const lathe = (r, y0, flip) => { pts.length = 0; for (let i = 0; i <= 30; i++) { const q = i / 30, rim = p.type === 'china' && q > 0.86 ? (q - 0.86) * 0.9 * R : 0; pts.push(new THREE.Vector2(Math.max(1e-4, q * r), y0 + flip * (-bow(p, q) + rim))); } return new THREE.LatheGeometry(pts, 72); };
    const bronze = pads ? new THREE.MeshStandardMaterial({ color: 0x23242a, roughness: 0.7, side: THREE.DoubleSide })
      : p.look === 'dark' ? new THREE.MeshStandardMaterial({ color: p.type === 'hihat' ? 0x8a6846 : p.type === 'ride' ? 0x94703f : 0x83744e, metalness: 0.88, roughness: 0.5, roughnessMap: this.groove, bumpMap: this.groove, bumpScale: 0.5, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ color: { ride: 0xc79243, china: 0xb98338, hihat: 0xd7a650 }[p.type] || 0xdcab55, metalness: 1, roughness: 0.3, roughnessMap: this.groove, bumpMap: this.groove, bumpScale: 0.35, side: THREE.DoubleSide });
    const top = new THREE.Mesh(lathe(R, 0, 1), bronze); top.userData.own = true; top.castShadow = top.receiveShadow = true; body.add(top); it.top = top; it.head = bronze;
    if (p.type === 'hihat') {                              // the lower one faces it and stays put
      const low = new THREE.Mesh(lathe(R, -0.2 * R - 0.004, -1), bronze); low.castShadow = true;
      const hold = new THREE.Group(); hold.position.copy(body.position); hold.quaternion.copy(body.quaternion); hold.add(low); it.group.add(hold); it.low = hold;
    }
    const nut = this.cylinder(0.011, 0.011, 0.02, this.mat.felt, 20); nut.position.y = 0.055 * R + 0.012; body.add(nut);
    const wing = this.cylinder(0.006, 0.006, 0.022, this.mat.chrome, 12); wing.position.y = 0.055 * R + 0.03; body.add(wing);
  }

  bell(it) {
    const { p, R, body } = it, M = this.mat;
    let m;
    if (p.type === 'tamb') {
      m = new THREE.Mesh(new THREE.TorusGeometry(R * 0.93, 0.011, 12, 56).rotateX(Math.PI / 2), M.wood); m.scale.y = 1.7;
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, j = this.cylinder(0.021, 0.021, 0.004, M.chrome, 20); j.position.set(Math.cos(a) * R * 0.95, 0.002, Math.sin(a) * R * 0.95); body.add(j); }
      const skin = new THREE.Mesh(new THREE.CircleGeometry(R * 0.93, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe9dfca, roughness: 0.8, side: THREE.DoubleSide })); skin.userData.own = true; skin.position.y = 0.012; body.add(skin); it.head = skin.material;
    } else if (p.type === 'block') {
      // moulded plastic, blue for the high one and red for the low, with a slot along the side that faces the player
      it.head = new THREE.MeshStandardMaterial({ color: { blue: 0x1f55b5, red: 0xc8163a, orange: 0xe8500f, green: 0x1c8a45 }[p.look || (soundOf(p) === 77 ? 'red' : 'blue')], roughness: 0.4 });
      const o = new THREE.Shape(), h = 0.05, w = 0.068, r = 0.013;
      o.moveTo(-w / 2 + r, -h); o.lineTo(w / 2 - r, -h); o.lineTo(w / 2, -h + r); o.lineTo(w / 2, -0.031); o.lineTo(-w * 0.18, -0.031); o.lineTo(-w * 0.18, -0.020); o.lineTo(w / 2, -0.020);
      o.lineTo(w / 2, -r); o.lineTo(w / 2 - r, 0); o.lineTo(-w / 2 + r, 0); o.lineTo(-w / 2, -r); o.lineTo(-w / 2, -h + r); o.lineTo(-w / 2 + r, -h);
      m = new THREE.Mesh(new THREE.ExtrudeGeometry(o, { depth: R * 2 - 0.016, bevelEnabled: true, bevelSize: 0.006, bevelOffset: -0.006, bevelThickness: 0.008, bevelSegments: 1 }).translate(0, 0, -R + 0.008).rotateY(-Math.PI / 2), it.head); m.userData.own = true;
    } else {
      it.head = new THREE.MeshStandardMaterial({ color: 0x2a2c32, metalness: 0.7, roughness: 0.38 });
      m = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.42, R * 0.75, R * 2, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2).scale(1, 0.62, 1), it.head); m.position.y = -R * 0.3; m.userData.own = true;
    }
    m.castShadow = true; body.add(m);
  }

  /** A head on an open metal frame: turning it on its thread tunes it. */
  roto(it, pads) {
    const { p, R, body } = it, M = this.mat, put = (m, y = 0) => { m.position.y = y; m.castShadow = true; body.add(m); return m; };
    it.head = new THREE.MeshStandardMaterial({ color: pads ? 0x2b2d33 : 0xdfe4ea, roughness: 0.28, transparent: true, opacity: pads ? 1 : 0.42, side: THREE.DoubleSide });
    const head = new THREE.Mesh(new THREE.CircleGeometry(R * 0.985, 64).rotateX(-Math.PI / 2), it.head); head.userData.own = true; head.receiveShadow = true; body.add(head);
    put(new THREE.Mesh(new THREE.TorusGeometry(R + 0.002, 0.0055, 10, 64).rotateX(Math.PI / 2), M.chrome), 0.002);
    put(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.005, R + 0.005, 0.012, 64, 1, true), M.chrome), -0.006);
    put(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.002, R + 0.002, 0.014, 64, 1, true), this.mat.frame ??= new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide })), -0.036);
    const n = p.d < 9 ? 5 : p.d < 13 ? 6 : 8;
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a);
      body.add(this.tube(V(x * (R + 0.006), 0.004, z * (R + 0.006)), V(x * (R + 0.006), -0.042, z * (R + 0.006)), 0.0032, M.chrome));
      body.add(this.tube(V(x * R, -0.034, z * R), V(x * 0.012, -0.068, z * 0.012), 0.0045, M.frame));
    }
    put(this.cylinder(0.016, 0.016, 0.03, M.stand, 20), -0.075);
  }

  /** A sample pad: three narrow pads on top, a screen and knobs, and two rows of three, each edged with light. */
  multi(it) {
    const { R, body } = it, S = R * 0.985, box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; body.add(o); return o; };
    box(0, -0.036, 0, 2 * S, 0.056, 2 * S, this.mat.black);
    it.cells = PADS.map(([b, a], i) => {
      const deep = i > 5 ? 0.30 : 0.50, edge = new THREE.MeshBasicMaterial({ color: ['#2bd4bd', '#5f8dff', '#c97bff', '#ffb23e', '#ff5470', '#58d36b', '#ff8a3c', '#4cc4ff', '#f05fd0'][i], toneMapped: false }), top = new THREE.MeshStandardMaterial({ color: 0x26272d, roughness: 0.85 });
      edge.color.multiplyScalar(0.55); box(b * R, -0.008, a * R, 0.585 * R, 0.010, (deep + 0.035) * R, edge).userData.own = true;
      box(b * R, -0.006, a * R, 0.545 * R, 0.012, deep * R, top).userData.own = true;
      return top;
    });
    const screen = new THREE.MeshBasicMaterial({ color: 0x1f4f86, toneMapped: false }); box(0, -0.007, -0.385 * R, 0.62 * R, 0.004, 0.34 * R, screen).userData.own = true;
    for (const x of [-0.72, -0.5, 0.5, 0.72]) { const k = this.cylinder(0.009, 0.008, 0.014, this.mat.rubber, 18); k.position.set(x * R, -0.002, -0.385 * R); body.add(k); }
  }

  /** Congas and bongos: staved wood, a natural skin, and the curved rim below it. */
  handDrum(it) {
    const { p, R, body } = it, M = this.mat, conga = p.type === 'conga', D = thick(p), rim = p.look ? M.black : M.chrome;
    const side = conga ? [[0, 1], [0.10, 1.05], [0.25, 1.11], [0.40, 1.13], [0.58, 1.07], [0.76, 0.93], [0.90, 0.79], [1, 0.72]] : [[0, 1], [0.35, 1.01], [0.7, 0.96], [1, 0.9]];
    const line = new THREE.SplineCurve(side.map(([y, r]) => new THREE.Vector2(r * R, -y * D))), pts = line.getPoints(36).reverse();
    const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), this.shellOf(p.look)); shell.castShadow = shell.receiveShadow = true; body.add(shell);
    it.head = new THREE.MeshStandardMaterial({ color: 0xe6d5b3, roughness: 0.8 });
    const skin = new THREE.Mesh(new THREE.SphereGeometry(R * 5, 48, 6, 0, 2 * Math.PI, 0, Math.asin(0.2)).translate(0, -R * 5 * Math.cos(Math.asin(0.2)), 0).scale(1.0, 0.08, 1.0), it.head); skin.userData.own = true; skin.receiveShadow = true; body.add(skin);
    const ring = (r, w, y, m = rim) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, w, 10, 64).rotateX(Math.PI / 2), m); t.position.y = y; t.castShadow = true; body.add(t); };
    ring(R + 0.005, 0.0062, -0.012); const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.009, R + 0.012, conga ? 0.03 : 0.022, 64, 1, true), rim); band.position.y = conga ? -0.029 : -0.024; band.castShadow = true; body.add(band);
    const n = conga ? 6 : 4, low = conga ? -0.15 : -D + 0.012, r1 = conga ? 1.09 * R + 0.014 : R * 0.93 + 0.012;
    if (conga) { ring(0.725 * R, 0.007, -D + 0.008, M.rubber); if (!p.look) ring(0.94 * R, 0.0035, -D * 0.75); } else ring(R * 0.92 + 0.004, 0.0055, -D + 0.01);
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * 2 * Math.PI, x = Math.cos(a), z = Math.sin(a);
      body.add(this.tube(V(x * (R + 0.013), -0.01, z * (R + 0.013)), V(x * r1, low, z * r1), 0.0036, M.chrome));
      if (conga) { const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 3).rotateX(Math.PI / 2).scale(0.8, 1.25, 1), rim); plate.position.set(x * (1.09 * R + 0.004), low - 0.005, z * (1.09 * R + 0.004)); plate.rotation.y = Math.PI / 2 - a; plate.castShadow = true; body.add(plate); }
    }
  }

  /** The stands several pieces share: rototoms on a rail, jam blocks clamped below them, a pair of bongos. */
  buildRacks(kit) {
    if (this.racks) { this.discard(this.racks); this.racks.removeFromParent(); }
    const g = this.racks = new THREE.Group(), M = this.mat, left = new Set(kit.pieces), rails = []; this.scene.add(g);
    const near = (type, far) => {                          // groups of these pieces that stand together
      const out = [];
      for (const p of kit.pieces) {
        if (p.type !== type || !left.has(p)) continue;
        const set = [p]; left.delete(p);
        for (let i = 0; i < set.length; i++) for (const q of [...left]) if (q.type === type && Math.hypot(q.x - set[i].x, q.z - set[i].z) < (q.d + set[i].d) * INCH / 2 + far && Math.abs(q.y - set[i].y) < 0.2) { set.push(q); left.delete(q); }
        out.push(set);
      }
      return out;
    };
    const under = (p, d) => V(p.x, p.y, p.z).addScaledVector(V(...frameOf(p).n), -d), face = (v) => Math.atan2(-v.x, -v.z);
    if (kit.frame) {                                       // an electronic kit's rack: rails around the player, an arm to every pad
      const kick = kit.pieces.find((p) => p.type === 'kick'), hat = kit.pieces.find((p) => p.type === 'hihat'), s = kick && hat && hat.x > kick.x ? -1 : 1, Y = 0.70;
      const P = [[-0.64, -0.40], [-0.44, -0.90], [0.50, -0.96], [0.72, -0.44]].map(([x, z]) => V(s * x, Y, z)), box = (at, w, h, d, turn, m = M.black) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.copy(at); o.rotation.y = turn; o.castShadow = true; g.add(o); return o; };
      P.forEach((a, i) => { g.add(this.tube(a.clone().setY(0.02), a.clone().setY(Y + 0.08), 0.017, M.black)); box(a, 0.055, 0.06, 0.055, 0); box(a.clone().setY(0.012), 0.06, 0.024, 0.16, 0); if (i) g.add(this.tube(P[i - 1], a, 0.017, M.black)); });
      for (const p of kit.pieces) {
        if (!['snare', 'tom', 'floor', 'hihat', 'crash', 'ride', 'splash', 'china'].includes(p.type)) { if (p.type !== 'kick' && T0(p) !== 'roto' && !['block', 'bongo'].includes(p.type)) this.mount(g, p, frameOf(p)); continue; }
        const low = under(p, T0(p) === 'cymbal' ? 0.03 : thick(p) * 0.6); let best = null;
        for (let i = 1; i < P.length; i++) { const d = P[i].clone().sub(P[i - 1]), t = Math.min(0.96, Math.max(0.04, low.clone().sub(P[i - 1]).setY(0).dot(d.clone().setY(0)) / d.lengthSq())), q = P[i - 1].clone().addScaledVector(d, t), far = Math.hypot(q.x - low.x, q.z - low.z); if (!best || far < best.far) best = { q, far }; }
        const knee = best.q.clone().setY(low.y - 0.05); if (T0(p) === 'cymbal') knee.lerp(low.clone().setY(knee.y), 0.35);
        box(best.q, 0.05, 0.05, 0.05, 0); g.add(this.tube(best.q, knee, 0.010, M.stand), this.tube(knee, low, 0.010, M.stand));
      }
      const m = P[0].clone().add(V(-s * 0.05, 0.14, 0.09)), mod = box(m, 0.21, 0.045, 0.15, s * 1.15); mod.rotation.x = 0.35; mod.rotation.order = 'YXZ';
      const face0 = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.04).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, toneMapped: false })); face0.userData.own = true; face0.position.set(-0.02, 0.024, -0.03); mod.add(face0);
    }
    for (const set of near('roto', 0.14)) {
      let a = set[0], b = set[0], far = -1;
      for (const p of set) for (const q of set) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d > far) { far = d; a = p; b = q; } }
      const y = Math.min(...set.map((p) => p.y)) - 0.135, A = under(a, 0.09).setY(y), B = under(b, 0.09).setY(y), way = B.clone().sub(A), l = way.length();
      if (l > 0.01) { way.divideScalar(l); A.addScaledVector(way, -0.05); B.addScaledVector(way, 0.05); g.add(this.tube(A, B, 0.0115, M.chrome)); }
      for (const p of set) { const hub = under(p, 0.085), foot = A.clone().addScaledVector(way, l > 0.01 ? hub.clone().sub(A).dot(way) : 0); g.add(this.tube(hub, foot, 0.0065, M.chrome)); const c = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.034), M.black); c.position.copy(foot); c.rotation.y = Math.atan2(way.x, way.z); c.castShadow = true; g.add(c); }
      const mid = A.clone().lerp(B, 0.5); rails.push({ mid, y });
      this.tripod(g, mid.x, mid.z, y, 0.3, face(mid));
    }
    for (const p of kit.pieces) {
      if (p.type !== 'block') continue;
      const rail = rails.find((r) => Math.hypot(r.mid.x - p.x, r.mid.z - p.z) < 0.5 && p.y < r.y + 0.1), clamp = under(p, 0.052);
      if (!rail) { this.mount(g, p, frameOf(p)); continue; }
      const post = V(rail.mid.x, Math.min(rail.y - 0.02, clamp.y - 0.02), rail.mid.z), c = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.028, 16), M.black); c.position.copy(post); g.add(c);
      g.add(this.tube(post, clamp.clone().setY(post.y), 0.0055, M.chrome), this.tube(clamp.clone().setY(post.y - 0.004), clamp, 0.0055, M.chrome));
    }
    for (const set of near('bongo', 0.09)) {
      const mid = set.reduce((v, p) => v.add(under(p, 0.09)), V()).divideScalar(set.length);
      for (const p of set) if (set.length > 1) { const m = this.tube(under(p, 0.085), mid, 0.02, p.look ? M.black : M.wood); m.scale.x = 0.8; g.add(m); }
      const top = set.length > 1 ? mid.y - 0.02 : mid.y - 0.09, near = kit.pieces.filter((p) => p.type === 'conga' && p.y < mid.y && Math.hypot(p.x - mid.x, p.z - mid.z) < 0.42);
      if (near.length) {                                   // over the congas: a post held by their stand
        g.add(this.tube(V(mid.x, 0.02, mid.z), V(mid.x, top, mid.z), 0.011, M.black));
        for (const p of near) { const y = Math.max(0.12, p.y - thick(p) * 0.78), d = V(p.x - mid.x, 0, p.z - mid.z), l = d.length(); g.add(this.tube(V(mid.x, y, mid.z), V(mid.x, y, mid.z).addScaledVector(d, Math.max(0.1, (l - p.d * INCH * 0.48) / l)), 0.009, M.black)); }
      } else this.tripod(g, mid.x, mid.z, top, 0.27, face(mid));
    }
  }

  /** What holds the piece up. */
  stands(it, f) {
    const { p, stand, R } = it; if (['roto', 'block', 'bongo'].includes(p.type) || (this.kit.frame && T0(p) !== 'kick')) return;      // see buildRacks
    const T = TYPES[p.type], M = this.mat, C = V(p.x, p.y, p.z), N = V(...f.n), face = Math.atan2(-p.x, -p.z);
    if (T.kind === 'cymbal') {
      if (p.type === 'hihat') {
        stand.add(this.tube(V(p.x, 0.03, p.z), C.clone().addScaledVector(N, 0.17), 0.004, M.chrome));
        this.tripod(stand, p.x, p.z, p.y - 0.09, 0.25, face + Math.PI);
      } else {
        const post = C.clone().addScaledVector(N, -0.10); post.y = Math.min(post.y, p.y - 0.06);
        stand.add(this.tube(post, C.clone().addScaledVector(N, 0.03), 0.005, M.chrome));
        this.tripod(stand, post.x, post.z, post.y, 0.3, face);
        const j = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), M.stand); j.position.copy(post); stand.add(j);
      }
    } else if (p.type === 'snare') {
      const low = C.clone().addScaledVector(N, -p.depth * INCH);
      for (let i = 0; i < 3; i++) { const a = face + i * 2.094, e = low.clone().add(V(Math.sin(a) * R * 0.96, 0.01, Math.cos(a) * R * 0.96)); stand.add(this.tube(V(p.x, low.y - 0.12, p.z), e, 0.006)); }
      this.tripod(stand, p.x, p.z, low.y - 0.11, 0.24, face + 1.05);
    } else if (p.type === 'floor') {
      for (let i = 0; i < 3; i++) {
        const a = face + 0.5 + i * 2.094, x = p.x + Math.sin(a) * (R + 0.018), z = p.z + Math.cos(a) * (R + 0.018);
        stand.add(this.tube(V(x, 0.012, z), V(x, p.y - 0.06, z), 0.0065, M.chrome));
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 8), M.black); cap.position.set(x, 0.014, z); stand.add(cap);
      }
    } else if (T.kind === 'kick') {
      for (const s of [-1, 1]) stand.add(this.tube(V(p.x + s * R * 0.86, p.y * 0.62, p.z - p.depth * INCH * 0.75), V(p.x + s * (R + 0.12), 0.012, p.z - p.depth * INCH * 0.98), 0.007, M.chrome));
    } else if (p.type === 'conga') {
      const L = p.depth * INCH, metal = p.look ? M.black : M.stand;
      if (p.y < L + 0.03) return;                          // it stands on the floor
      const y = Math.max(0.2, p.y - L * 0.78), r = R * 0.96;       // a basket holds it higher
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 48).rotateX(Math.PI / 2), metal); hoop.position.set(p.x, y, p.z); stand.add(hoop);
      for (let i = 0; i < 3; i++) { const a = face + i * 2.094, s = Math.sin(a), c = Math.cos(a); stand.add(this.tube(V(p.x + s * R * 1.17, p.y - L * 0.42, p.z + c * R * 1.17), V(p.x + s * r, y, p.z + c * r), 0.006, metal), this.tube(V(p.x + s * r, y, p.z + c * r), V(p.x + s * (r + 0.09), 0.012, p.z + c * (r + 0.09)), 0.008, metal)); }
    } else this.mount(stand, p, f);
  }

  /** On the kick drum when it stands over it, otherwise on a stand of its own. */
  mount(stand, p, f) {
    const T = TYPES[p.type], M = this.mat, C = V(p.x, p.y, p.z), N = V(...f.n), face = Math.atan2(-p.x, -p.z);
    const low = C.clone().addScaledVector(N, -(T.depths ? p.depth * INCH : 0.04));
    const kick = this.kit.pieces.find((k) => k.type === 'kick' && Math.abs(k.x - p.x) < k.d * INCH * 0.55 && p.z < k.z + 0.05 && p.z > k.z - k.depth * INCH - 0.1);
    if (kick) {                                          // mounted on the kick drum
      const x = kick.x + (p.x > kick.x ? 0.035 : -0.035), z = Math.max(kick.z - kick.depth * INCH + 0.08, Math.min(kick.z - 0.1, p.z)), top = V(x, kick.y * 2 + 0.05, z);
      const side = C.clone().addScaledVector(N, -(T.depths ? p.depth * INCH * 0.55 : 0.03));
      stand.add(this.tube(V(x, kick.y * 1.9, z), top, 0.011, M.chrome), this.tube(top, side, 0.0095, M.chrome));
      const j = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 10), M.chrome); j.position.copy(top); stand.add(j);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.07), M.chrome); base.position.set(kick.x, kick.y * 2 + 0.018, z); base.castShadow = true; stand.add(base);
    } else {
      this.tripod(stand, low.x, low.z, Math.max(0.3, low.y - 0.03), 0.27, face);
      stand.add(this.tube(V(low.x, Math.max(0.28, low.y - 0.05), low.z), C.clone().addScaledVector(N, -0.02), 0.0085, M.chrome));
    }
  }

  // ---------------------------------------------------------------- feet and pedals
  pedal(x, z, yaw, beaterTo) {
    const g = new THREE.Group(), M = this.mat; g.position.set(x, 0, z); g.rotation.y = yaw;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.012, 0.30), M.black); base.position.set(0, 0.012, 0.15); base.castShadow = true;
    const plate = new THREE.Group(); plate.position.set(0, 0.022, 0.29);     // hinged at the heel
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.27), M.chrome); board.position.z = -0.135; board.castShadow = true;
    const shoe = new THREE.Group();
    const last = (w, h0, h1, y) => {                       // a shoe-shaped solid: narrow heel, wide ball, rounded toe
      const o = new THREE.Shape(), pts = [[0, 0.055], [0.030, 0.045], [0.034, 0.01], [0.031, -0.05], [0.041, -0.13], [0.034, -0.185], [0, -0.205]];
      o.moveTo(...pts[0]); o.splineThru([...pts.slice(1), ...pts.slice(1, -1).reverse().map(([x, z]) => [-x, z]), pts[0]].map((q) => new THREE.Vector2(q[0] * w, q[1])));
      const g = new THREE.ExtrudeGeometry(o, { depth: 1, bevelEnabled: false, steps: 5, curveSegments: 40 }), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {                   // shape (x, z), depth up; low at the toe, drawn in toward the top
        const x = P.getX(i), z = P.getY(i), k = P.getZ(i), top = THREE.MathUtils.lerp(h1, h0, THREE.MathUtils.smoothstep(z, -0.17, 0.0)), pull = 1 - 0.42 * k * k;
        P.setXYZ(i, x * pull, y + top * k, z < -0.1 ? -0.1 + (z + 0.1) * (1 - 0.3 * k * k) : z);
      }
      g.computeVertexNormals(); return g;
    };
    const upper = new THREE.Mesh(last(1, 0.078, 0.036, 0.022), M.shoe), sole = new THREE.Mesh(last(1.07, 0.02, 0.02, 0.004), M.sole);
    const ankle = this.cylinder(0.033, 0.040, 0.11, M.sock, 28); ankle.position.set(0, 0.135, 0.018); ankle.rotation.x = 0.12;
    for (const m of [upper, ankle, sole]) { m.castShadow = true; shoe.add(m); }
    plate.add(board, shoe); g.add(base, plate);
    const out = { g, plate, shoe };
    if (beaterTo) {
      const { r, y } = beaterTo;
      for (const s of [-1, 1]) g.add(this.tube(V(s * 0.05, 0.01, 0.02), V(s * 0.05, 0.13, 0.02), 0.007));
      g.add(this.tube(V(-0.055, 0.13, 0.02), V(0.055, 0.13, 0.02), 0.006, M.chrome));
      const arm = new THREE.Group(); arm.position.set(0, 0.13, 0.02);
      const len = Math.min(0.2, Math.max(0.08, y - 0.13)); arm.add(this.tube(V(0, 0, 0), V(0, len, 0), 0.004, M.chrome));
      const ball = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.036, 24).rotateX(Math.PI / 2), M.felt); ball.position.y = len; ball.castShadow = true; arm.add(ball);
      g.add(arm); out.arm = arm; out.touch = -Math.asin(Math.min(0.9, Math.max(0, 0.02 - 0.018) / len)); out.r = r;
    }
    return out;
  }

  buildFeet(kit) {
    const kicks = kit.pieces.filter((p) => p.type === 'kick'), hat = kit.pieces.find((p) => p.type === 'hihat');
    if (this.pedalRoot) { this.discard(this.pedalRoot); this.pedalRoot.removeFromParent(); }
    const root = this.pedalRoot = new THREE.Group(); this.scene.add(root);
    this.feet = {};
    const heel = (x, z) => Math.atan2(-x * 0.32, 0.9);     // pedals splay a little, heels toward the seat
    const put = (key, x, z, beater) => { const f = this.pedal(x, z, heel(x, z), beater); root.add(f.g); this.feet[key] = f; return f; };
    const main = kicks[0], lead = this.lead = !main || !hat || main.x >= hat.x ? 'R' : 'L', off = lead === 'R' ? 'L' : 'R';
    if (main) put(lead + 'F', main.x, main.z + 0.022, { r: main.d * INCH / 2, y: main.y });
    if (kicks[1]) put(off + 'K', kicks[1].x, kicks[1].z + 0.022, { r: kicks[1].d * INCH / 2, y: kicks[1].y });
    else if (kit.double && main) {
      const s = lead === 'R' ? -1 : 1, x = main.x + s * 0.40;
      const f = put(off + 'K', x, main.z + 0.03, null);
      root.add(this.tube(V(x, 0.09, main.z + 0.045), V(main.x + s * 0.05, 0.13, main.z + 0.042), 0.008, this.mat.chrome), this.tube(V(x, 0.02, main.z + 0.045), V(x, 0.10, main.z + 0.045), 0.008));
      const second = this.pedal(main.x + s * 0.034, main.z + 0.022, 0, { r: main.d * INCH / 2, y: main.y }); second.plate.visible = false; second.g.children[0].visible = false; root.add(second.g); f.arm = second.arm; f.touch = second.touch;
    }
    if (hat) put(off + 'H', hat.x, hat.z + 0.03, null);
  }

  // ---------------------------------------------------------------- a song's part on this kit
  setPart(kit, part) {
    this.part = part;
    const hits = part ? part.hits : [];
    this.hands = { R: new Hand(kit, hits.filter((h) => h.limb === 'R'), 'R'), L: new Hand(kit, hits.filter((h) => h.limb === 'L'), 'L') };
    for (const it of this.pieces.values()) it.hits = [];
    const kicks = { RF: [], LF: [] }, hats = [], steps = [];
    for (const h of hits) {
      const it = h.piece && this.pieces.get(h.piece.id);
      if (!it) continue;
      if (h.limb) it.hits.push(h);
      if (h.piece.type === 'kick' && h.limb) kicks[h.limb].push(h);
      if (h.piece.type === 'hihat') { if (h.limb && h.note !== 53) hats.push(h); if (h.note === 44) steps.push(h); }
    }
    const lead = part ? part.lead : 'R', off = lead === 'R' ? 'L' : 'R';
    this.pedals = { kick: { R: new Pedal(kicks.RF), L: new Pedal(kicks.LF) }, step: steps };
    this.hat = new Hat(hats); this.offFoot = off;
    this.offKicks = kicks[off + 'F'];
  }

  draw(now, { edit = false, selected = null, hover = null, bad = null } = {}) {
    const wall = performance.now() / 1000, open = this.hat ? this.hat.at(now) : 0;
    for (const it of this.pieces.values()) {
      const T = TYPES[it.p.type], i = lastAt(it.hits, now), h = it.hits[i], next = it.hits[i + 1];
      const since = h ? now - h.t : 9, struck = this.show.effects && since < 0.6 ? Math.exp(-since / (T.kind === 'cymbal' ? 0.2 : 0.1)) * (0.35 + 0.65 * h.v) : 0;
      // light on the head, ring closing in
      it.light.visible = struck > 0.02 && !edit;
      if (it.light.visible) { it.light.material.color.set(this.colors[h.limb]); it.light.material.opacity = 0.75 * struck; }
      const lead = 0.55, till = next ? next.t - now : 9, ring = it.ring;
      const mark = edit && (selected === it.p.id || hover === it.p.id || (bad && bad.has(it.p.id)));
      ring.visible = mark || (this.show.effects && !edit && (till < lead || since < 0.12));
      if (mark) { ring.material.color.set(bad && bad.has(it.p.id) ? '#ff5a4f' : '#9aa3ff'); ring.material.opacity = selected === it.p.id ? 0.95 : bad && bad.has(it.p.id) ? 0.7 : 0.4; ring.scale.setScalar(it.R * 1.09); }
      else if (ring.visible) {
        const coming = till < lead, k = coming ? till / lead : 0;
        if (coming && since > 0.08) { ring.material.color.set(this.colors[next.limb]); ring.material.opacity = 0.85 * (1 - k) ** 1.2; ring.scale.setScalar(it.R * (1.06 + 0.55 * k)); }
        else if (h && since < 0.12) { ring.material.color.set(this.colors[h.limb]); ring.material.opacity = 0.95 * (1 - since / 0.12); ring.scale.setScalar(it.R * (1.06 + 0.5 * since)); }
        else ring.visible = false;
      }
      if (it.cells) { it.light.visible = false; it.cells.forEach((m, k) => { if (struck > 0.02 && k === padOf(h.note)) m.emissive.set(this.colors[h.limb]).multiplyScalar(1.6 * struck); else m.emissive.setRGB(0, 0, 0); }); }
      if (it.head && it.head.emissive) { if (struck > 0.02) it.head.emissive.set(this.colors[h.limb]).multiplyScalar(struck * (T.kind === 'cymbal' ? 0.16 : 0.3)); else it.head.emissive.setRGB(0, 0, 0); }
      // cymbals rock about the stand
      if (T.kind === 'cymbal') {
        const a = edit ? 0 : swing(it.hits, now, it.p.type);
        it.body.quaternion.setFromAxisAngle(it.tiltAxis, a).multiply(it.rest);
        it.body.position.set(it.p.x, it.p.y, it.p.z);
        if (it.p.type === 'hihat') it.body.position.addScaledVector(V(...frameOf(it.p).n), 0.002 + 0.02 * (edit ? 0.4 : open));
      }
      if (it.front && it.p.type === 'kick') it.front.position.y = -it.p.depth * INCH - 0.006 * struck * Math.cos(since * 160);
    }
    this.feetAt(now, open, edit);
    this.sticks.arms.visible = this.show.hand && !edit;
    for (const h of ['R', 'L']) {
      const s = this.sticks.side[h];
      s.stick.visible = !edit;
      if (!edit && this.hands) this.sticks.pose(h, this.hands[h].at(now));
    }
    this.moveCamera(wall);
    if (this.studioRender) this.studioRender(); else this.renderer.render(this.scene, this.camera);
  }

  feetAt(now, open, edit) {
    const off = this.offFoot || 'L', lead = off === 'L' ? 'R' : 'L';
    const set = (f, x, wear = true) => {
      if (!f) return;
      f.plate.rotation.x = THREE.MathUtils.lerp(0.36, 0.13, x);
      if (f.arm) f.arm.rotation.x = THREE.MathUtils.lerp(0.75, f.touch, x);
      f.shoe.visible = wear && this.show.hand && !edit;
    };
    const press = this.pedals ? { a: this.pedals.kick[lead].at(now), b: this.pedals.kick[off].at(now) } : { a: 0.35, b: 0.35 };
    // the other foot is on the hi-hat unless it is needed on the second pedal
    const F = this.feet, near = this.offKicks && F[off + 'K'] && this.offKicks.length ? (() => { const i = lastAt(this.offKicks, now), a = this.offKicks[i], b = this.offKicks[i + 1]; return (a && now - a.t < 0.5) || (b && b.t - now < 0.4); })() : false;
    let step = 1 - open;
    if (this.pedals) { const i = lastAt(this.pedals.step, now), b = this.pedals.step[i + 1]; if (b && b.t - now < 0.12) step *= Math.abs((b.t - now) / 0.06 - 1); }
    set(F[lead + 'F'], press.a); set(F[off + 'K'], press.b, near || !F[off + 'H']); set(F[off + 'H'], step, !near);
  }

  // ---------------------------------------------------------------- camera
  angles(v) {
    const d = V(...v.from).sub(V(...v.to)), r = d.length();
    return { x: v.to[0], y: v.to[1], z: v.to[2], r, az: Math.atan2(d.x, d.z), el: Math.asin(d.y / r), fov: v.fov };
  }
  view(v, now = false) {
    this.shown = v; this.goal = this.fit(this.angles(v));
    this.goal.az = this.orbit.az + Math.atan2(Math.sin(this.goal.az - this.orbit.az), Math.cos(this.goal.az - this.orbit.az));
    if (now) this.orbit = { ...this.goal };
  }
  /** After the kit or the window changed: frame the kit again, unless the camera was moved by hand. */
  reframe() { if (this.shown) this.view(this.shown); }
  /** Move the camera along its line of sight, and sideways, until the whole kit just fills the picture. */
  fit(o) {
    if (!this.kit || !this.kit.pieces.length || !(this.w > 1)) return o;
    const pts = [V(-0.3, 0.75, 0), V(0.3, 0.75, 0)], cam = new THREE.PerspectiveCamera();
    for (const p of this.kit.pieces) {
      const f = frameOf(p), C = V(p.x, p.y, p.z);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pts.push(TYPES[p.type].kind === 'kick' ? V(p.x + a * f.r, p.y + b * f.r, p.z - (a ? 0 : p.depth * INCH)) : C.clone().addScaledVector(V(...f.u), a * f.r).addScaledVector(V(...f.w), b * f.r));
    }
    if (Math.cos(o.az) < 0) for (const p of this.kit.pieces) pts.push(V(p.x, 0, p.z));      // from the front, the stands show too
    const right = V(), up = V(), back = V();
    for (let i = 0; i < 14; i++) {
      this.place(cam, o); cam.matrixWorld.extractBasis(right, up, back);
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const q of pts) { const v = q.clone().project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const t = Math.tan(cam.fov * Math.PI / 360) * o.r * 0.8, dx = (x0 + x1) / 2 * t * cam.aspect, dy = ((y0 + y1) / 2 + 0.03) * t;
      o.x += right.x * dx + up.x * dy; o.y += right.y * dx + up.y * dy; o.z += right.z * dx + up.z * dy;
      o.r = Math.min(6.5, Math.max(1.2, o.r * (1 + 0.8 * (Math.max((x1 - x0) / 1.72, (y1 - y0) / 1.7) - 1))));
    }
    return o;
  }
  spin(dx, dy) { this.shown = null; this.goal.az -= dx * 0.006; this.goal.el = Math.min(1.5, Math.max(0.02, this.goal.el + dy * 0.006)); this.orbit.az = this.goal.az; this.orbit.el = this.goal.el; }
  zoom(k) { this.shown = null; this.goal.r = Math.min(6.5, Math.max(0.8, this.goal.r * k)); }
  moveCamera(wall) {
    const k = 1 - Math.exp(-Math.min(0.1, wall - (this.wall || wall)) * 9); this.wall = wall;
    for (const q in this.goal) this.orbit[q] += (this.goal[q] - this.orbit[q]) * k;
    // the kit behind the stool steps aside when the camera looks over the player's shoulder, or down from above
    if (this.across) this.across.visible = this.orbit.el < 1.15 && Math.cos(this.orbit.az) * Math.cos(this.orbit.el) < 0.3;
    this.place(this.camera, this.orbit);
  }
  place(c, o) {
    const w = this.w || 1, h = this.h || 1;
    c.position.set(o.x + o.r * Math.cos(o.el) * Math.sin(o.az), o.y + o.r * Math.sin(o.el), o.z + o.r * Math.cos(o.el) * Math.cos(o.az));
    c.lookAt(o.x, o.y, o.z);
    // the given angle is right for a picture 1.7 times as wide as high; keep the kit's width in narrower ones
    const need = Math.tan(o.fov * Math.PI / 360) * Math.max(1, 1.7 / (w / h));
    c.fov = Math.atan(need) * 360 / Math.PI; c.aspect = w / h; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  resize(w, h, dpr) { if (w === this.w && h === this.h && dpr === this.dpr) return; this.dpr = dpr; this.w = w; this.h = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); if (!this.editing) this.reframe(); }

  // ---------------------------------------------------------------- pointing
  aim(x, y) { this.ray.setFromCamera(new THREE.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.camera); return this.ray; }
  /** The id of the piece under a point of the picture. Stands count only when nothing else is there. */
  pick(x, y) {
    const hits = this.aim(x, y).intersectObjects([...this.pieces.values()].map((i) => i.body), true).filter((h) => h.object !== this.pieces.get(h.object.userData.id)?.ring && h.object !== this.pieces.get(h.object.userData.id)?.light);
    return hits.length ? hits[0].object.userData.id : null;
  }
  /** Where the line of sight crosses the level y. */
  level(x, y, height) { const p = V(); return this.aim(x, y).ray.intersectPlane(new THREE.Plane(UP, -height), p) ? p : null; }
  project(p) { const v = V(...p).project(this.camera); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z]; }
}
