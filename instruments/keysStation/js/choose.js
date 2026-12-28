// Which of an instrument's sounds suits a part of a song, by its General MIDI program and its name.
const R = (a, b, name) => (p) => p >= a && p <= b && name;
const RULES = {
  modx: [R(0, 0, 'Concert Hall Grand'), R(1, 3, 'Bright Pop Grand'), R(4, 4, 'Suitcase Tremolo'), R(5, 5, 'Classic DX Piano'), R(6, 7, 'House Keys'), R(14, 14, 'Tubular Crystal'), R(8, 15, 'Vibes at Midnight'), R(16, 18, 'Tonewheel Rotary'), R(19, 19, 'Cathedral Pipes'), R(20, 23, 'Accordion Cafe'), R(24, 25, 'Nylon and Flute'), R(26, 31, 'Twelve Winters'), R(32, 37, 'FM Bass Solid'), R(38, 39, 'Analog Fat Bass'), R(40, 49, 'Symphonic Tutti'), R(50, 51, 'Poly Dream Machine'), R(52, 54, 'Chamber Choir'), R(55, 61, 'Section Brass'), R(62, 63, 'FM Brass 82'), R(64, 79, 'Wind Quintet'), (p, n, solo) => p >= 80 && p <= 87 && (solo ? 'Sync Lead AN' : 'Super Saw Stack'), R(88, 95, 'Poly Dream Machine'), R(96, 103, 'Glass Universe')],
  nord: [R(2, 2, 'Electric Grand'), R(3, 3, 'Saloon Doors'), R(0, 1, 'Concert Grand'), R(4, 4, 'Suitcase Glow'), R(5, 5, 'Digital Ballad'), R(6, 6, 'Royal Harpsichord'), R(7, 7, 'Whole Lotta Clav'), R(8, 15, 'Vibes Alone'), (p, n) => /gospel/i.test(n) && 'Gospel Shout', R(16, 17, 'Jazz Trio 888'), R(18, 18, 'Rock Overdrive'), R(19, 19, 'Principal Chorus'), R(20, 23, 'Flutes & Tremulant'), R(40, 51, 'Studio Strings'), R(52, 54, 'Choir Loft'), R(55, 63, 'Pop Brass'), R(64, 87, 'Solo Horns'), R(88, 95, 'Night Pad')],
  moog: [R(32, 39, 'Round Sub Bass'), R(40, 47, 'Solo Cello'), R(48, 54, 'Slow PWM Pad'), R(55, 63, 'Fat Brass'), R(64, 79, 'Hollow Reed'), R(80, 80, 'Tremolo Square'), R(82, 82, 'Whistler'), R(84, 84, 'Screaming Sync'), R(86, 86, 'Fifth Hero'), R(87, 87, 'Growl Feedback'), R(0, 127, 'Warm Lead')],
  virus: [R(4, 6, 'Tine Machine'), R(8, 15, 'Bell Ringer'), R(16, 23, 'Drawbar Digital'), R(32, 39, 'Sub Marine'), R(40, 51, 'Solina Sun'), R(52, 54, 'Cathedral Glass'), R(55, 63, 'Brass Tacks'), R(80, 87, 'Nine Suns'), R(88, 103, 'Wide Velvet'), R(0, 127, 'Juno Skies')],
};
/** The number of the memory that fits; solo: one note at a time. */
export function fits(id, data, program, name = '', solo = false) {
  const at = (n) => data.patches.findIndex((p) => p.name === n);
  for (const r of RULES[id] || []) { const n = r(program, name, solo), i = n ? at(n) : -1; if (i >= 0) return i; }
  const label = (data.rig?.sounds || []).find(([p]) => p === program)?.[1]; if (label) { const i = data.patches.findIndex((p) => p.name === label || p.cat === label); if (i >= 0) return i; } return 0;
}
