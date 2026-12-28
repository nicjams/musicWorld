// A 3D stage: renderer, studio light with soft reflections, floor, and a camera with named views that can be dragged
// around, moved (Shift-drag) and zoomed. y is up, lengths are meters.
import * as THREE from 'three';

/** Soft boxes in a dark room, so wood, varnish and metal have something to reflect. */
function studio(renderer) {
  const room = new THREE.Scene(), box = (w, h, d, x, y, z, k, tint = 0xffffff) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); };
  const walls = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 12), new THREE.MeshBasicMaterial({ color: 0x15161b, side: THREE.BackSide })); room.add(walls);
  box(4, 0.1, 3, 0, 3.8, 1, 9); box(0.1, 3, 1.6, -5.6, 1, 1, 7, 0xffe9d2); box(0.1, 2.4, 1, 5.6, 1.4, -1, 6, 0xd6e2ff); box(2.4, 1.6, 0.1, 1, 1.6, 5.7, 3.4); box(12, 0.1, 12, 0, -3.9, 0, 0.12);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(room, 0.03).texture; p.dispose(); return t;
}

export class Stage3D {
  /** views: { name: { eye: [x,y,z], look: [x,y,z], fov, roll (degrees, the camera turned on its axis; optional) } }; floor: height of the floor, or null for none. */
  constructor(canvas, { views, floor = 0, target = null } = {}) {
    this.canvas = canvas; this.views = views; this.w = this.h = 1;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.environment = studio(r); this.scene.environmentIntensity = 0.55;
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.02, 30);
    const key = this.key = new THREE.DirectionalLight(0xfff1e0, 2.3), rim = new THREE.DirectionalLight(0x9fb4ff, 0.9);
    key.position.set(-1.1, 2.6, 2.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.006; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 1.3, bottom: -1.1, near: 0.4, far: 7 });
    if (target) { key.target.position.set(...target); key.position.add(key.target.position); this.scene.add(key.target); }
    rim.position.set(1.6, 1.4, -2);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xfff4ea, 0x20140e, 0.35));
    if (floor !== null) {
      this.floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.85, transparent: true, envMapIntensity: 0.4, alphaMap: spot() }));
      this.floor.position.y = floor; this.floor.receiveShadow = true; this.scene.add(this.floor);
    }
    this.cam = null; this.go = null;
    this.drag(canvas);
  }

  setTheme(t) { this.scene.background = new THREE.Color(t.bg); if (this.floor) this.floor.material.color.set(t.floor); }

  /** Move the camera to a named view (or an { eye, look, fov }), gliding unless `now`. */
  view(name, now = false) {
    const v = typeof name === 'string' ? this.views[name] : name, look = new THREE.Vector3(...v.look), s = new THREE.Spherical().setFromVector3(new THREE.Vector3(...v.eye).sub(look));
    const to = { look, r: s.radius, a: s.theta, b: s.phi, fov: v.fov || 35, roll: v.roll || 0 };
    if (now || !this.cam) { this.cam = to; this.go = null; } else { this.go = { from: { ...this.cam, look: this.cam.look.clone() }, to, t0: performance.now() }; const d = to.a - this.cam.a; to.a = this.cam.a + Math.atan2(Math.sin(d), Math.cos(d)); }
  }

  resize(w, h, dpr) { this.w = w; this.h = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); }

  /** Pixel position of a point on the stage: [x, y, depth]; depth > 1 is behind the camera. */
  project(p) { const v = new THREE.Vector3(...(Array.isArray(p) ? p : p.toArray())).project(this.camera); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z]; }

  render() {
    if (this.go) {
      const { from, to, t0 } = this.go, k = Math.min(1, (performance.now() - t0) / 700), s = k * k * k * (k * (6 * k - 15) + 10), m = (a, b) => a + (b - a) * s;
      this.cam = { look: from.look.clone().lerp(to.look, s), r: m(from.r, to.r), a: m(from.a, to.a), b: m(from.b, to.b), fov: m(from.fov, to.fov), roll: m(from.roll, to.roll) };
      if (k >= 1) this.go = null;
    }
    const c = this.cam, cam = this.camera;
    cam.position.setFromSpherical(new THREE.Spherical(c.r, c.b, c.a)).add(c.look); cam.lookAt(c.look); if (c.roll) cam.rotateZ(c.roll * Math.PI / 180);
    cam.aspect = this.w / this.h;
    // the view's angle is meant for a stage 1.5 times as wide as high; a narrower one steps back
    const half = Math.tan(c.fov * Math.PI / 360); cam.fov = Math.atan(half * Math.max(1, Math.min(2.2, 1.5 / cam.aspect))) * 360 / Math.PI;
    this.aside(cam); cam.updateProjectionMatrix();
    if (this.studioRender) this.studioRender(); else this.renderer.render(this.scene, cam);
  }

  /**
   * Make room for a card over the picture's right side: keep = its width in pixels (set by the instrument, 0 for none).
   * Where the stage is wide enough nothing changes; otherwise the picture moves left, and shrinks if it must.
   */
  aside(cam) {
    const keep = Math.min(this.keep || 0, this.w * 0.6), full = Math.min(this.w, this.h * 1.5), zoom = keep ? Math.min(1, (this.w - keep) / full) : 1;
    const shift = Math.max(0, full * zoom / 2 + keep - this.w / 2); cam.zoom = zoom;
    if (keep && shift > 0.5) cam.setViewOffset(this.w, this.h, shift, 0, this.w, this.h); else if (cam.view) cam.clearViewOffset();
  }

  drag(el) {
    let on = null;
    this.down = (e) => { on = { x: e.clientX, y: e.clientY, move: e.shiftKey || e.button === 2 }; this.go = null; };
    this.move = (e) => {
      if (!on) return false;
      const dx = e.clientX - on.x, dy = e.clientY - on.y, c = this.cam; on.x = e.clientX; on.y = e.clientY;
      if (on.move) { const k = 2 * c.r * Math.tan(this.camera.fov * Math.PI / 360) / this.h, m = this.camera.matrixWorld.elements; c.look.x += k * (-dx * m[0] + dy * m[4]); c.look.y += k * (-dx * m[1] + dy * m[5]); c.look.z += k * (-dx * m[2] + dy * m[6]); }
      else { const q = -c.roll * Math.PI / 180, X = dx * Math.cos(q) - dy * Math.sin(q), Y = dx * Math.sin(q) + dy * Math.cos(q); c.a -= X * 0.006; c.b = Math.min(3.0, Math.max(0.08, c.b - Y * 0.006)); }
      return true;
    };
    this.up = () => { on = null; };
    this.wheel = (e) => { e.preventDefault(); this.go = null; this.cam.r = Math.min(6, Math.max(0.12, this.cam.r * Math.exp(e.deltaY * 0.0012))); };
  }
}
function spot() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
}

