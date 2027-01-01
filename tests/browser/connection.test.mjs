/** Creates a supporter card and comes back with it, with an imitation of the private server. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { gunzipSync } from 'node:zlib';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { closePages, launchBrowser, openGame, waitUntilLoaded } from '../support/game-page.mjs';

const SITE = new URL('../../dist/site/', import.meta.url);
const TYPES = { woff2: 'font/woff2', webp: 'image/webp', js: 'text/javascript' };
const CODE = '0123456789ABCDEFGHJKMNPQ';
let browser;
let server;
let address;
let cards;
let isServerDown;
/** Answer to GET /api/week, and the file of the tifo that was sent. */
let week;
let sentTifo;
let photo;
/** Files of the tifos to mark, what was answered, and the reported tifo of the publisher. */
let toMark;
let marks;
let review;
/** Answer of the ranking, and the tifos reported from it. */
let ranking;
let rankingReports;
/** What the server received about the reminders. */
let reminderCalls;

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
  if (path === '/api/week') return [200, JSON.stringify({ ...week, now: new Date() })];
  if (path === '/api/tifo') {
    if (method === 'GET') return [200, sentTifo, 'application/octet-stream'];
    sentTifo = body;
    week.sentAt = new Date().toISOString();
    return [200, JSON.stringify({ sentAt: week.sentAt })];
  }
  if (path === '/api/vote') {
    if (method === 'PUT') marks.push(JSON.parse(body));
    const done = marks.length;
    const tifo = done < toMark.length ? 100 + done : null;
    return [200, JSON.stringify({ done, total: toMark.length, tifo, stadium: 'angers' })];
  }
  if (path === '/api/ranking') return [200, JSON.stringify(ranking)];
  if (path === '/api/ranking/photo') return [404, '{"error":"photo"}'];
  if (path === '/api/ranking/tifo') return [200, toMark[0], 'application/octet-stream'];
  if (path === '/api/ranking/report') {
    rankingReports.push(JSON.parse(body));
    return [200, '{}'];
  }
  if (path === '/api/vote/tifo') return [200, toMark[marks.length], 'application/octet-stream'];
  if (path.startsWith('/api/review') && headers.authorization !== `Bearer ${CODE}`) {
    return [401, '{"error":"code"}'];
  }
  if (path === '/api/review/tifo') return [200, toMark[0], 'application/octet-stream'];
  if (path === '/api/review') {
    if (method === 'PUT') {
      const { replacesNickname, ...change } = JSON.parse(body);
      Object.assign(review, replacesNickname ? { nickname: 'Supporter 9' } : change);
    }
    return [200, JSON.stringify(review)];
  }
  if (path === '/api/reminders') {
    if (method === 'GET') return [200, '{"key":"BAECAw"}'];
    const code = headers.authorization?.slice(7);
    reminderCalls.push({ method, code, ...JSON.parse(body) });
    return [200, '{}'];
  }
  if (path === '/api/card/photo') {
    if (method === 'GET') return [200, photo, 'image/jpeg'];
    photo = body;
    return [200, '{"photoAt":"2026-12-27T10:00:00.000Z"}'];
  }
  const card = path === '/api/card' && cards.get(headers.authorization?.slice(7));
  if (card && method === 'PATCH') {
    const change = JSON.parse(body);
    if (change.nickname === 'Interdit') return [403, '{"error":"locked"}'];
    Object.assign(card, change);
  }
  if (card && method === 'DELETE') cards.clear();
  return card ? [200, JSON.stringify(card)] : [401, '{"error":"code"}'];
}

