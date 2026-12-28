// The xylophone as data: three and a half octaves, written F4 to C8 and sounding an octave higher.
import { defaults } from '../../spec.js';
import { HEADS, layout, shared } from '../mallets/bars.js';

export const MALLETS = ['firm', 'gumSoft', 'gum', 'wood', 'poly', 'acryl', 'brass'], BARS = ['rosewood', 'padauk', 'synthetic'];
// bars of one width, 41 mm; keys are numbered by what sounds, F5 to C9
const bars = layout({ lo: 77, hi: 120, w: [0.041, 0.041], l: [[77, 0.365], [89, 0.284], [101, 0.214], [113, 0.158], [120, 0.130]], t: [0.0225, 0.0205], gap: 0.0068, lap: 0.012, up: 0.029 }), { r, color, stick } = HEADS.poly;
export const rig = {
  // the octave switch goes down so that songs written lower can be shown; the engine then goes on below F5 as a xylorimba would
  name: 'Xylophone', short: 'Xylophone', lo: 77, hi: 120, octaves: [-3, 0], keysAt: 0, height: 0.90, size: [1.38, 0.75, 0.94], play: 'mallets',
  sounds: [[13, 'Xylophone']], bars, mallet: { r, color, stick }, mallets: MALLETS.map((m) => HEADS[m]),
};
/** What the engine needs to know about this kind of instrument. */
export const KIND = { id: 'xylophone', mallets: MALLETS, bars: BARS, ratios: [1, 3, 6.1, 10.3, 15.2, 20.8], loosens: [103, 124], twelfth: true };
export const params = { ...shared({ mallets: MALLETS, bars: BARS, strokes: ['Normal', 'Dead stroke'] }) };

const D = defaults(params), P = (name, cat, p) => ({ name, cat, p: { ...D, mallet: 4, pos: 28, ...p } });
export const CATS = ['Orchestra', 'Ragtime', 'Rolls', 'Dry', 'Color'];
export const INIT = P('Plain Xylophone', 'Orchestra', {});
export const patches = [
  P('Orchestral Xylophone', 'Orchestra', { mallet: 4, pos: 30, room: 3, wet: 26, close: 50, hall: 45 }),
  P('Skeletons at Midnight', 'Orchestra', { mallet: 3, pos: 26, room: 2, wet: 24, close: 65, over: 30, knock: 65 }),
  P('Clear Acrylic Solo', 'Orchestra', { mallet: 5, pos: 34, room: 2, wet: 20, close: 75, over: 20 }),
  P('Hard-Mallet Ragtime', 'Ragtime', { mallet: 4, pos: 38, room: 1, wet: 12, close: 90, knock: 70, touch: -1 }),
  P('Rubber-Mallet Rag', 'Ragtime', { mallet: 2, pos: 28, room: 1, wet: 16 }),
  P('Cylinder Record', 'Ragtime', { mallet: 3, pos: 40, age: 60, close: 0, player: 90, width: 0, room: 1, wet: 25, knock: 60 }),
  P('Long Trill', 'Rolls', { mallet: 4, pos: 28, roll: true, rate: 16, uneven: 18, feel: 1, room: 2, wet: 22 }),
  P('Roll into the Curtain', 'Rolls', { mallet: 2, pos: 24, roll: true, rate: 18, uneven: 25, feel: 0, room: 3, wet: 32, hall: 40, close: 55 }),
  P('Soft Rubber Lullaby', 'Dry', { mallet: 1, pos: 10, room: 1, wet: 18, knock: 30, touch: 1 }),
  P('Bare Bars', 'Dry', { mallet: 4, tubes: false, pos: 24, room: 0, wet: 0, player: 60 }),
  P('Clipped', 'Dry', { mallet: 3, stroke: 1, pos: 24, room: 1, wet: 10 }),
  P('Marching Fiberglass', 'Color', { mallet: 5, bar: 2, pos: 36, close: 60, player: 60, room: 0, wet: 0, knock: 65 }),
  P('Brass Tips', 'Color', { mallet: 6, pos: 30, room: 2, wet: 26, knock: 40 }),
];
/** How much to turn each sound up or down: equally loud in their first moment, as loud as the piano, with room for the peaks. */
export const LEVELS = {"Orchestral Xylophone":0.64,"Skeletons at Midnight":0.54,"Clear Acrylic Solo":0.28,"Hard-Mallet Ragtime":0.35,"Rubber-Mallet Rag":0.58,"Cylinder Record":1.06,"Long Trill":0.34,"Roll into the Curtain":0.49,"Soft Rubber Lullaby":1.59,"Bare Bars":0.52,"Clipped":0.51,"Marching Fiberglass":0.47,"Brass Tips":0.16};
