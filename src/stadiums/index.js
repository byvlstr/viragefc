import { lens } from './lens/index.js';
import { lyon } from './lyon/index.js';
import { marseille } from './marseille/index.js';
import { monaco } from './monaco/index.js';
import { munich } from './munich/index.js';
import { nice } from './nice/index.js';
import { paris } from './paris/index.js';
import { paris2 } from './paris-2/index.js';

const all = [lyon, nice, paris, lens, marseille, munich, paris2, monaco];

/** Every stadium by key. Keys are saved in people's tifo files: never rename one. */
export const STADIUMS = Object.fromEntries(all.map((stadium) => [stadium.key, stadium]));

/** Countries in the order of the picker. */
export const COUNTRIES = { fr: 'France', mc: 'Monaco', de: 'Allemagne' };
