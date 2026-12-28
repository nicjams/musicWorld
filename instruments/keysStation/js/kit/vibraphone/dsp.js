// The vibraphone's sound: metal bars, a damper, and fans turning in the tubes. See ../mallets/dsp.js.
import { Mallets } from '../mallets/dsp.js';
import { KIND, rig } from './data.js';
export class Vibraphone extends Mallets { constructor(sr) { super(sr, KIND, rig); } }
