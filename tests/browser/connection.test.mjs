/** Creates a supporter card and comes back with it, with an imitation of the private server. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { closePages, launchBrowser, openGame, waitUntilLoaded } from '../support/game-page.mjs';

const SITE = new URL('../../dist/site/', import.meta.url);
const TYPES = { woff2: 'font/woff2', webp: 'image/webp' };
const CODE = '0123456789ABCDEFGHJKMNPQ';
let browser;
let server;
let address;
let cards;
let isServerDown;

async function answer({ method, url, headers }, body) {
  const path = new URL(url, 'http://localhost').pathname;
  if (!path.startsWith('/api/')) {
    const type = TYPES[path.split('.').at(-1)] ?? 'text/html';
    return [200, await readFile(new URL(path.slice(1) || 'index.html', SITE)), type];
  }
  if (isServerDown) return [502, 'Bad gateway'];
  if (method === 'POST' && path === '/api/cards') {
    cards.set(CODE, { number: 12, createdOn: '2026-12-26', ...JSON.parse(body) });
    return [201, JSON.stringify({ code: CODE, ...cards.get(CODE) })];
  }
  const card = path === '/api/card' && cards.get(headers.authorization?.slice(7));
  if (card && method === 'PATCH') Object.assign(card, JSON.parse(body));
  if (card && method === 'DELETE') cards.clear();
  return card ? [200, JSON.stringify(card)] : [401, '{"error":"code"}'];
}

before(async () => {
  browser = await launchBrowser();
  server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const [status, content, type] = await answer(request, body).catch(() => [404, '']);
    response.writeHead(status, { 'content-type': type ?? 'application/json' }).end(content);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${server.address().port}/`;
});
beforeEach(() => {
  cards = new Map();
  isServerDown = false;
});
afterEach(() => closePages(browser));
after(async () => {
  await browser.close();
  server.close();
});

const open = (options) => openGame(browser, { stadium: 'angers', address, ...options });
const openConnection = async (page) => {
  await page.click('#intro [data-open-season]');
  await page.click('#open-connection');
};
const waitForError = async (page) => {
  await page.waitForSelector('#connection-error', { state: 'visible' });
  return page.textContent('#connection-error');
};

test('a visitor creates a card, sees its code, and is still connected later', async () => {
  const page = await open();
  await openConnection(page);
  assert.equal(await page.inputValue('#card-stadium'), 'angers');
  await page.click('#create-card button');
  assert.match(await waitForError(page), /pseudo/);
  await page.fill('#card-nickname', 'Gone <b>69</b>');
  await page.selectOption('#card-stadium', 'lyon');
  await page.click('#create-card button');
  await page.waitForSelector('#card-back', { state: 'visible' });
  assert.equal(await page.textContent('#card-secret'), '0123-4567-89AB-CDEF-GHJK-MNPQ');
  await page.waitForFunction(() => document.getElementById('card-back-image').naturalWidth > 0);

  await page.click('#flip-card');
  assert.ok(await page.isVisible('#card-front'));
  assert.match(await page.getAttribute('#card-front', 'alt'), /Gone <b>69<\/b>, Lyon/);
  assert.ok(await page.isHidden('#card-secret'));

  await page.reload();
  await waitUntilLoaded(page);
  await page.click('#intro [data-open-season]');
  assert.ok(await page.isHidden('#open-connection'));
  assert.equal(await page.textContent('#card-summary'), 'Gone <b>69</b>, Lyon');

  page.on('dialog', (dialog) => dialog.accept());
  await page.click('#open-card');
  await page.click('#disconnect');
  assert.ok(await page.isVisible('#open-connection'));
  assert.equal(await page.textContent('#card-secret'), '');
  assert.deepEqual(page.problems, []);
});

test('a card is used with its code or its link, and errors are explained', async () => {
  cards.set(CODE, { nickname: 'Kop', stadium: 'lens' });
  const page = await open();
  await openConnection(page);
  const use = async (text) => {
    await page.fill('#card-code', text);
    await page.click('#use-card button');
  };
  await use('0123');
  assert.match(await waitForError(page), /pas complet/);
  await use('Z'.repeat(24));
  await page.waitForFunction(() =>
    document.getElementById('connection-error').textContent.includes('Aucune carte'),
  );
  isServerDown = true;
  await use(CODE);
  await page.waitForFunction(() =>
    document.getElementById('connection-error').textContent.includes('impossible'),
  );
  isServerDown = false;
  // O and I are read as 0 and 1.
  await use(' oi23-4567-89ab-cdef-ghjk-mnpq ');
  await page.waitForSelector('#connected', { state: 'visible' });

  isServerDown = true;
  await page.reload();
  await waitUntilLoaded(page);
  await page.click('#intro [data-open-season]');
  assert.ok(await page.isVisible('#connected'), 'stays connected without the server');
});

test('the link of a card connects, then disappears from the address', async () => {
  cards.set(CODE, { nickname: 'Kop', stadium: 'lens' });
  const page = await open();
  await page.goto('about:blank');
  await page.goto(`${address}?q=low&fix=1&dpr=0.1#carte=${CODE}`);
  await waitUntilLoaded(page);
  await page.waitForSelector('#connected', { state: 'visible' });
  assert.ok(!page.url().includes(CODE));
  assert.equal(await page.textContent('#card-summary'), 'Kop, Lens');
});

test('a card is saved, printed and deleted', async () => {
  cards.set(CODE, { number: 12, nickname: 'Kop', stadium: 'lens', createdOn: '2026-12-26' });
  const page = await open();
  await openConnection(page);
  await page.fill('#card-code', CODE);
  await page.click('#use-card button');
  await page.waitForSelector('#connected', { state: 'visible' });
  await page.click('#open-card');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-card')]);
  assert.equal(download.suggestedFilename(), 'virage-fc-carte.png');
  await page.evaluate(() => {
    window.print = () => {
      window.isPrinted = true;
    };
  });
  await page.click('#print-card');
  await page.waitForFunction(() => window.isPrinted);
  assert.equal(await page.locator('#print-sheet img').count(), 2);
  assert.ok(await page.isHidden('#print-sheet'));

  page.on('dialog', (dialog) => dialog.accept());
  isServerDown = true;
  await page.click('#delete-card');
  await page.waitForFunction(() =>
    document.getElementById('toast').textContent.includes('impossible'),
  );
  assert.ok(await page.isVisible('#delete-card'), 'kept when the server does not answer');
  isServerDown = false;
  await page.click('#delete-card');
  await page.waitForSelector('#open-connection', { state: 'visible' });
  assert.equal(cards.size, 0);
  assert.equal(await page.locator('#print-sheet img').count(), 0);
});

test('the favourite stadium changes in the settings, and the card with it', async () => {
  cards.set(CODE, { number: 12, nickname: 'Kop', stadium: 'lens', createdOn: '2026-12-26' });
  const page = await open();
  await page.click('#intro [data-open-season]');
  await page.click('#open-settings');
  assert.ok(await page.isHidden('#favourite-stadium'), 'only for connected players');
  await page.click('#settings [data-season-back]');
  await page.click('#open-connection');
  await page.fill('#card-code', CODE);
  await page.click('#use-card button');
  await page.waitForSelector('#connected', { state: 'visible' });
  const readFront = async () => {
    await page.click('#open-card');
    await page.waitForFunction(() => document.getElementById('card-front').naturalWidth > 0);
    const source = await page.getAttribute('#card-front', 'src');
    await page.click('#card [data-season-back]');
    return source;
  };
  const former = await readFront();

  await page.click('#open-settings');
  assert.equal(await page.inputValue('#favourite-stadium'), 'lens');
  isServerDown = true;
  await page.selectOption('#favourite-stadium', 'lyon');
  await page.waitForFunction(() => document.getElementById('favourite-stadium').value === 'lens');
  isServerDown = false;
  await page.waitForSelector('#favourite-stadium:enabled');
  await page.selectOption('#favourite-stadium', 'lyon');
  await page.waitForFunction(() =>
    document.getElementById('card-summary').textContent.includes('Lyon'),
  );
  assert.equal(cards.get(CODE).stadium, 'lyon');
  await page.click('#settings [data-season-back]');
  assert.notEqual(await readFront(), former);
});