before(async () => {
  browser = await launchBrowser();
  server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const [status, content, type] = await answer(request, body).catch(() => [404, '']);
    response.writeHead(status, { 'content-type': type ?? 'application/json' }).end(content);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${server.address().port}/`;
});
beforeEach(() => {
  cards = new Map();
  isServerDown = false;
  photo = null;
  toMark = [];
  marks = [];
  ranking = { week: null, season: null, mine: null };
  rankingReports = [];
  reminderCalls = [];
  review = { tifo: 100, stadium: 'angers', decision: null, nickname: 'Red Kop', reports: 3 };
  const match = { id: 1, league: 'FL1', home: 'Angers SCO', away: 'Lille OSC', stadium: 'angers' };
  const kickOff = new Date(Date.now() + 26 * 60 * 60 * 1000).toISOString();
  week = { name: '2026-12-22', match: { ...match, kickOff }, sentAt: null };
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

/** Opens the season menu with a card. */
async function openSeason() {
  cards.set(CODE, { number: 12, nickname: 'Kop', stadium: 'lens', createdOn: '2026-12-26' });
  const page = await open();
  await openConnection(page);
  await page.fill('#card-code', CODE);
  await page.click('#use-card button');
  await page.waitForSelector('#connected', { state: 'visible' });
  return page;
}

test('the tifo of the week is composed, sent, and shown on the card', async () => {
  const page = await openSeason();
  await page.waitForFunction(() =>
    document.getElementById('weekly-summary').textContent.includes('Angers SCO – Lille OSC'),
  );
  await page.click('#open-weekly');
  assert.match(await page.textContent('#weekly-left'), /1 j/);
  assert.ok(await page.isHidden('#weekly-sent'));
  await page.click('#compose-weekly');
  await page.waitForFunction(() => window.virage.ui.studio.isOpen);
  await page.setInputFiles('#banner-image', {
    name: 'banner.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAGCAIAAAB1kpiRAAAAF0lEQVR4nGOQsp+CBzFcU9DDgxgGUDcAKMc9/4R5tekAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await page.waitForFunction(() => window.virage.game.world.tifo.banners.size > 0);
  await page.click('#send-from-studio');
  await page.waitForFunction(() => !window.virage.ui.weeklyTifo.isSending);
  const file = JSON.parse(gunzipSync(sentTifo).toString());
  assert.equal(file.stade, 'angers');
  assert.match(file.banderoles[0].src, /^data:image\/png/, 'large pixels, not a photo');
  assert.deepEqual([...photo.subarray(0, 3)], [0xff, 0xd8, 0xff]);

  await page.click('.top-bar [data-open-season]');
  await page.click('#open-weekly');
  assert.ok(await page.isVisible('#weekly-sent'));
  await page.click('#weekly [data-season-back]');
  await page.click('#open-card');
  await page.waitForFunction(() => document.getElementById('card-front').naturalWidth > 0);
  assert.deepEqual(page.problems, []);
});

test('after the kick-off nothing can be sent, and a break is announced', async () => {
  week.match.kickOff = new Date(Date.now() - 1000).toISOString();
  let page = await openSeason();
  await page.waitForFunction(() => document.getElementById('weekly-home').textContent);
  await page.click('#open-weekly');
  assert.ok(await page.isHidden('#compose-weekly'));
  assert.match(await page.textContent('#weekly-left'), /terminés/);
  await closePages(browser);

  week = { name: '2026-12-22', match: null, sentAt: null };
  page = await openSeason();
  await page.waitForFunction(() =>
    document.getElementById('weekly-summary').textContent.includes('trêve'),
  );
  await page.click('#open-weekly');
  assert.equal(await page.textContent('#weekly-break .weekly-title'), "C'est la trêve.");
  assert.ok(await page.isVisible('#weekly-break .message-icon'));
});

test('the tifo of the week and the one of the creation mode are kept apart', async () => {
  const page = await openSeason();
  const paint = (color) =>
    page.evaluate((value) => {
      const { game, ui } = window.virage;
      ui.studio.rememberTifo();
      const colors = [value, value, value];
      game.world.tifo.apply({ pattern: 'solid', zone: 'all', tier: 'all', colors });
      ui.studio.refresh();
    }, color);
  const readColor = () => page.evaluate(() => window.virage.game.world.tifo.colors[0]);
  const openSeasonMenu = () => page.click('.top-bar [data-open-season]');
  const edit = async () => {
    await page.click('#open-weekly');
    await page.click('#compose-weekly');
    await page.waitForFunction(() => window.virage.ui.studio.isOpen);
  };

  await edit();
  assert.equal(await page.textContent('#studio h2'), 'Mon tifo hebdo');
  await paint('#0000ff');
  await page.click('#send-from-studio');
  await page.waitForFunction(() => !window.virage.ui.weeklyTifo.isSending);

  await openSeasonMenu();
  await page.click('#open-creation');
  assert.equal(await page.textContent('#studio h2'), 'Studio tifo');
  assert.ok(await page.isHidden('#send-from-studio'));
  assert.notEqual(await readColor(), 0x0000ff, 'the creation mode keeps its own tifo');
  await paint('#00ff00');
  await page.click('#close-studio');

  await openSeasonMenu();
  await edit();
  assert.equal(await readColor(), 0x0000ff, 'the sent tifo is opened');
  await page.click('#undo');
  assert.equal(await readColor(), 0x0000ff, 'and the other one cannot come back');
  await paint('#ff0000');
  await page.click('#close-studio');

  await page.reload();
  await waitUntilLoaded(page);
  assert.equal(await readColor(), 0x00ff00, 'a new visit shows the creation mode');
  await page.click('#intro [data-open-season]');
  await page.waitForFunction(() => document.getElementById('weekly-home').textContent);
  await edit();
  assert.equal(await readColor(), 0xff0000, 'changes that were not sent are kept');

  // Sent again from another device.
  await page.click('#close-studio');
  await page.evaluate(() => {
    window.virage.ui.weeklyTifo.contest.week.sentAt = '2030-01-01T00:00:00.000Z';
  });
  await openSeasonMenu();
  await edit();
  assert.equal(await readColor(), 0x0000ff, 'the last one sent wins');
  assert.deepEqual(page.problems, []);
});

/** Files of tifos of one colour, made by the game. */
const makeTifos = (page, colors) =>
  page.evaluate((list) => {
    const { tifo } = window.virage.game.world;
    const former = tifo.toJSON();
    const files = list.map((color) => {
      const settings = { zone: 'all', tier: 'all', colors: [color, color, color] };
      tifo.apply({ pattern: 'solid', ...settings });
      return tifo.toJSON();
    });
    tifo.load(JSON.parse(former));
    return files;
  }, colors);
const readFirstColor = (page) => page.evaluate(() => window.virage.game.world.tifo.colors[0]);
const waitForTifo = (page, color) =>
  page.waitForFunction((value) => {
    const { game, ui } = window.virage;
    return !ui.voting.isBusy && game.world.tifo.colors[0] === value;
  }, color);

test('the tifos of the others are marked, in several times, from every view', async () => {
  const page = await openSeason();
  await page.waitForFunction(() =>
    document.getElementById('votes-summary').textContent.includes("coup d'envoi"),
  );
  await page.click('#open-votes');
  await page.waitForFunction(() => document.getElementById('votes-date').textContent);
  assert.match(await page.textContent('#votes-title'), /ouvrent au coup d'envoi/);
  assert.equal(await page.getAttribute('#votes-icon', 'data-icon'), 'whistle');
  await page.click('#votes [data-season-close]');
  await page.click('#enter-pitch');
  const own = await readFirstColor(page);
  toMark = await makeTifos(page, ['#0000ff', '#00ff00', '#ff0000']);

  week.match.kickOff = new Date(Date.now() - 1000).toISOString();
  week.votes = { done: 0, total: 3 };
  week.sentAt = new Date().toISOString();
  await page.reload();
  await waitUntilLoaded(page);
  await page.click('#intro [data-open-season]');
  await page.waitForFunction(
    () => document.getElementById('votes-summary').textContent === '3 tifos à noter',
  );
  await page.click('#open-votes');
  await page.waitForSelector('#start-votes', { state: 'visible' });
  assert.match(await page.textContent('#votes-details'), /au moins 2 sur 3/);
  await page.click('#start-votes');
  await waitForTifo(page, 0x0000ff);
  assert.equal(await page.textContent('#viewer-count'), '1 sur 3');
  const { x, z } = await page.evaluate(() => window.virage.game.rig.position);
  assert.deepEqual([x, z], [0, 0], 'from the centre of the pitch');
  assert.ok(await page.isDisabled('#send-vote'));
  for (const view of ['drone', 'seat', 'pitch']) {
    await page.click(`[data-view=${view}]`);
    assert.equal(await page.evaluate(() => window.virage.game.rig.view), view);
  }
  await page.check('#vote-stars input[value="4"]', { force: true });
  assert.equal(await page.locator('#vote-stars .is-on').count(), 4);
  await page.click('#send-vote');
  await waitForTifo(page, 0x00ff00);
  assert.equal(await page.textContent('#viewer-count'), '2 sur 3');
  assert.equal(await page.locator('#vote-stars .is-on').count(), 0);

  // The back button leaves, and the player finds their own tifo again.
  await page.goBack();
  await page.waitForSelector('#viewer-top', { state: 'hidden' });
  assert.equal(await readFirstColor(page), own);
  assert.match(await page.textContent('#toast'), /plus tard/);
  await page.reload();
  await waitUntilLoaded(page);
  assert.equal(await readFirstColor(page), own, 'the tifo of someone else is not kept');

  await page.click('#intro [data-open-season]');
  await page.click('#open-votes');
  await waitForTifo(page, 0x00ff00);
  await page.click('#report-tifo');
  await page.click('#report-sheet .button');
  assert.equal(marks.length, 1, 'changed their mind');
  await page.click('#report-tifo');
  await page.click('#send-report');
  await waitForTifo(page, 0xff0000);
  await page.check('#vote-stars input[value="1"]', { force: true });
  await page.click('#send-vote');
  await page.waitForFunction(() =>
    document.getElementById('votes-title').textContent.includes('Merci'),
  );
  assert.ok(await page.isHidden('#viewer-bottom'));
  assert.deepEqual(marks, [
    { tifo: 100, stars: 4 },
    { tifo: 101, isReport: true },
    { tifo: 102, stars: 1 },
  ]);
  await page.click('#votes [data-season-back]');
  assert.equal(await page.textContent('#votes-summary'), 'Tes votes sont faits');
  assert.deepEqual(page.problems, []);
});

test('without another tifo, the votes say so', async () => {
  week.match.kickOff = new Date(Date.now() - 1000).toISOString();
  week.votes = { done: 0, total: 0 };
  const page = await openSeason();
  await page.click('#open-votes');
  await page.waitForFunction(
    () => document.getElementById('votes-title').textContent === 'Aucun tifo à noter',
  );
  assert.ok(await page.isHidden('#viewer-bottom'));
});

const PLAYERS = ['Red Kop', 'La Doublure', 'Gone du 69', 'Kutte'];
/** Results of a week, whose third tifo is the one of the player. */
function giveResults(state = 'ranked') {
  const isRanked = state === 'ranked';
  const list = PLAYERS.map((nickname, index) => ({
    rank: index + 1,
    nickname,
    stadium: 'lyon',
    points: 90 - 10 * index,
    isMine: index === 2,
  })).filter(({ isMine }) => isRanked || !isMine);
  week.lastResult = '2026-12-15';
  week.end = '2026-12-22T19:00:00.000Z';
  ranking = {
    week: {
      name: '2026-12-15',
      home: 'Angers',
      away: 'Nantes',
      list: list.map((line, index) => ({
        ...line,
        tifo: index + 1,
        marks: 4,
        average: 4.5,
        played: 'angers',
        hasPhoto: false,
      })),
    },
    season: { matches: 2, counted: 15, list },
    mine: {
      tifo: 3,
      marks: 4,
      average: 4,
      done: isRanked ? 4 : 2,
      target: 5,
      minimum: 3,
      points: isRanked ? 70 : null,
      hasPhoto: false,
      state,
    },
  };
}

test('the results show the rank of the player first, then the whole ranking', async () => {
  giveResults();
  const page = await openSeason();
  await page.waitForFunction(
    () => document.getElementById('ranking-summary').textContent === 'Tes résultats sont là',
  );
  await page.click('#open-ranking');
  await page.waitForSelector('#mine-rank b', { state: 'visible' });
  assert.equal(await page.textContent('#mine-rank'), '3ede la semaine');
  assert.match(await page.textContent('#mine-details'), /4 sur 5.*10 points/);
  assert.ok(await page.isHidden('#mine-icon'), 'the tifo is the picture');
  await page.click('#show-ranking');
  const readNames = () =>
    page.$$eval('#ranking-list .ranked-name b', (names) => names.map((name) => name.textContent));
  assert.deepEqual(await readNames(), ['Red Kop', 'La Doublure', 'Toi', 'Kutte']);
  await page.click('[data-period=season]');
  assert.match(await page.textContent('#ranking-hint'), /2 matchs.*15 meilleurs/);
  assert.equal(await page.locator('#ranking-list button').count(), 0);

  // Seen once, the result leaves the place to the ranking.
  await page.click('#ranking [data-season-back]');
  assert.match(await page.textContent('#ranking-summary'), /^Résultats mardi/);
  await page.click('#open-ranking');
  await page.waitForSelector('#ranking-lists', { state: 'visible' });
  await page.click('#show-mine');
  assert.ok(await page.isVisible('#mine-rank'));
  assert.deepEqual(page.problems, []);
});

test('a ranked tifo is visited in its stadium, then reported', async () => {
  giveResults();
  const page = await openSeason();
  toMark = await makeTifos(page, ['#0000ff']);
  const own = await readFirstColor(page);
  await page.click('#open-ranking');
  await page.click('#show-ranking');
  await page.click('#ranking-list li:nth-child(1) button');
  await waitForTifo(page, 0x0000ff);
  assert.equal(await page.textContent('#viewer-top h2'), 'Red Kop');
  assert.equal(await page.textContent('#viewer-count'), '1er de la semaine');
  assert.ok(await page.isDisabled('#previous-ranked'));
  const isReady = () => page.waitForFunction(() => !window.virage.ui.ranking.isBusy);
  await isReady();
  await page.click('#next-ranked');
  await isReady();
  assert.equal(await page.textContent('#viewer-top h2'), 'La Doublure');
  await page.click('#report-tifo');
  assert.match(await page.textContent('#report-title'), /pseudo/);
  await page.click('#send-report');
  await page.waitForFunction(() => document.getElementById('toast').textContent.includes('envoyé'));
  assert.deepEqual(rankingReports, [{ tifo: 2 }]);
  await page.click('#next-ranked');
  await isReady();
  assert.ok(await page.isHidden('#report-tifo'), 'their own');

  // The back button goes back to the ranking, then to the menu, then to the game.
  await page.goBack();
  await page.waitForSelector('#ranking-lists', { state: 'visible' });
  assert.ok(await page.isHidden('#viewer-top'));
  assert.equal(await readFirstColor(page), own);
  await page.waitForFunction(() => history.state?.depth === 2);
  await page.goBack();
  await page.waitForSelector('#season-home', { state: 'visible' });
  await page.waitForFunction(() => history.state?.depth === 1);
  await page.goBack();
  await page.waitForSelector('#season-menu', { state: 'hidden' });
  assert.deepEqual(page.problems, []);
});

test('a tifo that is not ranked says why, and the first week has no ranking', async () => {
  giveResults('votes');
  const page = await openSeason();
  await page.click('#open-ranking');
  await page.waitForSelector('#mine-title', { state: 'visible' });
  assert.equal(await page.textContent('#mine-title'), "Ton tifo n'est pas classé");
  assert.equal(await page.getAttribute('#mine-icon', 'data-icon'), 'flag');
  assert.match(await page.textContent('#mine-details'), /2 sur 5.*au moins 3/);
  assert.ok(await page.isHidden('#share-result'));
  assert.ok(await page.isHidden('#mine-rank'));

  week.lastResult = null;
  ranking = { week: null, season: null, mine: null };
  const early = await openSeason();
  await early.click('#open-ranking');
  await early.waitForFunction(
    () => document.getElementById('ranking-title').textContent === 'Pas encore de classement',
  );
  assert.deepEqual(early.problems, []);
});

test('the publisher opens a reported tifo with the link of the mail, and decides', async () => {
  const page = await open();
  toMark = await makeTifos(page, ['#0000ff']);
  await page.goto('about:blank');
  await page.goto(`${address}?q=low&fix=1&dpr=0.1&ff=1#signalement=${CODE}`);
  await waitUntilLoaded(page);
  await waitForTifo(page, 0x0000ff);
  assert.ok(!page.url().includes(CODE));
  assert.equal(await page.textContent('#viewer-count'), '3 signalements');
  assert.match(await page.textContent('#review-nickname'), /Red Kop/);
  await page.click('#replace-nickname');
  await page.waitForFunction(() =>
    document.getElementById('review-nickname').textContent.includes('Supporter 9'),
  );
  assert.ok(await page.isHidden('#vote-form'));
  await page.click('[data-decision=removed]');
  await page.waitForFunction(() =>
    document.getElementById('review-state').textContent.includes('retiré'),
  );
  assert.equal(review.decision, 'removed');
  await page.click('[data-decision=kept]');
  await page.waitForSelector('[data-decision=kept]:disabled');
  assert.equal(review.decision, 'kept');
  assert.deepEqual(page.problems, []);
});

