// Procedural surfaces. Every texture is drawn once on a canvas in near-white greys and tinted by the material's
// colour, and knows how many meters it covers, so planks and bricks come out life-size everywhere.
import * as THREE from 'three';

export const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const g = (v) => { v = Math.max(0, Math.min(255, Math.round(v))); return `rgb(${v},${v},${v})`; };

function speckle(c, n, r, lo, hi, a, size = 2) { for (let i = 0; i < n; i++) { c.globalAlpha = a * r(); c.fillStyle = g(lo + (hi - lo) * r()); const s = size * (0.4 + r()); c.fillRect(r() * 512, r() * 512, s, s); } c.globalAlpha = 1; }
function blotch(c, n, r, lo, hi, a, size) {
  for (let i = 0; i < n; i++) {
    const x = r() * 512, y = r() * 512, s = size * (0.4 + r()), v = Math.round(lo + (hi - lo) * r());
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (x + dx + s < 0 || x + dx - s > 512 || y + dy + s < 0 || y + dy - s > 512) continue; const q = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(${v},${v},${v},${a})`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = q; c.fillRect(x + dx - s, y + dy - s, 2 * s, 2 * s); }
  }
}
function planks(c, r, rows, len, lo, hi, gap, grain = 26) {
  const h = 512 / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 512 * len;
    while (x < 512) {
      const w = 512 * len * (0.7 + 0.6 * r()), v = lo + (hi - lo) * r();
      c.save(); c.beginPath(); c.rect(x, i * h, w, h); c.clip();
      c.fillStyle = g(v); c.fillRect(x, i * h, w, h);
      for (let k = 0; k < grain; k++) { c.globalAlpha = 0.05 + 0.12 * r(); c.strokeStyle = g(v - 60 * r()); c.lineWidth = 0.5 + 1.4 * r(); const y = i * h + r() * h; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + w * 0.3, y + 5 * (r() - 0.5), x + w * 0.6, y + 7 * (r() - 0.5), x + w, y + 4 * (r() - 0.5)); c.stroke(); }
      c.globalAlpha = 1; c.fillStyle = g(gap); c.fillRect(x, i * h, w, 1.5); c.fillRect(x, i * h, 1.5, h); c.restore(); x += w;
    }
  }
}
const turn = (c, f) => { c.save(); c.translate(256, 256); c.rotate(Math.PI / 2); c.translate(-256, -256); f(); c.restore(); };

// name: [meters covered, bump strength, draw]
const DRAW = {
  wood: [1.6, 0.6, (c, r) => planks(c, r, 14, 1.1, 185, 245, 90)],
  vwood: [2, 0.8, (c, r) => turn(c, () => planks(c, r, 12, 2.2, 175, 245, 70))],
  panel: [2.4, 0.5, (c, r) => { planks(c, r, 2, 0.5, 205, 240, 60, 70); }],
  slat: [0.8, 1.1, (c, r) => { for (let i = 0; i < 16; i++) { const v = 205 + 45 * r(); c.fillStyle = g(38); c.fillRect(i * 32, 0, 32, 512); c.fillStyle = g(v); c.fillRect(i * 32, 0, 21, 512); c.fillStyle = g(v - 45); c.fillRect(i * 32 + 18, 0, 3, 512); } speckle(c, 1500, r, 120, 220, 0.2, 3); }],
  brick: [1.2, 3, (c, r) => { c.fillStyle = g(150); c.fillRect(0, 0, 512, 512); for (let j = 0; j < 16; j++) for (let i = -1; i < 6; i++) { c.fillStyle = g(165 + 85 * r()); c.fillRect(i * 102.4 + (j % 2) * 51 + 2, j * 32 + 2, 98, 28); } speckle(c, 6000, r, 100, 255, 0.35, 3); }],
  concrete: [4, 0.6, (c, r) => { c.fillStyle = g(218); c.fillRect(0, 0, 512, 512); blotch(c, 60, r, 160, 255, 0.22, 110); speckle(c, 9000, r, 130, 255, 0.3); c.strokeStyle = g(140); c.lineWidth = 1.5; c.strokeRect(0, 0, 512, 512); }],
  floor: [6, 0.3, (c, r) => { c.fillStyle = g(225); c.fillRect(0, 0, 512, 512); blotch(c, 90, r, 140, 255, 0.28, 90); speckle(c, 5000, r, 110, 255, 0.3); for (let i = 0; i < 40; i++) { c.globalAlpha = 0.12; c.strokeStyle = g(120 + 135 * r()); c.beginPath(); const x = r() * 512, y = r() * 512; c.moveTo(x, y); c.lineTo(x + 90 * (r() - 0.5), y + 90 * (r() - 0.5)); c.stroke(); } c.globalAlpha = 1; }],
  plaster: [3, 0.5, (c, r) => { c.fillStyle = g(240); c.fillRect(0, 0, 512, 512); blotch(c, 50, r, 205, 255, 0.25, 80); speckle(c, 7000, r, 190, 255, 0.35); }],
  carpet: [1.5, 1.2, (c, r) => { c.fillStyle = g(215); c.fillRect(0, 0, 512, 512); speckle(c, 26000, r, 120, 255, 0.6, 3); }],
  checker: [1.2, 0.1, (c, r) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#ece6da' : '#15120f'; c.fillRect(i * 128, j * 128, 128, 128); } speckle(c, 3000, r, 60, 200, 0.2); }],
  grass: [5, 2, (c, r) => { c.fillStyle = g(205); c.fillRect(0, 0, 512, 512); blotch(c, 70, r, 130, 255, 0.35, 70); for (let i = 0; i < 9000; i++) { c.globalAlpha = 0.35; c.strokeStyle = g(110 + 145 * r()); const x = r() * 512, y = r() * 512; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5 * (r() - 0.5), y - 5 * r()); c.stroke(); } c.globalAlpha = 1; }],
  bark: [2.4, 5, (c, r) => { c.fillStyle = g(150); c.fillRect(0, 0, 512, 512); for (let i = 0; i < 420; i++) { c.strokeStyle = g(r() < 0.5 ? 60 + 60 * r() : 190 + 65 * r()); c.globalAlpha = 0.5; c.lineWidth = 2 + 6 * r(); let x = r() * 512, y = r() * 512; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += 10 * (r() - 0.5); y += 45; c.lineTo(x, y); } c.stroke(); } c.globalAlpha = 1; }],
  stone: [3, 2.2, (c, r) => { c.fillStyle = g(120); c.fillRect(0, 0, 512, 512); let y = 0; while (y < 512) { const h = 36 + 40 * r(); let x = -60 * r(); while (x < 512) { const w = 60 + 110 * r(); c.fillStyle = g(180 + 70 * r()); c.fillRect(x + 1.5, y + 1.5, w - 3, h - 3); x += w; } y += h; } blotch(c, 40, r, 130, 255, 0.2, 60); speckle(c, 7000, r, 120, 255, 0.3, 3); }],
  // fieldstone: rounded lumps of every shade set in dark mortar
  rubble: [2.6, 6, (c, r) => { const n = 256, P = Array.from({ length: 120 }, () => [r() * n, r() * n, 130 + 125 * r()]), im = c.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 1e9, b = 1e9, v = 0; for (const p of P) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy) * 1.25; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; v = p[2]; } else if (d < b) b = d; } const e = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 6), q = 62 + (v - 62) * e, i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = q; im.data[i + 3] = 255; } const t = document.createElement('canvas'); t.width = t.height = n; t.getContext('2d').putImageData(im, 0, 0); c.drawImage(t, 0, 0, 512, 512); speckle(c, 9000, r, 90, 255, 0.25, 3); }],
  rock: [7, 7, (c, r) => { c.fillStyle = g(195); c.fillRect(0, 0, 512, 512); blotch(c, 160, r, 70, 255, 0.4, 60); blotch(c, 300, r, 60, 255, 0.35, 20); speckle(c, 9000, r, 80, 255, 0.35, 3); }],
  // tilted sandstone: beds of red, rust and pale pink with dark seams, running along u
  strata: [16, 5, (c, r) => { let y = 0; while (y < 512) { const h = 3 + 26 * r() ** 2, v = 135 + 115 * r(); c.fillStyle = g(v); c.fillRect(0, y, 512, h + 1); if (r() < 0.45) { c.fillStyle = g(v * 0.55); c.fillRect(0, y, 512, 1 + 2 * r()); } y += h; } for (let i = 0; i < 240; i++) { c.globalAlpha = 0.3 * r(); c.fillStyle = g(r() < 0.6 ? 70 : 255); c.fillRect(r() * 512, r() * 512, 20 + 120 * r(), 1 + 4 * r()); } c.globalAlpha = 1; blotch(c, 110, r, 70, 255, 0.24, 46); speckle(c, 9000, r, 80, 255, 0.35, 3); }],
  velvet: [1.6, 5, (c, r) => { const q = c.createLinearGradient(0, 0, 512, 0); let x = 0, up = true; while (x < 1) { q.addColorStop(Math.min(1, x), g(up ? 255 : 90)); up = !up; x += 0.045 + 0.035 * r(); } q.addColorStop(1, g(255)); c.fillStyle = q; c.fillRect(0, 0, 512, 512); }],
  tuft: [1.2, 6, (c) => { for (let i = -1; i < 9; i++) for (let j = -1; j < 9; j++) { const x = i * 64 + (j % 2 ? 32 : 0), y = j * 64, q = c.createRadialGradient(x, y, 0, x, y, 50); q.addColorStop(0, g(255)); q.addColorStop(1, g(120)); c.fillStyle = q; c.beginPath(); c.moveTo(x, y - 64); c.lineTo(x + 32, y); c.lineTo(x, y + 64); c.lineTo(x - 32, y); c.fill(); } }],
  metal: [2, 1.5, (c, r) => { for (let i = 0; i < 16; i++) { const q = c.createLinearGradient(i * 32, 0, i * 32 + 32, 0); q.addColorStop(0, g(150)); q.addColorStop(0.2, g(250)); q.addColorStop(0.6, g(225)); q.addColorStop(1, g(150)); c.fillStyle = q; c.fillRect(i * 32, 0, 32, 512); } speckle(c, 2000, r, 140, 255, 0.2, 3); }],
  tile: [0.9, 1, (c, r) => { c.fillStyle = g(150); c.fillRect(0, 0, 512, 512); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { c.fillStyle = g(215 + 40 * r()); c.fillRect(i * 85.4 + 1.5, j * 85.4 + 1.5, 82.4, 82.4); } }],
  // one long board: fine continuous grain running along v
  grain: [3, 0.25, (c, r) => { c.fillStyle = g(226); c.fillRect(0, 0, 512, 512); let x = 0; while (x < 512) { const w = 1 + 7 * r(); c.globalAlpha = 0.12 + 0.3 * r(); c.fillStyle = g(r() < 0.6 ? 150 : 255); c.fillRect(x, 0, w * 0.5, 512); x += w; } c.globalAlpha = 1; blotch(c, 30, r, 180, 255, 0.16, 120); }],
  // Fox-style ornament: gilded eight-point stars in relief over a darker field
  ornate: [3.2, 7, (c) => { c.fillStyle = g(60); c.fillRect(0, 0, 512, 512); const star = (x, y, R, n, v) => { c.strokeStyle = g(v); c.lineWidth = 9; for (let k = 0; k < 2; k++) { c.beginPath(); for (let i = 0; i <= n * 2; i++) { const a = i * Math.PI / n + k * Math.PI / n, q = i % 2 ? R * 0.55 : R; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } c.stroke(); } c.fillStyle = g(v); c.beginPath(); c.arc(x, y, R * 0.2, 0, 7); c.fill(); for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; c.beginPath(); c.arc(x + R * 0.78 * Math.cos(a), y + R * 0.78 * Math.sin(a), R * 0.09, 0, 7); c.fill(); } }; for (const x of [0, 256, 512]) for (const y of [0, 256, 512]) star(x, y, 134, 8, 250); for (const x of [128, 384]) for (const y of [128, 384]) star(x, y, 62, 6, 225); }],
  // carved plaster: mirrored vine scrolls with leaves, worn gilding in the hollows
  arabesque: [1.5, 5, (c, r) => {
    c.fillStyle = g(172); c.fillRect(0, 0, 512, 512); blotch(c, 40, r, 140, 200, 0.3, 90); speckle(c, 5000, r, 140, 200, 0.3, 3);
    const vine = (w, v) => { c.strokeStyle = c.fillStyle = g(v); c.lineCap = 'round';
      for (const [cx, cy, sx, sy] of [[128, 128, 1, 1], [384, 128, -1, 1], [128, 384, 1, -1], [384, 384, -1, -1]]) {
        const P = (a, q) => [cx + sx * q * Math.cos(a), cy + sy * q * Math.sin(a)]; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= 70; i++) { const a = 0.6 + i / 70 * 11, q = 108 * (1 - i / 70) ** 0.75 + 10; c.lineTo(...P(a, q)); } c.stroke();
        for (let i = 0; i < 11; i++) { const a = 0.6 + i * 0.86, q = 108 * (1 - i * 5.5 / 70) ** 0.75 + 10, [x, y] = P(a, q - 21), t = Math.atan2(sy * Math.sin(a), sx * Math.cos(a)) + 0.9 * sx * sy; c.beginPath(); c.ellipse(x, y, 11 + w * 0.5, 4 + w * 0.32, t, 0, 7); c.fill(); }
        c.beginPath(); c.arc(cx, cy, 6 + w * 0.6, 0, 7); c.fill(); }
      for (const [x, y] of [[0, 0], [256, 0], [512, 0], [0, 256], [256, 256], [512, 256], [0, 512], [256, 512], [512, 512]]) { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.beginPath(); c.ellipse(x + 24 * Math.cos(a), y + 24 * Math.sin(a), 12 + w * 0.5, 5 + w * 0.3, a, 0, 7); c.fill(); } } };
    vine(24, 140); vine(17, 205); vine(10, 235); vine(4, 255);
  }],
  // painted band of linked lozenges, with a rule above and below
  lozenge: [1.15, 1.5, (c) => { c.fillStyle = g(165); c.fillRect(0, 0, 512, 512); c.strokeStyle = g(255); c.lineWidth = 20; for (const o of [0, 256]) for (const f of [1, -1]) { c.beginPath(); for (let x = -40; x <= 552; x += 4) c.lineTo(x, 256 + f * 118 * Math.cos((x + o) / 256 * Math.PI)); c.stroke(); } for (const y of [58, 454]) { c.fillStyle = g(255); c.fillRect(0, y - 9, 512, 18); } c.fillStyle = g(235); for (const x of [0, 128, 256, 384, 512]) { c.beginPath(); c.moveTo(x, 256 - 44); c.lineTo(x + 26, 256); c.lineTo(x, 256 + 44); c.lineTo(x - 26, 256); c.fill(); } }],
  flute: [1.3, 5, (c, r) => { for (let i = 0; i < 16; i++) { const q = c.createLinearGradient(i * 32, 0, i * 32 + 32, 0); q.addColorStop(0, g(165)); q.addColorStop(0.5, g(255)); q.addColorStop(1, g(165)); c.fillStyle = q; c.fillRect(i * 32, 0, 32, 512); } speckle(c, 4000, r, 170, 255, 0.25, 3); }],
  coffer: [2.5, 7, (c) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = i * 256, y = j * 256;[[0, 255], [22, 170], [40, 235], [62, 120], [84, 190]].forEach(([d, v]) => { c.fillStyle = g(v); c.fillRect(x + d, y + d, 256 - 2 * d, 256 - 2 * d); }); c.fillStyle = g(255); c.beginPath(); c.arc(x + 128, y + 128, 24, 0, 7); c.fill(); } }],
  perf: [1.2, 2, (c) => { c.fillStyle = g(235); c.fillRect(0, 0, 512, 512); c.fillStyle = g(120); for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { c.beginPath(); c.arc(i * 16 + 8, j * 16 + 8, 3.4, 0, 7); c.fill(); } }],
  plain: null,
};

const cache = new Map();
export function surface(name) {
  if (cache.has(name)) return cache.get(name);
  const d = DRAW[name]; if (!d) { if (d === undefined) throw new Error('no surface ' + name); cache.set(name, null); return null; }
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; d[2](cv.getContext('2d'), rng([...name].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)));
  const make = (srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const s = { size: d[0], bump: d[1], map: make(true), bumpMap: make(false) }; cache.set(name, s); return s;
}

/** A canvas picture (posters, signs, murals) as a texture. */
export function picture(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
