// The vibraphone as data: three octaves, F3 to F6, with a damper pedal and fans turning in the resonators.
import { defaults, flag, num, pick } from '../../spec.js';
import { HEADS, layout, pc, shared } from '../mallets/bars.js';

export const MALLETS = ['cordSoft', 'cordMed', 'cordHard', 'medium', 'firm', 'gum', 'poly', 'brass'], BARS = ['silver', 'gold', 'steel'];
// graduated bars from 57 to 39 mm; both rows lie at the same height with the damper's felt between them
const bars = layout({ lo: 53, hi: 89, w: [0.057, 0.039], l: [[53, 0.378], [65, 0.325], [77, 0.278], [89, 0.236]], t: [0.0127, 0.0127], gap: 0.0112, lap: -0.006, up: 0 }), { r, color, stick } = HEADS.cordMed;
export const rig = {
  name: 'Vibraphone', short: 'Vibraphone', lo: 53, hi: 89, octaves: [-1, 1], keysAt: 0, height: 0.88, size: [1.42, 0.80, 0.90], play: 'mallets',
  sounds: [[11, 'Vibraphone']], bars, mallet: { r, color, stick }, mallets: MALLETS.map((m) => HEADS[m]), damps: true, four: true,
};
/** What the engine needs to know about this kind of instrument. */
export const KIND = { id: 'vibraphone', mallets: MALLETS, bars: BARS, ratios: [1, 4, 9.9, 17.1, 25.6, 35.2], loosens: [74, 98], damper: true, motor: true };
export const DAMPS = ['Every key damps its own bar', 'Only the pedal, as on the real one'], CLEARS = ['Off', 'Neighbors of the new note', 'All other notes'];
export const params = {
  ...shared({ mallets: MALLETS, bars: BARS, strokes: ['Normal', 'Dead stroke', 'Bowed'] }),
  motor: flag('Motor'), speed: num('Motor speed', 0, 10, 4.2, { digits: 1, unit: 'beats a second' }), disc: num('Fans at rest', 0, 90, 90, { step: 1, unit: '° (90 is open)' }), line: pc('Fans out of line', 20),
  damps: pick('Damper', DAMPS), felt: num('Damper pressure', 0, 10, 6), clear: pick('Mallet dampening', CLEARS), noise: pc('Pedal and motor noise', 25), bow: num('Bow speed', 1, 10, 5),
  pickup: pc('Pickup into the amp', 0), drive: num('Amp volume', 0, 10, 3.5), tone: num('Amp tone', 0, 10, 5), tremRate: num('Tremolo speed', 2, 10, 5.2, { digits: 1, unit: 'Hz' }), tremDepth: pc('Tremolo depth', 0),
};

const D = defaults(params), P = (name, cat, p) => ({ name, cat, p: { ...D, mallet: 1, pos: 18, ...p } });
export const CATS = ['Jazz', 'Dry', 'Soft', 'Bowed', 'Amp'];
export const INIT = P('Plain Vibraphone', 'Jazz', {});
export const patches = [
  P('Cool and Slow', 'Jazz', { mallet: 1, motor: true, speed: 2.6, room: 1, wet: 26, close: 80, player: 40 }),
  P('Fast-Motor Lounge', 'Jazz', { mallet: 0, motor: true, speed: 6.6, room: 2, wet: 30, bar: 1, line: 35 }),
  P('Swing Band, Gold Bars', 'Jazz', { mallet: 2, bar: 1, motor: true, speed: 7.6, pos: 26, room: 1, wet: 20 }),
  P('Four-Mallet Ballad', 'Jazz', { mallet: 0, room: 2, wet: 32, over: 35, width: 75, hum: 40 }),
  P('Dry Vibes, Motor Off', 'Dry', { mallet: 1, room: 0, wet: 0, close: 90 }),
  P('Bebop Lines', 'Dry', { mallet: 2, room: 1, wet: 12, clear: 1, pos: 22, felt: 7 }),
  P('Dead-Stroke Funk', 'Dry', { mallet: 2, stroke: 1, pos: 24, room: 1, wet: 10, knock: 70 }),
  P('Fans Shut', 'Soft', { mallet: 3, disc: 0, room: 2, wet: 30, pos: 10 }),
  P('Cloud of Yarn', 'Soft', { mallet: 3, motor: true, speed: 1.3, line: 80, room: 3, wet: 48, hall: 50, close: 40, hum: 60 }),
  P('Bowed at Dawn', 'Bowed', { stroke: 2, bow: 4, room: 3, wet: 45, hum: 50, hall: 30, close: 60 }),
  P('Bowed, Fans Turning', 'Bowed', { stroke: 2, bow: 6, motor: true, speed: 3.2, room: 2, wet: 35 }),
  P('Pickup and Small Amp', 'Amp', { mallet: 1, close: 15, player: 0, pickup: 75, drive: 4, tone: 4.5, tremDepth: 45, tremRate: 5.4, room: 1, wet: 20 }),
  P('Amp Turned Up', 'Amp', { mallet: 2, close: 0, player: 0, pickup: 80, drive: 7.5, tone: 6, room: 1, wet: 18 }),
  P('Brass on Silver', 'Soft', { mallet: 7, touch: 2.5, room: 3, wet: 40, pos: 34 }),
];
/** How much to turn each sound up or down: equally loud in their first moment, as loud as the piano, with room for the peaks. */
export const LEVELS = {"Cool and Slow":1.03,"Fast-Motor Lounge":1.5,"Swing Band, Gold Bars":1.05,"Four-Mallet Ballad":0.83,"Dry Vibes, Motor Off":0.83,"Bebop Lines":0.9,"Dead-Stroke Funk":1.25,"Fans Shut":2.44,"Cloud of Yarn":1.39,"Bowed at Dawn":3.15,"Bowed, Fans Turning":1.95,"Pickup and Small Amp":1.52,"Amp Turned Up":0.81,"Brass on Silver":0.47};
