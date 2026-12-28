// The music itself as a picture. Time flows outward from the middle, like the rings of a tree; the angle is the pitch
// class, with the tonic of the moment at twelve o'clock and a semitone to the hour, so a scale winds round,
// a trill zigzags and a drone is a string of pearls. Every player is a color and spins one line from note to note; the notes
// are living shapes (their kind says who, their size how loud), and an arc runs from a phrase to whoever answers it.
// The drums move the middle: the kick swells it, the snare sends a ring outward, cymbals are sparks round the bar's clock.
//
// It is drawn with the venue's own renderer into a texture with headroom, so bright notes really glow on the screen.
const N = 900, RIB = 900, LINES = 10, ARC = 40, SEG = 26, LIFE = 12, WIDE = 0.45, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], locrian: [0, 1, 3, 5, 6, 8, 10], blues: [0, 3, 5, 6, 7, 10] };
/** The hue of a key (0 to 11), 0..1: C is gold, and a fifth moves it one step round the wheel. */
export const keyHue = (key) => (0.115 + (((key || 0) * 7) % 12) / 12) % 1;
const radius = (age) => 0.2 + 0.2 * Math.max(0, age) ** 0.75;

const BACK = `varying vec2 vP; uniform float uT,uLoud,uKick,uEnergy,uPhase; uniform vec3 uKey,uLead; uniform vec4 uRing[14]; uniform vec3 uRingC[14]; uniform float uScale[12];
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.2; }
void main(){ float r=length(vP); for(int i=0;i<4;i++) r=length(vec2(vP.x/(1.+${WIDE}*min(1.,r)),vP.y)); vec2 w=vP*1.5*mat2(cos(uT*.02),-sin(uT*.02),sin(uT*.02),cos(uT*.02)); float f=fb(w+vec2(fb(w*1.3+uT*.05),fb(w*1.3-uT*.04))*1.6);
 vec3 deep=uKey*vec3(.55,.6,1.)+vec3(.0,.015,.06); float f2=fb(w*.8-uT*.03+9.); vec3 c=deep*(.02+.42*f*f*f*(.5+uEnergy))*exp(-r*.6)+mix(uKey.brg,uLead,.5)*.2*pow(f2,4.)*(.4+uEnergy)+vec3(.8,.85,1.)*.25*step(.9965,h(floor(vP*170.)))*(.5+.5*sin(uT*1.3+h(floor(vP*170.)+3.)*40.));
 for(int i=0;i<14;i++){ vec4 q=uRing[i]; if(q.y<=0.) continue; float d=abs(r-q.x)*(q.z>.5?90.:150.); c+=uRingC[i]*q.y*(exp(-d*d*.22)+.16*exp(-d*.18)); }
 float hr=.155+.012*uKick; for(int i=0;i<12;i++){ float t=float(i)*.5235988; vec2 p=hr*vec2(sin(t),cos(t)); float d=length(vP-p); c+=uKey*uScale[i]*(i==0?2.6:1.)*exp(-d*d*(i==0?26000.:60000.))*1.3; }
 float R=.085+.03*uLoud+.022*uKick,g=r/R; vec3 orb=uKey*1.3+.05; c+=orb*(smoothstep(1.03,.93,g)*(.12+.5*fb(vP*22.+vec2(uT*.15,-uT*.1))+.3*uLoud+.35*uKick)*(.25+.75*sqrt(max(0.,1.-g*g)))); c+=mix(uKey,uLead,.6)*(.16+.4*uLoud+.3*uKick)*exp(-max(0.,g-1.)*2.4)*.5*step(1.,g+.05);
 gl_FragColor=vec4(c,1.); }`;
