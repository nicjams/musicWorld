// The Subsequent 37 as data: every control with its range and MIDI number (from the owner's manual),
// and a bank of sounds made for this engine.
import { defaults, flag, num, pick } from '../spec.js';
import { DIVISIONS } from '../dsp/moog.js';

const s = (n, d, cc) => num(n, 0.001, 10, d, { log: true, unit: 's', cc }), ten = (n, d, cc) => num(n, 0, 10, d, { cc }), five = (n, d = 0, cc) => num(n, -5, 5, d, { cc });
const OCT = ["16'", "8'", "4'", "2'"], SRC = ['Triangle', 'Square', 'Sawtooth', 'Ramp', 'S&H', 'Filter EG', 'Constant'], DEST = ['Osc 1 wave', 'Osc 1+2 wave', 'Osc 2 wave', 'VCA level', 'Noise level', 'LFO rate', 'EG time'];
const env = (q, name, cc) => ({
  [q + 'A']: s(name + ' attack', 0.002, cc[0]), [q + 'D']: s(name + ' decay', 0.4, cc[1]), [q + 'S']: ten(name + ' sustain', q === 'a' ? 10 : 5, cc[2]), [q + 'R']: s(name + ' release', 0.08, cc[3]),
  [q + 'Delay']: num(name + ' delay', 0, 10, 0, { unit: 's' }), [q + 'Hold']: num(name + ' hold', 0, 10, 0, { unit: 's' }), [q + 'Vel']: ten(name + ' velocity', q === 'a' ? 5 : 4), [q + 'Kb']: num(name + ' KB track', -5, 5, 0),
  [q + 'Multi']: flag(name + ' multi trig'), [q + 'Reset']: flag(name + ' reset'), [q + 'Sync']: flag(name + ' sync'), [q + 'Loop']: flag(name + ' loop'), [q + 'Latch']: flag(name + ' latch on'),
});
const mod = (b, cc) => ({
  [`m${b}Rate`]: num(`LFO ${b} rate`, 0.1, 100, b === 1 ? 6 : 2, { log: true, unit: 'Hz', cc: cc[0] }), [`m${b}Src`]: pick(`Mod ${b} source`, SRC), [`m${b}Hi`]: flag(`LFO ${b} hi range`), [`m${b}Sync`]: flag(`LFO ${b} sync`), [`m${b}Reset`]: flag(`LFO ${b} KB reset`),
  [`m${b}Pitch`]: five(`Mod ${b} pitch amount`, 0, cc[1]), [`m${b}Osc`]: pick(`Mod ${b} pitch osc`, ['1', '2', '1+2'], 2), [`m${b}Filter`]: five(`Mod ${b} filter amount`, 0, cc[2]), [`m${b}Amt`]: five(`Mod ${b} amount`, 0, cc[3]), [`m${b}Dest`]: pick(`Mod ${b} destination`, DEST),
  [`m${b}Wheel`]: flag(`Mod ${b} from mod wheel`, b === 1), [`m${b}Vel`]: five(`Mod ${b} velocity`), [`m${b}Press`]: five(`Mod ${b} aftertouch`),
});
export const params = {
  o1Oct: pick('Osc 1 octave', OCT, 1, { cc: 74 }), o1Wave: num('Osc 1 wave', 0, 1, 0.33, { cc: 9, show: wave }), o2Oct: pick('Osc 2 octave', OCT, 1, { cc: 75 }), o2Wave: num('Osc 2 wave', 0, 1, 0.33, { cc: 14, show: wave }), sync: flag('Hard sync', false, { cc: 77 }), oscReset: flag('Osc KB reset', false, { cc: 81 }), duo: flag('Duo mode', false, { cc: 110 }), duoKeys: pick('KB control', ['Off', 'Low', 'High'], 1), freq2: num('Osc 2 frequency', -7, 7, 0, { unit: 'semi', digits: 2, cc: 12 }), beat: num('Osc 2 beat frequency', -3.5, 3.5, 0.6, { unit: 'Hz', digits: 2, show: (v) => (v > 0 ? '+' : '') + v.toFixed(2) + ' Hz', cc: 13 }),
  osc1: ten('Osc 1 level', 5, 114), sub: ten('Sub 1 level', 0, 115), osc2: ten('Osc 2 level', 5, 116), noise: ten('Noise level', 0, 117), fb: ten('Feedback', 0, 118), osc1On: flag('Osc 1', true), subOn: flag('Sub 1', true), osc2On: flag('Osc 2', true), noiseOn: flag('Noise', true), fbOn: flag('Feedback on', true),
  cutoff: num('Cutoff', 20, 20000, 1200, { log: true, unit: 'Hz', cc: 19 }), res: ten('Resonance', 1, 21), drive: ten('MultiDrive', 2, 18), slope: pick('Slope', ['6 dB', '12 dB', '18 dB', '24 dB'], 3, { cc: 109 }), egAmt: five('Filter EG amount', 1.5, 27), kbTrack: num('Filter KB track', 0, 2, 0.5, { digits: 2, show: (v) => v.toFixed(2) + ':1', cc: 22 }),
  ...env('f', 'Filter', [23, 24, 25, 26]), ...env('a', 'Amp', [28, 29, 30, 31]), ...mod(1, [3, 4, 11, 6]), ...mod(2, [8, 17, 20, 10]),
  glide: ten('Glide time', 3, 5), glideOsc: pick('Glide osc', ['1', '2', '1+2'], 2), glideType: pick('Glide type', ['LCR', 'LCT', 'EXP']), glideGated: flag('Glide gated'), glideLegato: flag('Legato glide'), glideOn: flag('Glide on', false, { cc: 65 }),
  arpOn: flag('Arp on', false, { cc: 73 }), latch: flag('Arp latch', false, { cc: 69 }), arpRate: num('Arp rate', 2, 280, 120, { log: true, step: 1, unit: 'BPM' }), arpSync: flag('Arp sync'), range: num('Arp range', -2, 2, 0, { step: 1, unit: 'oct' }), backForth: flag('Back/forth'), invert: flag('Invert'), pattern: pick('Pattern', ['Up', 'Down', 'Order', 'Random', 'Seq', 'Rec']), arpDiv: pick('Arp clock div', DIVISIONS.map((d) => d[0]), 13), arpGate: num('Gate length', 5, 100, 50, { step: 1, unit: '%' }), swing: num('Swing', 25, 75, 50, { step: 1, unit: '%' }),
  transpose: num('KB transpose', -12, 12, 0, { step: 1, unit: 'semi' }), priority: pick('KB priority', ['Last', 'Low', 'High']), bendUp: num('Bend up', 0, 24, 2, { step: 1, unit: 'semi' }), bendDown: num('Bend down', 0, 24, 2, { step: 1, unit: 'semi' }), presetVol: ten('Preset volume', 7), volume: ten('Volume', 7, 7), fine: num('Fine tune', -1, 1, 0, { digits: 2, unit: 'semi' }),
};
function wave(v) { const w = v * 3; return w < 0.06 ? 'Triangle' : w < 0.94 ? `Tri ${Math.round(100 - w * 100)} saw ${Math.round(w * 100)}` : w < 1.06 ? 'Sawtooth' : w < 1.94 ? `Saw ${Math.round(200 - w * 100)} sqr ${Math.round(w * 100 - 100)}` : w < 2.06 ? 'Square' : `Pulse ${Math.round(50 - 46 * (w - 2))}%`; }
const TRI = 0, SAW = 1 / 3, SQR = 2 / 3, PUL = 0.85, base = { ...defaults(params), seq: [] };
const N = (notes) => notes.map((n) => (n === null ? { n: [] } : Array.isArray(n) ? { n } : typeof n === 'object' ? n : { n: [n] }));
const P = (name, cat, o) => ({ name, cat, p: { ...base, ...o } });
export const INIT = P('Init', 'Misc', {});
export const CATS = ['Bass', 'Lead', 'Brass', 'Strings', 'Pluck', 'Sequence', 'Effect', 'Misc'];
export const patches = [
  P('Warm Lead', 'Lead', { o1Wave: SAW, o2Wave: SAW, beat: 0.9, sub: 2, cutoff: 1500, res: 2, egAmt: 1.6, fA: 0.01, fD: 0.7, fS: 5, aR: 0.18, fR: 0.2, glideOn: true, glide: 2.6, glideType: 2, m1Rate: 5.6, m1Pitch: 1.6 }),
  P('Round Sub Bass', 'Bass', { o1Oct: 0, o2Oct: 0, o1Wave: SQR, o2Wave: TRI, osc1: 4, osc2: 5, sub: 4, beat: 0.2, cutoff: 260, res: 1.4, egAmt: 1.4, fD: 0.35, fS: 2, drive: 3, kbTrack: 0.6, aD: 0.6, aS: 8 }),
  P('Taurus Pedal', 'Bass', { o1Oct: 0, o2Oct: 0, o1Wave: SAW, o2Wave: SAW, beat: -0.7, osc1: 6, osc2: 6, cutoff: 420, res: 1, egAmt: 1.1, fA: 0.004, fD: 1.4, fS: 3, aR: 0.5, fR: 0.5, drive: 4, glideOn: true, glide: 2 }),
  P('Rubber Funk', 'Bass', { o1Oct: 0, o2Oct: 1, o1Wave: SAW, o2Wave: SQR, osc2: 3.4, cutoff: 190, res: 5.2, egAmt: 2.6, fD: 0.22, fS: 1.4, fVel: 8, aD: 0.4, aS: 7, drive: 4.2, slope: 3, fMulti: true, aMulti: true }),
  P('Acid Drip', 'Bass', { o1Wave: SAW, o2On: false, osc2: 0, osc1: 6.5, o1Oct: 0, cutoff: 320, res: 6.7, egAmt: 2.6, fA: 0.001, fD: 0.24, fS: 0.4, slope: 2, drive: 6, aD: 0.4, aS: 7, glideOn: true, glideLegato: true, glide: 2.2, fMulti: true }),
  P('Liquid Glide', 'Lead', { o1Wave: SQR, o2Wave: SAW, o2Oct: 2, osc2: 3, cutoff: 900, res: 3, egAmt: 2, fA: 0.06, fD: 0.8, fS: 6, glideOn: true, glide: 4.6, glideType: 2, m1Pitch: 1.5, m1Rate: 5.2, aR: 0.3, fR: 0.3 }),
  P('Fifth Hero', 'Lead', { freq2: 7, beat: 0.4, o1Wave: SAW, o2Wave: SAW, cutoff: 2600, res: 2.4, egAmt: 1.4, fD: 0.5, fS: 6, drive: 5.5, sub: 3, m1Pitch: 1.6, aR: 0.2 }),
  P('Screaming Sync', 'Lead', { sync: true, o1Wave: SAW, osc1: 0, o2Wave: SAW, osc2: 6, freq2: 5, cutoff: 5200, res: 1.6, egAmt: 0.6, drive: 6, m2Src: 5, m2Pitch: 3.6, m2Osc: 1, fA: 0.002, fD: 1.1, fS: 2, m1Pitch: 1.4, m1Rate: 5.8, aR: 0.12 }),
  P('Whistler', 'Lead', { osc1: 0, osc2: 0, noise: 1.2, cutoff: 523, res: 8.6, egAmt: 0, kbTrack: 1, drive: 0.5, slope: 3, aA: 0.05, aR: 0.4, m1Filter: 0.9, m1Rate: 5.4, volume: 8, aVel: 3 }),
  P('Hollow Reed', 'Lead', { o1Wave: SQR, o2Wave: PUL, osc2: 2.5, beat: 0.3, cutoff: 1100, res: 1, egAmt: 0.9, fA: 0.05, aA: 0.03, aR: 0.16, m1Pitch: 1.3, m1Rate: 5, noise: 0.8 }),
  P('Fat Brass', 'Brass', { o1Wave: SAW, o2Wave: SAW, beat: 1.4, sub: 3, cutoff: 480, res: 1.4, egAmt: 2.4, fA: 0.07, fD: 0.5, fS: 5.5, fR: 0.16, aA: 0.02, aR: 0.16, fVel: 6, drive: 3 }),
  P('Two Horns', 'Brass', { duo: true, o1Wave: SAW, o2Wave: SAW, osc1: 5.5, osc2: 5.5, beat: 0.3, cutoff: 620, res: 1.2, egAmt: 2, fA: 0.09, fD: 0.6, fS: 6, aA: 0.03, aR: 0.2, fR: 0.2, m2Pitch: 0.7, m2Rate: 5 }),
  P('Duo Strings', 'Strings', { duo: true, o1Wave: 0.4, o2Wave: 0.4, cutoff: 2100, res: 0.6, egAmt: 0.7, fA: 0.5, aA: 0.34, aR: 0.9, fR: 0.9, m2Src: 0, m2Rate: 0.6, m2Dest: 1, m2Amt: 1.4, m1Pitch: 1.1, drive: 1 }),
  P('Solo Cello', 'Strings', { o1Wave: SAW, o2Wave: PUL, osc2: 2, o1Oct: 1, o2Oct: 1, beat: 0.3, cutoff: 700, res: 2.2, egAmt: 0.9, fA: 0.13, aA: 0.09, aR: 0.3, m1Pitch: 1.2, m1Rate: 5.3, slope: 1, drive: 2.6 }),
  P('Glass Pluck', 'Pluck', { o1Wave: TRI, o2Wave: TRI, o2Oct: 3, osc2: 3, freq2: 0, cutoff: 900, res: 4, egAmt: 3, fD: 0.16, fS: 0, aD: 0.9, aS: 0, aR: 0.6, fR: 0.2, fVel: 8, fMulti: true, aMulti: true, drive: 1 }),
  P('Clavi-Moog', 'Pluck', { o1Wave: PUL, o2Wave: PUL, o2Oct: 2, osc2: 3, cutoff: 700, res: 4.2, egAmt: 2.6, fD: 0.3, fS: 1, fVel: 9, aD: 0.9, aS: 2, aR: 0.05, fMulti: true, aMulti: true, drive: 4, kbTrack: 0.9 }),
  P('Wood Block Bass', 'Pluck', { o1Oct: 0, o2Oct: 1, o1Wave: TRI, o2Wave: SQR, osc2: 2.5, noise: 1.5, cutoff: 200, res: 5, egAmt: 3.4, fD: 0.07, fS: 0.5, aD: 0.3, aS: 0, aR: 0.15, fMulti: true, aMulti: true }),
  P('Up and Away', 'Sequence', { arpOn: true, latch: true, arpRate: 112, arpDiv: 16, range: 1, backForth: true, arpGate: 45, cutoff: 700, res: 4, egAmt: 2.6, fD: 0.2, fS: 1, aD: 0.4, aS: 3, aR: 0.12, m2Rate: 0.12, m2Filter: 1.8, fMulti: true, aMulti: true }),
  P('Berlin Machine', 'Sequence', { arpOn: true, latch: true, pattern: 4, arpRate: 118, arpDiv: 16, arpGate: 55, o1Oct: 0, o2Oct: 0, beat: 0.8, cutoff: 420, res: 4.6, egAmt: 2.4, fD: 0.18, fS: 1, aD: 0.4, aS: 4, aR: 0.1, m2Rate: 0.1, m2Filter: 2, seq: N([48, 48, 60, 48, 55, 48, 58, 60, 48, 48, 63, 60, 55, 53, 51, 46]) }),
  P('Ratchet Run', 'Sequence', { arpOn: true, latch: true, pattern: 4, arpRate: 104, arpDiv: 16, arpGate: 60, o1Oct: 0, osc2: 3, o2Oct: 1, cutoff: 340, res: 6, egAmt: 3, fD: 0.14, fS: 0.5, aD: 0.3, aS: 3, drive: 5, seq: N([48, null, { n: [48], rat: 2 }, 60, 51, null, { n: [55], tie: true }, 55, 48, { n: [63], rat: 3 }, null, 58, 53, 51, { n: [46], rat: 4 }, null]) }),
  P('Octave Disco', 'Sequence', { arpOn: true, latch: false, pattern: 4, arpRate: 124, arpDiv: 13, arpGate: 60, o1Oct: 0, o2Oct: 0, sub: 3, cutoff: 520, res: 3, egAmt: 2.2, fD: 0.16, fS: 2, aD: 0.3, aS: 5, aR: 0.06, seq: N([48, 60, 48, 60]) }),
  P('Thunder Pit', 'Effect', { osc1: 3, osc2: 3, noise: 8, fb: 6, o1Oct: 0, o2Oct: 0, cutoff: 130, res: 3, egAmt: 1.6, fA: 0.4, fD: 4, aA: 0.05, aR: 4, fR: 4, m2Src: 4, m2Rate: 9, m2Filter: 2.4, drive: 7 }),
  P('Computer Thinking', 'Effect', { m2Src: 4, m2Rate: 9, m2Pitch: 4.4, m2Filter: 2, cutoff: 1400, res: 6, o1Wave: SQR, osc2: 0, egAmt: 0, aR: 0.3, drive: 1 }),
  P('Dive Siren', 'Effect', { m2Src: 2, m2Rate: 0.9, m2Pitch: 4, o1Wave: SQR, o2Wave: SQR, freq2: 4, cutoff: 1800, res: 4, aR: 1.4, egAmt: 0.6 }),
  P('Audio-Rate Bell', 'Effect', { o1Wave: TRI, o2Wave: TRI, osc2: 0, m2Rate: 38, m2Hi: true, m2Pitch: 2.7, m2Osc: 0, cutoff: 6000, res: 0, egAmt: 0, aD: 2.6, aS: 0, aR: 2, slope: 0, drive: 0, aMulti: true }),
  P('Growl Feedback', 'Bass', { o1Oct: 0, o2Oct: 0, fb: 7.5, sub: 5, cutoff: 360, res: 2.4, egAmt: 1.8, fD: 0.5, fS: 3, drive: 7.5, m1Filter: 2.2, m1Rate: 4 }),
  P('Reso Sweep', 'Misc', { cutoff: 160, res: 6.4, egAmt: 4, fA: 2.4, fD: 3, fS: 2, fR: 1.2, aA: 0.2, aR: 1.6, beat: 1.1, sub: 3, slope: 3 }),
  P('Two-Note Organ', 'Misc', { duo: true, o1Wave: SQR, o2Wave: SQR, beat: 0, cutoff: 1900, res: 0.4, egAmt: 0, slope: 1, aD: 0.1, aS: 10, aR: 0.02, m1Pitch: 1, m1Rate: 6.4, drive: 2 }),
  P('Tremolo Square', 'Misc', { o1Wave: SQR, o2Wave: SQR, beat: 0.5, m2Dest: 3, m2Amt: 3.4, m2Rate: 6, cutoff: 1500, res: 1, egAmt: 0.8, aR: 0.4 }),
  P('West Coast Whine', 'Lead', { o1Wave: SAW, osc2: 0, sub: 0, osc1: 6, o1Oct: 2, cutoff: 1250, res: 3.4, egAmt: 0.6, kbTrack: 1, glideOn: true, glide: 3.6, glideType: 1, drive: 2, m1Pitch: 1, aR: 0.05, slope: 3 }),
  P('Loop Envelope', 'Effect', { fLoop: true, aLoop: false, fA: 0.03, fD: 0.18, fS: 0, cutoff: 260, res: 5, egAmt: 3, sub: 4, beat: 1, aR: 0.8, o1Oct: 0, o2Oct: 0 }),
  P('Slow PWM Pad', 'Strings', { duo: true, o1Wave: 0.74, o2Wave: 0.74, m2Src: 0, m2Rate: 0.35, m2Dest: 1, m2Amt: 1.6, cutoff: 1300, res: 1.2, egAmt: 0.6, aA: 0.6, aR: 1.8, fA: 0.8, fR: 1.8, drive: 0.6 }),
];
