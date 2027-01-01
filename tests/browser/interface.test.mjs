/** Uses the menus and the studio like a visitor. */
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import {
  closePages,
  launchBrowser,
  openGame,
  seatOnScreen,
  settle,
  waitUntilLoaded,
} from '../support/game-page.mjs';
import { cityName, STADIUMS } from '../support/stadiums.mjs';

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAGCAIAAAB1kpiRAAAAF0lEQVR4nGOQsp+CBzFcU9DDgxgGUDcAKMc9/4R5tekAAAAASUVORK5CYII=',
  'base64',
);
let browser;

before(async () => {
  browser = await launchBrowser();
});
afterEach(() => closePages(browser));
after(() => browser.close());

const open = (options) =>
  openGame(browser, { stadium: 'lyon', enter: true, parameters: { fresh: 1 }, ...options });
const isPressed = (page, selector) =>
  page.$eval(selector, (element) => element.getAttribute('aria-pressed') === 'true');
const countSheets = (page) => page.evaluate(() => window.virage.game.world.tifo.countSheets());
const readColors = (page) => page.evaluate(() => [...window.virage.game.world.tifo.colors]);
const slide = (page, selector, value) =>
  page.$eval(
    selector,
    (element, next) => {
      element.value = next;
      element.dispatchEvent(new Event('input'));
      element.dispatchEvent(new Event('change'));
    },
    String(value),
  );

/** A visible seat of the home end, half-way up the lower tier. */
const findSeat = (page) =>
  page.evaluate(() => {
    const { bowl, stadium } = window.virage.game.world;
    const middle = stadium.homeSide * 2 + 0.5;
    const candidates = bowl.seats
      .map((seat, index) => ({ seat, index }))
      .filter(({ seat }) => seat.side === stadium.homeSide && seat.tier === 0 && seat.row === 9);
    candidates.sort((a, b) => Math.abs(a.seat.t - middle) - Math.abs(b.seat.t - middle));
    return candidates[8].index;
  });

test('the stadium picker searches, moves with the keyboard and changes stadium', async () => {
  const page = await open();
  await page.click('.top-bar [data-open-stadiums]');
  const cities = () => page.$$eval('.stadium-item b', (list) => list.map((b) => b.textContent));
  assert.equal((await cities()).length, Object.keys(STADIUMS).length);
  const germanCities = Object.values(STADIUMS)
    .filter(({ country }) => country === 'de')
    .map(cityName)
    .sort();
  await page.fill('#stadium-search', 'allemagne');
  assert.deepEqual(await cities(), germanCities);
  await page.fill('#stadium-search', 'zzz');
  assert.ok(await page.isVisible('#stadium-none'));
  await page.fill('#stadium-search', 'monaco');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.virage.game.world.key === 'monaco');
  await waitUntilLoaded(page);
  assert.ok(await page.isHidden('#stadium-picker'));
  assert.equal(await page.textContent('#studio-where'), 'Où, à Monaco');
  assert.deepEqual(page.problems, []);
});

test('touching a seat shows its card, then sits there', async () => {
  const page = await open();
  const index = await findSeat(page);
  const point = await seatOnScreen(page, index);
  await page.mouse.click(point.x, point.y);
  const { expected, details } = await page.evaluate((seatIndex) => {
    const { bowl, stadium } = window.virage.game.world;
    const seat = bowl.seats[seatIndex];
    return {
      expected: `${stadium.sides[seat.side]}, rang ${seat.rowNumber}`,
      details: document.getElementById('seat-details').textContent,
    };
  }, index);
  assert.ok(details.startsWith(expected), `${details} / ${expected}`);
  await page.click('#sit-here');
  await settle(page);
  assert.equal(await page.evaluate(() => window.virage.game.rig.view), 'seat');
  assert.ok(await page.isHidden('#seat-card'));
});

test('the studio applies a pattern, a text, and undoes them', async () => {
  const page = await open();
  await page.click('#toggle-studio');
  const start = await readColors(page);
  await page.click('[data-pattern=checkers]');
  const withPattern = await readColors(page);
  assert.notDeepEqual(withPattern, start);

  await page.fill('#tifo-text', 'GONES');
  await page.click('#apply-text');
  const large = await readColors(page);
  await slide(page, '#text-size', 40);
  const small = await readColors(page);
  assert.notDeepEqual(small, large);
  // Changing the size replaces the text instead of piling up.
  await page.click('#undo');
  assert.deepEqual(await readColors(page), withPattern);
  await page.click('#undo');
  assert.deepEqual(await readColors(page), start);

  await page.selectOption('#zone', 'all');
  await page.click('#clear-zone');
  assert.equal(await countSheets(page), 0);
  assert.equal(await page.textContent('#sheet-count'), 'Aucune feuille posée');
  assert.deepEqual(page.problems, []);
});

