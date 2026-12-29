// Moe's Alley, Santa Cruz, laid out from photographs of the room and yard. Facing the stage: the bar and its dropped
// ceiling on the left, the painted beam from the bar to a painted post a few steps in front of the band, a second beam from
// the post back to the stage, and on the right a half wall with a counter, a wall of posters, and the doors to the yard.
// The stage size is the club's own (20 by 14 feet). Other sizes are estimates, and so is the place of the street door.
import * as THREE from 'three';
import { sky, trees } from '../nature.js';
import { picture, rng } from '../tex.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const WHITE = 'plaster#d3cdc3', DARK = 'wood#1d1b1c', BLACK = 'plain#121215@0.7', CHROME = 'plain#a9adb3@0.25^0.8';
// Plan, in meters. The stage front is z = 0 and the room runs towards +z.
const LEFT = -3.75, ALCOVE = -5.7, RIGHT = 5.5, BACK = 14, REAR = -4.5, HALFWALL = 3.55;
const BAR = { x: -2.15, z0: 4.9, z1: 10.2, r: 0.85, d: 0.62, h: 1.08 };
const POST = [2.3, 4.6], BEAM = [2.3, 0.46];
const RIDGE = -0.4, roof = (x) => 4.35 - 1.35 * Math.abs(x - RIDGE) / (RIGHT - RIDGE);

// ---- paintings ----
const INK = ['#e9802b', '#f3e3c2', '#7b2a26', '#2f8c93', '#e2572b', '#f2b843'];
/** The sign: bands of colour that fan out from a setting sun, its reflection, one tree, and round white letters. */
const signArt = () => picture(2048, 210, (c, w, h) => {
  c.fillStyle = INK[0]; c.fillRect(0, 0, w, h);
  for (const s of [-1, 1]) [[1, 0.36], [2, 0.31], [3, 0.27], [1, 0.23], [4, 0.19], [5, 0.15], [1, 0.11]].forEach(([i, t]) => {
    const near = w * t * 0.42, far = w * (t + 0.1);
    c.fillStyle = INK[i]; c.beginPath(); c.moveTo(w / 2, h * 0.3); c.lineTo(w / 2 + s * near, h * 0.24); c.lineTo(w / 2 + s * far, -2); c.lineTo(w / 2, -2); c.fill();
    c.beginPath(); c.moveTo(w / 2, h * 0.62); c.lineTo(w / 2 + s * near, h * 0.66); c.quadraticCurveTo(w / 2 + s * far * 0.9, h * 0.78, w / 2 + s * far * 1.12, h + 2); c.lineTo(w / 2, h + 2); c.fill();
  });
  const X = w * 0.53; c.fillStyle = INK[5]; c.beginPath(); c.arc(X, h * 0.42, h * 0.37, 0, TAU); c.fill();
  const r = rng(12); for (let i = 0; i < 26; i++) { const t = i / 26, spread = 90 + 300 * t; c.fillStyle = [INK[4], INK[3], INK[5], INK[1]][i % 4]; c.beginPath(); c.ellipse(X + (r() - 0.5) * spread * 1.5, h * (0.66 + 0.34 * t), 50 + 110 * r(), 5 + 6 * r(), 0, 0, TAU); c.fill(); }
  c.strokeStyle = c.fillStyle = '#2b1a18'; c.lineWidth = 6; c.beginPath(); c.moveTo(X + 62, h * 0.52); c.lineTo(X + 66, h * 0.24); c.stroke();
  for (const [x, y, a] of [[66, 0.19, 62], [36, 0.25, 34], [98, 0.26, 32]]) { c.beginPath(); c.ellipse(X + x, h * y, a, 10, 0, 0, TAU); c.fill(); }
  const text = 'HOOKED ON THE FEELING', n = text.length; c.font = '900 92px "Cooper Black", Cooper, "Arial Rounded MT Bold", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const pass of [0, 1]) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1; c.save(); c.translate(w / 2 + t * w * 0.315 + (pass ? 0 : 5), h * 0.44 + 52 * t * t + (pass ? 0 : 5)); c.rotate(t * 0.16); if (pass) { c.fillStyle = '#fbf4e4'; c.fillText(text[i], 0, 0); } else { c.strokeStyle = '#5a2320'; c.lineWidth = 7; c.strokeText(text[i], 0, 0); } c.restore(); }
});
/** Nested ribbons of colour, for the second beam and the post. */
const ribbons = (w, h, ground, seed) => picture(w, h, (c) => {
  c.fillStyle = ground; c.fillRect(0, 0, w, h); const r = rng(seed), long = Math.max(w, h), short = Math.min(w, h);
  if (h > w) c.transform(0, 1, 1, 0, 0, 0);
  for (let j = 7; j > 0; j--) { c.strokeStyle = INK[(j + seed) % 6]; c.lineWidth = short * 0.105 * j; c.beginPath(); for (let x = -40; x <= long + 40; x += 12) c.lineTo(x, short * (0.62 + 0.38 * Math.sin(x / short * 1.15 + seed))); c.stroke(); }
  for (let i = 0; i < long / short * 0.8; i++) { const x = short * (0.5 + i * 1.25), y = short * (0.3 + 0.4 * r()); c.fillStyle = INK[(i + 3) % 6]; c.beginPath(); c.ellipse(x, y, short * 0.2, short * 0.11, 0.7 + i, 0, TAU); c.fill(); }
});
/** Over the stage: night blue, a long-playing record, a keyboard bending away. */
const ceilingArt = () => picture(1024, 700, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#15224a'); g.addColorStop(0.55, '#3a2458'); g.addColorStop(1, '#0f2f4c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) { c.strokeStyle = ['#a5402f', '#d98a3a', '#3f7f96', '#6b3f86'][i % 4]; c.lineWidth = 20; c.beginPath(); for (let x = 0; x <= w; x += 12) c.lineTo(x, h * 0.72 + i * 19 + 60 * Math.sin(x * 0.007 + i * 0.22)); c.stroke(); }
  for (let i = 30; i > 0; i--) { c.fillStyle = i < 10 ? '#e0a94a' : i % 2 ? '#0c0c12' : '#24242e'; c.beginPath(); c.ellipse(w * 0.27, h * 0.36, i * 7.4, i * 5.6, -0.2, 0, TAU); c.fill(); }
  for (let i = 0; i < 17; i++) { const x = w * 0.53 + i * 25, y = h * (0.2 + 0.14 * Math.sin(i * 0.28)); c.fillStyle = '#e8e2d2'; c.fillRect(x, y, 22, 118); if (![2, 6, 9, 13, 16].includes(i)) { c.fillStyle = '#0b0b10'; c.fillRect(x + 15, y, 14, 70); } }
});
/** The mural on the yard fence. */
const muralArt = () => picture(1400, 520, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#2a78b4'); g.addColorStop(1, '#1d4f93'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  ['#1f5a3c', '#f0c23c', '#e08a2e', '#8c2f22', '#2c1a18', '#3f8a55', '#2f9aa8'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.moveTo(w * 0.3, h * (0.5 + i * 0.06)); c.quadraticCurveTo(w * 0.6, h * (0.42 + i * 0.075), w, h * (0.02 + i * 0.14)); c.lineTo(w, h * (0.17 + i * 0.14)); c.quadraticCurveTo(w * 0.6, h * (0.5 + i * 0.075), w * 0.3, h * (0.55 + i * 0.06)); c.fill(); });
  for (let i = 0; i < 6; i++) { const x = w * (0.42 + i * 0.1), y = h * (0.52 + 0.17 * Math.sin(i * 2.1)), s = 34 + 10 * (i % 3); for (let j = 0; j < 6; j++) { c.fillStyle = ['#e2572b', '#f2b843', '#2f8c93', '#3f61a8', '#f3e3c2', '#7b2a26'][(i + j) % 6]; c.beginPath(); c.moveTo(x, y); for (const a of [j, j + 1]) c.lineTo(x + s * Math.cos(a * TAU / 6), y + s * Math.sin(a * TAU / 6)); c.fill(); } }
  for (let i = 0; i < 44; i++) { const a = -2.8 + i / 44 * 2.6; c.strokeStyle = ['#e7d9b0', '#3f8a55', '#f0a63c', '#79c0c4'][i % 4]; c.lineWidth = 7; c.beginPath(); c.moveTo(w * 0.15 + 40 * Math.cos(a), h * 0.4 + 40 * Math.sin(a)); c.quadraticCurveTo(w * 0.15 + 120 * Math.cos(a - 0.3), h * 0.4 + 110 * Math.sin(a - 0.3), w * 0.15 + 190 * Math.cos(a), h * 0.4 + 165 * Math.sin(a)); c.stroke(); }
  c.fillStyle = '#5a2f22'; c.beginPath(); c.ellipse(w * 0.15, h * 0.52, 62, 88, 0.15, 0, TAU); c.fill(); c.fillStyle = '#e9d9b4'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w * 0.15 + s * 24, h * 0.5, 13, 5, 0, 0, TAU); c.fill(); }
  c.strokeStyle = '#8fd0dc'; c.lineWidth = 11; for (let j = 0; j < 4; j++) { c.beginPath(); for (let x = 0; x < w * 0.4; x += 10) c.lineTo(x, h * (0.8 + j * 0.055) + 14 * Math.sin(x * 0.03 + j)); c.stroke(); }
});

