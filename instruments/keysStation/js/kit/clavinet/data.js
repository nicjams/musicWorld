// The Clavinet as data: its two versions, the measurements of its strings, every setting, and its sounds.
import { defaults, flag, num, pick } from '../../spec.js';

export const rig = {
  name: 'Hohner Clavinet E7', short: 'Clavinet', lo: 29, hi: 88, octaves: [0, 0], keysAt: -0.0156, height: 0.76, size: [1.22, 0.43, 0.145], play: 'keys',
  sounds: [[7, 'Clavinet']],
};
/** What differs inside: the values of the two preamps' parts (ohms; the rest of the circuit is the same), how the volume control
 *  turns, how much hum gets in, and how hard the first transistor works (gm in siemens, rb: its input, both from its resting current). */
export const MODELS = [
  { name: 'Clavinet E7', year: '1979', load: 12e3, feed: 1e6, leak: Infinity, bias: 86e3, emitter: 2200, re: 185, gm: 0.019, rb: 26e3, taper: 2, hum: 1 },
  { name: 'Clavinet D6', year: '1971', load: 51e3, feed: 3.9e6, leak: 1e5, bias: 17e3, emitter: 820, re: 68, gm: 0.0055, rb: 91e3, taper: 1, hum: 2.6 },
];
/** The harp, in meters: sounding length of key n's string, and how far from its end each pickup reads it. */
const whites = (n) => Math.floor(n / 12) * 7 + [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6][n % 12];
export const HARP = { length: (n) => 0.178 + 0.0235 * (whites(88) - whites(n)), center: (n) => 0.185 - 0.12 * (n - 29) / 59, bridge: 0.04 };

