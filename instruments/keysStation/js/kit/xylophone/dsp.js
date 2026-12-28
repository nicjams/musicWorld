// The xylophone's sound: rosewood tuned in twelfths, so that the tubes also answer to the second mode. See ../mallets/dsp.js.
import { Mallets } from '../mallets/dsp.js';
import { KIND, rig } from './data.js';
export class Xylophone extends Mallets { constructor(sr) { super(sr, KIND, rig); } }
