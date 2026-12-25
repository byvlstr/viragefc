/** The website is light: its sounds are separate files, loaded after the game appears. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { after, before, test } from 'node:test';
import { closePages, launchBrowser, openGame, waitUntilLoaded } from '../support/game-page.mjs';

const SITE = new URL('../../dist/site/', import.meta.url);
/** What a visitor downloads before the game appears, compressed. */
const MAX_PAGE_SIZE = 450_000;
const TYPES = {
  html: 'text/html',
  mp3: 'audio/mpeg',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
};
let browser;
let server;
let address;
/** Lets a test cut the connection of the sounds. */
let areSoundsMissing = false;

before(async () => {
  browser = await launchBrowser();
  server = createServer(async ({ url }, response) => {
    const path = new URL(url, 'http://localhost').pathname.slice(1) || 'index.html';
    try {
      if (areSoundsMissing && path.endsWith('.mp3')) throw new Error('Cut');
      const content = await readFile(new URL(path, SITE));
      response.setHeader('content-type', TYPES[path.split('.').pop()] ?? 'text/plain');
      response.end(content);
    } catch {
      response.statusCode = 404;
      response.end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${server.address().port}/`;
});
after(async () => {
  await closePages(browser);
  await browser.close();
  server.close();
});

test('the page is small and holds no sound', async () => {
  const page = await readFile(new URL('index.html', SITE));
  assert.ok(!page.includes('data:audio'));
  assert.ok(gzipSync(page).length < MAX_PAGE_SIZE);
});

test('the font comes from the site, and nothing from another one', async () => {
  const page = await openGame(browser, { stadium: 'angers', address });
  const { files, isFontLoaded } = await page.evaluate(() => ({
    files: performance.getEntriesByType('resource').map((file) => file.name),
    isFontLoaded: [...document.fonts].some(
      (font) => font.family.includes('Saira') && font.status === 'loaded',
    ),
  }));
  assert.ok(isFontLoaded);
  const isOutside = (name) => name.startsWith('http') && !name.startsWith(address);
  assert.deepEqual(files.filter(isOutside), []);
});

test('the sounds come after the game, then play', async () => {
  const page = await openGame(browser, { stadium: 'angers', address });
  await page.waitForFunction(
    () =>
      performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.mp3')).length > 13,
  );
  await page.click('#enter-pitch');
  await page.waitForFunction(() => window.virage.game.sound.isOn, null, { timeout: 20_000 });
  const clips = await page.evaluate(() => Object.keys(window.virage.game.sound.clips).length);
  assert.equal(clips, 14);
  assert.deepEqual(page.problems, []);
});

test('without its sounds the game still works, and tries again', async () => {
  areSoundsMissing = true;
  const page = await openGame(browser, { stadium: 'angers', address });
  await page.click('#enter-pitch');
  await page.waitForFunction(() =>
    document.getElementById('toast').textContent.includes('Le son ne peut pas être lu'),
  );
  assert.equal(await page.evaluate(() => window.virage.game.sound.isOn), false);
  areSoundsMissing = false;
  await page.click('#open-sound-menu');
  await page.click('[data-sound=match]');
  await page.waitForFunction(() => window.virage.game.sound.isOn, null, { timeout: 20_000 });
  await waitUntilLoaded(page);
});