test('the two-colour bands use the two main colours, down to two bands', async () => {
  const page = await open();
  await page.click('#toggle-studio');
  await page.selectOption('#zone', 'all');
  await slide(page, '#pattern-count', 3);
  await page.click('[data-pattern=twoColorBands]');
  const expected = await page.evaluate(() =>
    ['color-1', 'color-2'].map((id) => parseInt(document.getElementById(id).value.slice(1), 16)),
  );
  const colors = new Set(await readColors(page));
  assert.deepEqual([...colors].sort(), expected.sort());
});

test('the two main colours can be inverted for what comes next', async () => {
  const page = await open();
  await page.click('#toggle-studio');
  const swatches = () =>
    page.evaluate(() =>
      ['color-1', 'color-2'].map((id) => parseInt(document.getElementById(id).value.slice(1), 16)),
    );
  const [first, second] = await swatches();
  await page.selectOption('#zone', 'all');
  await page.click('[data-pattern=solid]');
  assert.deepEqual([...new Set(await readColors(page))], [first]);
  await page.click('#studio label.tick');
  assert.ok(await page.isChecked('#invert-colors'));
  // Nothing moves until the next pattern, and the colours stay in their places.
  assert.deepEqual([...new Set(await readColors(page))], [first]);
  assert.deepEqual(await swatches(), [first, second]);
  await page.click('[data-pattern=solid]');
  assert.deepEqual([...new Set(await readColors(page))], [second]);
  assert.deepEqual(page.problems, []);
});

test('the brush paints seats and the eraser removes them', async () => {
  const page = await open();
  await page.evaluate(() => {
    const { tifo } = window.virage.game.world;
    tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
  });
  await page.click('#toggle-studio');
  await page.click('#brush');
  await settle(page, 800);
  const point = await seatOnScreen(page, await findSeat(page));
  const stroke = async () => {
    await page.mouse.move(point.x - 40, point.y);
    await page.mouse.down();
    await page.mouse.move(point.x + 40, point.y, { steps: 6 });
    await page.mouse.up();
  };
  await stroke();
  assert.ok((await countSheets(page)) > 5);
  await page.click('#eraser');
  await stroke();
  assert.equal(await countSheets(page), 0);
});

/** Metres between the drone and the seat it zooms on. */
const distanceToSeat = (page, index) =>
  page.evaluate((i) => {
    const { game } = window.virage;
    const { x, y, z } = game.world.bowl.seats[i];
    const { position } = game.viewport.camera;
    return Math.hypot(position.x - x, position.y - y, position.z - z);
  }, index);

test('the drone gets close to the stands with the wheel, and comes back', async () => {
  const page = await open();
  await page.click('[data-view=drone]');
  await settle(page, 600);
  const seat = await findSeat(page);
  const point = await seatOnScreen(page, seat);
  const farAway = await distanceToSeat(page, seat);
  await page.mouse.move(point.x, point.y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -120);
  await settle(page, 600);
  const close = await distanceToSeat(page, seat);
  assert.ok(farAway > 60 && close < 12, `${farAway} m, then ${close} m`);
  const closeUp = await seatOnScreen(page, seat);
  assert.ok(Math.hypot(closeUp.x - point.x, closeUp.y - point.y) < 160, 'still under the pointer');

  for (let i = 0; i < 60; i++) await page.mouse.wheel(0, 120);
  await settle(page, 600);
  assert.ok((await distanceToSeat(page, seat)) > 60);
  const target = await page.evaluate(() => window.virage.game.rig.orbit.target.toArray());
  assert.ok(Math.hypot(target[0], target[2]) < 25, 'looks at the pitch again');
  assert.deepEqual(page.problems, []);
});

test('two fingers move the drone while the brush is active, without painting', async () => {
  const page = await open();
  await page.evaluate(() => {
    const { tifo } = window.virage.game.world;
    tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
  });
  await page.click('[data-view=drone]');
  await settle(page, 600);
  await page.evaluate(() => window.virage.ui.studio.setBrushActive(true));
  const seat = await findSeat(page);
  const { x, y } = await seatOnScreen(page, seat);
  const farAway = await distanceToSeat(page, seat);
  const client = await page.context().newCDPSession(page);
  const touch = (type, gap) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: gap === null ? [] : [-gap, gap].map((shift, id) => ({ x: x + shift, y, id })),
    });
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: x - 15, y, id: 0 }],
  });
  await touch('touchStart', 15);
  for (let gap = 20; gap <= 90; gap += 10) await touch('touchMove', gap);
  await touch('touchEnd', null);
  await settle(page, 600);
  const closeUp = await distanceToSeat(page, seat);
  assert.ok(closeUp < farAway * 0.4, `${farAway} m, then ${closeUp} m`);
  assert.equal(await countSheets(page), 0);
  assert.deepEqual(page.problems, []);
});

