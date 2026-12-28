// The electric piano in the audio thread.
import { register } from '../../dsp/register.js';
import { Rhodes } from './dsp.js';
register('keys-rhodes', (kind, sr) => new Rhodes(sr));