const ten = (name, def, o) => num(name, 0, 10, def, o), mm = (v) => `${v.toFixed(1)} mm`;
export const params = {
  model: pick('Instrument', MODELS.map((m) => m.name)), power: flag('Power', true),
  brilliant: flag('Brilliant'), treble: flag('Treble', true), medium: flag('Medium', true), soft: flag('Soft'),
  cd: pick('C/D', ['C, one pickup', 'D, both pickups']), ab: pick('A/B', ['A', 'B'], 1), vol: num('Volume', 0, 5, 4), mute: ten('Mute', 0),
  touch: pick('Touch', ['Light', 'Medium', 'Heavy'], 1), 'foot.expr': pick('Expression pedal', ['Volume', 'Wah treadle']), 'foot.sustain': pick('Sustain pedal', ['Nothing, as on the real one', 'Holds the keys']),
  // what a technician adjusts under the lid
  'voice.tune': num('Tuning pins', -50, 50, 0, { step: 1, unit: 'ct' }), 'voice.spread': num('Tuning spread', 0, 15, 1.5, { unit: 'ct' }), 'voice.age': ten('String age', 3), 'voice.tips': ten('Tangent hardness', 6), 'voice.sticky': ten('Sticky tips', 0.6), 'voice.yarn': ten('Yarn wear', 2),
  'voice.upper': num('Center pickup height', 1, 7, 3, { show: mm }), 'voice.lower': num('Bridge pickup height', 1, 7, 3, { show: mm }), 'voice.press': num('Bend by pressing', 0, 80, 22, { step: 1, unit: 'ct' }), 'voice.hum': ten('Hum and hiss', 0), 'voice.noise': ten('Key noise', 1.5),
  // the pedalboard, in the order the signal takes
  'comp.on': flag('Compressor'), 'comp.sustain': ten('Compressor sustain', 5), 'comp.level': ten('Compressor level', 5),
  'follow.on': flag('Envelope filter'), 'follow.sens': ten('Filter sensitivity', 5), 'follow.peak': ten('Filter peak', 6), 'follow.range': ten('Filter range', 4), 'follow.down': flag('Filter sweeps down'),
  'wah.on': flag('Wah'), 'wah.pos': ten('Wah treadle', 4),
  'fuzz.on': flag('Drive'), 'fuzz.kind': pick('Drive circuit', ['Drive', 'Fuzz']), 'fuzz.gain': ten('Drive gain', 5), 'fuzz.tone': ten('Drive tone', 5), 'fuzz.level': ten('Drive level', 5),
  'phaser.on': flag('Phaser'), 'phaser.speed': num('Phaser speed', 0.07, 8, 0.45, { log: true, unit: 'Hz' }), 'phaser.feed': ten('Phaser color', 2),
  'swirl.on': flag('Chorus and flanger'), 'swirl.kind': pick('Chorus or flanger', ['Chorus', 'Flanger']), 'swirl.rate': num('Swirl rate', 0.05, 7, 0.6, { log: true, unit: 'Hz' }), 'swirl.depth': ten('Swirl depth', 5),
  'echo.on': flag('Tape echo'), 'echo.time': num('Echo time', 0.05, 1, 0.33, { log: true, unit: 's' }), 'echo.feed': ten('Echo repeats', 3.5), 'echo.mix': ten('Echo mix', 3.5),
  // what it is heard through
  'amp.sel': pick('Heard through', ['Direct box', 'Clean combo', 'Small combo'], 1), 'amp.gain': ten('Amp volume', 4), 'amp.bass': ten('Amp bass', 5), 'amp.mid': ten('Amp middle', 5), 'amp.treble': ten('Amp treble', 5), 'amp.reverb': ten('Spring reverb', 1.5),
};
/** Settings from 'group.key' names, as the engine keeps them. */
const make = (o) => { const p = {}; for (const [k, v] of Object.entries({ ...defaults(params), ...o })) { const [a, b] = k.split('.'); if (b) (p[a] ||= {})[b] = v; else p[a] = v; } return p; };
/** The tone tabs that are on, by first letter, and the two pickup switches: tabs('TM', 'BC'). Everything not named is off. */
const tabs = (on, pickups) => ({ brilliant: on.includes('B'), treble: on.includes('T'), medium: on.includes('M'), soft: on.includes('S'), ab: +(pickups[0] === 'B'), cd: +(pickups[1] === 'D') });
const P = (name, cat, o) => ({ name, cat, p: make(o) }), D6 = { model: 1 }, DI = { 'amp.sel': 0 }, SMALL = { 'amp.sel': 2 };
export const CATS = ['Straight', 'Funk', 'Mellow', 'Pedals', 'Driven'], size = 128;
export const INIT = { name: 'Plain E7', cat: 'Straight', p: make({}) };
export const patches = [
  P('Bridge & Combo', 'Straight', {}),
  P('Sixteenth Strut', 'Funk', { ...D6, ...tabs('TM', 'AC'), 'comp.on': true, 'comp.sustain': 3.5, 'amp.gain': 4.6, 'amp.reverb': 0.8 }),
  P('Quack Attack', 'Funk', { ...tabs('TMS', 'BD'), 'follow.on': true, 'follow.sens': 5.6, 'follow.peak': 7, 'follow.range': 4, 'amp.reverb': 0.8 }),
  P('Hollow Chop', 'Funk', { ...tabs('BTM', 'AD'), 'comp.on': true, 'comp.sustain': 4.5, 'amp.reverb': 1.2 }),
  P('Palm & Thumb', 'Funk', { ...D6, ...tabs('TM', 'BC'), mute: 6.2, 'comp.on': true, 'comp.sustain': 4, 'amp.reverb': 0.6 }),
  P('Velvet Comp', 'Mellow', { ...tabs('MS', 'BD'), 'voice.tips': 4, 'amp.bass': 5.5, 'amp.reverb': 2.5 }),
  P('Island Phase', 'Pedals', { ...tabs('MS', 'AC'), mute: 3, 'phaser.on': true, 'phaser.speed': 0.32, 'phaser.feed': 3.5, 'echo.on': true, 'echo.time': 0.38, 'echo.feed': 4.2, 'echo.mix': 3, 'amp.reverb': 3 }),
  P('Marching Riff', 'Driven', { ...D6, ...tabs('TMS', 'BD'), ...SMALL, 'fuzz.on': true, 'fuzz.gain': 3.8, 'fuzz.tone': 5, 'amp.gain': 5.5, 'amp.reverb': 1 }),
  P('Fuzz Preacher', 'Driven', { ...tabs('TM', 'AC'), ...SMALL, 'fuzz.on': true, 'fuzz.kind': 1, 'fuzz.gain': 6.5, 'fuzz.tone': 5.5, 'echo.on': true, 'echo.time': 0.29, 'echo.mix': 2, 'echo.feed': 2.5, 'amp.gain': 4.5 }),
  P('Treadle Talk', 'Funk', { ...tabs('TM', 'BD'), 'wah.on': true, 'wah.pos': 3.4, 'foot.expr': 1, 'comp.on': true, 'comp.sustain': 3, 'amp.gain': 4.5 }),
  P('Straight to Tape', 'Straight', { ...DI, ...tabs('BTMS', 'BD') }),
  P('Needle Point', 'Straight', { ...tabs('B', 'BC'), 'voice.tips': 8, 'amp.treble': 5.5, 'amp.reverb': 2 }),
  P('Kitchen Clavichord', 'Mellow', { ...DI, ...tabs('MS', 'AC'), 'voice.tips': 3, 'voice.age': 1.5, 'voice.noise': 4, touch: 2 }),
  P('Down in the Mud', 'Funk', { ...D6, ...tabs('MS', 'AC'), 'follow.on': true, 'follow.sens': 6.2, 'follow.peak': 6.5, 'follow.range': 2.2, 'amp.bass': 6.5 }),
  P('Backwards Mouth', 'Pedals', { ...tabs('TMS', 'BD'), 'follow.on': true, 'follow.down': true, 'follow.sens': 6, 'follow.peak': 7, 'follow.range': 5.5, 'phaser.on': true, 'phaser.speed': 0.2 }),
  P('Jet Strut', 'Pedals', { ...D6, ...tabs('BTM', 'BD'), 'swirl.on': true, 'swirl.kind': 1, 'swirl.rate': 0.17, 'swirl.depth': 7, 'comp.on': true, 'comp.sustain': 4 }),
  P('Glass Chorus', 'Mellow', { ...DI, ...tabs('TS', 'BD'), 'swirl.on': true, 'swirl.rate': 0.5, 'swirl.depth': 4.5, 'echo.on': true, 'echo.time': 0.42, 'echo.mix': 2, 'echo.feed': 3 }),
  P('Rubber Bass', 'Mellow', { ...tabs('S', 'AC'), mute: 4.4, 'voice.tips': 4.5, 'comp.on': true, 'comp.sustain': 5, 'amp.bass': 6, 'amp.treble': 4, 'amp.reverb': 0.4 }),
  P('Sticky Fingers', 'Straight', { ...D6, ...tabs('TM', 'BD'), 'voice.sticky': 7.5, 'voice.yarn': 6.5, 'voice.age': 6, 'voice.spread': 6, 'voice.noise': 4 }),
  P('Space Station Dub', 'Pedals', { ...tabs('TM', 'AD'), mute: 5, 'echo.on': true, 'echo.time': 0.47, 'echo.feed': 6.8, 'echo.mix': 5, 'phaser.on': true, 'phaser.speed': 0.14, 'phaser.feed': 5, 'amp.reverb': 5 }),
  P('Garage Overload', 'Driven', { ...D6, ...tabs('BTM', 'BC'), ...SMALL, 'amp.gain': 8.6, 'amp.mid': 6.5, 'amp.treble': 4.5, 'amp.reverb': 1.5 }),
  P('Wailing Lead', 'Driven', { ...tabs('TMS', 'BC'), 'comp.on': true, 'comp.sustain': 7, 'fuzz.on': true, 'fuzz.kind': 1, 'fuzz.gain': 8, 'fuzz.tone': 6, 'wah.on': true, 'wah.pos': 6, 'echo.on': true, 'echo.time': 0.36, 'echo.mix': 3, 'echo.feed': 3.5, 'voice.press': 60 }),
];
/** Trims that make all of them equally loud, held back where a muted or plucky sound is loud only at its start. */
export const LEVELS = {"Bridge & Combo":0.66,"Sixteenth Strut":0.35,"Quack Attack":0.81,"Hollow Chop":0.42,"Palm & Thumb":0.55,"Velvet Comp":1.52,"Island Phase":2.52,"Marching Riff":0.24,"Fuzz Preacher":0.2,"Treadle Talk":0.27,"Straight to Tape":1.92,"Needle Point":0.83,"Kitchen Clavichord":2.24,"Down in the Mud":1.53,"Backwards Mouth":1.08,"Jet Strut":0.32,"Glass Chorus":1.62,"Rubber Bass":1.45,"Sticky Fingers":0.71,"Space Station Dub":1.58,"Garage Overload":0.39,"Wailing Lead":0.16};
