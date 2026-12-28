// Every instrument somebody here can play: what it can do, what sounds it, and which file puts it in a player's hands.
//   roles   what it can be asked to do, the most natural first: drums, perc, bass, chords, lead, pad
//   range   lowest and highest sounding pitch (MIDI) that sit well; voices: notes at once
//   sound   { guitar } or { bass } a plucked string, { kit } an engine of ../keysStation, or { gm } a General MIDI program (drums: the drum set)
//   prop    js/bodies/props/<prop>.js; sit: height of the seat, 0 = stands; wide: room on the floor, meters
//   breath  has to breathe between phrases; bow, pluck, strike: how a note begins and whether it can be held (hold)
const I = (name, family, roles, range, voices, sound, prop, o = {}) => ({ name, family, roles, range, voices, sound, prop, sit: 0, wide: 1.3, hold: false, ...o });
const kit = (id) => ({ kit: id });
// Keep drum semantics for the arranger while grouping all performance gear together in the picker.
const deck = (name,id,roles,range,voices,wide=1.35) =>
  I(name,roles[0]==='drums'?'drums':'electronic',roles,range,voices,{electronic:id},'electronic',{wide,hold:voices>1});
export const INSTRUMENTS = {
  bamboo: I('Bamboo flute','winds',['lead','pad'],[60,86],1,{ambient:'bamboo',gm:77},'bamboo',{breath:true,hold:true}),
  windharp: I('Wind harp','strings',['chords','pad','lead'],[38,86],6,{ambient:'windharp',gm:46},'harp',{sit:.48,wide:1.6}),
  bowls: I('Singing bowls','mallets',['pad','chords','lead'],[45,74],2,{ambient:'bowls',gm:14},'resonators'),
  tongue: I('Steel tongue drum','mallets',['chords','lead'],[48,76],3,{ambient:'tongue',gm:114},'resonators'),
  drums: I('Drum kit', 'drums', ['drums'], [35, 59], 4, { gm: 0, drums: true }, 'drums', { sit: 0.5, wide: 2.5 }),
  percussion: I('Congas and percussion', 'drums', ['perc'], [54, 82], 2, { gm: 0, drums: true }, 'percussion', { wide: 1.65 }),
  bass: I('Electric bass', 'strings', ['bass', 'lead'], [28, 60], 1, { gm: 33, bass: 'electric' }, 'bass'),
  fretless: I('Fretless bass', 'strings', ['bass', 'lead'], [28, 67], 1, { gm: 35, bass: 'fretless' }, 'bass'),
  upright: I('Double bass', 'strings', ['bass', 'lead', 'pad'], [28, 62], 1, { gm: 32, bass: 'upright' }, 'upright', { wide: 1.6 }),
  guitar: I('Electric guitar', 'strings', ['lead', 'chords', 'pad'], [40, 86], 6, { gm: 27, guitar: 'electric' }, 'guitar'),
  acoustic: I('Acoustic guitar', 'strings', ['chords', 'lead'], [40, 81], 6, { gm: 25, guitar: 'steel' }, 'acoustic'),
  classical: I('Classical guitar', 'strings', ['chords', 'lead'], [40, 81], 4, { gm: 24, guitar: 'nylon' }, 'acoustic', { sit: 0.45 }),
  banjo: I('Banjo', 'strings', ['lead', 'chords'], [50, 86], 3, { gm: 105 }, 'banjo'),
  mandolin: I('Mandolin', 'strings', ['chords', 'lead'], [55, 90], 4, { gm: 25, up: 12 }, 'mandolin'),
  dobro: I('Resonator guitar', 'strings', ['lead', 'chords'], [43, 81], 3, { gm: 25 }, 'dobro'),
  steel: I('Pedal steel', 'strings', ['pad', 'lead', 'chords'], [45, 84], 3, { gm: 26 }, 'steel', { sit: 0.45, hold: true }),
  harp: I('Harp', 'strings', ['chords', 'pad', 'lead'], [35, 91], 6, { gm: 46 }, 'harp', { sit: 0.48, wide: 1.6 }),
  violin: I('Violin', 'bowed', ['lead', 'pad'], [55, 93], 2, { gm: 40 }, 'violin', { hold: true }),
  viola: I('Viola', 'bowed', ['pad', 'lead'], [48, 84], 2, { gm: 41 }, 'violin', { hold: true }),
  cello: I('Cello', 'bowed', ['lead', 'bass', 'pad'], [36, 76], 2, { gm: 42 }, 'cello', { sit: 0.46, hold: true, wide: 1.6 }),
  flute: I('Flute', 'winds', ['lead', 'pad'], [60, 93], 1, { gm: 73 }, 'flute', { breath: true, hold: true }),
  oboe: I('Oboe', 'winds', ['lead', 'pad'], [58, 86], 1, { gm: 68 }, 'reed', { breath: true, hold: true }),
  clarinet: I('Clarinet', 'winds', ['lead', 'pad'], [50, 88], 1, { gm: 71 }, 'reed', { breath: true, hold: true }),
  soprano: I('Soprano sax', 'winds', ['lead', 'pad'], [56, 87], 1, { gm: 64 }, 'reed', { breath: true, hold: true }),
  alto: I('Alto sax', 'winds', ['lead', 'pad'], [49, 80], 1, { gm: 65 }, 'sax', { breath: true, hold: true }),
  tenor: I('Tenor sax', 'winds', ['lead', 'pad'], [44, 76], 1, { gm: 66 }, 'sax', { breath: true, hold: true }),
  trumpet: I('Trumpet', 'brass', ['lead', 'pad'], [54, 84], 1, { gm: 56 }, 'trumpet', { breath: true, hold: true }),
  flugelhorn: I('Flugelhorn', 'brass', ['lead', 'pad'], [52, 82], 1, { gm: 60 }, 'trumpet', { breath: true, hold: true }),
  trombone: I('Trombone', 'brass', ['lead', 'pad', 'bass'], [40, 72], 1, { gm: 57 }, 'trombone', { breath: true, hold: true, wide: 1.5 }),
  tuba: I('Tuba', 'brass', ['bass', 'lead'], [28, 58], 1, { gm: 58 }, 'tuba', { sit: 0.46, breath: true, hold: true }),
  harmonica: I('Harmonica', 'winds', ['lead', 'chords'], [60, 96], 2, { gm: 22 }, 'harmonica', { breath: true, hold: true }),
  ewi: I('EWI', 'winds', ['lead', 'pad'], [48, 91], 1, kit('moog'), 'reed', { breath: true, hold: true }),
  voice: I('Voice', 'voice', ['lead', 'pad'], [48, 79], 1, { gm: 53 }, 'voice', { breath: true, hold: true }),
  conductor: I('Baton', 'voice', [], [60, 72], 1, { gm: 0 }, 'conductor'),
  // the keyboards and mallets of Keys Station, with their own engines
  steinway: I('Steinway grand', 'keys', ['chords', 'lead', 'pad'], [28, 100], 8, kit('steinway'), 'keys', { sit: 0.49, wide: 2.8 }),
  rhodes: I('Fender Rhodes', 'keys', ['chords', 'lead', 'pad'], [36, 96], 6, kit('rhodes'), 'keys', { sit: 0.5, wide: 1.6 }),
  hammond: I('Hammond B3 and Leslie', 'keys', ['pad', 'chords', 'lead'], [36, 96], 6, kit('hammond'), 'keys', { sit: 0.56, wide: 2.3, hold: true }),
  clavinet: I('Clavinet E7', 'keys', ['chords', 'lead'], [36, 88], 5, kit('clavinet'), 'keys', { wide: 1.6 }),
  harmonium: I('Harmonium', 'keys', ['pad', 'lead', 'chords'], [48, 89], 4, kit('harmonium'), 'keys', { sit: 0.45, hold: true }),
  nord: I('Nord Electro 6D', 'keys', ['chords', 'pad', 'lead'], [36, 96], 6, kit('nord'), 'keys', {}), stage3: I('Nord Stage 3', 'keys', ['chords', 'pad', 'lead'], [28, 103], 8, kit('stage3'), 'keys', { wide: 1.6 }),
  modx: I('Yamaha MODX M8', 'keys', ['chords', 'pad', 'lead'], [28, 103], 8, kit('modx'), 'keys', { wide: 1.6 }), moog: I('Moog Subsequent 37', 'keys', ['lead', 'bass'], [28, 88], 1, kit('moog'), 'keys', { hold: true }),
  prophet: I('Prophet-6', 'keys', ['pad', 'chords', 'lead'], [36, 91], 6, kit('prophet'), 'keys', { hold: true }), jp8000: I('Roland JP-8000', 'keys', ['pad', 'lead', 'chords'], [36, 91], 6, kit('jp8000'), 'keys', { hold: true }),
  virus: I('Access Virus TI2', 'keys', ['pad', 'lead', 'chords'], [36, 91], 6, kit('virus'), 'keys', { hold: true }), continuum: I('Haken Continuum', 'keys', ['lead', 'pad'], [28, 96], 2, kit('continuum'), 'touch', { wide: 1.7, hold: true }),
  theremin: I('Etherwave Theremin', 'keys', ['lead', 'pad'], [48, 88], 1, kit('theremin'), 'touch', { hold: true }),
  vibraphone: I('Vibraphone', 'mallets', ['chords', 'lead', 'pad'], [53, 89], 4, kit('vibraphone'), 'mallets', { wide: 1.8 }), marimba: I('Marimba', 'mallets', ['chords', 'lead'], [36, 96], 4, kit('marimba'), 'mallets', { wide: 2.8 }), xylophone: I('Xylophone', 'mallets', ['lead'], [65, 108], 2, kit('xylophone'), 'mallets', { wide: 1.8 }),
  vinyl: deck('Vinyl turntable + scratch mixer','vinyl',['lead'],[48,78],1),
  push: deck('Ableton Push','push',['chords','lead','pad'],[36,96],8),
  cdj: deck('Twin club decks + DJ mixer','cdj',['lead','pad'],[43,84],3,1.65),
  controller: deck('EDM performance controller','controller',['pad','chords','lead'],[36,88],6,1.55),
  acid: deck('Acid bass sequencer','acid',['bass','lead'],[28,65],1),
  beatbox: deck('Analog drum machine','beatbox',['drums'],[35,59],8),
};
