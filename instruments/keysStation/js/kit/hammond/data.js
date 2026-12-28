// A Hammond B-3 with a Leslie, as data: manuals, tone wheels, drawbars, preset keys, and sounds.
import { flag, num, pick } from '../../spec.js';

const UPPER = { lo: 36, hi: 96 };
export const rig = {
  name: 'Hammond B3 and Leslie', short: 'B3', ...UPPER, octaves: [0, 0], keysAt: 0, height: 0.83, size: [2.03, 1.19, 0.78], play: 'keys',
  sounds: [[16, 'Drawbar organ'], [17, 'Percussive organ'], [18, 'Rock organ'], [19, 'Church organ'], [20, 'Reed organ']],
  manuals: [{ name: 'Upper', ...UPPER, keysAt: 0, add: 0 }, { name: 'Lower', ...UPPER, keysAt: 0, add: 128 }, { name: 'Pedals', lo: 24, hi: 48, keysAt: 0, add: 256, pedals: true }],
};

// ---------------------------------------------------------------- the tone generator
/** Driving over driven teeth, C to B; the shaft turns 20 times a second. */
export const GEAR = [85 / 104, 71 / 82, 67 / 73, 105 / 108, 103 / 100, 84 / 77, 74 / 64, 98 / 80, 96 / 74, 88 / 64, 67 / 46, 108 / 70];
/** Wheels 1 to 84 have 2, 4 … 128 teeth; the last seven have 192 and borrow the gears of F to B. */
export const wheelHz = (w) => (w > 84 ? 3840 * GEAR[w - 80] : 40 * 2 ** Math.floor((w - 1) / 12) * GEAR[(w - 1) % 12]);
export const FEET = ["16'", "5⅓'", "8'", "4'", "2⅔'", "2'", "1⅗'", "1⅓'", "1'"];
const STEPS = [-12, 7, 0, 12, 19, 24, 28, 31, 36];
/** The wheel that key k (0 to 60) finds under drawbar h: at both ends the octave folds back. */
export const wheelFor = (k, h) => { let w = 13 + k + STEPS[h]; while (w < 13) w += 12; while (w > 91) w -= 12; return w; };

// ---------------------------------------------------------------- preset keys
const reg = (s) => [...s.replace(/\s/g, '')].map(Number);
export const NOTES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** What the keys C to A were wired to at the factory; A# and B are the two sets of drawbars. */
export const PRESETS = {
  up: [['Cancel', '00 0000 000'], ['Stopped flute', '00 5320 000'], ['Dulciana', '00 4432 000'], ['French horn', '00 8740 000'], ['Salicional', '00 4544 222'], ["Flutes 8' and 4'", '00 5403 000'], ['Oboe horn', '00 4675 300'], ['Swell diapason', '00 5644 320'], ['Trumpet', '00 6876 540'], ['Full swell', '32 7645 222']],
  lo: [['Cancel', '00 0000 000'], ['Cello', '00 4545 440'], ['Flute and string', '00 4423 220'], ['Clarinet', '00 7373 430'], ['Diapason, gamba and flute', '00 4544 220'], ['Great, no reeds', '00 6644 322'], ['Open diapason', '00 5642 200'], ['Full great', '00 6845 433'], ['Tibia clausa', '00 8030 000'], ["Full great with 16'", '42 7866 244']],
};
for (const k of ['up', 'lo']) PRESETS[k] = PRESETS[k].map(([name, s]) => ({ name, bars: reg(s) }));
/** The nine drawbar settings a manual plays with now. */
export const barsOf = (m, k) => (m.key === 11 ? m.b : m.key === 10 ? m.a : PRESETS[k][m.key].bars);