// ---- parts ----
/** The counter: along the room, round one corner, back to the wall. o moves the line towards the drinkers. */
function counterLine(o = 0) {
  const { x, z0, z1, r } = BAR, p = [[x + o, z1], [x + o, z0 + r]];
  for (let i = 1; i <= 10; i++) { const a = i / 10 * HALF; p.push([x - r + (r + o) * Math.cos(a), z0 + r - (r + o) * Math.sin(a)]); }
  p.push([LEFT + 0.1, z0 - o]); return p;
}
const between = (a, b) => [...counterLine(a), ...counterLine(b).reverse()];
const along = (line, step, f) => { let d = step / 2; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az); for (; d < l; d += step) f(ax + (bx - ax) * d / l, az + (bz - az) * d / l, Math.atan2(-(bz - az), bx - ax)); d -= l; } };
const stool = (k, x, z) => { k.cyl('plain#17171a@0.35', 0.19, 0.19, 0.08, x, 0.7, z, { seg: 14 }); for (let i = 0; i < 4; i++) { const a = i * HALF + 0.785; k.bar(CHROME, [x + 0.12 * Math.sin(a), 0.7, z + 0.12 * Math.cos(a)], [x + 0.21 * Math.sin(a), 0, z + 0.21 * Math.cos(a)], 0.012, 0.012, 5); } k.lathe(CHROME, [[0.17, 0], [0.185, 0.012], [0.17, 0.024]], x, 0.26, z, { seg: 14 }); };

