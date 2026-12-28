import {edges} from './edges.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Kit } from './kit.js';
import { rng } from './tex.js';
import { Crowd } from './crowd.js';
import { Rig, PALETTES, SHOWS, SCENES, SCENE_CATS } from './lights.js';
import { startApi, emit } from './api.js';
import { surfaces } from './surfaces.js';
import { Sound, STYLES } from './audio.js';
import { VENUES, GROUPS } from './venues/index.js';

const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), V3 = (...a) => new THREE.Vector3(...a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (k) => k * k * k * (k * (6 * k - 15) + 10);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('musicWorld.venues.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('musicWorld.venues.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const phone = matchMedia('(pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- renderer ----
const canvas = $('#stage'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(65, 1, 0.08, 2200);
R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = true;
const u = { uT: { value: 0 }, uBeat: { value: 0 }, uKick: { value: 0 }, uEnergy: { value: 0.5 }, uMove: { value: 1 }, uCam: { value: V3() }, uNear: { value: 12 }, uDay: { value: 0 }, uOn: { value: 1 }, uForce: { value: -1 }, uPx: { value: 800 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uBands: { value: new THREE.Vector4(0.3, 0.3, 0.3, 0.3) } };
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1), key = new THREE.DirectionalLight(0xffffff, 1); key.shadow.mapSize.set(phone ? 2048 : 4096, phone ? 2048 : 4096); key.castShadow = true; key.shadow.autoUpdate = false; key.shadow.bias = -0.0005; scene.add(hemi, key, key.target);
const pool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffffff, 0, 0, 2); scene.add(l); return l; });
{ const s = new THREE.Scene(), b = (c, i, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); }; b('#20222a', 1, 20, 12, 20, 0, 0, 0); b('#fff0dd', 7, 7, 0.1, 5, 0, 5.8, 0); b('#ffcf9a', 4, 0.1, 5, 4, -9.8, 1, 0); b('#a9c4ff', 4, 0.1, 5, 4, 9.8, 1, 2); const p = new THREE.PMREMGenerator(R); scene.environment = p.fromScene(s, 0.04).texture; p.dispose(); }
const composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.62, 1.0); composer.addPass(new RenderPass(scene, camera));
// one invalid pixel would spread through the bloom and black out the frame
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; bvec3 ok=bvec3(c.r>=0.&&c.r<1e5,c.g>=0.&&c.g<1e5,c.b>=0.&&c.b<1e5); gl_FragColor=vec4(ok.r?min(c.r,60.):0.,ok.g?min(c.g,60.):0.,ok.b?min(c.b,60.):0.,1.); }' }));
composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(edges));

// ---- state ----
const S = { venue: null, day: 0, crowd: 0, look: 'auto', pal: 'Designed', visual: 'auto', notes: false, haze: 0.6, sound: false, tour: false, style: 'jam', theme: store.get('theme', null) };
const sound = new Sound(); sound.vol = store.get('vol', 0.8); let world = null, busy = false, ratio = Math.max(1,Math.min(devicePixelRatio, 2));
let quality=store.get('quality','auto'), frames=0;
const detail=document.querySelector('#detail');
if(detail){
  detail.value=quality;
  detail.onchange=()=>{quality=detail.value;store.set('quality',quality);ratio=2;frames=0;size();};
}
const cam = { p: V3(0, 2, 10), yaw: 0, pitch: 0, fov: 65, fly: false, eye: 1.65, go: null, vy: 0, air: false }, keys = new Set();

function dispose(o) { o.traverse((m) => { m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { if (x.map?.isCanvasTexture && !x.userData.key) x.map.dispose(); x.dispose(); } m.shadow?.dispose?.(); if (m.isInstancedMesh) m.dispose(); }); }