test('an image becomes coloured sheets, with a size and a pixel size', async () => {
  const page = await open();
  await page.evaluate(() => {
    const { tifo } = window.virage.game.world;
    tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
  });
  await page.click('#toggle-studio');
  assert.ok(await page.isDisabled('#image-size'));
  const file = { name: 'image.png', mimeType: 'image/png', buffer: PIXEL };
  await page.setInputFiles('#sheet-image', file);
  await page.waitForFunction(() => window.virage.game.world.tifo.countSheets() > 0);
  const large = await countSheets(page);
  await slide(page, '#image-size', 50);
  const small = await countSheets(page);
  assert.ok(small < large * 0.4, `${small} / ${large}`);
  const countColors = async () => new Set(await readColors(page)).size;
  await slide(page, '#pixel-size', 0.5);
  const fine = await countColors();
  await slide(page, '#pixel-size', 4);
  assert.ok((await countColors()) <= fine);
  // Every change replaced the image: a single undo empties the stand.
  await page.click('#undo');
  assert.equal(await countSheets(page), 0);
  assert.equal(await page.evaluate(() => window.virage.game.world.tifo.banners.size), 0);

  const broken = { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('x') };
  await page.setInputFiles('#sheet-image', broken);
  await page.waitForFunction(() =>
    document.getElementById('toast').textContent.includes("n'a pas pu être lue"),
  );
  assert.equal(await countSheets(page), 0);
});

test('an image is centred on the rows of the stand, and moves up and down', async () => {
  // The ends of this stadium are lower in their middle than on one side.
  const page = await open({ stadium: 'manchester-red' });
  await page.evaluate(() => {
    const { tifo } = window.virage.game.world;
    tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
  });
  await page.click('#toggle-studio');
  await page.selectOption('#zone', 's3');
  await page.selectOption('#tier', 'all');
  assert.ok(await page.isDisabled('#image-shift'));
  const file = { name: 'image.png', mimeType: 'image/png', buffer: PIXEL };
  await page.setInputFiles('#sheet-image', file);
  await page.waitForFunction(() => window.virage.game.world.tifo.countSheets() > 0);
  await slide(page, '#image-size', 50);
  /** Middle of the image, in rows from the middle of the stand. */
  const readHeight = () =>
    page.evaluate(() => {
      const { tifo, bowl } = window.virage.game.world;
      const seats = bowl.seats
        .map((seat, index) => ({ ...seat, hasSheet: tifo.colors[index] !== -1 }))
        .filter((seat) => seat.side === 3 && Math.abs(seat.along) < 8);
      const middleOf = (list) => {
        const levels = list.map((seat) => seat.level);
        return (Math.min(...levels) + Math.max(...levels)) / 2;
      };
      return middleOf(seats.filter((seat) => seat.hasSheet)) - middleOf(seats);
    });
  const centred = await readHeight();
  assert.ok(Math.abs(centred) <= 1.5, `${centred}`);
  await slide(page, '#image-shift', 15);
  assert.ok((await readHeight()) > centred + 8);
  await slide(page, '#image-shift', -15);
  assert.ok((await readHeight()) < centred - 8);
  // Every move replaced the image, and a new image starts from the middle again.
  await page.click('#undo');
  assert.equal(await countSheets(page), 0);
  await page.setInputFiles('#sheet-image', file);
  await page.waitForFunction(() => window.virage.game.world.tifo.countSheets() > 0);
  assert.equal(await page.inputValue('#image-shift'), '0');
  assert.deepEqual(page.problems, []);
});

test('a text is centred on the rows of the stand, and never cut', async () => {
  const page = await open({ stadium: 'manchester-red' });
  await page.click('#toggle-studio');
  await page.selectOption('#zone', 's3');
  await page.selectOption('#tier', 'all');
  await page.fill('#tifo-text', 'III');
  await page.click('#apply-text');
  const { below, above } = await page.evaluate(() => {
    const { tifo, bowl } = window.virage.game.world;
    const ink = parseInt(document.getElementById('color-1').value.slice(1), 16);
    const seats = bowl.seats
      .map((seat, index) => ({ ...seat, color: tifo.colors[index] }))
      .filter((seat) => seat.side === 3 && Math.abs(seat.along) < 6);
    const levels = seats.map((seat) => seat.level);
    const letters = seats.filter((seat) => seat.color === ink).map((seat) => seat.level);
    return {
      below: Math.min(...letters) - Math.min(...levels),
      above: Math.max(...levels) - Math.max(...letters),
    };
  });
  assert.ok(above > 4, `${above} rows above the letters`);
  assert.ok(Math.abs(above - below) <= 8, `${below} / ${above}`);
  assert.deepEqual(page.problems, []);
});

