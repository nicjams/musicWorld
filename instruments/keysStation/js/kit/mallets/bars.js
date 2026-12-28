// What the xylophone, marimba and vibraphone share as plain data: where every bar lies, what bars and
// mallets are made of, and the settings all three have. No three, no DOM: it also runs in the audio thread.
import { flag, num, pick } from '../../spec.js';

export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], isSharp = (k) => [1, 3, 6, 8, 10].includes(((k % 12) + 12) % 12), nameOf = (k) => NAMES[k % 12] + (Math.floor(k / 12) - 1);
export const lerp = (t, x) => { let i = 0; while (i < t.length - 2 && x > t[i + 1][0]) i++; const [a, b] = t[i], [c, d] = t[i + 1]; return b + (d - b) * (x - a) / (c - a); };

/**
 * Every bar of a layout at true size, in meters (x = 0 the middle, z = 0 between the rows, y = 0 the top of the naturals).
 * o: lo, hi; w: widths of the lowest and highest bar; l: [[key, length], …]; t: thickness, low and high; gap between
 * naturals; lap: how far the ends of the rows reach past z = 0 (negative: a gap); up: how much higher the sharps lie.
 * x, y, z: where a mallet lands; c: the middle of the bar's length; t: its thickness.
 */
export function layout(o) {
  const keys = Array.from({ length: o.hi - o.lo + 1 }, (_, i) => o.lo + i), nat = keys.filter((k) => !isSharp(k)), wide = (k) => o.w[0] + (o.w[1] - o.w[0]) * (k - o.lo) / (o.hi - o.lo), x = {}, r = (v) => Math.round(v * 1e5) / 1e5; let at = 0;
  nat.forEach((k, i) => { if (i) at += (wide(nat[i - 1]) + wide(k)) / 2 + o.gap; x[k] = at; }); for (const k of keys) if (isSharp(k)) x[k] = (x[k - 1] + x[k + 1]) / 2;
  const mid = (x[nat[0]] - wide(nat[0]) / 2 + at + wide(nat[nat.length - 1]) / 2) / 2;
  return Object.fromEntries(keys.map((k) => { const s = isSharp(k), l = lerp(o.l, k), c = (l / 2 - o.lap) * (s ? -1 : 1), t = o.t[0] + (o.t[1] - o.t[0]) * (k - o.lo) / (o.hi - o.lo); return [k, { x: r(x[k] - mid), y: s ? o.up : 0, z: r(c + (s ? 0.12 : 0.07) * l), w: r(wide(k)), l: r(l), c: r(c), t: r(t) }]; }));
}

/** How far the disc in tube k is turned ahead of the shaft; x: the bar's place, -1 .. 1; line: how much they are out of line, 0 .. 1. */
export const ahead = (k, x, line) => line * (0.9 * x + (isSharp(k) ? 0.7 : 0) + 0.25 * odd(k, 30));
/** Always the same "random" number, -1 .. 1, for the small differences between bars. */
export const odd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };
/** The air in a tube that answers to pitch f: a quarter of the wave, less what the open end adds. */
export const column = (k, r) => 343.8 / 4 / (440 * 2 ** ((k - 69) / 12)) - 0.61 * r;

/**
 * Mallets. ms: how long the head touches a heavy bar at 1.5 m/s; p: how it stiffens when squeezed (1.5 a hard ball, 3 yarn
 * around a hard core); g: weight of the head in grams with the part of the stick that counts; tick: the noise of the contact.
 */
export const HEADS = {
  puff: { name: 'Extra soft yarn', ms: 6.2, p: 2.9, g: 36, r: 0.0215, color: '#d9c9e8', stick: '#d8b27a', kind: 'yarn', tick: 0.15 },
  soft: { name: 'Soft yarn', ms: 4.2, p: 2.8, g: 34, r: 0.0200, color: '#7f9fd6', stick: '#d8b27a', kind: 'yarn', tick: 0.22 },
  medium: { name: 'Medium yarn', ms: 2.7, p: 2.7, g: 32, r: 0.0185, color: '#4d9b80', stick: '#d8b27a', kind: 'yarn', tick: 0.35 },
  firm: { name: 'Medium hard yarn', ms: 1.85, p: 2.5, g: 31, r: 0.0180, color: '#d99a3c', stick: '#d8b27a', kind: 'yarn', tick: 0.5 },
  hard: { name: 'Hard yarn', ms: 1.25, p: 2.3, g: 30, r: 0.0170, color: '#c4483a', stick: '#d8b27a', kind: 'yarn', tick: 0.65 },
  two: { name: 'Two-tone, soft skin over a hard core', ms: 3.4, p: 4.0, g: 33, r: 0.0190, color: '#b06fb0', stick: '#caa06a', kind: 'yarn', tick: 0.5 },
  cordSoft: { name: 'Soft cord', ms: 3.1, p: 2.6, g: 29, r: 0.0175, color: '#e6e1d4', stick: '#c9a066', kind: 'cord', tick: 0.25 },
  cordMed: { name: 'Medium cord', ms: 1.9, p: 2.4, g: 28, r: 0.0165, color: '#5d86c8', stick: '#c9a066', kind: 'cord', tick: 0.4 },
  cordHard: { name: 'Hard cord', ms: 1.15, p: 2.2, g: 27, r: 0.0155, color: '#30343c', stick: '#c9a066', kind: 'cord', tick: 0.6 },
  gumSoft: { name: 'Soft rubber', ms: 2.0, p: 1.8, g: 22, r: 0.0150, color: '#b9853f', stick: '#caa06a', kind: 'ball', tick: 0.5 },
  gum: { name: 'Hard rubber', ms: 0.95, p: 1.7, g: 21, r: 0.0140, color: '#26282c', stick: '#caa06a', kind: 'ball', tick: 0.55 },
  wood: { name: 'Rosewood ball', ms: 0.55, p: 1.55, g: 15, r: 0.0140, color: '#5a2b20', stick: '#caa06a', kind: 'ball', tick: 0.6 },
  poly: { name: 'Hard plastic', ms: 0.40, p: 1.5, g: 17, r: 0.0140, color: '#e9e6dc', stick: '#1f2023', kind: 'ball', tick: 0.55 },
  acryl: { name: 'Clear acrylic', ms: 0.31, p: 1.5, g: 19, r: 0.0140, color: '#a8d8e6', stick: '#1f2023', kind: 'ball', tick: 0.5 },
  brass: { name: 'Brass', ms: 0.20, p: 1.5, g: 27, r: 0.0100, color: '#d6a94a', stick: '#1f2023', kind: 'ball', tick: 0.4 },
  shaft: { name: 'Birch handles, no heads', ms: 0.70, p: 1.6, g: 9, r: 0.0050, color: '#e2c391', stick: '#e2c391', kind: 'shaft', tick: 0.5 },
};