export async function open(id, now = false) {
  const v = VENUES.find((x) => x.id === id) || VENUES[0]; if (busy) return; busy = true; document.body.classList.add('loading'); $('#loading b').textContent = v.name; await new Promise((r) => setTimeout(r, now ? 20 : 260));
  if (world) { scene.remove(world.group); dispose(world.group); for (const t of world.k.trash || []) t.dispose(); world = null; }
  const k = new Kit({ uniforms: u, seed: v.id.length * 91 + v.name.charCodeAt(0) }), t0 = performance.now(); k.nth = VENUES.indexOf(v) * 5; v.build(k); const g = new THREE.Group(); g.add(k.finish()); k.surfaces = surfaces(k, k.group, k.outdoor ? 170 : 110); const crowd = new Crowd(k.fans, u, +(Q.get('cap') || (phone ? 9000 : k.cap || 24000)), rng(3)), rig = new Rig(k, u); g.add(crowd.group, rig.group); scene.add(g);
  world = { v, k, crowd, rig, group: g, lamps: k.lamps, build: performance.now() - t0 }; scene.fog = k.fog ? new THREE.FogExp2(k.fog[0], k.fog[1]) : null; scene.background = new THREE.Color(k.bg || '#030305');
  S.venue = v; S.day = v.day ?? 0.12; S.pal = k.pal || v.pal || 'Designed'; S.haze = v.haze ?? 0.6; S.visual = 'auto'; rig.palette(PALETTES[S.pal]); if (S.look !== 'auto') rig.set(S.look, 0); rig.e.m.haze = S.haze; rig.notes.on = S.notes; S.style = v.music; sound.setStyle(v.music); sound.rebase();
  people(); sound.setRoom({ rt: v.ac.rt, v: v.ac.v, near: v.ac.near || 8, wet: v.ac.wet }); setKey(); light(); view(0, true); panel(); history.replaceState(null, '', '#' + v.id); document.title = `${v.name} · Music World`; store.set('last', v.id);
  step(0.016); step(0.016); R.compile(scene, camera); document.body.classList.remove('loading'); busy = false; if (S.sound) sound.cheer(1); window.__ready = v.id; emit('venue', { id: v.id, name: v.name, spots: k.spots.map(({ stand_in, ...p }) => p) });
}
function people() { // how many came: the figures, the cheering, and the line in the panel
  const c = world.crowd, n = Math.round(c.total * S.crowd); c.set(S.crowd); sound.crowd = Math.min(1, c.total / 1500) * S.crowd * (world.v.hush ? 0.15 : 1); $('#crowd').value = S.crowd; $('#seats').textContent = n ? `${n.toLocaleString()} people here` : 'Nobody here yet. Raise Crowd to let people in.';
}
function setKey() { // one shadow-casting light from above (inside: just under the ceiling, so balconies shade what is below them)
  const k = world.k.key || {}, out = world.k.outdoor, w = k.w || 40, d = k.d || w, y = k.y || 12; key.userData = { E: k.E ?? (out ? 3.2 : 0.9), color: new THREE.Color(k.color || (out ? '#fff1dc' : '#ffe3c4')), out }; const c = key.shadow.camera; key.target.position.set(0, 0, k.cz ?? d * 0.3);
  if(k.source)key.position.fromArray(k.source);else if (out) place(); else { key.position.set(w * 0.06, y, (k.cz ?? d * 0.3) - d * 0.08); }
  Object.assign(c, { left: -w / 2, right: w / 2, top: d / 2, bottom: -d / 2, near: 0.05, far: out ? w * 4 : y + 12 }); key.shadow.normalBias = Math.max(w, d) / 2048 * 1.6; key.shadow.radius = out ? 2 : 5; c.updateProjectionMatrix(); key.shadow.needsUpdate = true;
}
function place() { const s = world.k.sun, w = (world.k.key?.w || 200), el = Math.max(0.16, -0.28 + 1.03 * S.day); key.position.copy(key.target.position).add(V3(s[0], el, s[2]).normalize().multiplyScalar(w * 1.6)); key.shadow.needsUpdate = true; }
function light() { // S.day: 0 show, 1 house lights up (or full daylight outside)
  const k = world.k, d = S.day, out = k.outdoor && k.outdoor !== 'space', a = { sky: '#8a93b8', ground: '#2a2420', dark: 0.16, lit: 1.5, ...(k.amb || {}) }; u.uDay.value = d;
  hemi.color.set(a.sky); hemi.groundColor.set(a.ground); if (out) { hemi.color.lerp(new THREE.Color('#bcd4ff'), d); hemi.groundColor.lerp(new THREE.Color('#7a7565'), d); } const up = out ? 1 : 1 + 1.5 * d * d; if (!out) hemi.groundColor.lerp(hemi.color, 0.35 * d * d); hemi.intensity = (a.dark + (a.lit - a.dark) * d ** 1.2) * up; scene.environmentIntensity = 1;
  const dusk = Math.exp(-(((d - 0.42) / 0.16) ** 2)); key.color.copy(key.userData.color); if (out) { key.color.lerp(new THREE.Color('#ff8a4a'), dusk); if (d < 0.2) key.color.set('#8fa6d8'); } key.intensity = out ? (d < 0.2 ? 0.16 : key.userData.E * clamp((d - 0.2) * 1.7, 0.04, 1)) : key.userData.E * (0.05 + 0.95 * d); if (k.keyDark) key.intensity = Math.max(key.intensity, k.keyDark);
  const lamp = 0.16 + 0.84 * d ** 0.8; for (const l of world.lamps) l.m.color.copy(l.c).multiplyScalar(lamp); for (const [m, e] of k.lit || []) m.emissiveIntensity = e * (0.45 + 0.55 * lamp); const H = k.houseLights.slice(0, pool.length); pool.forEach((p, i) => { const h = H[i]; if (!h) { p.intensity = 0; return; } p.position.set(h.x, h.y, h.z); p.color.set(h.color); p.intensity = h.I * Math.max(h.always, 0.06 + 0.94 * d) * up; });
  R.toneMappingExposure = (k.exposure || 1) * (out ? 1 - 0.3 * d : 1.05); bloom.strength = (k.bloom ?? 0.42) * (1 - 0.65 * d); u.uOn.value = k.always ? 1 : clamp(1.25 - 1.05 * d, 0.12, 1); if (scene.fog && k.fogDay) scene.fog.color.set(k.fog[0]).lerp(new THREE.Color(k.fogDay), d);
  scene.traverse((m) => { if (m.material?.isMeshStandardMaterial) m.material.envMapIntensity = (0.05 + 0.3 * d) * (k.env ?? 1); });
}