function bar(k) {
  const { x, z0, z1, h, d } = BAR;
  k.prism('vwood#7d5534@0.6', between(-0.1, -d + 0.14), 0, h - 0.06); k.prism('plain#0f0f11', between(-0.06, -0.1), 0, 0.12);
  k.prism('plain#3c3d40@0.28', between(0.1, -d), h - 0.06, 0.06); k.prism('plain#8d9096@0.3^0.7', between(0.115, 0.1), h - 0.065, 0.065);
  // The dropped ceiling over the counter: glasses under it, two rows of posters on its face.
  k.prism(WHITE, [[ALCOVE, z1 + 0.35], ...counterLine(0.05), [ALCOVE, z0 - 0.05]], 2.3, 0.8); k.prism(WHITE, between(0.05, -0.08), 3.05, 0.5); const face = x + 0.07;
  k.posters(13, [face, z0 + BAR.r + 0.1], [face, z1 - 0.1], 2.68, { ry: HALF, rows: 2, h: 0.5 });
  for (const y of [2.4, 3.0, 3.56]) k.box('wood#e9e4d8@0.5', 0.05, 0.035, z1 - z0 - BAR.r, face + 0.01, y, (z0 + BAR.r + z1) / 2); k.box('lamp#ffe9c4*1.5', 0.03, 0.03, z1 - z0 - BAR.r - 0.2, face + 0.05, 3.62, (z0 + BAR.r + z1) / 2);
  for (let z = z0 + 0.9; z < z1; z += 0.11) for (const o of [0.22, 0.34]) { k.cyl('plain#cfe0e6@0.1^0.2', 0.012, 0.036, 0.09, x - o, 2.12, z, { seg: 7 }); k.cyl('plain#cfe0e6@0.1', 0.005, 0.005, 0.08, x - o, 2.21, z, { seg: 4 }); }
  for (let z = z0 + 0.8; z < z1; z += 1.15) k.cyl('lamp#ffcf8a*3', 0.07, 0.07, 0.02, x - 0.5, 2.285, z, { seg: 12 });
  // Shelves and bottles on the wall behind it, lit blue from below.
  const wall = ALCOVE + 0.12, mid = (z0 + z1) / 2, long = z1 - z0 + 0.2; k.box('wood#2a1a12', 0.1, 2.3, long, ALCOVE + 0.06, 0, mid); k.box('wood#33211a', 0.55, 0.9, long, ALCOVE + 0.36, 0, mid); k.box('plain#2c2d30@0.3', 0.6, 0.04, long, ALCOVE + 0.38, 0.9, mid);
  const glass = ['#7a4a1c', '#2d6b3a', '#c9a45c', '#8c2f22', '#d8e0df', '#385a86', '#e8efef'];
  for (const y of [0.97, 1.36, 1.73]) { if (y > 1) { k.box('wood#4a2d1d', 0.26, 0.03, long, wall + 0.14, y - 0.03, mid); k.box('glow#5f86ff*1.3', 0.02, 0.02, long - 0.2, wall + 0.05, y - 0.05, mid); } for (let z = z0 + 0.1; z < z1; z += 0.095) if (k.r() < 0.9 && !(y > 1.3 && Math.abs(z - 7.5) < 0.5)) { const t = 0.2 + 0.11 * k.r(), q = wall + 0.1 + 0.12 * k.r(), m = `plain${glass[(k.r() * 7) | 0]}@0.15`; k.cyl(m, 0.034, 0.036, t * 0.68, q, y, z, { seg: 7 }); k.cyl(m, 0.012, 0.03, t * 0.32, q, y + t * 0.68, z, { seg: 7 }); } }
  k.box('plain#0b0b0d', 0.06, 0.5, 0.82, wall + 0.08, 1.55, 7.5); k.box('glow#5fa8d8*0.9', 0.01, 0.43, 0.74, wall + 0.115, 1.585, 7.5);
  k.box('plain#2b2422@0.4', 0.24, 0.36, 1.2, x - 0.42, h, 8.6); for (let i = 0; i < 9; i++) { k.cyl(CHROME, 0.014, 0.014, 0.1, x - 0.28, h + 0.24, 8.1 + i * 0.125, { seg: 6, rx: 0.3 }); k.box(['plain#c8553d', 'plain#e4b04a', 'plain#2f6f8c'][i % 3], 0.035, 0.17, 0.045, x - 0.29, h + 0.33, 8.1 + i * 0.125); }
  k.box('plain#26272b@0.4', 0.3, 0.26, 0.36, x - 0.4, h, 6.9); for (const z of [6.1, 7.7, 9.5]) { k.box('plain#c96a2e', 0.13, 0.11, 0.2, x - 0.22, h, z); k.box('plain#efe9da', 0.02, 0.17, 0.12, x - 0.22, h + 0.09, z); }
  along(counterLine(0.42), 0.68, (X, Z, ry) => { stool(k, X, Z); if (k.r() < 0.6) k.fan(X, 0, Z, ry, { stand: true, face: 0.8 }); });
  for (const z of [6.4, 8.9]) k.fan(-4.1, 0, z, HALF, { stand: true, face: 0 });
}

