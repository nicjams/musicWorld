import { register } from '../../dsp/register.js';
import { Prophet } from './dsp.js';
register('keys-prophet', (kind, sr) => new Prophet(sr));