/** What Chrome does when the game can be installed. */
const offerInstallation = (page, outcome) =>
  page.evaluate((result) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => {
      window.isPrompted = true;
    };
    event.userChoice = Promise.resolve({ outcome: result });
    dispatchEvent(event);
  }, outcome);

test('players are invited to install the game, but not at once nor again after a refusal', async () => {
  const page = await open();
  const isInvited = () => page.isVisible('#install-strip');
  await offerInstallation(page, 'dismissed');
  assert.equal(await isInvited(), false, 'first visit');
  const comeBack = async () => {
    await page.reload();
    await waitUntilLoaded(page);
  };
  await comeBack();
  assert.equal(await isInvited(), false, 'the browser has not offered it yet');
  await offerInstallation(page, 'dismissed');
  assert.ok(await isInvited());
  await page.click('#refuse-install');
  assert.equal(await isInvited(), false);
  await comeBack();
  await offerInstallation(page, 'accepted');
  assert.equal(await isInvited(), false, 'refused a moment ago');

  // Still possible after the creation of a card, and in the menu.
  await openConnection(page);
  await page.fill('#card-nickname', 'Kop');
  await page.click('#create-card button');
  await page.waitForSelector('#newCard', { state: 'visible' });
  await page.click('#show-new-code');
  assert.ok(await page.isVisible('#card-secret'));
  await page.click('#card [data-season-back]');
  await page.click('#open-install');
  assert.ok(await page.evaluate(() => window.isPrompted));
  await page.waitForSelector('#open-install', { state: 'hidden' });
  assert.deepEqual(page.problems, []);
});