// ---------------------------------------------------------------- settings
export const VIB = ['V1', 'C1', 'V2', 'C2', 'V3', 'C3'], SPEEDS = ['Chorale', 'Brake', 'Tremolo'], CABINETS = ['122', '147', '145', 'None'];
const bars = (p, n) => Object.fromEntries(FEET.map((f, i) => [`${p}.${i}`, num(`${n} ${f}`, 0, 8, 0, { step: 1 })])), lv = (n, d) => num(n, 0, 10, d), rpm = (n, lo, hi, d) => num(n, lo, hi, d, { unit: 'rpm', digits: 0 }), sec = (n, lo, hi, d) => num(n, lo, hi, d, { log: true, unit: 's' }), deg = (n, lo, hi, d) => num(n, lo, hi, d, { step: 1, unit: '°' });
export const params = {
  'up.key': pick('Upper preset key', NOTES, 11), ...bars('up.a', 'Upper A♯'), ...bars('up.b', 'Upper B'),
  'lo.key': pick('Lower preset key', NOTES, 11), ...bars('lo.a', 'Lower A♯'), ...bars('lo.b', 'Lower B'),
  'ped.0': num("Pedal 16'", 0, 8, 5, { step: 1 }), 'ped.1': num("Pedal 8'", 0, 8, 3, { step: 1 }),
  'vib.mode': pick('Vibrato and chorus', VIB, 5), 'vib.up': flag('Vibrato swell (upper)'), 'vib.lo': flag('Vibrato great (lower)'),
  'perc.on': flag('Percussion'), 'perc.soft': flag('Percussion volume soft'), 'perc.fast': flag('Percussion decay fast', true), 'perc.third': flag('Percussion third harmonic', true), 'perc.keep': flag("Keep 1' with percussion"),
  soft: flag('Volume soft'), expr: num('Expression pedal', 0, 1, 0.8, { show: (v) => Math.round(v * 100) + ' %' }),
  'gen.age': lv('Age of the generator', 3.5), 'gen.click': lv('Key click', 5), 'gen.rob': lv('Loudness robbing', 5), 'amp.warm': lv('Preamp warmth', 3), 'amp.tone': num('Tone control', -5, 5, 0),
  'leslie.model': pick('Leslie', CABINETS), 'leslie.speed': pick('Leslie speed', SPEEDS), 'leslie.drive': lv('Leslie amplifier', 3),
  'leslie.hornSlow': rpm('Horn, slow', 20, 90, 48), 'leslie.hornFast': rpm('Horn, fast', 250, 500, 400), 'leslie.drumSlow': rpm('Drum, slow', 15, 80, 40), 'leslie.drumFast': rpm('Drum, fast', 200, 450, 342),
  'leslie.hornUp': sec('Horn speeds up in', 0.2, 6, 1), 'leslie.hornDown': sec('Horn slows down in', 0.2, 8, 1.2), 'leslie.drumUp': sec('Drum speeds up in', 0.5, 14, 5.5), 'leslie.drumDown': sec('Drum slows down in', 0.5, 14, 4.8),
  'leslie.dist': num('Microphone distance', 0.05, 3, 0.4, { log: true, unit: 'm', digits: 2 }), 'leslie.angle': deg('Microphone direction', -90, 90, 0), 'leslie.spread': deg('Microphone spread', 0, 180, 100), 'leslie.bal': num('Horn and drum', -1, 1, 0, { show: (v) => (Math.abs(v) < 0.02 ? 'Even' : `${v > 0 ? 'Horn' : 'Drum'} +${Math.round(Math.abs(v) * 100)} %`) }),
  'leslie.wheel': flag('Mod wheel changes speed', true), 'leslie.pedal': pick('Sustain pedal', ['No effect', 'Changes speed while held', 'Changes speed per press']),
  'reverb.wet': lv('Room', 2), 'reverb.time': num('Room size', 0.3, 6, 1.2, { log: true, unit: 's' }),
};