const SHAPE_V = 'attribute vec4 aPos,aLook; attribute vec4 aCol; uniform vec2 uFit; varying vec2 vQ; varying vec4 vC; varying vec4 vL; void main(){ float c=cos(aPos.w),s=sin(aPos.w); vec2 q=position.xy*vec2(aLook.x,aLook.y)*1.9; vQ=position.xy*1.9; vC=aCol; vL=aLook; gl_Position=vec4((aPos.xy+vec2(c*q.x-s*q.y,s*q.x+c*q.y))*uFit,0.,1.); }';
// 0 pearl, 1 ring, 2 petal, 3 star, 4 spark; vL = length, width, kind, sounding
const SHAPE_F = `varying vec2 vQ; varying vec4 vC,vL; void main(){ vec2 q=vQ; float k=vL.z,d,l=vL.x/max(vL.y,1e-5); if(k>1.5&&k<2.5){ float w=1.-q.x*q.x; d=abs(q.y)/max(w*(1.-.35*q.x),.02); d=max(d,abs(q.x)); } else if(k>2.5&&k<3.5){ vec2 z=abs(q); d=pow(pow(z.x,.62)+pow(z.y,.62),1.6)*.92; } else { vec2 z=q; z.x=max(abs(q.x)*l-(l-1.),0.); d=length(vec2(z.x,q.y)); }
 float body=k>.5&&k<1.5?smoothstep(.34,.12,abs(d-.72)):smoothstep(1.,.62,d)*(.45+.55*d*d+.5*exp(-d*d*9.)); float glow=exp(-d*d*1.5)*.22*smoothstep(1.9,1.,max(abs(q.x),abs(q.y))); gl_FragColor=vec4(vC.rgb*vC.a*(body+glow*(1.+2.*vL.w)),1.); }`;
const LINE_V = 'attribute vec4 aCol; attribute float aSide; uniform vec2 uFit; varying vec4 vC; varying float vS; void main(){ vC=aCol; vS=aSide; gl_Position=vec4(position.xy*uFit,0.,1.); }', LINE_F = 'varying vec4 vC; varying float vS; void main(){ float d=abs(vS); gl_FragColor=vec4(vC.rgb*vC.a*(exp(-d*d*26.)+.2*exp(-d*d*4.)*(1.-d)),1.); }';