test('on an iPhone the steps are explained, then the card is found again', async () => {
  const userAgent =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  cards.set(CODE, { number: 12, nickname: 'Kop', stadium: 'lens', createdOn: '2026-12-26' });
  const page = await open({ userAgent });
  await page.click('#intro [data-open-season]');
  await page.click('#open-install');
  assert.equal(await page.locator('#install-steps li:visible').count(), 3, 'without a card');
  await page.click('#install-steps [data-close-sheet]');
  await page.click('#open-connection');
  await page.fill('#card-code', CODE);
  await page.click('#use-card button');
  await page.waitForSelector('#connected', { state: 'visible' });
  await page.click('#open-install');
  assert.equal(await page.locator('#install-steps li:visible').count(), 4);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.click('#copy-install-code');
  await page.waitForFunction(
    () => document.getElementById('copy-install-code').textContent === 'Copié',
  );

  // The installed game starts with its own, empty storage.
  await page.evaluate(() => localStorage.clear());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  await page.reload();
  await waitUntilLoaded(page);
  await page.waitForSelector('#install-welcome', { state: 'visible' });
  await page.click('#paste-install-code');
  await page.waitForSelector('#connected', { state: 'visible' });
  assert.ok(await page.isHidden('#open-install'));
  assert.deepEqual(page.problems, []);
});