// ---- moving about ----
function look(at) { const d = at.clone().sub(cam.p); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; }
function fly(to, ms = 1500) { const a = { p: cam.p.clone(), yaw: cam.yaw, pitch: cam.pitch, fov: cam.fov }; to.yaw = a.yaw + Math.atan2(Math.sin(to.yaw - a.yaw), Math.cos(to.yaw - a.yaw)); if (still) ms = 1; cam.go = { a, to, t: 0, ms }; }
function view(i, now) { const v = world.v.views[i]; if (!v) return; const p = V3(...v.at), save = cam.p.clone(), eye = v.eye || 1.65; if (!v.fly) { const g = world.k.ground(p.x, p.z, p.y - eye * scaleAt(p.x, p.z) + 2.3); if (g !== null) p.y = g + eye * scaleAt(p.x, p.z); } cam.p.copy(p); const l = look(V3(...(v.look || [0, 2, -2]))); cam.p.copy(save); const to = { p, ...l, fov: v.fov || 65 }; S.view = i; cam.fly = !!v.fly; cam.eye = v.eye || 1.65; if (now) { Object.assign(cam, { p, yaw: l.yaw, pitch: l.pitch, fov: to.fov, go: null }); } else fly(to); document.querySelectorAll('#views button').forEach((b, j) => b.setAttribute('aria-pressed', j === i)); }
const ray = new THREE.Raycaster();
function goTo(px, py) { // click a place to stand or sit there
  const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), camera); ray.far = 400; const L = []; world.group.traverse((m) => { if (m.userData.solid && !m.material.transparent) L.push(m); }); const h = ray.intersectObjects(L, false)[0]; if (!h) return;
  const n = h.face.normal, p = h.point, y = world.k.ground(p.x, p.z, p.y + 0.6); if (y === null || (Math.abs(n.y) < 0.5 && p.y - y > 1.4)) return; const seat = nearest(p, y), at = seat ? V3(seat[0], seat[1] + 1.22 * scaleAt(p.x, p.z), seat[2]) : V3(p.x, y + 1.65 * scaleAt(p.x, p.z), p.z); cam.eye = seat ? 1.22 : 1.65; cam.fly = false;
  const save = cam.p.clone(); cam.p.copy(at); const l = look(V3(0, (world.k.stageH || 0) + 1.3, -2)); cam.p.copy(save); fly({ p: at, ...(at.z < -0.5 && Math.abs(at.x) < (world.k.stageW || 8) / 2 ? { yaw: Math.PI, pitch: 0.05 } : l), fov: 65 }, 900); mark(-1);
}
function nearest(p, y) { let b = null, bd = 0.55; for (const l of world.k.seats.values()) for (const s of l) { const d = (s[0] - p.x) ** 2 + (s[2] - p.z) ** 2 + (s[1] - y) ** 2 * 4; if (d < bd) { bd = d; b = s; } } return b; }
const scaleAt = (x, z) => world.k.scaleAt ? world.k.scaleAt(x, z) : 1, mark = () => document.querySelectorAll('#views button').forEach((b) => b.setAttribute('aria-pressed', false));
const joy = { x: 0, y: 0 };
function jump() { if (!world || cam.fly || cam.air) return; const sc = scaleAt(cam.p.x, cam.p.z), y = world.k.ground(cam.p.x, cam.p.z, cam.p.y - cam.eye * sc + 0.8); if (y === null) return; cam.go = null; cam.eye = 1.65; cam.p.y = Math.max(cam.p.y, y + 1.65 * sc); cam.vy = 4.3 * sc; cam.air = true; mark(); }
function move(dt) {
  if (cam.go) { cam.air = false; const g = cam.go; g.t = Math.min(1, g.t + dt * 1000 / g.ms); const k = ease(g.t), m = (a, b) => a + (b - a) * k; cam.p.lerpVectors(g.a.p, g.to.p, k); cam.p.y += Math.sin(Math.PI * k) * Math.min(6, g.a.p.distanceTo(g.to.p) * 0.05) * (g.ms > 100); cam.yaw = m(g.a.yaw, g.to.yaw); cam.pitch = m(g.a.pitch, g.to.pitch); cam.fov = m(g.a.fov, g.to.fov); if (g.t >= 1) cam.go = null; return; }
  const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - joy.y, r = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + joy.x, up = (keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0); if (up) cam.fly = true;
  if (f || r || up) { cam.eye = 1.65; mark(); const sc = scaleAt(cam.p.x, cam.p.z), v = (keys.has('shift') ? 3 : 1) * (cam.fly ? 9 : 3.6) * (world.k.pace || 1) * sc * dt, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), cp = cam.fly ? Math.cos(cam.pitch) : 1, d = V3((-s * f * cp + c * r) * v, cam.fly ? (Math.sin(cam.pitch) * f + up) * v : 0, (-c * f * cp - s * r) * v);
    if (cam.fly) { cam.p.add(d); const R0 = world.k.limit || 120; cam.p.x = clamp(cam.p.x, -R0, R0); cam.p.z = clamp(cam.p.z, -R0, R0); cam.p.y = clamp(cam.p.y, 0.3, R0); const g = world.k.ground(cam.p.x, cam.p.z, cam.p.y); if (g !== null) cam.p.y = Math.max(cam.p.y, g + 0.3); }
    else { const feet = cam.p.y - 1.65 * sc, ok = (x, z) => { const y = world.k.ground(x, z, feet + 0.75); return y !== null && feet - y < (cam.air ? 3 : 1.6); }; if (ok(cam.p.x + d.x, cam.p.z + d.z)) { cam.p.x += d.x; cam.p.z += d.z; } else if (ok(cam.p.x + d.x, cam.p.z)) cam.p.x += d.x; else if (ok(cam.p.x, cam.p.z + d.z)) cam.p.z += d.z; }
  }
  if (cam.fly) cam.air = false;
  if (cam.air) { // in the middle of a jump: up, over and down onto whatever is underneath
    const sc = scaleAt(cam.p.x, cam.p.z), g = 9.8 * (world.k.gravity ?? 1) * sc; cam.p.y += cam.vy * dt - g * dt * dt / 2; cam.vy -= g * dt; const y = world.k.ground(cam.p.x, cam.p.z, cam.p.y - cam.eye * sc + 0.8); if (cam.vy < 0 && y !== null && cam.p.y <= y + cam.eye * sc) { cam.p.y = y + cam.eye * sc; cam.air = false; } return;
  }
  if (!cam.fly) { const sc = scaleAt(cam.p.x, cam.p.z), y = world.k.ground(cam.p.x, cam.p.z, cam.p.y - cam.eye * sc + 0.8); if (y !== null) cam.p.y += (y + cam.eye * sc - cam.p.y) * Math.min(1, dt * 9); }
}

