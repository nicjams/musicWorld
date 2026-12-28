import { register } from '../../dsp/register.js'; import { Harmonium } from './dsp.js';
register('keys-harmonium', (kind, sr) => new Harmonium(sr));
