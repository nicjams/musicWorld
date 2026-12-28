// Light from hidden lamps (coves, footlights, coloured floods up a tree). The lamps never move, so what they do to every
// half-meter or so of air is worked out once, when the venue is built, and kept in small 3D textures: how much light arrives
// with the house lights down, how much with them up, how much of it follows the show's three colours, and from which side it
// comes. Shading a pixel is then four lookups however many lamps there are. No shadows.
// Mirror balls throw moving dots over whatever they can reach.
import * as THREE from 'three';

const half = THREE.DataUtils.toHalfFloat;
/** L: [{ at, r: reach in meters, color, E: brightness, dark: share left when the house lights are down, day: share when they are up,
 *  show: how far (0..1) the colour follows the light show, of: which of its colours }]. mirror: light the -x side the same as
 *  the +x side. balls: [{ at, r, color, E }]. Call it last in build(), when everything has been added. */
export function bake(k, L, { mirror = false, balls = [], cell = 0.8 } = {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const l of L) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], l.at[i] - 2.2 * l.r); hi[i] = Math.max(hi[i], l.at[i] + 2.2 * l.r); } if (mirror) lo[0] = -cell; lo[1] = Math.max(lo[1], -3);
  while ((hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]) / cell ** 3 > 160000) cell *= 1.05; const n = lo.map((v, i) => Math.max(2, Math.ceil((hi[i] - v) / cell))), N = n[0] * n[1] * n[2], D = Array.from({ length: 4 }, () => new Uint16Array(N * 4)), one = half(1);
  const lamps = L.map((l) => { const c = new THREE.Color(l.color), s = l.show || 0, dk = l.dark ?? 1; return { p: l.at, w: 3 / (l.r * l.r), dark: [c.r, c.g, c.b].map((v) => v * l.E * dk * (1 - s)), day: [c.r, c.g, c.b].map((v) => v * l.E * (l.day ?? 1)), sh: l.E * dk * s, of: l.of ?? 1, lum: l.E * (0.3 * c.r + 0.5 * c.g + 0.3 * c.b + 0.15) }; }), a = new Float64Array(12);
  for (let z = 0, o = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++, o += 4) {
    a.fill(0); const X = lo[0] + (x + 0.5) * (hi[0] - lo[0]) / n[0], Y = lo[1] + (y + 0.5) * (hi[1] - lo[1]) / n[1], Z = lo[2] + (z + 0.5) * (hi[2] - lo[2]) / n[2]; let S = 0;
    for (const l of lamps) { const dx = l.p[0] - X, dy = l.p[1] - Y, dz = l.p[2] - Z, q = dx * dx + dy * dy + dz * dz; let f = 1 / (1 + q * l.w); f *= f; if (f < 0.002) continue; a[0] += f * l.dark[0]; a[1] += f * l.dark[1]; a[2] += f * l.dark[2]; a[3] += f * l.day[0]; a[4] += f * l.day[1]; a[5] += f * l.day[2]; a[6 + l.of] += f * l.sh; const m = f * l.lum / Math.sqrt(q + 0.05); a[9] += dx * m; a[10] += dy * m; a[11] += dz * m; S += f * l.lum; }
    for (let t = 0; t < 4; t++) { const e = t === 3 ? 1 / (S + 1e-6) : 1; for (let i = 0; i < 3; i++) D[t][o + i] = half(a[t * 3 + i] * e); D[t][o + 3] = one; }
  }
  const T = D.map((d) => { const t = new THREE.Data3DTexture(d, ...n); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; });
  const b = balls.length, pulse = { value: 1 }, on = { value: 1 }, seen = new Set(), key = `baked${b}-${mirror}`, uniforms = { fDark: { value: T[0] }, fDay: { value: T[1] }, fShow: { value: T[2] }, fDir: { value: T[3] }, fLo: { value: new THREE.Vector3(...lo) }, fSize: { value: new THREE.Vector3(...hi.map((v, i) => 1 / (v - lo[i]))) }, fHouse: k.u.uDay, fA: k.u.uA, fE: k.u.uB, fF: k.u.uC, fPulse: pulse, ...(b ? { fB: { value: balls.map((l) => new THREE.Vector4(...l.at, 1 / (l.r * l.r))) }, fD: { value: balls.map((l) => new THREE.Color(l.color).multiplyScalar(l.E)) }, fT: k.u.uT, fOn: on } : {}) };
  const patch = (m) => { if (!m?.isMeshStandardMaterial || seen.has(m)) return; seen.add(m); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFx;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec4 fw = vec4(position, 1.);\n#ifdef USE_INSTANCING\n fw = instanceMatrix * fw;\n#endif\n vFx = (modelMatrix * fw).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler3D; varying vec3 vFx; uniform sampler3D fDark, fDay, fShow, fDir; uniform vec3 fLo, fSize, fA, fE, fF; uniform float fHouse, fPulse; ${b ? `uniform vec4 fB[${b}]; uniform vec3 fD[${b}]; uniform float fT, fOn; float fh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }` : ''}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 fn = inverseTransformDirection(normal, viewMatrix), fv = normalize(cameraPosition - vFx), fp = vFx; ${mirror ? 'float sx = fp.x < 0. ? -1. : 1.; fn.x *= sx; fv.x *= sx; fp.x = abs(fp.x);' : ''}
        vec3 uv3 = (fp - fLo) * fSize, w = texture(fShow, uv3).rgb, col = mix(texture(fDark, uv3).rgb + (w.x * fA + w.y * fE + w.z * fF) * fPulse, texture(fDay, uv3).rgb, fHouse), dir = texture(fDir, uv3).rgb;
        float len = length(dir) + 1e-4; vec3 d0 = dir / len; float lit = .2 + .8 * mix(.3, max(0., dot(fn, d0)), min(1., len * 1.15)), sp = 0.; if (metalnessFactor > .1) { float h = max(0., dot(fn, normalize(d0 + fv))); h *= h; h *= h; h *= h; sp = h * h * len * metalnessFactor * 1.4; }
        vec3 sum = col * (lit + sp);
        ${b ? `for (int i = 0; i < ${b}; i++) { vec3 d = vFx - fB[i].xyz; float q = dot(d, d); if (q * fB[i].w > 5.) continue; d *= inversesqrt(q + 1e-4); float a = fT * .22 * (i == 1 ? -1. : 1.), c = cos(a), z = sin(a); d.xz = mat2(c, z, -z, c) * d.xz; float el = asin(clamp(d.y, -1., 1.)) * 22., ro = floor(el), m = max(5., floor(138. * cos((ro + .5) / 22.))), u = (atan(d.z, d.x) / 6.28318 + .5) * m; vec2 id = vec2(floor(u), ro); float h = fh(id + 3.7); if (h < .42) continue; float e = length((vec2(fract(u), fract(el)) - .5) * vec2(1., .8) - (vec2(fh(id), fh(id + 9.1)) - .5) * .4); sum += fD[i] * fOn * smoothstep(.24, .13, e) * (.4 + .8 * fh(id + 1.3)) / (1. + q * fB[i].w * 3.); }` : ''}
        totalEmissiveRadiance += diffuseColor.rgb * sum; }`);
  }; m.customProgramCacheKey = () => key; };
  for (const m of k.mats.values()) patch(m); for (const m of k.geos.keys()) patch(m); k.group.traverse((o) => { for (const m of [o.material].flat()) patch(m); });
  (k.trash ||= []).push(...T); k.tick((t, p, { kick, energy }) => { const d = k.u.uDay.value; on.value = Math.max(0, 1 - 1.5 * d); pulse.value = 1 + 0.35 * kick * energy * (1 - d); });
}