export class Roll {
  constructor({ THREE, R, width = 1600, height = 900 }) {
    Object.assign(this, { THREE, R, id: 'roll', zoom: 1, gain: 1, aspect: width / height, t: 0, turn: 0, who: new Map(), notes: [], arcs: [], rings: [], mean: [0, 0, 0, 0, 0, 0], music: { loud: 0, energy: 0.4, kick: 0 }, state: { key: 0, mode: 'major', bpm: 100, beat: 0, energy: 0.4 }, at: 0, loud: 0, kick: 0 });
    this.rt = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 4 }); this.tex = this.rt.texture; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.fit = { value: new THREE.Vector2(1 / this.aspect, 1) }; const add = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide };
    this.u = { uT: { value: 0 }, uLoud: { value: 0 }, uKick: { value: 0 }, uEnergy: { value: 0 }, uPhase: { value: 0 }, uKey: { value: new THREE.Color() }, uLead: { value: new THREE.Color() }, uRing: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) }, uRingC: { value: Array.from({ length: 14 }, () => new THREE.Color()) }, uScale: { value: new Array(12).fill(0) } };
    const put = (g, m, o) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = o; this.scene.add(x); return x; }, buf = (n, w) => new THREE.BufferAttribute(new Float32Array(n * w), w).setUsage(THREE.DynamicDrawUsage), a = this.aspect;
    put(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: `varying vec2 vP; void main(){ vP=position.xy*vec2(${a.toFixed(4)},1.); gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: BACK }), 0);
    const strip = (rows, len) => { const g = new THREE.BufferGeometry(), n = rows * len * 2, I = []; g.setAttribute('position', buf(n, 3)); g.setAttribute('aCol', buf(n, 4)); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = i % 2 ? 1 : -1; g.setAttribute('aSide', new THREE.BufferAttribute(s, 1)); for (let r = 0; r < rows; r++) for (let i = 0; i < len - 1; i++) { const k = (r * len + i) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(I); return put(g, new THREE.ShaderMaterial({ ...add, uniforms: { uFit: this.fit }, vertexShader: LINE_V, fragmentShader: LINE_F }), 1); };
    this.lines = strip(LINES, RIB); this.bows = strip(ARC, SEG);
    const q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); q.setIndex(p.index); q.setAttribute('position', p.attributes.position); for (const k of ['aPos', 'aLook', 'aCol']) q.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage)); q.instanceCount = 0; this.dots = put(q, new THREE.ShaderMaterial({ ...add, uniforms: { uFit: this.fit }, vertexShader: SHAPE_V, fragmentShader: SHAPE_F }), 2);
    this.key = new THREE.Color().setHSL(keyHue(0), 0.75, 0.5); this.lead = this.key.clone();
  }
  isDrum(id) { return this.who.get(id)?.drum || false; }
  leads(id) { const l = this.state.lead?.id; return l ? l === id : !this.isDrum(id); }
  player(id) { let p = this.who.get(id); if (!p) { const n = this.who.size; p = { id, n: n % LINES, color: new this.THREE.Color().setHSL((0.08 + n * 0.381966) % 1, 0.8, 0.55), kind: hash(id) % 4, drum: false, tune: [], until: 0, last: null }; this.who.set(id, p); } return p; }

  /** Once per bar and at events: who is there, the key, the pulse. */
  hear(s) {
    const S = this.state; Object.assign(S, s); this.at = this.t; for (const q of s.players || []) { const p = this.player(q.id); if (q.color) p.color.set(q.color); const r = String(q.role || '').toLowerCase(); p.drum = /drum|perc/.test(r); p.kind = p.drum ? 4 : /bass/.test(r) ? 1 : /chord|key|pad/.test(r) ? 0 : hash(q.id) % 2 ? 2 : 3; }
    if (s.lead?.color) this.lead.set(s.lead.color); if (S.event?.kind === 'peak' || S.event?.kind === 'hit') this.ring(this.lead, 1.6, 1); else if (!S.event) this.ring(this.key, 0.13, 0);
  }
  ring(c, s, wide) { this.rings.push({ t: this.t, c: c.clone(), s, wide }); if (this.rings.length > 14) this.rings.shift(); }
  note({ who, m, v = 0.6, d = 0.3, answers }) {
    const p = this.player(who), t = this.t, S = this.state; this.loud = Math.min(1, this.loud + 0.16 * v);
    if (p.drum) { // GM drums: 35, 36 kick; 37 to 40 snare; the rest by height
      if (m < 37) { this.kick = Math.max(this.kick, v); return; } const snare = m <= 40, ph = ((S.beat || 0) + (t - this.at) * S.bpm / 60) / 4 % 1; if (snare) this.ring(p.color, 0.11 * v, 0); const n = snare ? 7 : 1; for (let i = 0; i < n; i++) this.push({ p, t, d: 0.05, v: v * (snare ? 0.6 : 0.5), th: (ph + (snare ? i / n : 0)) * TAU, r: m > 48 ? 0.05 : 0.02, kind: 4, life: snare ? 3 : 4 }); return;
    }
    const last = p.tune[0], chord = last && t - last.t < 0.045, rest = !last || t - p.until > 1.2
    const n = this.push({ p, t, d, v, m, th: m / 12 * TAU, rest, r: 0.03 * ((m - 60) / 12), kind: p.kind, life: LIFE }), from = answers && this.who.get(answers)?.last; p.last = n; p.until = Math.max(p.until, t + d); if (!chord) p.tune.unshift(n); else if (m > last.m) { n.rest = last.rest; p.tune[0] = n; } // the line follows the top of a chord
    if (from && t - from.t < 9 && !this.arcs.some((a) => a.to.p === p && a.from.p === from.p && t - a.t < 0.6)) { this.arcs.push({ t, from, to: n }); if (this.arcs.length > ARC) this.arcs.shift(); }
  }
  push(n) { n.id = (this.nth = (this.nth || 0) + 1); this.notes.push(n); if (this.notes.length > N) this.notes.shift(); return n; }
  /** Where something born at `t` at angle `th` is now. */
  where(th, t, r, out) { const age = this.t - t, a = th - this.turn + age * 0.035 + r * 2.4, q = radius(age) + r; out[0] = Math.sin(a) * q * (1 + WIDE * Math.min(1, q)); // round in the middle, wide at the rim, so that it fills the screen
    out[1] = Math.cos(a) * q; out[2] = a; return out; }

  update(dt, M) {
    const { THREE, u } = this, S = this.state, T = this.t += dt, k = (a, b, s) => a + (b - a) * (1 - Math.exp(-dt / s)); this.loud *= Math.exp(-dt / 0.55); this.kick *= Math.exp(-dt / 0.16); this.music = { loud: this.loud, kick: this.kick, energy: S.energy ?? 0.4 }; const e = (M || this.music).energy, a = [0, 0, 0], b = [0, 0, 0];
    this.key.lerp(new THREE.Color().setHSL(keyHue(S.key), /min|dor|phr|loc|blues/.test(S.mode) ? 0.62 : 0.78, 0.5), Math.min(1, dt * 0.8)); let to = (S.key || 0) / 12 * TAU - this.turn; to = Math.atan2(Math.sin(to), Math.cos(to)); this.turn += to * Math.min(1, dt * 0.9);
    u.uT.value = T; u.uLoud.value = this.loud; u.uKick.value = this.kick; u.uEnergy.value = k(u.uEnergy.value, e, 1.5); u.uKey.value.copy(this.key); u.uLead.value.lerp(this.lead, Math.min(1, dt * 2)); const sc = SCALE[S.mode] || SCALE.major; for (let i = 0; i < 12; i++) u.uScale.value[i] = k(u.uScale.value[i], sc.includes(i) ? 1 : 0.12, 1);
    this.rings = this.rings.filter((r) => T - r.t < 8); u.uRing.value.forEach((q, i) => { const r = this.rings[i]; if (r) { const g = T - r.t; q.set(radius(g * (r.wide ? 2.2 : 1)), r.s * Math.exp(-g / (r.wide ? 0.9 : 2.4)), r.wide, 0); u.uRingC.value[i].copy(r.c); } else q.y = 0; });

    // lines: from note to note, bent like the straight lines of a hyperbolic disk, so that a melody spans a web
    const L = this.lines.geometry.attributes, lp = L.position.array, lc = L.aCol.array; lc.fill(0);
    for (const p of this.who.values()) {
      const Q = p.tune; while (Q.length && T - Q.at(-1).t > LIFE) Q.pop(); const C = p.color, lead = S.lead?.id === p.id ? 1.4 : 1, base = p.n * RIB * 2; let i = 0; const put = (x, y, nx, ny, al) => { const j = base + i * 2; lp.set([x + nx, y + ny, 0, x - nx, y - ny, 0], j * 3); lc.set([C.r, C.g, C.b, al, C.r, C.g, C.b, al], j * 4); i++; };
      for (let q = 0; q < Q.length - 1 && i < RIB - 20; q++) {
        const n = Q[q], o = Q[q + 1]; if (n.rest) continue; this.where(o.th, o.t, o.r, a); this.where(n.th, n.t, n.r, b); const far = clamp((Math.abs(Math.atan2(Math.sin(n.th - o.th), Math.cos(n.th - o.th))) - 0.5) / 2.4), pull = 1.06 - 0.62 * far, x = (a[0] + b[0]) / 2 * pull, y = (a[1] + b[1]) / 2 * pull, run = q ? 1 : clamp((T - n.t) / 0.12), m = 6 + Math.round(9 * far);
        for (let z = 0; z <= m; z++) { const s = z / m * run, e = 1 - s, X = e * e * a[0] + 2 * e * s * x + s * s * b[0], Y = e * e * a[1] + 2 * e * s * y + s * s * b[1], dx = e * (x - a[0]) + s * (b[0] - x), dy = e * (y - a[1]) + s * (b[1] - y), l = Math.hypot(dx, dy) || 1, w = o.v + (n.v - o.v) * s, age = T - o.t - (n.t - o.t) * s, k = (0.004 + 0.017 * w) * lead / l, al = 0.8 * w * lead * Math.exp(-age / 4.5) * (1 - clamp((age - LIFE + 2) / 2)) * (1 + 2 * Math.exp(-age * 4)); if (z === 0) put(X, Y, 0, 0, 0); put(X, Y, -dy * k, dx * k, al); if (z === m) put(X, Y, 0, 0, 0); }
      }
      for (const j0 = base + i * 2; i && i < RIB; i++) lp.copyWithin((base + i * 2) * 3, (j0 - 2) * 3, j0 * 3);
    }
    L.position.needsUpdate = L.aCol.needsUpdate = true;

    // threads: from a phrase to its answer, with a spark that runs along it
    this.arcs = this.arcs.filter((x) => T - x.t < 4.5); const B = this.bows.geometry.attributes, bp = B.position.array, bc = B.aCol.array; bc.fill(0);
    this.arcs.forEach((x, r) => { const p = [...this.where(x.from.th, x.from.t, x.from.r, a)], q = this.where(x.to.th, x.to.t, x.to.r, b), g = T - x.t, cx = (p[0] + q[0]) * 0.18, cy = (p[1] + q[1]) * 0.18, run = clamp(g / 0.45), C = x.from.p.color, D = x.to.p.color; for (let i = 0; i < SEG; i++) { const s = i / (SEG - 1), o = 1 - s, X = o * o * p[0] + 2 * o * s * cx + s * s * q[0], Y = o * o * p[1] + 2 * o * s * cy + s * s * q[1], dx = 2 * o * (cx - p[0]) + 2 * s * (q[0] - cx), dy = 2 * o * (cy - p[1]) + 2 * s * (q[1] - cy), l = Math.hypot(dx, dy) || 1, w = 0.011 + 0.008 * Math.sin(Math.PI * s), j = (r * SEG + i) * 2, al = (s <= run ? 1 : 0) * (0.75 * Math.exp(-g / 1.6) + 2.2 * Math.exp(-(((s - run) / 0.09) ** 2)) * (run < 1 ? 1 : Math.exp(-(g - 0.45) * 5))), m = [C.r * o + D.r * s, C.g * o + D.g * s, C.b * o + D.b * s]; bp.set([X - dy / l * w, Y + dx / l * w, 0, X + dy / l * w, Y - dx / l * w, 0], j * 3); bc.set([...m, al, ...m, al], j * 4); } });
    B.position.needsUpdate = B.aCol.needsUpdate = true;

    // notes
    this.notes = this.notes.filter((n) => T - n.t < n.life); const G = this.dots.geometry, A = G.attributes; let i = 0; const mean = [0, 0, 0, 0, 0, 0];
    for (const n of this.notes) {
      const age = T - n.t, on = age < n.d, held = Math.min(age, n.d); this.where(n.th, n.t + (n.kind === 3 ? 0 : held * 0.5), n.r, a); const flash = Math.exp(-age * 7), fade = Math.exp(-age / (n.life * 0.42)) * (1 - clamp((age - n.life + 1.5) / 1.5)), breathe = 1 + 0.07 * Math.sin(T * 2.6 + n.id * 1.7), size = (n.kind === 4 ? 0.007 + 0.012 * n.v : (0.013 + 0.034 * n.v) * (n.m < 48 ? 1.35 : n.m > 76 ? 0.8 : 1)) * breathe * (1 + 0.9 * flash) * (1 + 0.35 * clamp(age / 6)), long = n.kind === 4 ? size : size + (radius(age) - radius(age - held)) * 0.5, x = n.kind === 2 ? Math.max(long, size * 1.7) : n.kind === 3 ? size * 1.5 : long, y = n.kind === 2 ? size * 0.75 : n.kind === 3 ? size * 1.5 : size;
      A.aPos.array.set([a[0], a[1], 0, Math.atan2(a[1], a[0]) + (n.kind === 3 ? T * 0.3 + n.id : 0)], i * 4); A.aLook.array.set([x, y, n.kind, on ? 1 : 0], i * 4); const C = n.p.color, l = (0.35 + 0.9 * n.v) * (n.kind ? 1 : 0.7) * fade * (1 + 3.2 * flash + (on ? 0.7 : 0)); A.aCol.array.set([C.r + 0.25 * flash, C.g + 0.25 * flash, C.b + 0.25 * flash, l], i * 4); i++; const side = a[0] > 0 ? 3 : 0, z = l * size; mean[side] += C.r * z; mean[side + 1] += C.g * z; mean[side + 2] += C.b * z;
    }
    G.instanceCount = i; for (const q of ['aPos', 'aLook', 'aCol']) A[q].needsUpdate = true; for (let c = 0; c < 6; c++) this.mean[c] = 0.03 * [this.key.r, this.key.g, this.key.b][c % 3] * (1 + 2 * this.loud) + Math.min(0.35, mean[c] * 0.25);

    const R = this.R, was = R.getRenderTarget(), sh = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(this.rt); R.render(this.scene, this.cam); R.setRenderTarget(was); R.shadowMap.autoUpdate = sh;
  }
  dispose() { this.scene.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); this.rt.dispose(); }
}
