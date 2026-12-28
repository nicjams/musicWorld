import { register } from '../../dsp/register.js';
import { Theremin } from './dsp.js';
register('keys-theremin', (kind, sr) => new Theremin(sr));
