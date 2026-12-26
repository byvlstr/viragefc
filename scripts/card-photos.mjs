/**
 * Takes the picture of the supporter cards: each stadium at night, with its opening tifo.
 *
 *   npm run build && npm run cards           every stadium
 *   npm run build && npm run cards -- lyon   some of them
 *
 * A stadium without a picture gets a card with its plan instead.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { closePages, launchBrowser, openGame } from '../tests/support/game-page.mjs';
import { importSource } from './import-source.mjs';

const FOLDER = new URL('../src/cards/', import.meta.url);
const QUALITY = 0.82;

const { STADIUMS } = await importSource(`export { STADIUMS } from './stadiums/index.js';`);
const asked = process.argv.slice(2);
await mkdir(FOLDER, { recursive: true });
const browser = await launchBrowser();
for (const stadium of asked.length ? asked : Object.keys(STADIUMS)) {
  const parameters = { fresh: 1, q: 'high' };
  const page = await openGame(browser, { stadium, parameters });
  const image = await page.evaluate(
    (quality) => window.virage.takeCardPhoto(window.virage.game).toDataURL('image/webp', quality),
    QUALITY,
  );
  await writeFile(new URL(`${stadium}.webp`, FOLDER), Buffer.from(image.split(',')[1], 'base64'));
  await closePages(browser);
  console.log(stadium);
}
await browser.close();
