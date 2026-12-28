import { register } from '../../dsp/register.js';
import { Hammond } from './dsp.js';
register('keys-hammond', (kind, sr) => new Hammond(sr));
