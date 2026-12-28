import { register } from '../../dsp/register.js';
import { Stage3 } from './dsp.js';
register('keys-stage3', (kind, sr) => new Stage3(sr));
