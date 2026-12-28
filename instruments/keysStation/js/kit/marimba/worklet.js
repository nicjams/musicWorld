import { register } from '../../dsp/register.js';
import { Marimba } from './dsp.js';
register('keys-marimba', (kind, sr) => new Marimba(sr));
