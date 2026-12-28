// Paint for the violin: varnished spruce and maple, drawn once per varnish on canvases.
import * as THREE from 'three';
import { mm, shapeOf, VIOLIN } from './violin.js';

// base = the varnish over the wood, deep = where it lies thick, worn = where it has been played away
export const VARNISH = {
  cremona: { name: 'Cremona gold', base: '#bf6a1e', deep: '#6e2a0b', worn: '#dc9c4a', dot: '#c8732a' },
  red: { name: 'Venetian red', base: '#9c3413', deep: '#4c0f07', worn: '#c9672b', dot: '#a5381a' },
  old: { name: 'Old brown', base: '#7a4119', deep: '#2f1507', worn: '#b27a3c', dot: '#7a4420' },
  honey: { name: 'Honey', base: '#d99a45', deep: '#a05a1c', worn: '#ebc07c', dot: '#dba04f' },
};
const W = 2160, H = 1290;                                  // pixels; the violin's plates have 6000 to the meter, so this covers 360 x 215 mm
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, color = true) => { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/** The f-hole's line for the treble side: [t, y, half width] in mm. */
function fLine() {
  const segs = [[[168.5, 23.2], [162.5, 22.5], [156.8, 27], [160.8, 32.2]], [[160.8, 32.2], [168, 40], [184, 35.8], [195.5, 38.8]], [[195.5, 38.8], [207, 41.8], [222, 40], [230, 47.5]], [[230, 47.5], [235, 52.5], [231, 58.5], [223.5, 57.4]]], out = [];
  segs.forEach((s, k) => { for (let i = 0; i <= 60; i++) { const u = i / 60, v = 1 - u, w = [v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3], q = (k + u) / 4, r = 0.55 + 2.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, (q - 0.14) / 0.72))) ** 0.8; out.push([w.reduce((a, x, j) => a + x * s[j][0], 0), w.reduce((a, x, j) => a + x * s[j][1], 0), r]); } });
  return out;
}
const F = fLine(), EYES = [[168.6, 24.6, 3.2], [222.6, 55.2, 4.3]];
/** The plates of one instrument: { plateUV, topPaint, maplePaint }. spec.ff = [stretch along, stretch across, moved along (mm)] for its f-holes. */
export function paintOf(spec = VIOLIN) {
const PX = 6000 * 0.356 / spec.body.long, plateUV = (t, y) => [(t * PX + 12) / W, 0.5 + y * PX / H], X = (t) => t * PX + 12, Y = (y) => H / 2 - y * PX, EDGE = shapeOf(spec).outline(40), long = spec.body.long / 0.356, [fa, fb, f0] = spec.ff || [1, 1, 0];
/** The outline moved in by d meters, as a path on the plate's canvas. */
function trace(g, d) {
  const side = (sign) => EDGE.map((p, i) => { const a = EDGE[Math.max(0, i - 1)], b = EDGE[Math.min(EDGE.length - 1, i + 1)], l = Math.hypot(b.t - a.t, b.w - a.w) || 1, n = [(b.w - a.w) / l, -(b.t - a.t) / l]; return [X(p.t + n[0] * d), Y(sign * Math.max(0, p.w + n[1] * d))]; });
  g.beginPath(); for (const [x, y] of side(1)) g.lineTo(x, y); for (const [x, y] of side(-1).reverse()) g.lineTo(x, y); g.closePath();
}
/** Draw both f-holes, `grow` mm wider all round. */
function fHoles(g, grow) {
  for (const s of [1, -1]) {
    const dot = (t, y, r) => { g.beginPath(); g.arc(X(mm(t * fa + f0)), Y(s * mm(y * fb)), mm(r + grow) * PX, 0, 7); g.fill(); };
    for (const [t, y, r] of F) dot(t, y, r); for (const e of EYES) dot(...e);
    g.beginPath(); for (const [t, y] of [[193.6, 34], [195.2, 43.6], [197, 34.2], [198.3, 43.4], [195.8, 34], [194, 43.8]]) g.lineTo(X(mm(t * fa + f0)), Y(s * mm(y * fb))); g.fill();
  }
}
function purfling(g) {
  g.lineJoin = 'round';
  for (const [d, w, c] of [[0.0044, 0.00135, '#170b06'], [0.0044, 0.00055, '#cfa56a']]) { trace(g, d); g.lineWidth = w * PX; g.strokeStyle = c; g.globalAlpha = 0.92; g.stroke(); }
  g.globalAlpha = 1;
}
/** Thicker varnish at the edges, worn where hands, chin and bow have been. */
function shade(g, v, worn) {
  g.save(); g.globalCompositeOperation = 'multiply'; g.filter = 'blur(26px)'; g.strokeStyle = v.deep; g.globalAlpha = 0.5; g.lineWidth = 78; trace(g, 0.002); g.stroke(); g.restore();
  g.save(); g.filter = 'blur(46px)'; g.fillStyle = v.worn;
  for (const [t, y, a, b, k] of worn) { g.globalAlpha = k; g.beginPath(); g.ellipse(X(t * long), Y(y * long), a * long * PX, b * long * PX, 0, 0, 7); g.fill(); }
  g.restore(); g.globalAlpha = 1;
}
/** The top: spruce, fine straight grain, wider toward the edges, the halves mirrored. Transparent in the f-holes. */
function topPaint(v) {
  const [c, g] = canvas(W, H), rnd = random(5); g.fillStyle = v.base; g.fillRect(0, 0, W, H);
  shade(g, v, [[0.20, 0, 0.13, 0.030, 0.42], [0.31, -0.055, 0.045, 0.035, 0.4], [0.06, 0.05, 0.04, 0.026, 0.38], [0.165, 0.045, 0.03, 0.012, 0.25]]);
  for (let y = 0.0003, k = 0; y < 0.107 * long; k++) {
    const gap = 0.00075 + 0.0000105 * (y * 1000) + 0.0004 * rnd(), a = 0.26 + 0.26 * rnd(), w = 1 + 1.6 * rnd(), bend = (rnd() - 0.5) * 5;
    for (const s of [1, -1]) { g.strokeStyle = v.deep; g.globalAlpha = a; g.lineWidth = w; g.beginPath(); for (let x = 0; x <= W; x += 60) g.lineTo(x, Y(s * y) + bend * Math.sin(x / W * 3.1) + s * (x / W - 0.5) * y * 60); g.stroke(); }
    y += gap;
  }
  for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.05 + 0.08 * rnd(); g.fillStyle = rnd() < 0.5 ? v.worn : v.deep; g.fillRect(rnd() * W, rnd() * H, 20 + 130 * rnd(), 1 + rnd()); }
  g.globalAlpha = 0.35; g.fillStyle = v.deep; g.fillRect(0, H / 2 - 1, W, 2); g.globalAlpha = 1;
  // rosin and years around the bridge
  g.save(); g.filter = 'blur(20px)'; g.fillStyle = '#f7e3b8'; g.globalAlpha = 0.10; g.beginPath(); g.ellipse(X(0.172 * long), Y(0), 90, 230, 0, 0, 7); g.fill(); g.restore();
  purfling(g);
  g.save(); g.filter = 'blur(5px)'; g.fillStyle = v.deep; g.globalAlpha = 0.6; fHoles(g, 0.7); g.restore();
  g.save(); g.fillStyle = '#e2b678'; fHoles(g, 0.22); g.restore();
  g.globalCompositeOperation = 'destination-out'; fHoles(g, 0);
  return texture(c);
}
/** Maple with its flames, for back (mirrored halves), ribs, neck and scroll. */
function maplePaint(v, { w = W, h = H, flame = 1, plate = true, step = 46, seed = 3, lean = 60 } = {}) {
  const [c, g] = canvas(w, h), rnd = random(seed); g.fillStyle = v.base; g.fillRect(0, 0, w, h);
  if (plate) shade(g, v, [[0.18, 0, 0.12, 0.04, 0.45], [0.30, 0.02, 0.05, 0.05, 0.4], [0.05, 0, 0.04, 0.04, 0.4]]);
  const half = plate ? h / 2 : h, bands = []; for (let x = -160; x < w + 160;) { const d = step * (0.35 + 0.9 * rnd()); bands.push([x, d, rnd(), rnd()]); x += d * 1.15; }
  for (const s of plate ? [1, -1] : [1]) {
    g.save(); g.beginPath(); g.rect(0, plate && s > 0 ? 0 : plate ? half : 0, w, half); g.clip();
    if (plate) { g.translate(0, half); g.scale(1, s > 0 ? -1 : 1); }
    for (const [x, d, a, b] of bands) for (const [color, off, k] of [[v.deep, 0, 0.42], [v.worn, d * 0.5, 0.40]]) {
      const l = g.createLinearGradient(x + off, 0, x + off + d, 0); l.addColorStop(0, 'transparent'); l.addColorStop(0.5, color); l.addColorStop(1, 'transparent');
      g.globalAlpha = flame * k * (0.35 + 0.65 * a); g.fillStyle = l; g.beginPath(); const y1 = half, sh = lean * (0.7 + 0.6 * b);
      g.moveTo(x + off, 0); g.bezierCurveTo(x + off + sh * 0.5, y1 * 0.3, x + off + sh * 0.3, y1 * 0.6, x + off + sh, y1); g.lineTo(x + off + sh + d, y1); g.bezierCurveTo(x + off + sh * 0.3 + d, y1 * 0.6, x + off + sh * 0.5 + d, y1 * 0.3, x + off + d, 0); g.fill();
    }
    g.restore();
  }
  g.strokeStyle = v.deep; for (let i = 0; i < 260; i++) { g.globalAlpha = 0.04 + 0.10 * rnd(); g.lineWidth = 0.6 + rnd(); const y = rnd() * h, q = rnd() * 6; g.beginPath(); for (let x = 0; x <= w; x += 40) g.lineTo(x, y + 4 * Math.sin(x / w * 5 + q)); g.stroke(); }
  g.globalAlpha = 1; if (plate) purfling(g); else { }
  const t = texture(c); if (!plate) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
return { plateUV, topPaint, maplePaint };
}
/** Ebony: nearly black, with a hint of brown pores along it. */
export function ebonyPaint() {
  const [c, g] = canvas(1024, 256), rnd = random(9); g.fillStyle = '#1a1614'; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 900; i++) { g.globalAlpha = 0.10 + 0.25 * rnd(); g.fillStyle = rnd() < 0.35 ? '#4a372a' : '#070606'; g.fillRect(rnd() * 1024, rnd() * 256, 20 + 160 * rnd(), 0.6 + rnd()); }
  const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Hair of the bow: pale strands. */
export function hairPaint() {
  const [c, g] = canvas(512, 64), rnd = random(4); g.fillStyle = '#efe9da'; g.fillRect(0, 0, 512, 64);
  for (let y = 0; y < 64; y++) { g.globalAlpha = 0.5; g.fillStyle = rnd() < 0.5 ? '#fffdf4' : '#b9ae97'; g.fillRect(0, y, 512, 1); }
  return texture(c);
}