test('an image becomes a banner that can be resized and removed', async () => {
  const page = await open();
  await page.click('#toggle-studio');
  const file = { name: 'banner.png', mimeType: 'image/png', buffer: PIXEL };
  await page.setInputFiles('#banner-image', file);
  await page.waitForFunction(() => window.virage.game.world.tifo.banners.size === 1);
  await slide(page, '#banner-size', 45);
  const size = await page.evaluate(() => {
    const [banner] = window.virage.game.world.tifo.banners.values();
    return banner.size;
  });
  assert.equal(size, 0.45);
  await page.click('#remove-banner');
  assert.equal(await page.evaluate(() => window.virage.game.world.tifo.banners.size), 0);
  assert.ok(await page.isDisabled('#banner-size'));
  assert.deepEqual(page.problems, []);
});

test('a saved tifo can be downloaded and opened again, even from another stadium', async () => {
  const page = await open();
  await page.click('#toggle-studio');
  const start = await readColors(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#export-tifo')]);
  assert.equal(download.suggestedFilename(), 'tifo-lyon.json');
  const path = await download.path();
  await page.evaluate(() => window.virage.game.reloadStadium('lens'));
  await page.setInputFiles('#import-tifo', path);
  await page.waitForFunction(() => window.virage.game.world.key === 'lyon');
  await waitUntilLoaded(page);
  await settle(page);
  assert.deepEqual(await readColors(page), start);

  const broken = { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') };
  await page.setInputFiles('#import-tifo', broken);
  await page.waitForFunction(() =>
    document.getElementById('toast').textContent.includes("n'est pas un tifo"),
  );
});

test('the photo and the seat plan are downloaded', async () => {
  const page = await open();
  await page.click('#toggle-studio');
  for (const [button, name] of [
    ['#export-photo', 'tifo-lyon.png'],
    ['#export-seat-plan', 'plan-feuilles-lyon.csv'],
  ]) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.click(button)]);
    assert.equal(download.suggestedFilename(), name);
  }
});

test('the tifo becomes a vertical video, and the view comes back', async () => {
  const page = await open();
  await page.click('[data-view=drone]');
  await settle(page, 400);
  await page.click('#toggle-studio');
  await page.waitForSelector('#export-video', { state: 'visible' });
  const readView = () =>
    page.evaluate(() => {
      const { camera, canvas } = window.virage.game.viewport;
      return [camera.position.toArray(), camera.fov, canvas.width, canvas.height].flat();
    });
  const view = await readView();
  await page.evaluate(() => window.virage.ui.studio.filmPanel.film({ duration: 0.2 }));
  const film = await page.evaluate(async () => {
    const { file, video } = window.virage.ui.studio.filmPanel;
    if (video.readyState < 1) await new Promise((resolve) => (video.onloadedmetadata = resolve));
    const { videoWidth, videoHeight, duration } = video;
    return { name: file.name, type: file.type, videoWidth, videoHeight, duration };
  });
  assert.equal(film.name, 'tifo-lyon.mp4');
  assert.equal(film.type, 'video/mp4');
  assert.deepEqual([film.videoWidth, film.videoHeight], [720, 1280]);
  assert.ok(Math.abs(film.duration - 0.2) < 0.02);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save-film')]);
  assert.equal(download.suggestedFilename(), 'tifo-lyon.mp4');
  await page.click('#close-film');
  assert.ok(await page.isHidden('#film'));
  (await readView()).forEach((value, i) => assert.ok(Math.abs(value - view[i]) < 0.01));

  // "Annuler" stops at once and leaves nothing behind.
  await page.click('#export-video');
  await page.click('#close-film');
  await page.waitForSelector('#film', { state: 'hidden' });
  assert.equal(await page.evaluate(() => window.virage.game.isFilming), false);
  assert.deepEqual(page.problems, []);
});

test('raising the tifo ends with every sheet up', async () => {
  const page = await open({ reducedMotion: 'no-preference' });
  await page.click('#raise');
  const readReveal = () => page.evaluate(() => window.virage.game.animation.reveal.value);
  assert.ok((await readReveal()) < 0.5);
  await page.waitForFunction(
    () => {
      const { game } = window.virage;
      return game.raise === null && game.animation.reveal.value === 1;
    },
    null,
    { timeout: 120_000 },
  );
});

