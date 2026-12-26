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
const SIZE = { width: 1118, height: 600 };
const QUALITY = 0.82;

/** Runs in the page. Looks at the home stand from the other half, closer when it is low. */
function takePhoto(quality) {
  const { game } = window.virage;
  const { world, viewport } = game;
  const { homeSide } = world.stadium;
  game.frame = () => {}; // the picture is still
  viewport.pixelRatioFactor = 1;
  viewport.resize();

  const middle = homeSide * 2 + 0.5;
  const [frontX, frontZ] = world.bowl.curve.pointAt(middle, 0);
  const [backX, backZ] = world.bowl.curve.pointAt(middle, 10);
  const length = Math.hypot(backX - frontX, backZ - frontZ);
  const at = (distance, height) => [
    frontX + ((backX - frontX) / length) * distance,
    height,
    frontZ + ((backZ - frontZ) / length) * distance,
  ];
  const seats = world.bowl.seats.filter((seat) => seat.side === homeSide);
  const top = seats.reduce((highest, { y }) => Math.max(highest, y), 0);
  const closeness = Math.min(1, top / 30);

  game.showTifoRaised();
  const { camera } = viewport;
  camera.position.set(...at(-50 - 24 * closeness, 9 + 8 * closeness));
  viewport.setFieldOfView(32 + 14 * closeness);
  camera.lookAt(...at(10, 5 + 12 * closeness));
  camera.updateMatrixWorld();
  viewport.render(0.016, 1000);
  viewport.render(0.016, 1016);
  return viewport.canvas.toDataURL('image/webp', quality);
}

const { STADIUMS } = await importSource(`export { STADIUMS } from './stadiums/index.js';`);
const asked = process.argv.slice(2);
await mkdir(FOLDER, { recursive: true });
const browser = await launchBrowser();
for (const stadium of asked.length ? asked : Object.keys(STADIUMS)) {
  const parameters = { fresh: 1, q: 'high', time: 'nuit' };
  const page = await openGame(browser, { stadium, viewport: SIZE, parameters });
  const image = await page.evaluate(takePhoto, QUALITY);
  await writeFile(new URL(`${stadium}.webp`, FOLDER), Buffer.from(image.split(',')[1], 'base64'));
  await closePages(browser);
  console.log(stadium);
}
await browser.close();