// ---- frame ----
let last = 0, slow = 0, tourT = 0;
function step(dt) {
  if (!world) return; u.uT.value += dt; move(dt); const t = u.uT.value, beat = sound.beat(), kick = sound.kick(), E = sound.energy(); u.uBeat.value = beat; u.uKick.value = kick; u.uEnergy.value = E; u.uMove.value = (still ? 0.15 : 1) * (world.v.hush ? 0.06 : 1) * (1 - 0.6 * S.day);
  const drift = S.tour && !cam.go && !still ? 1 : 0; camera.position.copy(cam.p); camera.rotation.set(cam.pitch + drift * 0.02 * Math.sin(t * 0.31), cam.yaw + drift * 0.07 * Math.sin(t * 0.23), 0, 'YXZ'); const asp = camera.aspect; camera.fov = asp < 1 ? Math.min(95, cam.fov * (1 + (1 - asp) * 0.45)) : cam.fov; const sc = scaleAt(cam.p.x, cam.p.z); camera.near = Math.max(0.004, 0.08 * sc); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); u.uCam.value.copy(cam.p); u.uPx.value = R.domElement.height / 2;
  world.crowd.update(cam.p, world.crowd.total > 6000); world.rig.px = { x: R.domElement.width, y: R.domElement.height }; world.rig.update(dt, t, beat, kick, E, u.uOn.value, cam.p, sound.bpm); for (const f of world.k.ticks) f(t, cam.p, { beat, kick, energy: E, dt });
  if (S.sound) { const d = V3(0, 1, -2).sub(cam.p), a = Math.atan2(-d.x, -d.z) - cam.yaw; sound.hear(d.length() / sc, -Math.sin(a)); const b = sound.bands; u.uBands.value.set(b.x, b.y, b.z, b.w); } else u.uBands.value.set(0.25 + 0.55 * kick, 0.3 + 0.3 * kick, 0.25 + 0.2 * Math.sin(t * 2) ** 2, 0.2 + 0.2 * Math.sin(t * 3.1) ** 2);
  if (S.tour) { tourT += dt; if (tourT > 11) { tourT = 0; const n = world.v.views.length; if ((S.view ?? 0) + 1 < n) view((S.view ?? 0) + 1); else open(VENUES[(VENUES.indexOf(world.v) + 1) % VENUES.length].id); } }
}
function frame(ms) { requestAnimationFrame(frame); const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms; if (document.hidden || canvas.parentElement?.hasAttribute('data-covered')) return; step(dt); composer.render(dt); if (busy || Q.has('shot') || quality!=='auto')return;
  slow=slow*.95+dt*.05;
  if(++frames<100)return;
  frames=0;
  const target=slow>.029?ratio-.25:slow<.018?ratio+.25:ratio;
  const next=Math.max(1,Math.min(maxRatio(),target));
  if(Math.abs(next-ratio)>.02){ratio=next;size();}
}
function maxRatio(){
  const pixels=canvas.clientWidth*canvas.clientHeight||1;
  const cap=quality==='high'?2:Math.max(1.25,Math.min(2,devicePixelRatio));
  return Math.max(1,Math.min(cap,Math.sqrt(4200000/pixels)));
}
function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  ratio=quality==='high'?maxRatio():Math.min(ratio,maxRatio());
  R.setPixelRatio(ratio); R.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; }