/** The push service of the browser needs the internet: an imitation of it, kept by the page. */
const imitatePushService = (page) =>
  page.evaluate(() => {
    let current = null;
    PushManager.prototype.getSubscription = async () => current;
    PushManager.prototype.subscribe = async ({ applicationServerKey }) => {
      if (applicationServerKey.join() !== '4,1,2,3') throw new Error('Wrong key');
      const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
      current = {
        endpoint,
        toJSON: () => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } }),
        unsubscribe: async () => {
          current = null;
        },
      };
      return current;
    };
  });
/** The browser of the tests has no notifications: only what it would answer. */
const setPermission = (page, permission) =>
  page.evaluate((value) => {
    Object.defineProperty(Notification, 'permission', { value, configurable: true });
    Notification.requestPermission = async () => value;
  }, permission);
const composeAndSend = async (page) => {
  await page.click('.top-bar [data-open-season]');
  await page.click('#open-weekly');
  await page.click('#compose-weekly');
  await page.waitForFunction(() => window.virage.ui.studio.isOpen);
  await page.click('#send-from-studio');
  await page.waitForFunction(() => !window.virage.ui.weeklyTifo.isSending);
};
const openSettings = async (page) => {
  await page.click('.top-bar [data-open-season]');
  await page.click('#open-settings');
};

