// The four synths on the audio thread. Each instrument of js/kit brings a worklet of its own.
import { register } from './register.js';
import { Moog } from './moog.js';
import { Virus } from './virus.js';
import { Nord } from './nord.js';
import { Modx } from './modx.js';
const KIND = { moog: Moog, virus: Virus, nord: Nord, modx: Modx };
register('keys', (kind, sr) => new KIND[kind](sr));
