// The xylophone's panel; what is drawn is in ../mallets/panel.js.
import { build as draw } from '../mallets/panel.js';
import * as data from './data.js';
export const build = (dev) => draw(dev, data);
