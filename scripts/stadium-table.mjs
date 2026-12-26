/**
 * Writes the table of stadiums of the README, largest first, with the seats counted in the game.
 *
 *   npm run readme
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { importSource } from './import-source.mjs';

const README = fileURLToPath(new URL('../README.md', import.meta.url));
const TABLE = /(<!-- stadiums -->\n)[^]*?(<!-- \/stadiums -->)/;

/** `seatCounts`: number of seats by stadium key. Returns the README as it is, and as it should be. */
export async function updatedReadme({ STADIUMS, COUNTRIES, cityName }, seatCounts) {
  const current = await readFile(README, 'utf8');
  if (!TABLE.test(current)) throw new Error('README.md has lost the marks around its stadiums');
  const rows = Object.values(STADIUMS)
    .sort((a, b) => seatCounts[b.key] - seatCounts[a.key])
    .map((stadium) => {
      const { key, country } = stadium;
      const seats = seatCounts[key].toLocaleString('en-US');
      return `| ${COUNTRIES[country].emoji} ${cityName(stadium)} | ${seats} |`;
    });
  const table = ['| Stadium | Seats |', '| --- | ---: |', ...rows].join('\n');
  const text = current.replace(TABLE, (_, start, end) => `${start}\n${table}\n\n${end}`);
  const options = await prettier.resolveConfig(README);
  return { current, expected: await prettier.format(text, { ...options, parser: 'markdown' }) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { buildBowl, ...game } = await importSource(`
    export { STADIUMS } from './stadiums/index.js';
    export { COUNTRIES } from './stadiums/countries.js';
    export { cityName } from './texts/index.js';
    export { buildBowl } from './bowl/index.js';
  `);
  const seatCounts = Object.fromEntries(
    Object.values(game.STADIUMS).map((stadium) => [stadium.key, buildBowl(stadium).seats.length]),
  );
  const { expected } = await updatedReadme(game, seatCounts);
  await writeFile(README, expected);
}
