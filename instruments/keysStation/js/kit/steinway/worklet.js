import { register } from '../../dsp/register.js';
import { Steinway } from './dsp.js';
register('keys-steinway', (kind, sr) => new Steinway(sr));
