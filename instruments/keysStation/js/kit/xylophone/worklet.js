import { register } from '../../dsp/register.js';
import { Xylophone } from './dsp.js';
register('keys-xylophone', (kind, sr) => new Xylophone(sr));
