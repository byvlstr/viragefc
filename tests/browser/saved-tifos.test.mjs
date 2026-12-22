/** Tifos saved by earlier versions must keep opening. The fixtures come from these versions. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, afterEach, before, test } from 'node:test';
import { closePages, launchBrowser, openGame } from '../support/game-page.mjs';

const readFixture = async (name) =>
  JSON.parse(await readFile(new URL(`../fixtures/${name}.json`, import.meta.url), 'utf8'));

let browser;
before(async () => {
  browser = await launchBrowser();
});
afterEach(() => closePages(browser));
after(() => browser.close());

const load = (page, file) =>
  page.evaluate((content) => {
    const { tifo } = window.virage.game.world;
    const status = tifo.load(content);
    return { status, colors: [...tifo.colors], banners: [...tifo.banners.keys()] };
  }, file);

test('both formats give the same tifo', async () => {
  const page = await openGame(browser, { stadium: 'lens' });
  const current = await load(page, await readFixture('lens-format-2'));
  const old = await load(page, await readFixture('lens-format-1'));
  assert.equal(current.status, true);
  assert.equal(old.status, true);
  assert.deepEqual(old.colors, current.colors);
  assert.deepEqual(current.banners, [1]);
});

test('a tifo is written exactly as it was read', async () => {
  const page = await openGame(browser, { stadium: 'monaco' });
  const file = await readFixture('monaco-format-2');
  const written = await page.evaluate((content) => {
    const { tifo } = window.virage.game.world;
    tifo.load(content);
    return JSON.parse(tifo.toJSON());
  }, file);
  assert.deepEqual(written, file);
});

test('a tifo made on another version of the plan is adjusted', async () => {
  const page = await openGame(browser, { stadium: 'monaco' });
  const file = await readFixture('monaco-format-2');
  const original = await load(page, file);

  // One block loses its last row, another one is unknown.
  const [first, second] = file.blocs;
  const lost = first.r.pop();
  first.c[first.c.length - 1] -= Math.min(lost, first.c[first.c.length - 1] - 1);
  second.k = '0|1|old name|0';
  const adjusted = await load(page, file);
  assert.equal(adjusted.status, 'adapted');
  const same = adjusted.colors.filter((color, index) => color === original.colors[index]).length;
  assert.ok(same / original.colors.length > 0.9);
});

test('unreadable files are refused and change nothing', async () => {
  const page = await openGame(browser, { stadium: 'lens' });
  const files = [null, {}, { format: 'tifo3d-2', blocs: [] }, { format: 'tifo3d-1', rle: [1] }];
  const { colors } = await page.evaluate(() => ({
    colors: [...window.virage.game.world.tifo.colors],
  }));
  for (const file of files) {
    const result = await load(page, file);
    assert.equal(result.status, false);
    assert.deepEqual(result.colors, colors);
  }
});

test('the last tifo comes back at the next visit', async () => {
  const context = await browser.newContext();
  const first = await openGame(context, { stadium: 'lens', enter: true });
  await first.evaluate(() => {
    const { game } = window.virage;
    game.world.tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
    const colors = ['#123456', '#123456', '#123456'];
    game.world.tifo.apply({ pattern: 'solid', zone: 's2', tier: '0', colors, count: 3 });
    game.saveTifo();
  });
  const count = await first.evaluate(() => window.virage.game.world.tifo.countSheets());
  await first.close();
  const second = await openGame(context, {});
  const visit = await second.evaluate(() => {
    const { world } = window.virage.game;
    return { key: world.key, count: world.tifo.countSheets() };
  });
  assert.deepEqual(visit, { key: 'lens', count });
});
