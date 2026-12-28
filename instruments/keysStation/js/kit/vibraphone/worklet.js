import { register } from '../../dsp/register.js';
import { Vibraphone } from './dsp.js';
register('keys-vibraphone', (kind, sr) => new Vibraphone(sr));