function shell(k) {
  // Two pitched planes of white plaster, dark beams under them.
  for (const [a, b] of [[ALCOVE - 0.1, RIDGE], [RIDGE, RIGHT + 0.1]]) k.quad('plaster#cbc5bb', [a, roof(a), REAR - 0.1], [b, roof(b), REAR - 0.1], [b, roof(b), BACK + 0.1], [a, roof(a), BACK + 0.1]);
  k.beam(DARK, [RIDGE, 4.12, REAR], [RIDGE, 4.12, BACK], 0.26, 0.4);
  for (const z of [0.4, 4.6, 8.8, 12.6]) { for (const [a, b] of [[ALCOVE, RIDGE], [RIDGE, RIGHT]]) k.beam(DARK, [a, roof(a) - 0.17, z], [b, roof(b) - 0.17, z], 0.17, 0.26); k.box(DARK, RIGHT - ALCOVE, 0.24, 0.17, (RIGHT + ALCOVE) / 2, 3.0, z); for (const s of [-1, 1]) k.beam(DARK, [RIDGE + s * 0.15, 4.0, z], [RIDGE + s * 2.3, 3.2, z], 0.1, 0.13); }
  const gable = (z, x0, x1, y) => k.at(0, 0, z, 0, () => k.plate(WHITE, x0 < RIDGE && x1 > RIDGE ? [[x0, y], [x1, y], [x1, roof(x1)], [RIDGE, roof(RIDGE)], [x0, roof(x0)]] : [[x0, y], [x1, y], [x1, roof(x1)], [x0, roof(x0)]], { z: 0.08, d: 0.16 }));
  gable(BACK, ALCOVE, RIGHT, 0); gable(REAR, ALCOVE, RIGHT, 0); gable(0.32, LEFT, HALFWALL + 0.1, 3.0);
  k.wall(WHITE, LEFT, REAR, LEFT, BAR.z0 - 0.05, 0, roof(LEFT), 0.14); k.wall(WHITE, ALCOVE, BAR.z0 - 0.1, LEFT, BAR.z0 - 0.1, 0, 3.4, 0.1); k.wall(WHITE, ALCOVE, BAR.z0 - 0.1, ALCOVE, BACK, 0, roof(ALCOVE) + 0.05, 0.16);
  // The yard side: brick by the stage, then plaster, then the row of doors.
  const top = roof(RIGHT) + 0.05; k.wall('brick#a89a8c', RIGHT, REAR, RIGHT, 0.4, 0, top, 0.16); k.wall(WHITE, RIGHT, 0.4, RIGHT, 7.2, 0, top, 0.16); k.wall(WHITE, RIGHT, 12, RIGHT, BACK, 0, top, 0.16); k.wall(WHITE, RIGHT, 7.2, RIGHT, 12, 2.25, top - 2.25, 0.16);
  for (let i = 0; i <= 4; i++) k.box('plain#e6e0d2@0.6', 0.13, 2.25, 0.1, RIGHT, 0, 7.2 + i * 1.2);
  // The outer pairs are shut; the middle two stand open.
  const door = (x, z, ry) => k.at(x, 0, z, ry, () => { for (const u of [0.04, 1.06]) k.box('plain#e6e0d2@0.6', 0.08, 2.2, 0.05, u, 0, 0); for (const y of [0.05, 0.7, 1.25, 1.75, 2.15]) k.box('plain#e6e0d2@0.6', 1.02, y < 0.1 ? 0.22 : 0.045, 0.05, 0.55, y, 0); k.box('plain#9fb6c4@0.05%0.12', 1, 2, 0.01, 0.55, 0.2, 0); });
  door(RIGHT, 8.35, HALF); door(RIGHT, 11.95, HALF); door(RIGHT + 0.06, 8.42, 0.12); door(RIGHT + 0.06, 10.78, -0.12);
  // Street door, clock, and the tall front windows.
  k.box('wood#3a2a22', 1.05, 2.12, 0.08, -3.9, 0, BACK - 0.1); k.box(CHROME, 0.04, 0.3, 0.06, -3.5, 0.95, BACK - 0.17); k.sign('EXIT', 0.4, 0.16, -3.9, 2.32, BACK - 0.12, { ry: Math.PI, color: '#ff6a5a', bg: '#1b1414', glow: 1.2 });
  for (const x of [-1.4, 1.5]) { k.box('plain#141a26@0.15', 1.5, 1.2, 0.04, x, 1.35, BACK - 0.1); for (let i = 0; i <= 3; i++) { k.box('plain#e6e0d2@0.6', 0.05, 1.25, 0.07, x - 0.75 + i * 0.5, 1.33, BACK - 0.12); k.box('plain#e6e0d2@0.6', 1.55, 0.05, 0.07, x, 1.33 + i * 0.4, BACK - 0.12); } }
  k.cyl('plain#f2eee2', 0.16, 0.16, 0.03, ALCOVE + 0.1, 2.1, 11, { rz: HALF, seg: 24 }); k.cyl('plain#1a1a1c', 0.18, 0.18, 0.02, ALCOVE + 0.09, 2.1, 11, { rz: HALF, seg: 24 });
}

function beams(k) {
  const [px, pz] = POST, [y, h] = BEAM, x0 = BAR.x - 0.05, w = px + 0.17 - x0, cx = (x0 + px + 0.17) / 2;
  k.box('wood#3a2521', w, h, 0.18, cx, y, pz); k.poster(signArt(), w, h, cx, y + h / 2, pz + 0.095, 0, { glow: 0.62 }); k.poster(ribbons(1600, 170, '#5a2320', 4), w, h, cx, y + h / 2, pz - 0.095, Math.PI, { glow: 0.2 });
  // From the post back to the corner of the stage.
  const ex = HALFWALL - 0.12, l = Math.hypot(ex - px, pz), ry = Math.atan2(pz, ex - px); k.at((px + ex) / 2, y, pz / 2, ry, () => { k.box('wood#3a2521', l, h, 0.16, 0, 0, 0); });
  for (const s of [-1, 1]) k.at((px + ex) / 2, y + h / 2, pz / 2, ry, () => k.poster(ribbons(1600, 160, '#efe0bd', 2 + s), l, h, 0, 0, s * 0.085, s > 0 ? 0 : Math.PI, { glow: 0.42 }));
  k.box('wood#e8b52c@0.6', 0.32, y + h, 0.32, px, 0, pz); const tall = ribbons(120, 860, '#e8b52c', 5); for (let i = 0; i < 4; i++) k.poster(tall, 0.3, y + h - 0.12, px + 0.163 * Math.sin(i * HALF), (y + h) / 2 + 0.06, pz + 0.163 * Math.cos(i * HALF), i * HALF, { glow: 0.34 });
  k.box('plain#101012', 0.35, 0.14, 0.35, px, 0, pz); k.box('wood#5a3a24@0.35', 0.72, 0.05, 0.72, px, 1.06, pz);
  // Lamps and cables along the top of the sign.
  const lamp = ['#a45cff', '#3f6dff', '#ff4a5e', '#ffb35a']; for (let i = 0; i < 7; i++) { const x = x0 + 0.35 + i * (w - 0.7) / 6; k.at(x, y + h + 0.17, pz, Math.PI + 0.25 * Math.sin(i * 2), () => { k.cyl('plain#111113@0.4', 0.075, 0.095, 0.24, 0, 0, 0, { rx: HALF - 0.35, mid: true, seg: 12 }); k.cyl(`glow${lamp[i % 4]}*1.4`, 0.078, 0.078, 0.01, 0, -0.045, 0.118, { rx: HALF - 0.35, mid: true, seg: 12 }); }); }
  k.tube('plain#0e0e10', Array.from({ length: 16 }, (_, i) => [x0 + 0.1 + i * (w - 0.2) / 15, y + h + 0.04 + 0.05 * Math.abs(Math.sin(i * 1.9)), pz + 0.04 * Math.sin(i * 2.7)]), 0.012, 60, 5);
}

