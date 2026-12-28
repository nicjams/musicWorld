// Single-cycle waves and wavetables, made here from their overtones so that no sampled data is needed.
// Each wave is kept in ten versions with fewer and fewer overtones, so high notes stay clean.
import { TAU } from './common.js';
export const WN = 1024, LEVELS = 10;
const COS = new Float64Array(WN), SIN = new Float64Array(WN); for (let i = 0; i < WN; i++) { COS[i] = Math.cos(TAU * i / WN); SIN[i] = Math.sin(TAU * i / WN); }
function fft(re, im, back) {
  for (let i = 1, j = 0; i < WN; i++) { let b = WN >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let n = 2; n <= WN; n *= 2) { const h = n / 2, s = WN / n; for (let i = 0; i < WN; i += n) for (let k = 0; k < h; k++) { const c = COS[k * s], w = back ? SIN[k * s] : -SIN[k * s], a = i + k, b = a + h, x = re[b] * c - im[b] * w, y = re[b] * w + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
/** amps: strength of overtone h as sin (a) and cos (b) parts. */
export function build(a, b) {
  const out = []; let gain = 0;
  for (let l = 0; l < LEVELS; l++) {
    const top = Math.max(1, 511 >> l), re = new Float64Array(WN), im = new Float64Array(WN); for (let h = 1; h <= top; h++) { const s = a[h] || 0, c = (b && b[h]) || 0; re[h] = c / 2; im[h] = -s / 2; re[WN - h] = c / 2; im[WN - h] = s / 2; } fft(re, im, true);
    if (!l) { let e = 0, p = 0; for (const x of re) { e += x * x; p = Math.max(p, Math.abs(x)); } gain = Math.min(0.6 / Math.sqrt(e / WN + 1e-12), 1.6 / (p + 1e-9)); } const w = new Float32Array(WN + 1); for (let i = 0; i <= WN; i++) w[i] = re[i & (WN - 1)] * gain; out.push(w);
  }
  return out;
}
export const fromSpectrum = (f) => { const a = new Float64Array(512); for (let h = 1; h < 512; h++) a[h] = f(h); return build(a); };
export function fromWave(f) { const re = new Float64Array(WN), im = new Float64Array(WN), a = new Float64Array(512), b = new Float64Array(512); for (let i = 0; i < WN; i++) re[i] = f(i / WN); fft(re, im, false); for (let h = 1; h < 512; h++) { b[h] = 2 * re[h] / WN; a[h] = -2 * im[h] / WN; } return build(a, b); }
/** Which version of a wave to read at this speed (turns per sample). */
export const level = (dt) => { const l = Math.ceil(Math.log2(Math.max(1, dt * 900))); return l > 9 ? 9 : l; };
export const read = (w, p) => { p = (p - Math.floor(p)) * WN; const i = p | 0; return w[i] + (w[i + 1] - w[i]) * (p - i); };

const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }, bump = (h, at, w) => Math.exp(-(((h - at) / w) ** 2)), S = (p) => Math.sin(TAU * p), saw = (p) => 1 - 2 * (p - Math.floor(p));
const VOWEL = [[730, 1090, 2440], [530, 1840, 2480], [270, 2290, 3010], [570, 840, 2410], [300, 870, 2240]], vowel = (k, h, f0 = 110) => { const x = k * 4, i = Math.min(3, x | 0), f = x - i, hz = h * f0; let s = 0; for (let j = 0; j < 3; j++) { const at = VOWEL[i][j] * (1 - f) + VOWEL[i + 1][j] * f; s += [1, 0.6, 0.35][j] / (1 + ((hz - at) / (60 + at * 0.06)) ** 2); } return (s + 0.03) / Math.sqrt(h); };
const spec = (n, f) => [n, (k) => fromSpectrum((h) => f(k, h))], wav = (n, f) => [n, (k) => fromWave((p) => f(k, p))];
export const TABLES = {
  'Sine': spec(1, (k, h) => (h === 1 ? 1 : 0)), 'Harmonic Climb': spec(24, (k, h) => bump(h, 1 + 23 * k, 0.8) + (h === 1 ? 0.25 : 0)), 'Opening Saw': spec(12, (k, h) => 1 / h / (1 + (h / (1 + 180 * k * k)) ** 4)), 'Vowels': spec(9, (k, h) => vowel(k, h)), 'Thin Pulse': spec(12, (k, h) => Math.sin(Math.PI * h * (0.5 - 0.47 * k)) / h), 'Odd To Even': spec(10, (k, h) => (h & 1 ? 1 - k : h === 2 ? 1 : k) / h),
  'Moving Comb': spec(16, (k, h) => Math.cos(Math.PI * h * (0.08 + 0.42 * k)) / h ** 0.8), 'Bell Tower': spec(12, (k, h) => [1, 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31].reduce((s, q, i) => s + (h === q ? Math.exp(-i * (1.4 - 1.2 * k) * 0.6) : 0), 0)), 'Drawbars': spec(9, (k, h) => [1, 2, 3, 4, 6, 8, 10, 12, 16].reduce((s, q, i) => s + (h === q ? bump(i, k * 8, 2.2) + (i < 2 ? 0.4 : 0) : 0), 0)), 'Digital Dice': spec(16, (k, h) => (h < 40 ? hash(h, Math.round(k * 15)) ** 3 / h ** 0.5 : 0)), 'Machine Code': spec(16, (k, h) => (h < 90 && hash(h, 7 + Math.round(k * 15)) > 0.72 ? 1 / h ** 0.35 : 0)),
  'Resonator': spec(16, (k, h) => 1 / h / (1 + (h / (2 + 40 * k)) ** 3) + 0.5 * bump(h, 2 + 40 * k, 1.2)), 'Cross Peaks': spec(16, (k, h) => bump(h, 1 + 28 * k, 1) + bump(h, 29 - 28 * k, 1) + 0.3 / h ** 2), 'FM Two To One': wav(14, (k, p) => S(p + k * 1.1 * S(2 * p) )), 'FM Three To One': wav(14, (k, p) => S(p + k * 1.0 * S(3 * p))), 'FM Seven To One': wav(14, (k, p) => S(p + k * 0.7 * S(7 * p))),
  'Sync Sweep': wav(24, (k, p) => saw(p * (1 + 7 * k))), 'Folded Sine': wav(16, (k, p) => S(0.25 * (1 + 9 * k) * S(p))), 'Bit Steps': wav(12, (k, p) => { const q = 2 + 14 * (1 - k); return Math.round(S(p) * q / 2) / q * 2; }), 'Twin Pulses': wav(14, (k, p) => (p < 0.06 ? 1 : 0) - (p > 0.1 + 0.8 * k && p < 0.16 + 0.8 * k ? 1 : 0)), 'Brass Swell': spec(12, (k, h) => Math.exp(-(h - 1) * (1.2 - 1.12 * k)) * (1 + 0.8 * bump(h, 5, 2))), 'Rosin': spec(10, (k, h) => (1 + 2.4 * bump(h * 110, 500 + 900 * k, 160) + 1.6 * bump(h * 110, 2600, 500)) / h), 'Choir Ooh Aah': spec(8, (k, h) => vowel(0.98 - 0.98 * k, h, 130)), 'Nasal': spec(10, (k, h) => bump(h, 8 + 16 * k, 3) + 0.2 / h),
  'Sheet Metal': spec(16, (k, h) => Math.abs(Math.sin(h * h * (0.11 + 0.05 * k))) / h ** 0.45 * (h < 120 ? 1 : 0)), 'Chirp': wav(16, (k, p) => S(p + (6 * k) * p * p) * (1 - p) ** 0.4), 'Window Sync': wav(24, (k, p) => (0.5 - 0.5 * Math.cos(TAU * p)) * S(p * (1 + 15 * k))), 'Octave Stack': spec(12, (k, h) => [1, 2, 4, 8, 16, 32, 64].reduce((s, q, i) => s + (h === q ? bump(i, 6 * k, 1.4) : 0), 0)), 'Fifth Stack': spec(12, (k, h) => [2, 3, 4, 6, 9, 12, 18, 24].reduce((s, q, i) => s + (h === q ? bump(i, 7 * k, 2) : 0), 0)), 'Dust': spec(16, (k, h) => (hash(h, 40 + Math.round(k * 15)) - 0.5) / h ** 0.2 * (h < 200 ? 1 : 0)), 'Staircase': wav(12, (k, p) => Math.floor(p * (2 + 14 * k)) / (1 + 14 * k) * 2 - 1), 'Grit': wav(14, (k, p) => Math.sign(S(p)) * Math.abs(S(p)) ** (1 - 0.9 * k) + 0.7 * k * S(p * 13) * S(p)),
};
export const TABLE_NAMES = Object.keys(TABLES), made = {};
/** All waves of a table, made the first time it is asked for. */
export function table(i) { const name = TABLE_NAMES[i] || 'Sine'; if (!made[name]) { const [n, f] = TABLES[name]; made[name] = Array.from({ length: n }, (_, j) => f(n > 1 ? j / (n - 1) : 0)); } return made[name]; }
const spectral = [];
/** The 64 fixed waves of the classic oscillator: sine, triangle, then overtone mixtures from soft to bright. */
export function wave64(i) {
  i = Math.max(0, Math.min(63, Math.round(i))); if (spectral[i]) return spectral[i]; if (!i) return (spectral[0] = fromSpectrum((h) => (h === 1 ? 1 : 0))); if (i === 1) return (spectral[1] = fromSpectrum((h) => (h & 1 ? (h & 2 ? -1 : 1) / h / h : 0)));
  const fam = (i - 2) % 6, q = Math.floor((i - 2) / 6) + 1; return (spectral[i] = fromSpectrum((h) => [() => (h === 1 || h === q + 1 ? 1 / Math.sqrt(h) : 0), () => (h % (q + 1) === 1 && h < 60 ? 1 / h : 0), () => (h <= q * 3 ? 1 / h ** 0.6 : 0) * (h & 1 ? 1 : 0.4), () => bump(h, q * 2 + 1, 1.3) + (h === 1 ? 0.6 : 0), () => (hash(h, i) > 0.55 ? 1 : 0.05) / h ** 0.9 * (h < 50 ? 1 : 0), () => (h === 1 ? 1 : h === 2 * q ? 0.7 : h === 3 * q ? 0.5 : h === 5 * q ? 0.3 : 0)][fam]()));
}
