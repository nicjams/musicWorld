// The audience: thousands of simple figures, with detailed ones swapped in around the camera. They sway, and put their
// hands up when the band is cooking.
import * as THREE from 'three';
import { Clay, fan } from './clay.js';

const SHIRTS = ['#23262e', '#2f3440', '#3b2a2a', '#7a2f2f', '#8f5b34', '#c9b48a', '#46623f', '#2c4a6b', '#5a7fa3', '#d5d2c8', '#6a3f72', '#a83f55', '#d08a3a', '#1f4f4f', '#e8e4da', '#15161a'];
const NEAR = 260;

function mini(standing) { // about 40 triangles
  const c = new Clay(), hip = standing ? 0.86 : 0.46; c.as(0).bar('#fff', [0, hip, 0], [0, hip + 0.56, 0], 0.16, 0.2, 5); c.as(1).box('#fff', 0.17, 0.24, 0.18, 0, hip + 0.74, 0); c.as(3).box('#fff', 0.19, 0.12, 0.2, 0, hip + 0.87, 0.02);
  if (standing) c.as(2).box('#fff', 0.28, hip, 0.17, 0, hip / 2, 0); else c.as(2).box('#fff', 0.32, 0.14, 0.44, 0, hip, -0.2);
  if (standing) for (const x of [-1, 1]) c.as(1, x).box('#fff', 0.07, 0.5, 0.08, 0.25 * x, hip + 0.28, -0.03);
  return c.build();
}

function material(u, near, sit) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: u.uT, uBeat: u.uBeat, uEnergy: u.uEnergy, uMove: u.uMove, uCam: u.uCam, uNear: u.uNear });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aPart, aArm; uniform float uT,uBeat,uEnergy,uMove,uNear; uniform vec3 uCam; float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`)
      .replace('#include <color_vertex>', `#include <color_vertex>
      vec2 ip=instanceMatrix[3].xz; float h1=hsh(ip), h2=hsh(ip+3.7), h3=hsh(ip+9.1);
      if(aPart>2.5) vColor=mix(vec3(.018,.012,.009),mix(vec3(.12,.06,.025),vec3(.42,.3,.14),step(.8,h2)),step(.45,h3)); else if(aPart>1.5) vColor=mix(vec3(.02,.025,.04),vec3(.05,.08,.15),h2); else if(aPart>.5) vColor=mix(vec3(.62,.36,.23),vec3(.13,.06,.035),h1*h1);`)
      .replace('#include <begin_vertex>', `vec3 transformed=position; float rh=hsh(instanceMatrix[3].xz+1.3), ph=rh*6.283, up=step(1.-.3*uEnergy*uMove,hsh(instanceMatrix[3].xz+5.1));
      ${sit ? '' : `if(abs(aArm)>.5){ vec2 q=transformed.yz-vec2(1.36,0.); float a=-up*(2.5+.35*sin(uBeat*3.14159+ph)); float c=cos(a),sn=sin(a); transformed.yz=vec2(c*q.x-sn*q.y,sn*q.x+c*q.y)+vec2(1.36,0.); }`}
      float k=uMove*${sit ? '.25' : '1.'}*(.35+.65*uEnergy); transformed.y+=k*.045*abs(sin(uBeat*3.14159*.5+ph*.12))*smoothstep(.1,.6,position.y); transformed.x+=k*.05*sin(uBeat*1.5708+ph)*position.y; transformed.z+=k*.03*sin(uBeat*3.14159+ph*1.7)*position.y;
      float dc=distance(instanceMatrix[3].xyz+vec3(0.,1.,0.),uCam); vec2 go=normalize(vec2(0.,-2.5)-uCam.xz), rel=instanceMatrix[3].xz-uCam.xz; float al=dot(rel,go), pe=abs(rel.x*go.y-rel.y*go.x), hy=instanceMatrix[3].y+1.5-uCam.y; float gap=1.-step(0.,al)*step(al,4.2)*step(pe,.34+.05*al)*step(-1.3,hy)*step(hy,1.6); float me=1.-step(length(rel),.8)*step(-2.2,hy)*step(hy,1.8); transformed*=gap*me*${near ? 'step(dc,uNear)' : 'step(uNear,dc)'};`);
  };
  m.customProgramCacheKey = () => 'fan' + near + sit; return m;
}

export class Crowd {
  constructor(list, u, cap, r) {
    this.group = new THREE.Group(); for (let i = list.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0;[list[i], list[j]] = [list[j], list[i]]; }
    this.total = list.length; if (list.length > cap) list = list.slice(0, cap); this.u = u; this.level = 1; this.last = new THREE.Vector3(1e9, 0, 0);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    this.sets = [true, false].map((stand) => {
      const L = list.filter((f) => f[4] === stand); if (!L.length) return null;
      const far = new THREE.InstancedMesh(mini(stand), material(u, false, !stand), L.length), near = new THREE.InstancedMesh(fan(stand, true), material(u, true, !stand), NEAR), cols = L.map(() => SHIRTS[(r() * SHIRTS.length) | 0]);
      L.forEach((f, i) => { far.setMatrixAt(i, M.compose(p.set(f[0], f[1], f[2]), q.setFromAxisAngle(Y, f[3]), s.setScalar(f[5]))); far.setColorAt(i, c.set(cols[i])); }); near.setColorAt(0, c); near.count = 0;
      for (const m of [far, near]) { m.frustumCulled = false; m.receiveShadow = true; this.group.add(m); } return { L, far, near, cols };
    }).filter(Boolean);
  }
  set(level) { this.level = level; for (const s of this.sets) { s.far.count = Math.round(s.L.length * level); s.near.count = 0; } this.last.x = 1e9; }
  /** Refill the detailed figures when the camera has moved. */
  update(cam, dense) {
    if (this.last.distanceTo(cam) < 1) return; this.last.copy(cam); const M = new THREE.Matrix4(), c = new THREE.Color(); let R = dense ? 9 : 15;
    const pick = this.sets.map((s) => { const n = s.far.count, a = []; for (let i = 0; i < n; i++) { const f = s.L[i], d = (f[0] - cam.x) ** 2 + (f[1] + 1 - cam.y) ** 2 + (f[2] - cam.z) ** 2; if (d < (R + 1.5) ** 2) a.push([d, i]); } a.sort((x, y) => x[0] - y[0]); if (a.length > NEAR) R = Math.min(R, Math.sqrt(a[NEAR][0]) - 1.1); return a; });
    this.u.uNear.value = Math.max(2, R); this.sets.forEach((s, k) => { const a = pick[k].slice(0, NEAR); a.forEach(([, i], j) => { s.far.getMatrixAt(i, M); s.near.setMatrixAt(j, M); s.near.setColorAt(j, c.set(s.cols[i])); }); s.near.count = a.length; s.near.instanceMatrix.needsUpdate = true; s.near.instanceColor.needsUpdate = true; });
  }
}