/**
 * Bars. rho: density; loss: share of the energy lost inside the material in a turn (over 2 pi); air: what the cords and posts
 * take, per second; firm: how strongly the high modes speak; look: base, grain and light color for the drawings.
 */
export const STUFF = {
  rosewood: { name: 'Rosewood', rho: 1050, loss: 0.0048, air: 0.35, firm: 1, look: ['#5b2c1e', '#260f09', '#8f4e35'], metal: false },
  padauk: { name: 'Padauk', rho: 780, loss: 0.0068, air: 0.45, firm: 0.9, look: ['#96401f', '#4f1a0b', '#c4693d'], metal: false },
  synthetic: { name: 'Glass fiber', rho: 1650, loss: 0.0031, air: 0.35, firm: 1.25, look: ['#3f1d17', '#2c110d', '#5c2f26'], metal: false },
  silver: { name: 'Aluminium, silver', rho: 2700, loss: 0.00021, air: 0.17, firm: 1, look: ['#c9ccd1', '#9fa3aa', '#f3f5f8'], metal: true },
  gold: { name: 'Aluminium, gold', rho: 2700, loss: 0.00021, air: 0.17, firm: 1, look: ['#d4af5a', '#a88436', '#f6e2a4'], metal: true },
  steel: { name: 'Steel, as in the first ones', rho: 7850, loss: 0.00012, air: 0.13, firm: 1.15, look: ['#8f969f', '#666c75', '#d5dbe2'], metal: true },
};

export const ROOMS = ['Dry', 'Studio', 'Recital room', 'Concert hall'], FEELS = ['Both hands on every bar', 'Hand to hand', 'Ripple, one mallet after another'];
export const pc = (name, def, o) => num(name, 0, 100, def, { step: 1, unit: '%', ...o });
/** The settings all three have. mallets, bars: which HEADS and STUFF there are to choose from. */
export const shared = ({ mallets, bars, strokes }) => ({
  mallet: pick('Mallets', mallets.map((m) => HEADS[m].name), 2), stroke: pick('Stroke', strokes), pos: pc('Strike position', 14, { show: (v) => (v < 5 ? 'Center' : v > 44 && v < 66 ? 'Over the node' : v > 90 ? 'At the end' : `${Math.round(v)} % toward the end`) }), touch: num('Keys feel', -5, 5, 0, { digits: 1, show: (v) => (Math.abs(v) < 0.3 ? 'Even' : v < 0 ? `Light ${(-v).toFixed(1)}` : `Heavy ${v.toFixed(1)}`) }), knock: pc('Knock of the mallet', 50), human: pc('Human timing', 20),
  roll: flag('Roll while held'), rate: num('Roll speed', 5, 22, 13, { digits: 1, unit: 'strokes a second' }), uneven: pc('Roll unevenness', 25), feel: pick('Roll', FEELS, 1),
  bar: pick('Bars', bars.map((b) => STUFF[b].name)), age: pc('Age of the bars', 8), a4: num('A4', 440, 443, 440, { step: 0.5, digits: 1, unit: 'Hz' }), stretch: pc('Stretch', 30), hum: pc('Bars hum along', 25),
  tubes: flag('Resonators', true), fit: pc('Resonators close to the bars', 70), temp: num('Temperature', 5, 38, 21, { step: 0.5, digits: 1, unit: '°C' }),
  close: pc('Close pair', 80), player: pc("Player's side", 30), over: pc('Overhead', 0), hall: pc('Hall pair', 0), width: pc('Width', 60), room: pick('Room', ROOMS, 1), wet: pc('Reverb', 22), vol: pc('Volume', 80),
});