function stage(k) {
  k.stage(6.1, 4.27, 0.62, { mat: 'carpet#4a4650@0.95', skirt: BLACK }); for (const x of [-2, 0, 2]) k.box('plain#0b0b0d', 0.02, 0.55, 0.02, x, 0.02, 0.01); k.box(BLACK, 1.1, 0.31, 0.42, -1.9, 0, 0.23); k.walk(-2.45, -1.35, 0, 0.44, 0.31);
  k.box('velvet#101117', 6.7, 2.5, 0.1, 0, 0.5, -4.3); k.box('panel#17181d', 0.08, 2.6, 4.2, -3.2, 0.4, -2.2); k.box(BLACK, 0.6, 3.0, 0.14, -3.45, 0, -0.05);
  // Low painted ceiling, foam at the back, and the beam that closes it in front.
  k.quad('plain#101426', [LEFT, 3.05, REAR], [HALFWALL, 3.05, REAR], [HALFWALL, 3.05, 0.3], [LEFT, 3.05, 0.3]); k.poster(ceilingArt(), 6.6, 3.1, 0, 3.035, -1.35, 0, { rx: HALF, glow: 0.3 }); k.box('perf#1d1d22', 6.4, 0.05, 1.3, 0, 2.98, -3.6);
  k.box(DARK, HALFWALL - LEFT, 0.26, 0.2, (HALFWALL + LEFT) / 2, 2.8, 0.3); k.box(DARK, 0.18, 3.05, 0.18, HALFWALL, 0, 0.3); k.box(DARK, 0.14, 0.2, 4.6, HALFWALL, 2.85, -2.1);
  // A row of lamps upstage and one under the front beam.
  k.heads_(7, [-2.6, 2.62, -3.75], [2.6, 2.62, -3.75], { size: 0.42 }); k.heads_(6, [-2.6, 2.5, 0.22], [2.6, 2.5, 0.22], { size: 0.45 }); k.bar('plain#333', [-2.9, 2.86, -3.75], [2.9, 2.86, -3.75], 0.02);
  for (const s of [-1, 1]) { k.box('plain#0e0e10', 0.95, 0.05, 0.07, s * 0.62, 2.74, -4.05); for (let i = 0; i < 10; i++) k.sph('show#ffffff*1.5', 0.022, s * 0.62 + (i - 4.5) * 0.09, 2.73, -4.01, { seg: 6 }); }
  for (const s of [-1, 1]) { k.spk(s * 3.12, 1.98, 0.62, -s * 0.12, 0.92, 0.12); k.bar('plain#777', [s * 3.12, 2.7, 0.62], [s * 3.12, 3.0, 0.34], 0.012); } k.subs(-3.3, 0, 0.42, 1, 1, 0.62); k.subs(3.2, 0, 0.42, 1, 1, 0.5);
  k.at(3.0, 2.45, -3.9, -0.6, () => { k.lathe('plain#2a2a2e@0.4^0.6', [[0.24, 0], [0.25, 0.05], [0.24, 0.1]], 0, 0, 0, { seg: 20 }); });
  k.box('plain#5a1f22', 3.6, 0.008, 2.3, 0.1, 0.62, -2.2); k.box('plain#c39a5c', 3.3, 0.01, 2.0, 0.1, 0.62, -2.2); k.box('plain#7b2a26', 3.1, 0.012, 1.8, 0.1, 0.62, -2.2); for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) k.box('plain#1f3a52', 0.13, 0.014, 0.13, 0.1 + i * 0.27, 0.62, -2.2 + s * 0.68, { ry: 0.785 });
  k.band('blues', { z: -1.9, w: 5.2 });
}

function rightSide(k) {
  // Half wall with a counter: people lean here, level with the side of the stage.
  const z0 = REAR + 0.8, z1 = 6.6, l = z1 - z0, mid = (z0 + z1) / 2; k.box(WHITE, 0.14, 1.1, l, HALFWALL, 0, mid); k.box('plain#2a2b2e@0.3', 0.42, 0.05, l + 0.1, HALFWALL + 0.08, 1.1, mid); k.box('wood#a4713f@0.4', 0.07, 0.06, 6, HALFWALL - 0.2, 0.86, 3.6); for (let z = 0.9; z < z1; z += 1.35) k.box('wood#a4713f@0.4', 0.18, 0.04, 0.05, HALFWALL - 0.12, 0.87, z); k.box(WHITE, 0.24, 1.15, 0.24, HALFWALL, 0, z1);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box('wood#e9e4d8@0.5', 0.06, 0.035, 6.3, RIGHT - 0.1, 1.28 + i * 0.66, 3.75).userData.thin = s > 0;
  k.posters(16, [RIGHT - 0.11, 0.7], [RIGHT - 0.11, 6.9], 1.62, { ry: -HALF, rows: 2, h: 0.54, seed: 3 });
  for (let z = -2.6; z < 6.2; z += 0.9) { stool(k, HALFWALL + 0.62, z); if (k.r() < 0.75) k.fan(HALFWALL + 0.62, 0, z, -HALF, { stand: true, face: 0.6 }); }
  k.posters(4, [LEFT + 0.09, 1.0], [LEFT + 0.09, 3.0], 1.5, { ry: HALF, rows: 2, h: 0.55, seed: 7 }); k.posters(3, [LEFT + 0.09, 3.3], [LEFT + 0.09, 4.7], 2.7, { ry: HALF, h: 0.7, seed: 2 }); k.box('wood#5a3a24@0.35', 0.3, 0.05, 2.6, LEFT + 0.2, 1.06, 2.9);
  k.sign('LIVE\nMUSIC', 0.56, 0.4, 2.85, 3.25, 5.2, { color: '#ffd9a0', glow: 1.1 }); k.cyl('plain#5a1814@0.5', 0.36, 0.36, 0.09, 2.85, 3.25, 5.145, { rx: HALF, mid: true, seg: 28 }); k.cyl('plain#1a1a1c@0.4', 0.4, 0.4, 0.08, 2.85, 3.25, 5.14, { rx: HALF, mid: true, seg: 28 });
}