new ResizeObserver(size).observe(canvas);

// ---- panel ----
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function panel() {
  const v = S.venue; $('#name').textContent = v.name; $('#place').textContent = v.place; $('#blurb').textContent = v.blurb; $('#facts').innerHTML = [...v.facts, ['Reverberation', `${v.ac.rt[1].toFixed(1)} s`]].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
  $('#views').innerHTML = v.views.map((x, i) => `<button type="button" aria-pressed="${i === 0}">${esc(x.name)}</button>`).join(''); $('#views').querySelectorAll('button').forEach((b, i) => { b.onclick = () => view(i); });
  $('#day').value = S.day; $('#daylabel').textContent = world.k.outdoor && world.k.outdoor !== 'space' ? 'Time of day' : 'House lights'; $('#haze').value = S.haze; $('#look').value = S.look; $('#style').value = S.style; $('#pal').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === S.pal)); $('#rig').hidden = !world.rig.L.length; $('#screens').hidden = !world.k.visuals; if (world.k.visuals) $('#visual').innerHTML = '<option value="auto">Take turns</option>' + world.k.visuals.map(([a, b]) => `<option value="${a}">${esc(b)}</option>`).join('');
  document.querySelectorAll('#list a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.id === v.id)); const cur = document.querySelector('#list a[aria-current]'); if (cur) { const L = $('#list'), t = cur.offsetTop - L.offsetTop; if (t < L.scrollTop || t > L.scrollTop + L.clientHeight - 40) L.scrollTop = t - L.clientHeight / 2; } 
}
$('#list').innerHTML = GROUPS.map(([g, t]) => `<h3>${t}</h3>` + VENUES.filter((v) => v.group === g).map((v) => `<a href="#${v.id}" data-id="${v.id}"><span>${esc(v.name)}</span><small>${esc(v.short || v.place)}</small></a>`).join('')).join('');
$('#list').onclick = (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); open(a.dataset.id); if (innerWidth < 760) fold(true); } }; addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id && id !== S.venue?.id) open(id); });
const group = (l, o) => `<optgroup label="${l}">${o.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join('')}</optgroup>`;
$('#look').innerHTML = '<option value="auto">Follow the band</option>' + group('Shows', SHOWS.map((s) => ['show:' + s.id, s.name])) + Object.entries(SCENE_CATS).filter(([c]) => c !== 'all').map(([c, n]) => group(n, SCENES.filter((s) => s.cat === c).map((s) => [s.id, s.name]))).join('');
$('#pads').innerHTML = SCENES.map((s) => `<button type="button" data-s="${s.id}" title="${esc(s.name)}" aria-label="${esc(s.name)}"><img src="vendor/lightDesigner/scenes/${s.id}.webp" alt="" loading="lazy" width="66" height="42"></button>`).join('');
export function lights(mode, fade) { S.look = mode; world.rig.set(mode, fade); $('#look').value = mode; $('#pads').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === mode)); emit('lights', { mode }); }
$('#pads').onclick = (e) => { const b = e.target.closest('button'); if (b) lights(b.dataset.s, 2); };
const M = () => world.rig.e.m, hold = (id, f) => { const b = $(id), up = () => f(false); b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); f(true); }; b.onpointerup = b.onpointercancel = up; b.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); f(true); } }; b.onkeyup = b.onblur = up; };
const flash = (v) => { M().flash = v ? 1 : 0; }, strobe = (v) => { M().strobeHold = v; }, black = (v) => { M().blackout = v; $('#black').setAttribute('aria-pressed', v); }; hold('#flash', flash); hold('#strobe', strobe); $('#black').onclick = () => black(!M().blackout);
const notes = (v) => { S.notes = v; world.rig.notes.on = v; if (!v) world.rig.notes.allOff(); $('#notes').checked = v; }; $('#notes').onchange = (e) => { notes(e.target.checked); if (S.notes) api.midi(); };
sound.onnote = (m, v, ch, d) => { if (!S.notes) return; const N = world.rig.notes; N.noteOn(m, clamp(v, 0.05, 1) * 127, ch, 'band'); setTimeout(() => N.noteOff(m, ch, 'band'), d * 1000); };
$('#visual').onchange = (e) => { S.visual = e.target.value; world.k.visual(S.visual); }; $('#style').innerHTML = Object.entries(STYLES).map(([k, s]) => `<option value="${k}">${s.name}</option>`).join('');
$('#pal').innerHTML = Object.entries(PALETTES).map(([k, c]) => `<button type="button" data-p="${k}" title="${k === 'Designed' ? 'As designed' : k}" aria-label="${k === 'Designed' ? 'As designed' : k} colours" style="background:${c ? `linear-gradient(120deg,${c.join(',')})` : 'conic-gradient(#ff1030,#ffbb3a,#10ff48,#00d8ff,#5200ff,#ff00c8,#ff1030)'}"></button>`).join('');
$('#pal').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.pal = b.dataset.p; world.rig.palette(PALETTES[S.pal]); $('#pal').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); };
$('#look').onchange = (e) => lights(e.target.value); $('#haze').oninput = (e) => { S.haze = world.rig.e.m.haze = +e.target.value; }; $('#day').oninput = (e) => { S.day = +e.target.value; light(); if (world.k.outdoor) place(); };
$('#crowd').oninput = (e) => { S.crowd = +e.target.value; people(); }; $('#style').onchange = (e) => { S.style = e.target.value; sound.setStyle(S.style); }; $('#vol').value = sound.vol; $('#vol').oninput = (e) => { sound.volume(+e.target.value); store.set('vol', +e.target.value); };
async function toggleSound() { S.sound = !S.sound; if (S.sound) await sound.play(); else sound.stop(); $('#play').setAttribute('aria-pressed', S.sound); $('#play span').textContent = S.sound ? 'Stop the band' : 'Play the band'; }
$('#play').onclick = toggleSound; const tour = (v) => { S.tour = v; tourT = 0; $('#tour').setAttribute('aria-pressed', v); }; $('#tour').onclick = () => tour(!S.tour);
const fold = (v) => { document.body.classList.toggle('folded', v); $('#fold').setAttribute('aria-expanded', !v); $('#fold').setAttribute('aria-label', v ? 'Show the panel' : 'Hide the panel'); setTimeout(size, 20); }; $('#fold').onclick = () => fold(!document.body.classList.contains('folded'));
function theme(t) { const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; $('#theme').textContent = dark ? 'Light panel' : 'Dark panel'; } theme(S.theme); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => theme(S.theme)); $('#theme').onclick = () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store.set('theme', S.theme); theme(S.theme); };
$('#prev').onclick = () => hop(-1); $('#next').onclick = () => hop(1); const hop = (d) => open(VENUES[(VENUES.indexOf(S.venue) + d + VENUES.length) % VENUES.length].id);

