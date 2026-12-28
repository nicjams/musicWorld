import meadow from './meadow.js';
import cove from './cove.js';
import canyon from './canyon.js';
import tarn from './tarn.js';
import hollow from './hollow.js';
import studios from './studios.js';
import big from './arenas.js';
import clubs from './clubs.js';
import halls from './halls.js';
import outdoors from './outdoors.js';
import frost from './frost.js';
import { gully } from './gully.js';
import { bigBay, clubBay } from './bay.js';
import dreams from './dreams.js';
/** Open country for the ambient quartets. */
export const WILD = [meadow, cove, canyon, tarn, hollow];
export const GROUPS = [['studio','Rehearsal and recording studios'], ['wild','Ambient landscapes'], ['big', 'Arenas and open air'], ['club', 'Clubs and ballrooms'], ['hall', 'Concert halls and theaters'], ['dream', 'Not on any map']];
export const VENUES = [...studios, ...big, ...outdoors, frost, gully, ...bigBay, ...clubs, ...clubBay, ...halls, ...dreams, ...WILD];
