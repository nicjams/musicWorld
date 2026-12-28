import { register } from '../../dsp/register.js';
import { Continuum } from './dsp.js';
register('keys-continuum', (kind, sr) => new Continuum(sr));