function floorAndTables(k) {
  k.quad('floor#23262b@0.24', [ALCOVE, 0, REAR], [RIGHT, 0, REAR], [RIGHT, 0, BACK], [ALCOVE, 0, BACK]);
  k.walk(LEFT + 0.35, HALFWALL - 0.3, 0, BAR.z0 - 0.35); k.walk(BAR.x + 0.3, HALFWALL - 0.3, BAR.z0 - 0.4, 6.9); k.walk(BAR.x + 0.3, RIGHT - 0.25, 6.85, BAR.z1 + 0.4); k.walk(ALCOVE + 0.3, RIGHT - 0.25, BAR.z1 + 0.35, BACK - 0.4); k.walk(HALFWALL + 0.35, RIGHT - 0.25, REAR + 0.4, 6.9); k.walk(ALCOVE + 0.9, BAR.x - 0.75, BAR.z0 + 0.8, BAR.z1 + 0.4);
  // Tall tables behind the dance floor, long ones by the front windows.
  for (const [x, z] of [[-0.6, 8.4], [1.3, 9.6], [3.6, 8.2]]) { k.cyl('wood#6b452c@0.3', 0.38, 0.38, 0.05, x, 1.03, z, { seg: 24 }); k.cyl(BLACK, 0.045, 0.045, 1.03, x, 0, z, { seg: 8 }); k.cyl(BLACK, 0.06, 0.28, 0.05, x, 0, z, { seg: 16 }); k.cyl('glow#ff9c4a*2.4', 0.03, 0.035, 0.07, x, 1.08, z, { seg: 8 }); for (const a of [0.3, 1.9, 3.5, 5]) { const X = x + 0.7 * Math.sin(a), Z = z + 0.7 * Math.cos(a); stool(k, X, Z); if (k.r() < 0.6) k.fan(X, 0, Z, a, { stand: true, face: 0.7 }); } }
  for (const [x, z] of [[-1.5, 11.9], [1.5, 11.9]]) { k.box('wood#5e3b28@0.25', 1.7, 0.05, 0.75, x, 1.0, z); k.box(CHROME, 1.72, 0.03, 0.77, x, 0.99, z); for (const s of [-1, 1]) { k.box(BLACK, 0.09, 1, 0.09, x + s * 0.5, 0, z); k.box(BLACK, 0.12, 0.04, 0.55, x + s * 0.5, 0, z); for (const t of [-1, 1]) { stool(k, x + s * 0.45, z + t * 0.65); if (k.r() < 0.55) k.fan(x + s * 0.45, 0, z + t * 0.65, t > 0 ? 0 : Math.PI, { stand: true, face: 0.7 }); } } }
  // Sound desk against the back, off the line to the doors.
  k.box('plain#1a1a1d', 1.5, 1.0, 0.75, 4.2, 0, 13.0); k.box('plain#33353b', 1.4, 0.07, 0.66, 4.2, 1.0, 13.0, { rx: 0.15 }); k.box('glow#4f7fff*1.1', 0.42, 0.26, 0.03, 4.2, 1.08, 12.64); k.fan(4.2, 0, 13.6, 0, {});
  k.ga(-3.1, 3.1, 0.95, 4.2, { d: 2.5, keep: (x, z) => !(x < -2.4 && z > 3.6) }); k.ga(-1.2, 3.1, 4.9, 7.4, { d: 2.0, keep: (x) => Math.abs(x + 0.2) > 0.5 || k.r() < 0.6 });
  // Ceiling fan with its three lamps, between the bar and the post.
  const f = new THREE.Group(); f.position.set(0.25, 3.3, 7.1); for (let i = 0; i < 5; i++) { const a = i * TAU / 5, b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.014, 0.14), k.mat('wood#4a2a1c')); b.position.set(0.46 * Math.cos(a), 0, 0.46 * Math.sin(a)); b.rotation.set(0.16, -a, 0, 'YXZ'); f.add(b); } k.put(f); k.tick((t) => { f.rotation.y = t * 2; });
  const brass = 'plain#a5803f@0.25^0.8'; k.bar(brass, [0.25, 3.3, 7.1], [0.25, 4.2, 7.1], 0.018); k.cyl(brass, 0.14, 0.1, 0.16, 0.25, 3.22, 7.1, { seg: 18 }); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; k.cyl(brass, 0.03, 0.055, 0.1, 0.25 + 0.13 * Math.sin(a), 3.08, 7.1 + 0.13 * Math.cos(a), { seg: 10 }); k.sph('lamp#ffd09a*3', 0.045, 0.25 + 0.14 * Math.sin(a), 3.07, 7.1 + 0.14 * Math.cos(a), { seg: 8 }); }
}

const heater = (k, x, z) => { k.cyl('plain#1b1b1d@0.4', 0.24, 0.26, 0.75, x, 0, z, { seg: 18 }); k.cyl(CHROME, 0.035, 0.035, 1.2, x, 0.75, z, { seg: 8 }); k.cyl('plain#8f9298@0.3^0.7', 0.12, 0.12, 0.3, x, 1.9, z, { seg: 14 }); k.cyl('glow#ff7a32*2', 0.123, 0.123, 0.16, x, 1.97, z, { seg: 14 }); k.cyl('plain#b9bcc0@0.3^0.8', 0.05, 0.46, 0.13, x, 2.2, z, { seg: 24 }); };
const picnic = (k, x, z, ry) => k.at(x, 0, z, ry, () => { const m = 'wood#c79a5e'; k.box(m, 1.8, 0.05, 0.74, 0, 0.72, 0); for (const s of [-1, 1]) { k.box(m, 1.8, 0.05, 0.27, 0, 0.44, s * 0.68); for (const u of [-0.62, 0.62]) k.beam(m, [u, 0.7, s * 0.2], [u, 0, s * 0.62], 0.09, 0.05); for (const u of [-0.55, 0.1, 0.6]) if (k.r() < 0.6) k.fan(u, 0, s * 0.72, s > 0 ? 0 : Math.PI, { stand: false, face: 0.3 }); } for (const u of [-0.62, 0.62]) k.box(m, 0.09, 0.05, 1.5, u, 0.4, 0); k.cyl('plain#a8512f', 0.06, 0.045, 0.09, 0.2, 0.77, 0, { seg: 10 }); k.sph('plain#5b8a45', 0.06, 0.2, 0.9, 0, { seg: 7 }); });

