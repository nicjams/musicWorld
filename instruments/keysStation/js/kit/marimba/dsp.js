// The marimba's sound: long soft bars tuned in double octaves over deep tubes. See ../mallets/dsp.js.
import { Mallets } from '../mallets/dsp.js';
import { KIND, rig } from './data.js';
export class Marimba extends Mallets { constructor(sr) { super(sr, KIND, rig); } }
