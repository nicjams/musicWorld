// The Continuum on an X stand: a slim black body with one long red playing surface that sinks under
// each touch. The surface is 1.37 m by 0.19 m as published; the rims, the sockets and the stand are drawn by eye.
import * as THREE from 'three';
import { box, canvasTexture, MAT, rand, slab, std, tube, V } from '../../room3d.js';
import { rig, SURF } from './data.js';

const WIDE = 1.33, DEEP = 0.19, END = rig.size[0] / 2, BACK = -0.028, FRONT = BACK + rig.size[2], TALL = rig.size[1], NX = 374, NZ = 22, MANY = 16, SHARP = [1, 3, 6, 8, 10];
const xOf = (pitch) => ((pitch - SURF.lo) / (SURF.hi - SURF.lo) - 0.5) * WIDE;
const black = std({ color: 0x1d1e21, roughness: 0.5, metalness: 0.15 }), rim = std({ color: 0x4a4c52, roughness: 0.38, metalness: 0.6 }), steel = std({ color: 0x9a9da4, roughness: 0.3, metalness: 1 });

/** Red cloth with a dark stripe wherever a piano has a black key, all of the same width. */
const cloth = () => canvasTexture(4096, 512, (g, w, h) => {
  const r = rand(5), semi = w / (SURF.hi - SURF.lo); g.fillStyle = '#6a0611'; g.fillRect(0, 0, w, h); g.filter = 'blur(1.5px)'; g.fillStyle = '#0b0304'; for (let m = Math.ceil(SURF.lo); m <= SURF.hi; m++) if (SHARP.includes(m % 12)) g.fillRect((m - SURF.lo - 0.46) * semi, -4, 0.92 * semi, h + 8); g.filter = 'none';
  for (let i = 0; i < 26000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,210,200,.035)' : 'rgba(0,0,0,.07)'; g.fillRect(r() * w, r() * h, 3, 1.4); }
});

/** The surface as a fine grid, so that a finger can press a real hollow into it. */
class Skin {
  constructor() {
    const g = this.g = new THREE.PlaneGeometry(WIDE, DEEP, NX, NZ).rotateX(-Math.PI / 2).translate(0, 0, DEEP / 2); this.mesh = new THREE.Mesh(g, std({ map: cloth(), roughness: 0.82 })); this.mesh.receiveShadow = true; this.at = g.attributes.position; this.up = g.attributes.normal; this.marked = new Set();
  }
  press(list) {
    if (!list.length && !this.marked.size) return; const { at, up } = this, reach = 0.034, s2 = 2 * 0.0115 ** 2, dx = WIDE / NX, dz = DEEP / NZ; for (const i of this.marked) { at.setY(i, 0); up.setXYZ(i, 0, 1, 0); } this.marked.clear();
    for (const { x, z, d } of list) for (let c = Math.max(0, Math.ceil((x - reach + WIDE / 2) / dx)); c <= Math.min(NX, (x + reach + WIDE / 2) / dx); c++) for (let r = Math.max(1, Math.ceil((z - reach) / dz)); r <= Math.min(NZ - 1, (z + reach) / dz); r++) {
      const i = r * (NX + 1) + c, u = at.getX(i) - x, v = at.getZ(i) - z, h = d * Math.exp(-(u * u + v * v) / s2); at.setY(i, at.getY(i) - h); up.setXYZ(i, up.getX(i) - h * u * 2 / s2, 1, up.getZ(i) - h * v * 2 / s2); this.marked.add(i);
    }
    for (const i of this.marked) { const n = Math.hypot(up.getX(i), 1, up.getZ(i)); up.setXYZ(i, up.getX(i) / n, 1 / n, up.getZ(i) / n); } at.needsUpdate = up.needsUpdate = true;
  }
}