function yard(k) {
  const X0 = RIGHT + 0.1, X1 = 18, Z0 = -1, Z1 = 21, pad = 10.6, white = 'vwood#cdd5da';
  sky(k, { kind: 'earth', sun: [0.7, 0, 0.6], glow: '#ff9a62', stars: 0.7 }); k.outdoor = null;
  k.floor('concrete#83898c', X0 - 0.1, pad, Z0, Z1, -0.02); k.floor('carpet#bfb196@0.95', pad, X1, Z0, Z1, -0.03); k.quad('plain#141714', [-60, -0.12, -60], [70, -0.12, -60], [70, -0.12, 70], [-60, -0.12, 70]);
  k.wall(white, X0, Z0, X0, 7.15, 0, 3.05, 0.04); k.wall(white, X0, 12.05, X0, BACK + 0.1, 0, 3.05, 0.04); k.box('wood#5d6b76', 0.5, 0.12, BACK + 5, X0 + 0.15, 3.02, (BACK - 4) / 2);
  // Slatted fence on two sides, corrugated steel by the small stage.
  const slats = (x0, z0, x1, z1, h) => { k.wall('wood#a2643a', x0, z0, x1, z1, 0, h, 0.06); const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.4); for (let i = 0; i <= n; i++) k.box('wood#7d4a2c', 0.11, h + 0.1, 0.11, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n); };
  slats(X1, Z0, X1, Z1, 2.3); slats(X0, Z0, X1, Z0, 2.3); k.wall('metal#c9ced2@0.4^0.4', 16.4, Z1, X1, Z1, 0, 2.35, 0.05); k.wall('vwood#6b4128', 12.7, Z1 - 0.02, 16.4, Z1 - 0.02, 0, 2.35, 0.05);
  // The small stage: four posts, a hipped roof, warm lamps.
  const gx = 14.5, gz = 19.1, post = 'wood#6e4428', eave = 2.5, w = 1.75; k.box('wood#7a4d30', 3.7, 0.2, 3.3, gx, 0, gz); k.walk(gx - 1.8, gx + 1.8, gz - 1.65, gz + 1.6, 0.2); for (const s of [-1, 1]) for (const t of [-1, 1]) { k.box(post, 0.16, eave, 0.16, gx + s * 1.65, 0, gz + t * 1.45); k.beam(post, [gx + s * 1.65, 1.9, gz + t * 1.45], [gx + s * 1.1, eave, gz + t * 1.45], 0.09, 0.09); } for (const t of [-1, 1]) { k.box(post, 3.7, 0.18, 0.14, gx, eave - 0.05, gz + t * 1.45); k.box(post, 0.14, 0.18, 3.2, gx + t * 1.65, eave - 0.05, gz); }
  const apex = [gx, 3.5, gz], c = [[-w - 0.3, -w], [w + 0.3, -w], [w + 0.3, w], [-w - 0.3, w]].map(([a, b]) => [gx + a, eave + 0.08, gz + b]); for (let i = 0; i < 4; i++) k.quad('slat#56616b', apex, apex, c[(i + 1) % 4], c[i]);
  k.box('plain#7a2a2a', 2.6, 0.01, 2, gx, 0.2, gz); k.gear('amp', gx + 0.95, 0.2, gz + 0.7, Math.PI, {}, 0.9); for (const s of [-1, 1]) { k.cyl('wood#a5744a', 0.27, 0.27, 0.85, gx + s * 2.35, 0, gz - 1.2, { seg: 16 }); for (const y of [0.12, 0.42, 0.7]) k.cyl('plain#55585c^0.6', 0.285, 0.285, 0.04, gx + s * 2.35, y, gz - 1.2, { seg: 16 }); k.at(gx + s * 2.35, 0.85, gz - 1.2, Math.PI, () => k.box('plain#121214', 0.36, 0.58, 0.34, 0, 0, 0)); k.sph('glow#ff5a78*2.4', 0.06, gx + s * 1.1, eave - 0.12, gz - 1.3, { seg: 8 }); k.sph('glow#ffb060*2.4', 0.06, gx + s * 0.4, eave - 0.12, gz - 1.3, { seg: 8 }); }
  // The painted fence, and the outdoor bar in its own little gabled house.
  k.wall('wood#24508a', X0, Z1, 12.7, Z1, 0, 2.5, 0.08); k.poster(muralArt(), 5.4, 2.45, 9.95, 1.24, Z1 - 0.06, Math.PI, { glow: 0.42 });
  const hx = X0 + 1.9, h0 = 14.6, h1 = 18.8, hm = (h0 + h1) / 2, side = 2.75; k.box('vwood#2f5f9c', 3.8, side, h1 - h0, hx, 0, hm); k.at(hx + 1.9, 0, hm, HALF, () => k.plate('vwood#c4ccd2', [[-2.1, side], [2.1, side], [0, side + 0.85]], { z: 0.02, d: 0.1 })); k.at(hx - 1.85, 0, hm, HALF, () => k.plate('vwood#c4ccd2', [[-2.1, side], [2.1, side], [0, side + 0.85]], { z: 0, d: 0.1 }));
  for (const s of [-1, 1]) k.quad('slat#4d5a68', [hx - 2.2, side + 0.92, hm], [hx + 2.25, side + 0.92, hm], [hx + 2.25, side - 0.08, hm + s * 2.45], [hx - 2.2, side - 0.08, hm + s * 2.45]);
  k.poster(ribbons(1000, 700, '#2a63a8', 6), 3.7, 2.6, hx, 1.35, h0 - 0.01, Math.PI, { glow: 0.3 });
  const fx = hx + 1.92; k.poster(ribbons(1200, 330, '#241614', 3), 4.1, 1.08, fx + 0.005, 0.56, hm, HALF, { glow: 0.4 }); for (const z of [hm - 1, hm + 1]) { for (const [a, m] of [[1.75, 'plain#8c2f22'], [1.6, 'plain#f0c23c'], [1.45, 'plain#8c2f22']]) k.box(m, 0.03 + (1.8 - a) * 0.05, 0.85 - (1.75 - a), a, fx, 1.18 + (1.75 - a) / 2, z); k.box('lamp#ffcf8a*1.1', 0.08, 0.5, 1.25, fx, 1.36, z); } k.box('wood#b99a72@0.4', 0.42, 0.06, 4.1, fx + 0.2, 1.08, hm); k.quad('plain#eef0ee', [fx, 2.68, h0], [fx, 2.68, h1], [fx + 1.0, 2.22, h1], [fx + 1.0, 2.22, h0]); k.fan(fx - 0.5, 0, hm - 1, HALF, { face: 0 });
  // Tables, heaters, folded umbrellas, strings of bulbs from the roof to the fence.
  for (const [x, z] of [[7.4, 3.4], [9.2, 6.2], [7.8, 12.8], [9.4, 10.6]]) k.table(x, z, { n: 4, mat: 'wood#b98a58@0.4', chair: '#1b1b1d' }); for (const [x, z, a] of [[12.6, 3.2, 0.2], [15.6, 5.4, -0.3], [12.7, 8.4, 0.1], [15.9, 10.6, 0.35], [13.2, 13.8, -0.1]]) picnic(k, x, z, a); for (const [x, z] of [[10.7, 4.6], [14.3, 7], [10.8, 11.8], [17, 13.6]]) heater(k, x, z);
  for (let i = 0; i < 5; i++) { const x = 16.75 + i * 0.27; k.bar('plain#d8d2c4', [x, 0, Z1 - 0.4], [x, 2.5, Z1 - 0.4], 0.02); k.cyl(i % 2 ? 'plain#1d2c4a' : 'plain#a02a26', 0.03, 0.15, 1.4, x, 1.0, Z1 - 0.4, { seg: 8 }); }
  for (let i = 0; i < 6; i++) { const z = 1.5 + i * 3.2, z2 = z + (i % 2 ? 1.4 : -1.2); k.bar('wood#7d4a2c', [X1, 2.2, z2], [X1, 3.9, z2], 0.05); k.bulbs([X0 + 0.3, 3.5, z], [X1, 3.8, z2], 15, { sag: 0.45, k: 4 }); }
  const r = rng(9); trees(k, Array.from({ length: 26 }, (_, i) => [-8 + i * 1.7 + 2 * r(), -0.3, Z1 + 4 + 9 * r(), 6 + 5 * r()]), { kind: 'leafy', leaf: '#3a4f2e' }); trees(k, Array.from({ length: 14 }, (_, i) => [X1 + 5 + 8 * r(), -0.3, -8 + i * 2.2, 5 + 5 * r()]), { kind: 'leafy', leaf: '#33472c' });
  for (const z of [2.2, 13.4]) { k.cyl('plain#8c4a30', 0.3, 0.22, 0.5, X0 + 0.6, 0, z, { seg: 16 }); k.sph('grass#4a7a3d', 0.42, X0 + 0.6, 0.8, z, { seg: 10 }); }
}

