// The marimba as data: a concert instrument of five octaves, C2 to C7, with rosewood, padauk or glass-fiber bars.
import { defaults } from '../../spec.js';
import { HEADS, layout, shared } from '../mallets/bars.js';

export const MALLETS = ['puff', 'soft', 'medium', 'firm', 'hard', 'two', 'gum', 'shaft'], BARS = ['rosewood', 'padauk', 'synthetic'];
// bars from 72 to 41 mm wide and 24 to 20 mm thick, 2.61 m over all, as concert instruments of five octaves are
const bars = layout({ lo: 36, hi: 96, w: [0.072, 0.041], l: [[36, 0.585], [48, 0.468], [60, 0.372], [72, 0.297], [84, 0.240], [96, 0.192]], t: [0.024, 0.020], gap: 0.0088, lap: 0.013, up: 0.031 }), { r, color, stick } = HEADS.medium;
export const rig = {
  name: 'Marimba', short: 'Marimba', lo: 36, hi: 96, octaves: [-1, 1], keysAt: 0, height: 0.92, size: [2.61, 1.05, 0.96], play: 'mallets',
  sounds: [[12, 'Marimba']], bars, mallet: { r, color, stick }, mallets: MALLETS.map((m) => HEADS[m]), four: true,
};
/** What the engine needs to know about this kind of instrument. */
export const KIND = { id: 'marimba', mallets: MALLETS, bars: BARS, ratios: [1, 3.98, 9.7, 16.3, 24.2, 33.5], loosens: [79, 100] };
export const params = { ...shared({ mallets: MALLETS, bars: BARS, strokes: ['Normal', 'Dead stroke'] }) };

const D = defaults(params), P = (name, cat, p) => ({ name, cat, p: { ...D, ...p } });
export const CATS = ['Solo', 'Rolls', 'Ensemble', 'Dry', 'Color'];
export const INIT = P('Plain Marimba', 'Solo', {});
export const patches = [
  P('Solo by Lamplight', 'Solo', { mallet: 2, pos: 16, room: 2, wet: 26, over: 25 }),
  P('Five Octaves, Bright', 'Solo', { mallet: 5, pos: 22, room: 2, wet: 20, close: 85, over: 35, width: 75 }),
  P('Bach on the Low End', 'Solo', { mallet: 1, pos: 12, room: 3, wet: 34, close: 60, hall: 35 }),
  P('Low Roll Choir', 'Rolls', { mallet: 0, pos: 10, roll: true, rate: 12, uneven: 30, feel: 1, room: 3, wet: 42, close: 55, hall: 50, human: 35 }),
  P('Chorale, Four Mallets', 'Rolls', { mallet: 1, pos: 14, roll: true, rate: 14.5, uneven: 20, feel: 1, room: 2, wet: 32 }),
  P('Rain on Rosewood', 'Rolls', { mallet: 2, pos: 20, roll: true, rate: 9, uneven: 55, feel: 2, room: 2, wet: 34, width: 85 }),
  P('Pit Marimba', 'Ensemble', { mallet: 4, bar: 2, pos: 20, close: 95, player: 10, room: 1, wet: 14, knock: 60 }),
  P('Soft Hall Marimba', 'Ensemble', { mallet: 0, close: 15, player: 25, hall: 90, room: 3, wet: 50, width: 45 }),
  P('Dance Band Marimba', 'Ensemble', { mallet: 3, bar: 1, pos: 28, close: 85, room: 1, wet: 12, touch: -1 }),
  P('Dead Strokes', 'Dry', { mallet: 3, stroke: 1, pos: 20, room: 1, wet: 10, knock: 75 }),
  P('No Tubes, Practice Room', 'Dry', { mallet: 2, tubes: false, room: 0, wet: 0, player: 80, close: 40 }),
  P('Handles on the Edge', 'Color', { mallet: 7, pos: 88, knock: 90, room: 1, wet: 20 }),
  P('Old Padauk in the Heat', 'Color', { mallet: 3, bar: 1, age: 75, temp: 35, pos: 26, room: 1, wet: 16, hum: 45 }),
];
/** How much to turn each sound up or down: equally loud in their first moment, as loud as the piano, with room for the peaks. */
export const LEVELS = {"Solo by Lamplight":0.62,"Five Octaves, Bright":0.48,"Bach on the Low End":0.97,"Low Roll Choir":0.74,"Chorale, Four Mallets":0.73,"Rain on Rosewood":0.52,"Pit Marimba":0.64,"Soft Hall Marimba":0.89,"Dance Band Marimba":0.59,"Dead Strokes":1.04,"No Tubes, Practice Room":2.38,"Handles on the Edge":1.27,"Old Padauk in the Heat":0.71};