// ---- input ----
const P = new Map(); let moved = 0, pinch = 0;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = P.size > 1 ? 99 : 0; pinch = 0; canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.fov = clamp(cam.fov * pinch / d, 12, 95); pinch = d; return; } if (moved < 5) return; cam.go = null; const k = cam.fov / 65 * 0.0032 * (e.pointerType === 'touch' ? 1 : -1); /* a mouse turns your head the way it moves; a finger pulls the scene along */ cam.yaw += dx * k; cam.pitch = clamp(cam.pitch + dy * k, -1.5, 1.5); });
const lift = (e) => { if (P.delete(e.pointerId) && moved < 5 && e.type === 'pointerup' && !busy) goTo(e.clientX, e.clientY); pinch = 0; }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.go = null; cam.fov = clamp(cam.fov * Math.exp(e.deltaY * 0.0012), 12, 95); }, { passive: false });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; const k = e.key.toLowerCase(); if (e.target.type === 'range' && k.startsWith('arrow')) return; if (k === ' ') { if (e.target.closest?.('button, a, [role=button]')) return; e.preventDefault(); if (!e.repeat) jump(); } else if (/^[1-9]$/.test(k)) view(+k - 1); else if (k === 'f') { cam.fly = !cam.fly; } else if (k === 'p') toggleSound(); else if (k === 't') tour(!S.tour); else if (k === 'x') flash(true); else if (k === 'z') strobe(true); else if (k === 'b') black(!M().blackout); else if (k === 'l') lights('auto'); else if (k === 'h') fold(!document.body.classList.contains('folded')); else if (k === ']') hop(1); else if (k === '[') hop(-1); else { if (k.startsWith('arrow')) e.preventDefault(); if ('wasdqe'.includes(k) || k.startsWith('arrow') || k === 'shift') { keys.add(k); if (k !== 'shift') cam.go = null; } } });
addEventListener('click', (e) => { if (e.detail && e.target.closest?.('aside button')) canvas.focus({ preventScroll: true }); }); // after a mouse click on the panel the keys go back to walking and jumping
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (k === 'x') flash(false); if (k === 'z') strobe(false); }); addEventListener('blur', () => keys.clear());
{ const j = $('#joy'), n = j.firstElementChild; const set = (e) => { const r = j.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); joy.x = x / l; joy.y = y / l; n.style.transform = `translate(${joy.x * 28}px,${joy.y * 28}px)`; }; j.onpointerdown = (e) => { j.setPointerCapture(e.pointerId); cam.go = null; set(e); }; j.onpointermove = (e) => { if (j.hasPointerCapture(e.pointerId)) set(e); }; j.onpointerup = j.onpointercancel = () => { joy.x = joy.y = 0; n.style.transform = ''; }; }

window.__venues = { relight(){setKey();light();}, draw() { composer.render(0.016); }, S, cam, open, view, light, step, sound, VENUES, THREE, R, scene, get world() { return world; }, set: (o) => { Object.assign(S, o); if ('day' in o) { light(); if (world.k.outdoor) place(); } if ('crowd' in o) people(); if ('look' in o) lights(o.look, 0.1); if ('visual' in o) world.k.visual?.(o.visual); }, warp(b) { sound.t0 = sound.now() - b * 60 / sound.bpm; } };
const api = startApi({ get world() { return world; }, S, sound, open, lights, notes, black, flash, strobe, VENUES });
if (innerWidth < 760) fold(true); size(); await open(location.hash.slice(1) || Q.get('v') || 'atrium', true); requestAnimationFrame(frame);