test('the keyboard walks, shoots and changes view', async () => {
  const page = await open();
  await settle(page, 600);
  const position = () => page.evaluate(() => window.virage.game.rig.position.toArray());
  const start = await position();
  await page.keyboard.down('KeyD');
  await settle(page, 800);
  await page.keyboard.up('KeyD');
  assert.notDeepEqual(await position(), start);
  // A ball that is too far first comes to the player's feet; the next press shoots.
  const shoot = async () => {
    await page.keyboard.press('Space');
    return page.evaluate(() => window.virage.game.world.ball.velocity.length());
  };
  assert.ok((await shoot()) > 5 || (await shoot()) > 5);
  await page.keyboard.press('Digit2');
  assert.ok(await isPressed(page, '[data-view=drone]'));
});

test('touching the pitch shoots, without a button', async () => {
  const page = await open();
  await settle(page, 600);
  const { width, height } = page.viewportSize();
  const touch = async () => {
    await page.mouse.click(width / 2, height * 0.8);
    return page.evaluate(() => window.virage.game.world.ball.velocity.length());
  };
  assert.ok((await touch()) > 5 || (await touch()) > 5);
  assert.ok(await page.isHidden('#seat-card'));
  assert.equal(await page.locator('#kick').count(), 0);
});

test('time, crowd, flares, sound and quality follow their buttons', async () => {
  const page = await open();
  const readTime = () => page.evaluate(() => window.virage.game.lighting.time);
  const times = ['jour', 'soir', 'nuit'];
  const start = times.indexOf(await readTime());
  for (const step of [1, 2, 3]) {
    const time = times[(start + step) % 3];
    await page.click('#toggle-time');
    assert.equal(await readTime(), time);
    assert.ok(await page.isVisible(`#toggle-time [data-time=${time}]`));
    assert.equal(await page.getAttribute('#toggle-time', 'aria-label'), `Moment : ${time}`);
  }
  await page.click('#toggle-crowd');
  const isCrowdVisible = () =>
    page.evaluate(() => window.virage.game.world.crowd.personMeshes.some((m) => m.visible));
  assert.equal(await isCrowdVisible(), false);
  await page.click('#toggle-flares');
  assert.ok(await isPressed(page, '#toggle-flares'));

  await page.waitForFunction(() => window.virage.game.sound.isOn, null, { timeout: 20_000 });
  await page.click('#open-sound-menu');
  await page.click('[data-sound=match]');
  await page.click('#test-goal-sound');
  await page.click('[data-sound=""]');
  await settle(page);
  assert.equal(await page.evaluate(() => window.virage.game.sound.isOn), false);
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#sound-menu'));

  await page.click('#toggle-studio');
  await page.selectOption('#quality', 'medium');
  await page.waitForFunction(() => window.virage.game.world.quality === 'medium');
  await waitUntilLoaded(page);
  assert.equal(await isCrowdVisible(), false);
  assert.deepEqual(page.problems, []);
});

const readQuality = (page) =>
  page.evaluate(() => {
    const { game } = window.virage;
    return [game.quality, game.world.quality, game.viewport.quality, game.qualityChoice];
  });

test('the quality changes without loading the stadium again', async () => {
  const page = await open();
  await page.evaluate(() => (window.worldBefore = window.virage.game.world));
  for (const quality of ['high', 'medium', 'low']) {
    await page.evaluate((choice) => window.virage.game.chooseQuality(choice), quality);
    await settle(page);
    assert.deepEqual(await readQuality(page), [quality, quality, quality, quality]);
    const state = await page.evaluate(() => {
      const { game } = window.virage;
      const isSame = game.world === window.worldBefore;
      return { isSame, hasBlades: game.world.pitch.blades !== null };
    });
    assert.deepEqual(state, { isSame: true, hasBlades: quality !== 'low' });
  }
  assert.deepEqual(page.problems, []);
});

test('without any choice the quality starts in the middle, then remembers what was too heavy', async () => {
  const page = await open({ parameters: { q: '' } });
  assert.deepEqual(await readQuality(page), ['medium', 'medium', 'medium', 'auto']);
  await page.evaluate(() => window.virage.game.pilot.changeQuality('low'));
  await page.reload();
  await waitUntilLoaded(page);
  assert.equal((await readQuality(page))[0], 'low');
  assert.equal(await page.evaluate(() => window.virage.game.pilot.highest), 'low');
  // The player decides.
  await page.evaluate(() => window.virage.game.chooseQuality('medium'));
  await page.reload();
  await waitUntilLoaded(page);
  assert.deepEqual(await readQuality(page), ['medium', 'medium', 'medium', 'medium']);
  assert.deepEqual(page.problems, []);
});

