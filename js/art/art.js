import { Roll } from './roll.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const still = matchMedia('(prefers-reduced-motion: reduce)');

const HEAD = `uniform sampler2D tA,tB; uniform vec4 uA,uB; /* aspect, zoom, gain, linear */ uniform vec4 uMusic; /* loud, kick, energy, time */ uniform float uMix,uLevel,uOn;
vec3 pic(sampler2D t,vec2 p,vec4 a){ vec3 c=texture(t,p+.5).rgb; return (a.w>.5?c:pow(max(c,0.),vec3(2.2)))*a.z; }
vec2 fit(vec2 p,float aspect,float a){ return aspect<=0.?p*vec2(1.,a):p*(aspect>a?vec2(1.,a/aspect):vec2(aspect/a,1.)); } // fill the screen, cut the rest; 0: a dome, where nothing is cut
vec3 show(vec2 p,float aspect){ // p: -.5 .. .5 on the screen
  float s=1.-.022*uMusic.x-.012*uMusic.y; vec2 a=fit(p,aspect,uA.x)*s/uA.y,b=fit(p,aspect,uB.x)*s/uB.y; vec3 c=vec3(0.); if(uMix<1.) c+=pic(tA,a,uA)*(1.-uMix); if(uMix>0.) c+=pic(tB,b,uB)*uMix;
  float g=dot(c,vec3(.25,.6,.15)); c=mix(vec3(g),c,.92+.22*uMusic.z); return c*(.72+.3*uMusic.x+.3*uMusic.y*smoothstep(.05,.6,g))*uLevel*mix(.3,1.,uOn); }`;
const FLAT_V = 'uniform float uSway,uTime; out vec2 vU; void main(){ vU=uv-.5; vec3 p=position; p.z+=uSway*(sin(p.x*1.1+uTime*.6)+.6*sin(p.x*2.3-uTime*.43+p.y))*(.6-vU.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }';
const FLAT_F = `in vec2 vU; uniform float uAspect,uEdge; void main(){ vec3 c=show(vU,uAspect); if(uEdge>0.){ vec2 e=(.5-abs(vU))*vec2(uAspect,1.); c*=smoothstep(0.,uEdge,min(e.x,e.y)); if(!gl_FrontFacing) c*=.25; } gl_FragColor=vec4(c,1.); }`;
// on a dome the picture is a fisheye hung in front of the best seats: 200 degrees wide, mirrored beyond its rim
const DOME_F = (cut) => `in vec3 vW,vL; uniform vec3 uEye; out vec4 fragColor; void main(){ ${cut} vec3 d=normalize(vW-uEye),f=normalize(vec3(0.,.62,-.8)),up=normalize(vec3(0.,.8,.62)); vec2 q=vec2(d.x,dot(d,up)); float a=acos(clamp(dot(d,f),-1.,1.)); vec2 p=q/max(length(q),1e-4)*a/3.5; fragColor=vec4(show(p,0.)*1.1,1.); }`;

