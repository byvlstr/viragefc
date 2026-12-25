import { importSource } from '../../scripts/import-source.mjs';

/** The stadiums as the game describes them. */
export const { STADIUMS, COUNTRIES, buildBowl } = await importSource(`
  export { STADIUMS } from './stadiums/index.js';
  export { COUNTRIES } from './stadiums/countries.js';
  export { buildBowl } from './bowl/index.js';
`);