test('after the first tifo, the reminders are proposed once, then shown and opened', async () => {
  const page = await openSeason();
  await page.click('#season-home [data-season-close]');
  await page.click('#enter-pitch');
  await setPermission(page, 'granted');
  await imitatePushService(page);
  await composeAndSend(page);
  await page.waitForSelector('#reminder-sheet', { state: 'visible' });
  assert.match(await page.textContent('#reminder-reason'), /^Active les notifications/);
  await page.click('#accept-reminders');
  await page.waitForFunction(() => document.getElementById('receive-reminders').checked);
  assert.ok(await page.isHidden('#reminder-sheet'));
  const site = new URL(address).origin;
  const endpoint = 'https://fcm.googleapis.com/fcm/send/abc';
  const keys = { p256dh: 'p', auth: 'a' };
  assert.deepEqual(reminderCalls, [
    { method: 'PUT', code: CODE, endpoint, keys, language: 'fr', site, isNew: true },
  ]);

  // A reminder is touched while the game is open.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const message = { data: { address: 'https://viragefc.com/#ouvrir=votes' } };
    navigator.serviceWorker.dispatchEvent(new MessageEvent('message', message));
  });
  await page.waitForSelector('#votes', { state: 'visible' });
  await page.click('#votes [data-season-close]');

  await composeAndSend(page);
  assert.ok(await page.isHidden('#reminder-sheet'), 'asked only once');
  await openSettings(page);
  assert.ok(await page.isVisible('#reminder-setting'));
  await page.click('#languages [lang="de"]');
  await page.waitForTimeout(200);
  assert.equal(reminderCalls.at(-1).language, 'de');
  await page.uncheck('#receive-reminders');
  await page.waitForFunction(() => !document.getElementById('receive-reminders').disabled);
  assert.deepEqual(reminderCalls.at(-1), { method: 'DELETE', code: undefined, endpoint });
  await page.check('#receive-reminders');
  await page.waitForFunction(() => !document.getElementById('receive-reminders').disabled);
  assert.equal(reminderCalls.at(-1).method, 'PUT');

  // They stop when the player signs out, and start again with the next card.
  reminderCalls = [];
  page.once('dialog', (dialog) => dialog.accept());
  await page.evaluate(() => document.getElementById('disconnect').click());
  await page.waitForFunction(() => document.getElementById('reminder-setting').hidden);
  await page.evaluate(async (code) => {
    const { reminders, supporter } = window.virage.ui.reminderSettings;
    await supporter.connect(code);
    await reminders.work;
  }, CODE);
  assert.ok(await page.isChecked('#receive-reminders'));
  assert.deepEqual(
    reminderCalls.map(({ method, isNew }) => [method, isNew]),
    [
      ['DELETE', undefined],
      ['PUT', false],
    ],
  );
  assert.deepEqual(page.problems, []);
});

