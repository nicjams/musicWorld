// The electric piano with tines as data: its versions, every setting, and the sounds that come with it.
import { defaults, flag, num, pick } from '../../spec.js';

export const rig = {
  name: 'Fender Rhodes', short: 'Rhodes', lo: 28, hi: 100, octaves: [0, 0], keysAt: 0, height: 0.735, size: [1.150, 0.27, 0.580], play: 'keys',
  sounds: [[4, 'Electric piano'], [5, 'Electric piano, bright']],
};
/** suit: has the preamp and the speaker cabinet. rail: which front it wears. The rest is how each year's parts differ:
 *  tip (contact time of the hammer), even (how much harder the treble tips are than the bass), bell (how long the overtones ring), span (how far playing force reaches). */
export const MODELS = [
  { name: 'Mark I Stage 73', year: '1976', rail: 'stage', suit: false, tip: 1, even: 1, bell: 1, span: 1 },
  { name: 'Suitcase 73, 80 W', year: '1973', rail: 'knobs', suit: true, tip: 1.18, even: 0.86, bell: 0.85, span: 0.95 },
  { name: 'Suitcase 73, 100 W', year: '1978', rail: 'sliders', suit: true, tip: 1.02, even: 1, bell: 1, span: 1 },
  { name: 'Mark II Stage 73', year: '1980', rail: 'two', suit: false, tip: 0.92, even: 1.03, bell: 1.1, span: 1 },
  { name: 'Mark V Stage 73', year: '1984', rail: 'five', suit: false, tip: 0.86, even: 1.05, bell: 1.5, span: 1.18 },
];
const ten = (name, def, o) => num(name, 0, 10, def, o), mm = (v) => `${v.toFixed(2)} mm`;
export const params = {
  model: pick('Piano', MODELS.map((m) => m.name)), tune: num('Tuning', -50, 50, 0, { step: 1, unit: 'ct' }), touch: pick('Touch', ['Light', 'Medium', 'Heavy'], 1),
  vol: ten('Volume', 8), boost: ten('Bass boost', 7), bass: num('Bass', -10, 10, 0), treble: num('Treble', -10, 10, 0),
  'vib.on': flag('Vibrato'), 'vib.speed': num('Vibrato speed', 0.8, 10, 4.5, { log: true, unit: 'Hz' }), 'vib.depth': ten('Vibrato intensity', 6),
  // what a technician sets under the lid
  'voice.gap': num('Pickup distance', 0.5, 3.2, 1.6, { show: mm }), 'voice.timbre': num('Tine above pickup center', 0, 3, 0.6, { show: mm }), 'voice.bar': ten('Tone bar', 4), 'voice.tips': ten('Hammer tips', 5, { show: (v) => (v < 2 ? 'Felt soft' : v < 4 ? 'Soft' : v <= 6 ? 'Medium' : v < 8.5 ? 'Hard' : 'Wood hard') + ' ' + v.toFixed(1) }),
  'voice.spread': num('Tuning spread', 0, 12, 2, { unit: 'ct' }), 'voice.wear': ten('Unevenness', 2.5), 'voice.damper': ten('Damper felt', 6), 'voice.noise': ten('Action noise', 2),
  // the pedalboard, in the order the signal takes
  'comp.on': flag('Compressor'), 'comp.sustain': ten('Compressor sustain', 5), 'comp.level': ten('Compressor level', 5),
  'wah.on': flag('Wah'), 'wah.auto': flag('Wah follows playing', true), 'wah.pos': ten('Wah treadle', 4), 'wah.sens': ten('Wah sensitivity', 5),
  'drive.on': flag('Overdrive'), 'drive.gain': ten('Drive', 4), 'drive.tone': ten('Drive tone', 5), 'drive.level': ten('Drive level', 5),
  'phaser.on': flag('Phaser'), 'phaser.speed': num('Phaser speed', 0.07, 8, 0.5, { log: true, unit: 'Hz' }), 'phaser.color': flag('Phaser color'),
  'chorus.on': flag('Chorus'), 'chorus.rate': num('Chorus rate', 0.1, 7, 0.7, { log: true, unit: 'Hz' }), 'chorus.depth': ten('Chorus depth', 5),
  'echo.on': flag('Tape echo'), 'echo.time': num('Echo time', 0.05, 1, 0.36, { log: true, unit: 's' }), 'echo.feed': ten('Echo repeats', 3.5), 'echo.mix': ten('Echo mix', 3.5),
  // what it is heard through
  'amp.sel': pick('Heard through', ['Direct box', 'Twin amplifier', 'Suitcase cabinet'], 1), 'amp.bright': flag('Bright'), 'amp.vol': ten('Amp volume', 4), 'amp.treble': ten('Amp treble', 5), 'amp.mid': ten('Amp middle', 5), 'amp.bass': ten('Amp bass', 5), 'amp.reverb': ten('Spring reverb', 2.5), 'amp.speed': num('Tremolo speed', 1, 10, 5, { log: true, unit: 'Hz' }), 'amp.trem': ten('Tremolo intensity', 0),
};
/** Settings from 'group.key' names, as the engine keeps them. */
const nest = (flat) => { const p = {}; for (const [k, v] of Object.entries(flat)) { const [a, b] = k.split('.'); if (b) (p[a] ||= {})[b] = v; else p[a] = v; } return p; };
const make = (o) => nest({ ...defaults(params), ...o });
export const CATS = ['Stage', 'Suitcase', 'Ballad', 'Funk', 'Pedals', 'Driven'], size = 128;
export const INIT = { name: 'Plain Stage', cat: 'Stage', p: make({}) };
const P = (name, cat, o) => ({ name, cat, p: make(o) }), SUIT80 = { model: 1, 'amp.sel': 2 }, SUIT100 = { model: 2, 'amp.sel': 2 }, MK2 = { model: 3 }, MK5 = { model: 4 }, DI = { 'amp.sel': 0 };
export const patches = [
  P('Stage & Twin', 'Stage', {}),
  P('Suitcase Glow', 'Suitcase', { ...SUIT80, bass: 2, treble: 1, 'vib.on': true, 'vib.speed': 4.2, 'vib.depth': 6 }),
  P('Blue Hour Ballad', 'Ballad', { ...SUIT80, 'voice.timbre': 1.35, 'voice.tips': 3.6, 'voice.bar': 5.5, bass: 1.5, treble: -1, 'vib.on': true, 'vib.speed': 2.6, 'vib.depth': 3.5, 'chorus.on': true, 'chorus.rate': 0.35, 'chorus.depth': 2.5 }),
  P('Barking Funk', 'Funk', { 'voice.gap': 0.85, 'voice.timbre': 0.55, 'voice.tips': 6.5, boost: 5, 'amp.vol': 5.5, 'amp.treble': 6, 'amp.mid': 6.5, 'amp.reverb': 1.2, touch: 0 }),
  P('Dyno Sparkle', 'Ballad', { ...DI, model: 2, 'voice.gap': 1, 'voice.timbre': 1.3, 'voice.tips': 7.8, 'voice.bar': 3, bass: -1, treble: 5, 'chorus.on': true, 'chorus.rate': 0.55, 'chorus.depth': 5.5 }),
  P('Slow Phase', 'Pedals', { 'phaser.on': true, 'phaser.speed': 0.24, 'voice.tips': 5.6, 'amp.reverb': 3 }),
  P('Driven Trio', 'Driven', { 'drive.on': true, 'drive.gain': 5.5, 'drive.tone': 5, boost: 4.5, 'amp.vol': 5.5, 'voice.gap': 1.1, 'amp.reverb': 2 }),
  P('Tape Lagoon', 'Pedals', { ...SUIT80, 'echo.on': true, 'echo.time': 0.42, 'echo.feed': 5, 'echo.mix': 4.5, 'vib.on': true, 'vib.speed': 3.1, 'vib.depth': 4.5, bass: 1 }),
  P('Mark II Clear', 'Stage', { ...MK2, 'voice.timbre': 1.1, 'amp.vol': 3.4, 'amp.reverb': 2 }),
  P('Hundred Watts', 'Suitcase', { ...SUIT100, bass: 2.5, treble: 3, 'vib.on': true, 'vib.speed': 5.4, 'vib.depth': 7.5, 'voice.tips': 5.5 }),
  P('Quacking Wah', 'Funk', { 'wah.on': true, 'wah.auto': true, 'wah.sens': 6.5, 'voice.gap': 1, 'voice.timbre': 0.6, 'comp.on': true, 'comp.sustain': 3, 'amp.vol': 4.5, 'amp.reverb': 1, touch: 0 }),
  P('Glass Bells', 'Ballad', { ...MK5, ...DI, 'voice.timbre': 2.1, 'voice.gap': 0.9, 'voice.tips': 8, 'voice.bar': 6, boost: 6, 'chorus.on': true, 'chorus.rate': 0.28, 'chorus.depth': 4 }),
  P('Late Set Trio', 'Suitcase', { ...SUIT80, 'voice.tips': 4.4, 'voice.gap': 1.4, 'voice.timbre': 0.75, bass: 3, treble: -2.5 }),
  P('Broken Speaker Soul', 'Driven', { ...SUIT80, 'drive.on': true, 'drive.gain': 3.4, 'drive.tone': 3.2, 'drive.level': 5, 'vib.on': true, 'vib.speed': 5.2, 'vib.depth': 5, bass: 2, 'voice.wear': 6, 'voice.spread': 5 }),
  P('Fast Swirl', 'Pedals', { ...MK2, 'phaser.on': true, 'phaser.speed': 2.6, 'phaser.color': true, 'amp.reverb': 3.5 }),
  P('Compressed Comping', 'Funk', { ...MK2, ...DI, 'comp.on': true, 'comp.sustain': 7, 'comp.level': 5, boost: 5.5, 'voice.gap': 1.2, 'voice.timbre': 0.8 }),
  P('Growling Left Hand', 'Funk', { 'voice.gap': 0.7, 'voice.timbre': 0.35, 'voice.tips': 6, boost: 9.5, 'amp.vol': 6.2, 'amp.bass': 6, 'amp.mid': 7, 'amp.reverb': 0.5 }),
  P('Surf Reverb', 'Stage', { 'amp.reverb': 7, 'amp.trem': 5, 'amp.speed': 4.8, 'amp.vol': 3.5, 'voice.timbre': 1.2 }),
  P('Mark V Straight', 'Stage', { ...MK5, ...DI, boost: 7.5 }),
  P('Fusion Lead', 'Driven', { ...MK5, 'comp.on': true, 'comp.sustain': 6, 'drive.on': true, 'drive.gain': 7.6, 'drive.tone': 6, 'phaser.on': true, 'phaser.speed': 0.4, 'echo.on': true, 'echo.time': 0.38, 'echo.mix': 2.5, 'echo.feed': 3, boost: 3.5, 'amp.vol': 5 }),
  P('Barroom Survivor', 'Stage', { 'voice.wear': 9, 'voice.spread': 9, 'voice.damper': 2.2, 'voice.noise': 5, 'voice.timbre': 0.7, 'amp.vol': 4.5 }),
  P('Felt & Whisper', 'Ballad', { ...DI, 'voice.tips': 1.2, 'voice.timbre': 1.7, 'voice.bar': 6, 'voice.noise': 5, boost: 8, touch: 2, 'echo.on': true, 'echo.time': 0.55, 'echo.feed': 3, 'echo.mix': 2 }),
];
/** Trims that make all of them equally loud: from tools/levels.mjs, then evened out for chords as well. */
export const LEVELS = {"Stage & Twin":0.73,"Suitcase Glow":0.62,"Blue Hour Ballad":0.59,"Barking Funk":0.36,"Dyno Sparkle":0.23,"Slow Phase":0.8,"Driven Trio":0.58,"Tape Lagoon":0.59,"Mark II Clear":0.96,"Hundred Watts":0.61,"Quacking Wah":0.94,"Glass Bells":0.23,"Late Set Trio":0.5,"Broken Speaker Soul":0.72,"Fast Swirl":0.81,"Compressed Comping":1.18,"Growling Left Hand":0.34,"Surf Reverb":0.85,"Mark V Straight":0.36,"Fusion Lead":0.78,"Barroom Survivor":0.48,"Felt & Whisper":0.57};
