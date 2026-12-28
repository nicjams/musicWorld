// The Clavinet in the audio thread.
import { register } from '../../dsp/register.js';
import { Clavinet } from './dsp.js';
register('keys-clavinet', (kind, sr) => new Clavinet(sr));