test('a phone that blocks the reminders is explained, and "later" is respected', async () => {
  const page = await openSeason();
  await page.click('#season-home [data-season-close]');
  await page.click('#enter-pitch');
  await setPermission(page, 'denied');
  await openSettings(page);
  assert.ok(await page.isDisabled('#receive-reminders'));
  assert.match(await page.textContent('#reminder-hint'), /bloquées/);
  await page.click('#settings [data-season-close]');
  await setPermission(page, 'default');
  await composeAndSend(page);
  await page.click('#refuse-reminders');
  await openSettings(page);
  assert.ok(await page.isEnabled('#receive-reminders'));
  // The player closes the window of the browser without an answer.
  await page.click('#receive-reminders');
  await page.waitForFunction(() => !document.getElementById('receive-reminders').disabled);
  assert.ok(!(await page.isChecked('#receive-reminders')));
  assert.match(await page.textContent('#toast'), /accepte les notifications/);
  await setPermission(page, 'granted');
  await imitatePushService(page);
  isServerDown = true;
  await page.click('#receive-reminders');
  await page.waitForFunction(() => !document.getElementById('receive-reminders').disabled);
  assert.ok(!(await page.isChecked('#receive-reminders')), 'the server did not answer');
  assert.deepEqual(reminderCalls, []);
  assert.ok(page.problems.every((problem) => problem.includes('502')));
});

