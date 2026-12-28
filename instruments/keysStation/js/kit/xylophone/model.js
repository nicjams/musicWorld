// The xylophone in the room: short thick bars over slim tubes, light enough for one person to roll away.
import { MAT, std } from '../../room3d.js';
import { boards, build as frame } from '../mallets/model.js';
import * as data from './data.js';

export const build = ({ dev }) => frame(dev, data, { metal: std({ color: 0x9d9486, roughness: 0.36, metalness: 0.75 }), dark: MAT.black, wood: boards('#20191a', '#0b0808', '#4b3a35'), arch: [0.12, 0.36], wheel: 0.038, tie: true, spare: [2, 3, 4] });