export default {
  id: 'moes', name: 'Moe’s Alley', short: 'Santa Cruz', place: 'Commercial Way, Santa Cruz', group: 'club', music: 'blues', pal: 'Ruby', haze: 0.45, day: 0.4, ac: { rt: [0.8, 0.6, 0.4], v: 620, near: 5 },
  blurb: 'A blues room in a row of auto shops. The bar curves round on your left, a painted beam says Hooked on the Feeling just ahead of the band, and people lean on the half wall beside the stage. Out of the doors on the right is the Yard: gravel, picnic tables, and a second little stage under the bulbs.',
  facts: [['Capacity', 'about 300'], ['Stage', '6.1 m wide, 4.3 m deep'], ['Bar', 'on your left as you face the band']],
  views: [{ name: 'By the bar', at: [-0.5, 1.62, 9.3], look: [0.1, 1.75, 0], fov: 68 }, { name: 'Dance floor', at: [0.5, 1.65, 4.1], look: [0, 1.6, -2.2], fov: 68 }, { name: 'The half wall', at: [4.5, 1.62, 3.4], look: [0.2, 1.45, -1.9], fov: 72 }, { name: 'The Yard', at: [14.2, 1.65, 10.4], look: [11.2, 1.75, 19.5], fov: 78 }, { name: 'On stage', at: [2.5, 2.3, -3.0], look: [-1.6, 1.5, 7], fov: 82 }],
  // Fixed shots for the concert camera: the painted beam would hide the band from its usual place further back.
  shots: { wide: { p: [-0.35, 1.7, 8.9], look: [0.05, 1.72, 0], fov: 62, drift: [0.5, 0, -0.5] } },
  build(k) {
    k.reach = 6; k.key = { y: 3.2, w: 38, d: 38, cz: 7, E: 0.55 }; k.wash = { y: 2.75, z: 2.6, w: 2.5, back: -3.7, E: 1, aud: 5, ay: 2.9, aw: 2.2, Ea: 0.6 }; k.amb = { sky: '#9a8a98', ground: '#4c3a34', dark: 0.24, lit: 1.0 };
    yard(k); shell(k); floorAndTables(k); bar(k); beams(k); stage(k); rightSide(k);
    k.house(0.25, 2.95, 7.1, 1.0, 3, '#ffc890'); k.house(-3.6, 2.1, 7.4, 0.9, 1.6, '#ffae66', 0.5); k.house(0.2, 2.7, 2.4, 0.7, 2.2, '#ffc890'); k.house(4.6, 2.5, 3.4, 0.7, 1.7, '#ffd2a0', 0.25); k.house(10.5, 3.2, 9, 0.8, 3.6, '#ffbe7a', 0.6); k.house(13.4, 2.4, 17.2, 0.8, 2.4, '#ffb070', 0.6);
  },
};
