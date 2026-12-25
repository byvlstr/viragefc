import { brest } from './brest/index.js';
import { leMans } from './le-mans/index.js';
import { dortmund } from './dortmund/index.js';
import { lens } from './lens/index.js';
import { leverkusen } from './leverkusen/index.js';
import { lille } from './lille/index.js';
import { liverpool } from './liverpool/index.js';
import { lorient } from './lorient/index.js';
import { lyon } from './lyon/index.js';
import { madrid } from './madrid/index.js';
import { marseille } from './marseille/index.js';
import { milan } from './milan/index.js';
import { monaco } from './monaco/index.js';
import { munich } from './munich/index.js';
import { nice } from './nice/index.js';
import { paris } from './paris/index.js';
import { paris2 } from './paris-2/index.js';
import { rennes } from './rennes/index.js';
import { strasbourg } from './strasbourg/index.js';
import { toulouse } from './toulouse/index.js';
import { troyes } from './troyes/index.js';

const all = [
  lyon,
  nice,
  paris,
  lens,
  marseille,
  munich,
  paris2,
  monaco,
  rennes,
  lille,
  lorient,
  brest,
  toulouse,
  leMans,
  troyes,
  madrid,
  dortmund,
  leverkusen,
  strasbourg,
  liverpool,
  milan,
];

/** Every stadium by key. Keys are saved in people's tifo files: never rename one. */
export const STADIUMS = Object.fromEntries(all.map((stadium) => [stadium.key, stadium]));

/** Countries in the order of the picker. */
export const COUNTRIES = {
  fr: 'France',
  mc: 'Monaco',
  de: 'Allemagne',
  es: 'Espagne',
  en: 'Angleterre',
  it: 'Italie',
};