function body(G) {
  G.add(slab([[BACK, -TALL], [FRONT - 0.012, -TALL], [FRONT, -TALL + 0.02], [FRONT, -0.012], [BACK, -0.012]], -END + 0.02, END - 0.02, black, 0.002));
  G.add(slab([[DEEP + 0.001, -0.014], [FRONT, -0.014], [FRONT, 0.001], [DEEP + 0.001, 0.001]], -END + 0.02, END - 0.02, rim, 0.0015), slab([[BACK, -0.014], [-0.001, -0.014], [-0.001, 0.003], [BACK, 0.003]], -END + 0.02, END - 0.02, rim, 0.0015));
  for (const s of [-1, 1]) G.add(slab([[BACK - 0.001, -TALL - 0.001], [FRONT - 0.011, -TALL - 0.001], [FRONT + 0.001, -TALL + 0.02], [FRONT + 0.001, 0.004], [BACK - 0.001, 0.004]], ...(s < 0 ? [-END, -END + 0.0195] : [END - 0.0195, END]), MAT.black, 0.003));
  for (let i = 0; i < 6; i++) { const y = -0.045, x = -END + 0.07 + i * 0.03; G.add(tube(V(x, y, BACK + 0.002), V(x, y, BACK - 0.004), i < 2 ? 0.0075 : 0.0058, steel), tube(V(x, y, BACK - 0.003), V(x, y, BACK - 0.0045), 0.0035, MAT.rubber)); }   // sockets at the back
}

function stand(G) {
  const floor = -rig.height, mid = (BACK + FRONT) / 2, top = -TALL - 0.016, spread = 0.4, r = 0.0135; for (const s of [-1, 1]) for (const k of [-0.022, 0.022]) G.add(tube(V(-s * spread, floor + 0.03, mid + s * 0.018 + k * 1.9), V(s * spread, top, mid + s * 0.018 + k * 1.9), r, MAT.black));
  for (const s of [-1, 1]) { G.add(tube(V(s * spread, floor + 0.018, mid - 0.24), V(s * spread, floor + 0.018, mid + 0.24), r, MAT.black), tube(V(s * spread, top, mid - 0.15), V(s * spread, top, mid + 0.15), r, MAT.black)); for (const z of [-0.24, 0.24]) G.add(box(0.036, 0.034, 0.03, MAT.rubber, s * spread, floor + 0.017, mid + z)); for (const z of [-0.09, 0.09]) G.add(box(0.05, 0.006, 0.028, MAT.rubber, s * spread, -TALL - 0.003, mid + z)); }
  G.add(tube(V(0, (floor + top) / 2 + 0.007, mid - 0.075), V(0, (floor + top) / 2 + 0.007, mid + 0.085), 0.02, steel));
}

/** Two foot pedals: the first is a switch, the second a rocker. */
function pedals(G) {
  const floor = -rig.height; return [[0.14, 0.05, 0.1], [0.3, 0.085, 0.24]].map(([x, w, l]) => { G.add(box(w + 0.012, 0.016, l + 0.02, MAT.black, x, floor + 0.008, 0.3)); const hinge = new THREE.Group(); hinge.position.set(x, floor + 0.022, 0.3 + (w > 0.06 ? 0 : -l / 2)); hinge.add(box(w, 0.01, l, w > 0.06 ? MAT.rubber : steel, 0, 0.006, w > 0.06 ? 0 : l / 2)); G.add(hinge); return hinge; });
}

export function build() {
  const G = new THREE.Group(), skin = new Skin(), feet = (body(G), stand(G), pedals(G)); G.add(skin.mesh);
  const spot = canvasTexture(128, 128, (g) => { const s = g.createRadialGradient(64, 64, 0, 64, 64, 64); s.addColorStop(0, 'rgba(255,240,220,1)'); s.addColorStop(0.2, 'rgba(255,180,120,.75)'); s.addColorStop(0.55, 'rgba(255,90,50,.25)'); s.addColorStop(1, 'rgba(255,60,40,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glows = Array.from({ length: MANY }, () => { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: spot, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.visible = false; m.renderOrder = 2; G.add(m); return m; });
  return {
    group: G, manuals: [], face: null,
    update(dev, dt) {
      const list = (dev?.status.touches || []).slice(0, MANY).map((t) => ({ x: xOf(t.x), z: DEEP * (0.95 - 0.9 * t.y), d: 0.0015 + 0.0075 * Math.min(1, t.z), k: Math.min(1, t.z) })); skin.press(list);
      glows.forEach((m, i) => { const t = list[i]; m.visible = !!t; if (!t) return; m.position.set(t.x, 0.0012, t.z); m.scale.setScalar(0.03 + 0.045 * t.k); m.material.opacity = 0.15 + 0.5 * t.k; });
      const p = dev?.status.pedals || [0, 0], ease = Math.min(1, dt * 18); feet[0].rotation.x += (0.02 + 0.09 * p[0] - 0.14 - feet[0].rotation.x) * ease; feet[1].rotation.x += (0.2 * p[1] - 0.1 - feet[1].rotation.x) * ease;
    },
  };
}