/** A wood texture: grain along u; flame = the tiger stripes of figured maple (0..1). Returns a CanvasTexture. */
export function wood({ base = '#b5662c', dark = '#6d3413', flame = 0, grain = 1, w = 1024, h = 512, seed = 7 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, w, h); x.strokeStyle = dark;
  for (let i = 0; i < 170 * grain; i++) { const y0 = rnd() * h, a = 2 + rnd() * 5, f = 1 + rnd() * 2, p = rnd() * 6; x.globalAlpha = 0.05 + rnd() * 0.12; x.lineWidth = 0.5 + rnd() * 1.6; x.beginPath(); for (let u = 0; u <= w; u += 16) x.lineTo(u, y0 + a * Math.sin(u / w * 6.28 * f + p)); x.stroke(); }
  if (flame) for (let u = 0; u < w;) { const d = 7 + rnd() * 20, lean = (rnd() - 0.5) * 40, g = x.createLinearGradient(u, 0, u + d, 0), light = rnd() < 0.5; g.addColorStop(0, 'transparent'); g.addColorStop(0.5, light ? '#ffd9a0' : dark); g.addColorStop(1, 'transparent'); x.globalAlpha = flame * (0.14 + rnd() * 0.3); x.fillStyle = g; x.save(); x.transform(1, 0, lean / h, 1, 0, 0); x.fillRect(u - 30, 0, d + 60, h); x.restore(); u += d * 0.8; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
