// The marimba in the room: 2.6 m of rosewood over brass-colored tubes, the lowest of them folded.
import { MAT, std } from '../../room3d.js';
import { boards, build as frame } from '../mallets/model.js';
import * as data from './data.js';

export const build = ({ dev }) => frame(dev, data, { metal: std({ color: 0xb98d45, roughness: 0.32, metalness: 0.78 }), dark: MAT.steel, wood: boards('#4a2418', '#1f0c07', '#8a4c33'), arch: [0.16, 0.66], wheel: 0.05, tie: true, spare: [1, 3, 4] });