test('when the browser stops the picture, a button starts the game again, lighter', async () => {
  const page = await open({ parameters: { q: '' } });
  await page.evaluate(() => window.virage.game.viewport.renderer.forceContextLoss());
  await page.waitForSelector('#restart', { state: 'visible' });
  assert.match(await page.textContent('#loading-message'), /arrêté la vue 3D/);

  // The browser may then refuse the 3D for a while.
  await page.addInitScript(() => {
    if (localStorage.getItem('refuses-3d')) HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.evaluate(() => localStorage.setItem('refuses-3d', 'yes'));
  await Promise.all([page.waitForEvent('load'), page.click('#restart')]);
  await page.waitForSelector('#restart', { state: 'visible' });
  assert.match(await page.textContent('#loading-message'), /fermez complètement/);

  await page.evaluate(() => localStorage.removeItem('refuses-3d'));
  await Promise.all([page.waitForEvent('load'), page.click('#restart')]);
  await waitUntilLoaded(page);
  assert.equal((await readQuality(page))[0], 'low');
  assert.ok(await page.isHidden('#restart'));
});

test('a quality that closes the page is not started again', async () => {
  const page = await open({ parameters: { q: '' } });
  await page.evaluate(() => window.virage.game.chooseQuality('low'));
  await settle(page, 5000);
  await page.evaluate(() => window.virage.game.chooseQuality('auto'));
  const started = () => page.evaluate(() => localStorage.getItem('tifo3d-demarrage'));
  assert.equal(await started(), 'medium');
  await settle(page, 5000);
  assert.equal(await started(), null);
});

test('the lightest picture has no shadows and no movement in the stands', async () => {
  const page = await open();
  const read = () =>
    page.evaluate(() => {
      const { lighting, materials, viewport } = window.virage.game;
      return [lighting.sun.castShadow, 'IS_STILL' in materials.person.defines, !viewport.composer];
    });
  assert.deepEqual(await read(), [false, true, true]);
  await page.evaluate(() => window.virage.game.chooseQuality('medium'));
  await settle(page);
  assert.deepEqual(await read(), [true, false, false]);
  assert.deepEqual(page.problems, []);
});

test('a start that never ended makes the next one lighter', async () => {
  const page = await open({ parameters: { q: '' } });
  await settle(page, 5000);
  assert.equal(await page.evaluate(() => localStorage.getItem('tifo3d-demarrage')), null);
  // As if the browser had closed the page while it was loading, without any warning.
  await page.addInitScript(() => localStorage.setItem('tifo3d-demarrage', 'medium'));
  await page.reload();
  await waitUntilLoaded(page);
  assert.equal((await readQuality(page))[0], 'low');
});

test('on a phone, the picture and the panels fit the screen', async () => {
  const page = await open({ viewport: { width: 390, height: 800 } });
  await page.click('#toggle-studio');
  await settle(page, 500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 0);
  await page.click('#raise-from-studio');
  assert.equal(await page.evaluate(() => window.virage.ui.studio.isOpen), false);
});

test('the season menu leads to the creation mode', async () => {
  const page = await open({ enter: false });
  await page.click('#intro [data-open-season]');
  const options = await page.$$eval('#season-menu .option:not(#open-install)', (list) =>
    list.map((option) => [option.querySelector('b').textContent, option.disabled]),
  );
  assert.ok(await page.isVisible('#open-connection'));
  assert.ok(await page.isHidden('#connected'));
  assert.deepEqual(options, [
    ['Mon tifo hebdo', false],
    ['Mes votes', false],
    ['Classement', false],
    ['Ma carte supporter', false],
    ['Mode création', false],
    ['Paramètres', false],
    ['Comment jouer ?', false],
  ]);
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#season-menu'));
  await page.click('#intro [data-open-season]');
  await page.click('#open-creation');
  assert.ok(await page.isHidden('#season-menu'));
  assert.ok(await page.isHidden('#intro'));
  assert.ok(await page.evaluate(() => window.virage.ui.studio.isOpen));
  assert.ok(await page.isHidden('.top-bar [data-open-season]'));
  await page.click('#close-studio');
  assert.ok(await page.isVisible('.top-bar [data-open-season]'));
  assert.deepEqual(page.problems, []);
});

test('the legal notice opens from the welcome screen and from the season menu', async () => {
  const page = await open({ enter: false });
  await page.click('#intro [data-open-legal]');
  assert.ok(await page.isVisible('#legal-title'));
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#legal-title'));
  await page.click('#enter-pitch');
  await page.click('.top-bar [data-open-season]');
  const links = await page
    .locator('#season-menu .social-link')
    .evaluateAll((list) => list.map(({ href }) => href));
  assert.deepEqual(links, [
    'https://www.instagram.com/viragefc/',
    'https://www.tiktok.com/@viragefc',
  ]);
  await page.click('#season-menu [data-open-legal]');
  const isStudioOpen = () => page.evaluate(() => window.virage.ui.studio.isOpen);
  assert.ok(await page.isVisible('#legal-notice a[href="https://funligues.com"]'));
  const legalText = await page.textContent('#legal-notice');
  assert.equal(legalText.split('contact[at]viragefc.com').length - 1, 2);
  assert.equal(await page.locator('a[href^="mailto:"]').count(), 0);
  await page.click('#close-legal-notice');
  assert.ok(await page.isVisible('#season-menu'));
  assert.equal(await isStudioOpen(), false);
  assert.deepEqual(page.problems, []);
});

test('the game follows the language of the device, then the choice made in the settings', async () => {
  const page = await open({ stadium: 'munich', enter: false, locale: 'de-DE' });
  const text = (selector) => page.textContent(selector);
  assert.equal(await page.getAttribute('html', 'lang'), 'de');
  assert.equal((await text('#enter-pitch')).trim(), 'Auf den Rasen');
  assert.equal(await text('#intro .stadium-button b'), 'München');

  await page.click('#intro [data-open-season]');
  await page.click('#open-settings');
  assert.deepEqual(
    await page.$$eval('#languages button', (list) => list.map((b) => b.textContent)),
    ['Français', 'Deutsch', 'English'],
  );
  assert.ok(await isPressed(page, '#languages [lang=de]'));
  await page.click('#languages [lang=fr]');
  assert.ok(await isPressed(page, '#languages [lang=fr]'));
  assert.equal(await text('#settings h2'), 'Paramètres');
  await page.click('#settings [data-season-back]');
  assert.ok(await page.isVisible('#season-home'));
  await page.keyboard.press('Escape');
  assert.equal(await text('#enter-pitch'), 'Entrer sur la pelouse');
  assert.equal(await text('#intro .stadium-button b'), 'Munich');
  assert.equal(await text('#studio-where'), 'Où, à Munich');
  assert.equal(await page.$eval('#zone option', (option) => option.textContent), 'Nord et Sud');

  await page.reload();
  await waitUntilLoaded(page);
  assert.equal(await page.getAttribute('html', 'lang'), 'fr');
  assert.deepEqual(page.problems, []);
});

test('the back button closes one panel at a time, then leaves', async () => {
  const page = await open({ enter: false });
  const depth = () => page.evaluate(() => history.state?.depth ?? 0);
  const goBack = async () => {
    await page.goBack();
    await settle(page, 200);
  };
  await page.click('#intro [data-open-season]');
  await page.click('#open-settings');
  await settle(page, 200);
  assert.equal(await depth(), 2);
  await goBack();
  assert.ok(await page.isVisible('#season-home'));
  await goBack();
  assert.ok(await page.isHidden('#season-menu'));

  await page.click('#intro [data-open-season]');
  await page.click('#open-settings');
  await page.click('#settings [data-season-close]');
  await settle(page, 300);
  assert.equal(await depth(), 0, 'closing with the buttons leaves nothing behind');

  await page.click('#intro [data-open-season]');
  await page.click('#season-menu [data-open-legal]');
  await settle(page, 200);
  await goBack();
  assert.ok(await page.isHidden('#legal-title'));
  assert.ok(await page.isVisible('#season-home'));
  await page.click('#open-creation');
  await settle(page, 300);
  assert.equal(await depth(), 1);
  await goBack();
  assert.equal(await page.evaluate(() => window.virage.ui.studio.isOpen), false);
  assert.deepEqual(page.problems, []);
});

test('the video starts from where the visitor is', async () => {
  const page = await open();
  await settle(page, 600);
  /** Films a few pictures, and returns where the camera was in the first one and half-way. */
  const film = () =>
    page.evaluate(async () => {
      const { game, ui } = window.virage;
      const { camera } = game.viewport;
      const places = [];
      const draw = game.drawFilmFrame;
      game.drawFilmFrame = (seconds) => {
        const { x, y, z } = camera.position;
        const forward = camera.getWorldDirection(camera.position.clone());
        places.push({ x, y, z, forward: [forward.x, forward.z] });
        draw.call(game, seconds);
      };
      await ui.studio.filmPanel.film({ duration: 0.2 });
      game.drawFilmFrame = draw;
      ui.studio.filmPanel.close();
      return [places[0], places[places.length / 2]];
    });
  const isNear = (a, b, distance = 0.5) => Math.abs(a - b) < distance;

  await page.evaluate(() => {
    const { rig } = window.virage.game;
    rig.position.set(20, 1.75, 10);
    rig.yaw = 1;
  });
  await settle(page);
  let [start, middle] = await film();
  assert.ok(isNear(start.x, 20) && isNear(start.z, 10));
  assert.ok(isNear(start.forward[0] / Math.hypot(...start.forward), -Math.sin(1), 0.05));
  assert.ok(isNear(middle.forward[0], -start.forward[0], 0.1), 'half a turn later');

  await page.click('[data-view=drone]');
  await settle(page, 600);
  const drone = await page.evaluate(() => window.virage.game.viewport.camera.position.toArray());
  [start, middle] = await film();
  [start.x, start.y, start.z].forEach((value, i) => assert.ok(isNear(value, drone[i], 1)));
  assert.ok(isNear(middle.x, -start.x, 2), 'on the other side of the stadium');

  // Next to a stand, the film still shows the whole stadium.
  await page.evaluate(() => {
    const { rig, viewport } = window.virage.game;
    viewport.camera.position.set(0, 20, -52);
    rig.orbit.target.set(0, 16, -60);
  });
  const usual = start;
  await settle(page);
  [start] = await film();
  assert.ok(isNear(start.x, usual.x, 2) && isNear(start.z, usual.z, 2));

  await page.click('[data-view=seat]');
  await settle(page, 600);
  const seat = await page.evaluate(() => window.virage.game.rig.position.toArray());
  [start, middle] = await film();
  assert.ok(isNear(start.x, seat[0]) && isNear(middle.z, seat[2]));
  const toCentre = [-seat[0], -seat[2]].map((value) => value / Math.hypot(seat[0], seat[2]));
  const length = Math.hypot(...middle.forward);
  const cosine = (middle.forward[0] * toCentre[0] + middle.forward[1] * toCentre[1]) / length;
  assert.ok(cosine > 0.98, 'faces the pitch half-way');
  assert.deepEqual(page.problems, []);
});

test('a visitor who speaks another language plays in English, on a small phone too', async () => {
  const viewport = { width: 320, height: 568 };
  const page = await open({ stadium: 'munich', enter: false, locale: 'es-ES', viewport });
  assert.equal(await page.getAttribute('html', 'lang'), 'en');
  assert.equal((await page.textContent('#enter-pitch')).trim(), 'Step onto the pitch');
  await page.click('#intro [data-open-season]');
  await page.click('#open-settings');
  const isTooWide = await page.$$eval('#settings, #languages, #languages button', (list) =>
    list.some((element) => element.scrollWidth > element.clientWidth),
  );
  assert.ok(!isTooWide);
  assert.deepEqual(page.problems, []);
});

test('opening the studio does not move the picture, nor the exported photo', async () => {
  for (const viewport of [
    { width: 1100, height: 700 },
    { width: 390, height: 760 },
  ]) {
    const page = await open({ viewport });
    await page.evaluate(() => {
      const { rig } = window.virage.game;
      rig.drag(120, 20);
      // Without the movement that goes on after a drag.
      Object.assign(rig, { yawSpeed: 0, pitchSpeed: 0 });
    });
    await page.waitForTimeout(1000);
    const readCamera = () =>
      page.evaluate(() => {
        const { camera } = window.virage.game.viewport;
        const { elements } = camera.projectionMatrix;
        return [...camera.position, ...camera.quaternion, ...elements].map((n) => n.toFixed(3));
      });
    const start = await readCamera();
    await page.click('#toggle-studio');
    await page.waitForTimeout(1000);
    assert.deepEqual(await readCamera(), start);
    await page.click('#close-studio');
    await page.waitForTimeout(500);
    assert.deepEqual(await readCamera(), start);
    assert.deepEqual(page.problems, []);
  }
});

test('the game is presented once, before any click, then from the season menu', async () => {
  const viewport = { width: 320, height: 568 };
  const page = await open({ viewport, enter: false, isFirstVisit: true });
  const isShown = () => page.isVisible('#game-intro');
  assert.ok(await isShown());
  assert.match(await page.textContent('#game-intro ul li:first-child'), /Ma saison/);
  const button = await page.locator('#game-intro .primary-button').boundingBox();
  assert.ok(button.y + button.height <= viewport.height, 'its button is always in sight');
  await page.click('#game-intro .primary-button');
  assert.ok(!(await isShown()));
  await page.reload();
  await waitUntilLoaded(page);
  assert.ok(!(await isShown()));
  await page.click('#intro [data-open-season]');
  await page.click('#open-game-intro');
  assert.ok(await isShown());
  await page.keyboard.press('Escape');
  assert.ok(!(await isShown()));
  assert.ok(await page.isVisible('#season-home'), 'the menu stays open');
  assert.deepEqual(page.problems, []);
});
