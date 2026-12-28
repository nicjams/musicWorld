// Nic's ten "Dead & Co · Sphere" scenes (vendor/deadSphere.js) as materials for a dome. Each scene colours a direction, so
// the dome shows what a viewer at the best seat would see in that direction.
import * as THREE from 'three';
import { HEAD, SPHERES } from '../vendor/deadSphere.js';
export { SPHERES };

export function sphereMaterial(id, u, eye, gain = 1, cutout = '') {
  const S = SPHERES.find((s) => s.id === id), listeners = {}, vals = { speed: { value: 1 }, bpm: { value: 110 }, ...structuredClone(S.controls) }, $ = (k) => { const v = vals[k] ||= { value: 0 }; v.addEventListener ||= (e, f) => { listeners[k] = f; }; return v; }; let cfg = {};
  S.make({ $, num: (k) => Number($(k).value), on: (k) => !!$(k).checked, mirror: (k, v) => { $(k).value = v; }, startSphere: (c) => { cfg = c; } });
  const own = Object.fromEntries(Object.entries(cfg.uniforms || {}).map(([k, f]) => { const v = f(); return [k, { value: Array.isArray(v) ? (v.length === 2 ? new THREE.Vector2(...v) : new THREE.Vector3(...v)) : v }]; }));
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uCamRot: { value: new THREE.Matrix3() }, uFov: { value: 1 }, uLens: { value: 0 }, uPix: { value: 0.001 }, uTime: u.uT, uSceneTime: { value: 0 }, uBeat: u.uBeat, uPulse: u.uKick, uLevel: u.uEnergy, uHue: { value: 0 }, uTrip: { value: 0.1 }, uFlash: { value: 0 }, uBolt: { value: new THREE.Vector2(0, 1) }, uEye: { value: new THREE.Vector3(...eye) }, uGain: { value: gain }, uDim: { value: 1 }, uTurn0: { value: (cfg.yaw || 0) * Math.PI / 180 }, ...own },
    vertexShader: 'out vec3 vW; out vec3 vL; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vL=position; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HEAD}\nin vec3 vW; in vec3 vL; uniform vec3 uEye; uniform float uGain,uDim,uTurn0;\n${cfg.glsl}\nvoid main(){ ${cutout} vec3 d=normalize(vW-uEye); { float c=cos(uTurn0),s=sin(uTurn0); d=vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z); } gPix=length(fwidth(d))*.7; vec3 q=d*1.7+vec3(0.,uTime*.05,0.); d=normalize(d+(vec3(vnoise3(q),vnoise3(q+17.3),vnoise3(q+41.9))-.5)*uTrip*.25); vec3 c=max(scene(d,uSceneTime),0.); c=pow(min(c,vec3(1.)),vec3(2.2)); fragColor=vec4(c*uGain*uDim,1.); }` });
  let time = 0; m.userData = { name: S.name, tick(dt) { time += dt; m.uniforms.uSceneTime.value = time; cfg.onFrame?.({ sceneTime: time }, dt); for (const [k, f] of Object.entries(cfg.uniforms || {})) { const v = f(); if (typeof v === 'number') own[k].value = v; } } }; return m;
}
