import { register } from '../../dsp/register.js';
import { Jp8000 } from './dsp.js';
register('keys-jp8000', (kind, sr) => new Jp8000(sr));
