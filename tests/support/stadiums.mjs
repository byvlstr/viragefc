import { importSource } from '../../scripts/import-source.mjs';

/** The stadiums as the game describes them. */
export const { STADIUMS, COUNTRIES, buildBowl, LANGUAGES, cityName } = await importSource(`
  export { STADIUMS } from './stadiums/index.js';
  export { COUNTRIES } from './stadiums/countries.js';
  export { LANGUAGES, cityName } from './texts/index.js';
  export { buildBowl } from './bowl/index.js';
`);

/** The key of a stadium in the STADIUM variable limits the tests to it, see test-stadium.mjs. */
const only = process.env.STADIUM;
if (only && !Object.hasOwn(STADIUMS, only)) {
  throw new Error(`No stadium "${only}". Keys: ${Object.keys(STADIUMS).join(', ')}`);
}
export const TESTED_KEYS = only ? [only] : Object.keys(STADIUMS);