export class Art {
  constructor({ THREE, R, scene, venues }) {
    Object.assign(this, { THREE, R, scene, venues, now: null, old: null, want: null, level: 0, mixed: 1, S: [], music: { loud: 0, kick: 0, energy: 0.4, slow: 0.4 } }); this._wall = { brightness: 1, react: 1, light: 1, cloth: 'auto', fade: 2.5 };
    this.roll = new Roll({ THREE, R }); const none = this.none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true; const V = (...a) => ({ value: new THREE.Vector4(...a) }); this.U = { tA: { value: none }, tB: { value: none }, uA: V(1, 1, 1, 1), uB: V(1, 1, 1, 1), uMusic: V(0, 0, 0.4, 0), uMix: { value: 1 }, uLevel: { value: 0 }, uTime: { value: 0 } };
    // always in the scene, dark when not needed: adding a light later would make every material compile again
    this.lamps = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); scene.add(l); return l; });
    this.ready = Promise.resolve(); this.pieces = [];
    this.off = venues.on?.('venue', () => this.arrive()); this.arrive();
  }
  list() { return [{ id: 'roll', title: 'The Music Itself', category: 'Ours', blurb: 'Every player a color, every note a living shape: the tonic stands at twelve o’clock, time flows outward, and a thread runs from each phrase to its answer.', fit: 3 }, ...(this.pieces || [])]; }
  get wall() { return this._wall; }
  set wall(o) { const again = 'cloth' in o && o.cloth !== this._wall.cloth; Object.assign(this._wall, o); if (again && this.S.length) { this.strip(); this.dress(); } }
  get current() { return this.want; }
  next(step = 1) { const L = this.list(), i = L.findIndex((x) => x.id === this.want); return this.show(L[(Math.max(0, i) + step + L.length) % L.length].id); }

  async show(id) {
    id ??= null; if (id === this.want) return; this.want = id; if (id === null) return; const p = this.roll;
    if (this.old && this.old !== this.roll) this.old.free(); this.old = this.level > 0.01 ? this.now : null; if (!this.old && this.now && this.now !== this.roll) this.now.free(); this.now = p; this.mixed = this.old ? 0 : 1; if (!this.S.length) this.dress();
  }

  // ---- the band ----
  hear(state) { this.roll.hear(state); }
  note(n) { if (!Number.isFinite(n.m)) return; this.roll.note(n); if (this.now && this.now !== this.roll) this.now.note({ ...n, drum: this.roll.isDrum(n.who), lead: this.roll.leads(n.who) }, clamp((n.m - 30) / 62)); }

  // ---- screens ----
  get world() { return window.__venues?.world; }
  arrive() { for (const s of this.S) if (s.before) s.before.dispose(); this.S = []; this.hung = null; this.dome = false; this.world?.group.traverse((m) => { if (m.material?.uniforms?.uEye) this.dome = true; }); if (this.now && this.want) this.dress(); else this.lamps.forEach((l) => { l.intensity = 0; }); }
  /** Our material on every screen, a cloth where the band has none behind it. */
  dress() {
    const { THREE, U } = this, W = this.world; if (!W) return; const k = W.k || {}, on = W.rig?.u?.uOn || { value: 1 }, screens = [], P = new THREE.Vector3(), N = new THREE.Vector3(), w = k.stageW || 8; W.group.updateMatrixWorld(true); W.group.traverse((m) => { const q = m.material?.uniforms; if (q?.uMode && q.uK || q?.uEye) screens.push(m); }); let best = null;
    for (const m of screens) {
      const q = m.material.uniforms; if (q.uEye) { const cut = m.material.fragmentShader.match(/void main\(\)\{ (.*?) vec3 d=normalize\(vW-uEye\)/s)?.[1] || ''; this.S.push({ m, before: m.material, mat: new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...U, uOn: on, uEye: { value: q.uEye.value.clone() } }, vertexShader: 'out vec3 vW,vL; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vL=position; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: HEAD + DOME_F(cut) }) }); best = { x: 0, y: (k.stageH || 0) + 13, z: -6, w: 14, area: 420 }; continue; }
      const a = q.uAspect.value, g = m.geometry.parameters || {}; this.S.push({ m, before: m.material, mat: this.flat(a, on) }); m.getWorldPosition(P); N.set(0, 0, 1).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion())); if (N.z > 0.7 && P.z < 0 && Math.abs(P.x) < w * 0.35 && P.y < (k.stageH || 0) + (g.height || 6) + 6) best ||= { x: P.x, y: P.y, z: P.z, w: g.width || 8, area: (g.width || 8) * (g.height || 5) };
    }
    if (this._wall.cloth === 'always' || this._wall.cloth === 'auto' && !best) best = this.hang(k, on, W.group) || best; this.place = best; for (const s of this.S) s.m.material = s.mat;
    this.lamps.forEach((l, i) => { if (best) l.position.set(best.x + (i ? 1 : -1) * best.w / 4, best.y - 0.3, best.z + 1); });
  }
  flat(aspect, on, edge = 0, sway = 0) { const { THREE, U } = this; return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uOn: on, uAspect: { value: aspect }, uEdge: { value: edge }, uSway: { value: still.matches ? 0 : sway } }, vertexShader: FLAT_V, fragmentShader: HEAD + FLAT_F }); }
  strip() { for (const s of this.S) { if (s.before) s.m.material = s.before; s.mat.dispose(); } this.S = []; if (this.hung) { const h = this.hung; h.parent?.remove(h); h.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); this.hung = null; } }

  /** A curved cloth behind the band; outdoors a frame that floats there. */
  hang(k, on, group) {
    const { THREE } = this, w = k.stageW || 8, d = k.stageD || 5, sy = k.stageH || 0, out = !!k.outdoor, spots = (this.venues.spots?.() || []).map((s) => s.at), back = spots.length ? Math.min(...spots.map((s) => s[2])) : -d * 0.6, solid = []; group.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && m.visible && !m.material?.transparent && !m.material?.uniforms && (m.geometry.index || m.geometry.attributes.position).count < 4e5) solid.push(m); }); // lacework of a million triangles is no wall, and slow to ask
    const ray = new THREE.Raycaster(), far = (x, y, z, dx, dy, dz, max) => { ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(dx, dy, dz)); ray.far = max; return ray.intersectObjects(solid, false)[0]?.distance ?? max; }, eye = sy + 2.4;
    // how far behind the last player the wall is, then the free height and width there
    const wall = k.backWall ?? back - Math.min(...[-0.25, 0, 0.25].map((x) => far(x * w, eye, back, 0, 0, -1, 30))), z = Math.max(wall + 0.35, out ? back - 3 : Math.min(back - 0.8, -d - 0.4)), up = Math.min(...[-0.25, 0, 0.25].map((x) => far(x * w, eye - 0.6, z, 0, 1, 0, 40))) + eye - 0.6 - sy, side = Math.min(far(0, eye, z, 1, 0, 0, 40), far(0, eye, z, -1, 0, 0, 40)) * 2;
    let W = Math.min(w * (out ? 0.95 : 1.0), side - 0.5, 24), H = W / 1.78; const low = clamp(up * 0.24, 0.7, 2.6), room = Math.max(1.2, up - low - 0.25); if (H > room) { H = room; W = Math.min(W, H * 2.4); } W = Math.max(W, 1.6); const y = sy + low + H / 2 + (out ? 0.5 : Math.min(1, (room - H) * 0.3));
    const G = this.hung = new THREE.Group(), g = new THREE.PlaneGeometry(W, H, 40, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.09 * W * (2 * p.getX(i) / W) ** 2); g.computeVertexNormals(); const mat = this.flat(W / H, on, out ? 0 : 0.035, out ? 0 : 0.0035 * W), m = new THREE.Mesh(g, mat); m.frustumCulled = false; G.add(m);
    // On window glass only the light of the picture shows, and the view stays behind it.
    if (k.glassScreen) { Object.assign(mat, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.renderOrder = 3.5; }
    const dark = new THREE.MeshStandardMaterial({ color: '#17161a', roughness: 0.5, metalness: 0.4 }), curve = (yy, r) => { const c = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const x = (i / 6 - 1) * W / 2; return new THREE.Vector3(x, yy, 0.09 * W * (2 * x / W) ** 2); })); G.add(new THREE.Mesh(new THREE.TubeGeometry(c, 24, r, 6), dark)); }, bar = (x, y0, y1, r) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 6), dark); b.position.set(x, (y0 + y1) / 2, 0.09 * W * (2 * x / W) ** 2); G.add(b); };
    if (!k.glassScreen) { curve(H / 2, 0.012 * H + 0.012); curve(-H / 2, 0.007 * H + 0.008); if (out) for (const s of [-1, 1]) bar(s * W / 2, -H / 2, H / 2, 0.01 * H + 0.012); else for (const s of [-0.7, 0.7]) bar(s * W / 2, H / 2, Math.min(H / 2 + 12, sy + up - y), 0.012); }
    G.position.set(0, y, z); if (out) G.userData.float = y; group.add(G); this.S.push({ m, before: null, mat }); return { x: 0, y, z, w: W, area: W * H };
  }

  // ---- every frame ----
  update(dt, music) {
    const M = this.music, U = this.U, w = this._wall, r = w.react * (still.matches ? 0.35 : 1), m = music || this.roll.music, k = (a, b, up, down) => a + (b - a) * (1 - Math.exp(-dt / (b > a ? up : down))); M.loud = k(M.loud, clamp(m.loud ?? 0.4), 0.12, 0.7); M.kick = k(M.kick, clamp(m.kick ?? 0), 0.02, 0.18); M.energy = clamp(m.energy ?? 0.4); M.slow = k(M.slow, M.energy, 2.5, 2.5);
    this.level = clamp(this.level + (this.want && this.now ? dt : -dt) / (w.fade * 0.6)); if (this.mixed < 1) this.mixed = Math.min(1, this.mixed + dt / w.fade); U.uTime.value += dt;
    if (!this.want && this.level === 0) { if (this.S.length) this.strip(); for (const p of [this.now, this.old]) if (p && p !== this.roll) p.free(); this.now = this.old = null; for (const l of this.lamps) l.intensity = 0; return; }
    if (!this.now) return; if (this.mixed === 1 && this.old) { if (this.old !== this.roll) this.old.free(); this.old = null; } const both = !!this.old; for (const p of new Set([this.now, this.old])) p?.update(dt, M, both);
    const put = (t, v, p) => { t.value = p?.tex || this.none; if (p) v.value.set(p.aspect, p.zoom, p.gain, p === this.roll ? 1 : 0); }; put(U.tA, U.uA, this.old); put(U.tB, U.uB, this.now); U.uMix.value = ease(this.mixed); U.uLevel.value = ease(this.level) * w.brightness; U.uMusic.value.set(M.loud * r, M.kick * r, M.energy, U.uTime.value);
    for (const s of this.S) if (s.m.material !== s.mat) { s.before = s.m.material; s.m.material = s.mat; } if (this.hung?.userData.float && !still.matches) this.hung.position.y = this.hung.userData.float + 0.06 * Math.sin(U.uTime.value * 0.5);
    const p = this.place, c = this.now.mean, b = this.old?.mean || c, mx = U.uMix.value, glow = p ? p.area * 0.45 * w.light * U.uLevel.value * (0.7 + 0.3 * M.loud) : 0; this.lamps.forEach((l, i) => { const q = [0, 1, 2].map((j) => mix(b[i * 3 + j] * (this.old?.gain ?? 1), c[i * 3 + j] * this.now.gain, mx)), top = Math.max(...q, 1e-4); l.color.setRGB(q[0] / top, q[1] / top, q[2] / top); l.intensity = mix(l.intensity, top * glow, Math.min(1, dt * 4)); });
  }
  dispose() { this.off?.(); this.strip(); for (const p of [this.now, this.old]) if (p && p !== this.roll) p.free(); this.now = this.old = this.want = null; this.roll.dispose(); this.none.dispose(); for (const l of this.lamps) this.scene.remove(l); }
}