test('on an iPhone, the game is installed before the reminders', async () => {
  cards.set(CODE, { number: 12, createdOn: '2026-12-26', nickname: 'Ana', stadium: 'angers' });
  const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Safari/604.1';
  const page = await open({ userAgent, viewport: { width: 390, height: 700 } });
  await openConnection(page);
  await page.fill('#card-code', CODE);
  await page.click('#use-card button');
  await page.waitForSelector('#connected', { state: 'visible' });
  await page.evaluate(() => delete window.PushManager);
  await page.click('#season-home [data-season-close]');
  await page.click('#enter-pitch');
  await composeAndSend(page);
  assert.match(await page.textContent('#reminder-reason'), /^Sur iPhone/);
  await page.click('#accept-reminders');
  await page.waitForSelector('#install-steps', { state: 'visible' });
  await page.click('#install-steps [data-close-sheet]');
  await openSettings(page);
  assert.ok(await page.isDisabled('#receive-reminders'));
  await page.click('#install-for-reminders');
  await page.waitForSelector('#install-steps', { state: 'visible' });
  assert.deepEqual(page.problems, []);
});

test('a reminder that starts the game opens its view', async () => {
  const page = await openSeason();
  await page.goto(`${page.url()}#ouvrir=hebdo`);
  await page.waitForSelector('#weekly', { state: 'visible' });
  assert.ok(!page.url().includes('#'));
  await page.evaluate(() => {
    location.hash = 'ouvrir=classement';
  });
  await page.reload();
  await waitUntilLoaded(page);
  await page.waitForSelector('#ranking', { state: 'visible' });
  assert.deepEqual(page.problems, []);
});

test('the nickname is changed in the settings, unless it was replaced after a report', async () => {
  const page = await openSeason();
  await page.click('#open-settings');
  assert.equal(await page.inputValue('#new-nickname'), cards.get(CODE).nickname);
  const change = async (nickname) => {
    await page.fill('#new-nickname', nickname);
    await page.click('#nickname-setting button');
    await page.waitForFunction(() => !document.querySelector('#nickname-setting button').disabled);
    return page.textContent('#toast');
  };
  assert.match(await change('Gone du 38'), /Gone du 38/);
  assert.equal(cards.get(CODE).nickname, 'Gone du 38');
  assert.match(await page.textContent('#card-summary'), /^Gone du 38/);
  assert.match(await change('Interdit'), /remplacé après un signalement/);
  assert.match(await page.textContent('#card-summary'), /^Gone du 38/);
});