export function blank() { const p = {}; for (const [k, s] of Object.entries(params)) { const a = k.split('.'); let o = p; a.slice(0, -1).forEach((x, i) => { o = o[x] ??= /^\d+$/.test(a[i + 1]) ? [] : {}; }); o[a[a.length - 1]] = s.def; } return p; }
/** up and lo are registrations for the B keys, upA and loA for the A# keys; ped is two digits. */
const P = (name, cat, { up = '888000000', upA = '888888888', lo = '008300000', loA = '808000000', ped = '53', ...rest }) => {
  const p = blank(); p.up.b = reg(up); p.up.a = reg(upA); p.lo.b = reg(lo); p.lo.a = reg(loA); p.ped = reg(ped); for (const [k, v] of Object.entries(rest)) { if (typeof v === 'object') Object.assign(p[k], v); else p[k] = v; } return { name, cat, p };
};
const C3 = { mode: 5, up: true }, BOTH = { mode: 5, up: true, lo: true }, FAST = 2, STOP = 1;
export const CATS = ['Jazz', 'Gospel', 'Rock', 'Soul', 'Theatre', 'Church'];
export const INIT = P('Plain 888', 'Jazz', {});
export const patches = [
  P('Blue Note Trio', 'Jazz', { up: '888000000', lo: '838000000', loA: '800000000', perc: { on: true, soft: true }, vib: C3, leslie: { drive: 2.5 }, reverb: { wet: 1.8 } }),
  P('Gospel Full', 'Gospel', { up: '888888888', upA: '888800000', lo: '888860000', ped: '86', vib: BOTH, leslie: { speed: FAST, drive: 4 }, amp: { warm: 4 }, reverb: { wet: 2.4, time: 1.6 } }),
  P('Late Ballad', 'Jazz', { up: '800000568', upA: '808000008', lo: '808000000', ped: '40', vib: C3, expr: 0.7, leslie: { drive: 1.4 }, reverb: { wet: 3, time: 1.9 } }),
  P('Squabble', 'Jazz', { up: '800008888', upA: '888000000', lo: '838000000', vib: C3, perc: { on: true, soft: false, keep: true }, gen: { click: 6.5 }, leslie: { speed: STOP, drive: 3 } }),
  P('Reggae Bubble', 'Soul', { up: '888000000', upA: '808808008', lo: '888000000', ped: '00', gen: { click: 6 }, leslie: { drive: 2, hornSlow: 52 }, reverb: { wet: 2.6 } }),
  P('Rock Overdrive', 'Rock', { up: '888600000', upA: '888888888', lo: '888600000', ped: '64', perc: { on: true, third: false }, vib: { mode: 5 }, gen: { click: 7 }, amp: { warm: 6 }, leslie: { model: 1, speed: FAST, drive: 8, dist: 0.25 }, reverb: { wet: 1.4 } }),
  P('Theatre Flutes', 'Theatre', { up: '808000000', upA: '608080060', lo: '006020000', ped: '62', vib: { mode: 4, up: true, lo: true }, gen: { click: 1.5, age: 2 }, leslie: { model: 3 }, reverb: { wet: 4, time: 2.4 } }),
  P('Cathedral', 'Church', { up: '888767754', upA: '006876540', lo: '427866244', ped: '87', gen: { click: 1, age: 1.5 }, leslie: { model: 3 }, amp: { warm: 1 }, reverb: { wet: 6.5, time: 5 } }),
  P('Cool 888 No Click', 'Jazz', { up: '888000000', lo: '848000000', perc: { on: true, soft: true, third: false }, gen: { click: 1.5 }, vib: { mode: 1, up: true }, leslie: { drive: 1.5 } }),
  P('Shout Chorus', 'Gospel', { up: '888800008', upA: '888888888', lo: '888840000', ped: '87', vib: BOTH, leslie: { speed: FAST, drive: 5 }, reverb: { wet: 2.6, time: 1.8 } }),
  P('Praise Whisper', 'Gospel', { up: '800000008', upA: '838000378', lo: '808400000', ped: '50', vib: { mode: 5, up: true }, expr: 0.66, leslie: { drive: 2 }, reverb: { wet: 3.4, time: 2.2 } }),
  P('Whiter Procession', 'Rock', { up: '688600000', upA: '888800000', lo: '888600000', ped: '75', perc: { on: true, soft: true, fast: false, third: false }, vib: { mode: 4 }, leslie: { drive: 3 }, reverb: { wet: 3, time: 2 } }),
  P('Purple Growl', 'Rock', { up: '888000000', upA: '888800000', lo: '888000000', ped: '64', vib: { mode: 1, up: true, lo: true }, amp: { warm: 8, tone: 1.5 }, gen: { click: 6 }, leslie: { model: 3 }, reverb: { wet: 1.4 } }),
  P('Southern Slow Burn', 'Rock', { up: '888400000', upA: '888888000', lo: '868600000', ped: '64', perc: { on: true, fast: true }, leslie: { model: 1, drive: 6, dist: 0.3 }, reverb: { wet: 1.8 } }),
  P('Green Room Soul', 'Soul', { up: '888800000', upA: '868800000', lo: '886000000', ped: '64', perc: { on: true, third: false }, vib: { mode: 3, up: true }, leslie: { model: 2, drive: 3.6 }, reverb: { wet: 1.6, time: 0.8 } }),
  P('Memphis Stab', 'Soul', { up: '886600000', upA: '888000008', lo: '886400000', perc: { on: true }, gen: { click: 7.5 }, leslie: { model: 2, speed: STOP, drive: 4.4 }, reverb: { wet: 1.2, time: 0.6 } }),
  P('Left-Hand Bass', 'Jazz', { up: '888400000', upA: '888000004', lo: '868000000', ped: '40', perc: { on: true, soft: true }, vib: { mode: 5, up: true }, gen: { click: 6.5, age: 5 }, leslie: { drive: 3 } }),
  P('Chorale Pads', 'Gospel', { up: '888000888', upA: '008888000', lo: '806400000', ped: '62', vib: BOTH, leslie: { drive: 2.2, dist: 0.9, spread: 140 }, reverb: { wet: 4, time: 2.6 } }),
  P('Tibia and Vox', 'Theatre', { up: '808080008', upA: '608304567', lo: '008030000', loA: '006644322', ped: '63', vib: { mode: 4, up: true, lo: true }, leslie: { speed: FAST, drive: 1, dist: 1.6, spread: 70 }, gen: { click: 1.5 }, reverb: { wet: 4.4, time: 2.6 } }),
  P('Sunday Hymn', 'Church', { up: '006855532', upA: '005642200', lo: '006644322', ped: '65', gen: { click: 2 }, vib: { mode: 0, up: true, lo: true }, leslie: { model: 3 }, reverb: { wet: 4.6, time: 3 } }),
  P('Factory Presets', 'Church', { ped: '53', gen: { click: 2.5 }, leslie: { drive: 1.4 }, reverb: { wet: 3, time: 2 } }),
  P('Worn-Out Roadhouse', 'Soul', { up: '888000000', upA: '888888888', lo: '848000000', ped: '64', perc: { on: true }, vib: C3, gen: { age: 9.5, click: 9 }, amp: { warm: 6 }, leslie: { model: 1, drive: 5.5, dist: 0.2 }, reverb: { wet: 1.6 } }),
];
Object.assign(patches.find((q) => q.name === 'Factory Presets').p, { up: { ...blank().up, key: 3 }, lo: { ...blank().lo, key: 4 } });
/** Written by tools/levels.mjs: what makes all sounds equally loud. */
export const LEVELS = {"Blue Note Trio":0.87,"Gospel Full":0.88,"Late Ballad":1.28,"Squabble":0.95,"Reggae Bubble":0.9,"Rock Overdrive":0.97,"Theatre Flutes":1.53,"Cathedral":0.79,"Cool 888 No Click":0.94,"Shout Chorus":0.83,"Praise Whisper":1.35,"Whiter Procession":1.13,"Purple Growl":1.16,"Southern Slow Burn":0.96,"Green Room Soul":0.91,"Memphis Stab":1.09,"Left-Hand Bass":0.9,"Chorale Pads":0.84,"Tibia and Vox":1.11,"Sunday Hymn":1.84,"Factory Presets":1.44,"Worn-Out Roadhouse":0.87};
