/** Plays with every stadium: views, seats, patterns, banner, goal, save and reload. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launchBrowser, openGame, settle } from '../support/game-page.mjs';
import { STADIUMS } from '../support/stadiums.mjs';

const IMAGE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAGCAIAAAB1kpiRAAAAF0lEQVR4nGOQsp+CBzFcU9DDgxgGUDcAKMc9/4R5tekAAAAASUVORK5CYII=';
let browser;

before(async () => {
  browser = await launchBrowser();
});
after(() => browser.close());

for (const stadium of Object.keys(STADIUMS)) {
  test(stadium, async (t) => {
    const page = await openGame(browser, { stadium, enter: true, parameters: { fresh: 1 } });
    t.after(() => page.close());

    await t.test('shows the three views', async () => {
      for (const view of ['drone', 'seat', 'pitch']) {
        await page.click(`[data-view=${view}]`);
        await settle(page);
        const state = await page.evaluate(() => {
          const { rig, viewport } = window.virage.game;
          return { view: rig.view, position: viewport.camera.position.toArray() };
        });
        assert.equal(state.view, view);
        assert.ok(state.position.every(Number.isFinite));
      }
    });

    await t.test('fills every side and tier with every pattern', async () => {
      const failures = await page.evaluate(() => {
        const { tifo, bowl } = window.virage.game.world;
        const patterns = [
          'solid',
          'stripes',
          'bands',
          'checkers',
          'diagonal',
          'sunburst',
          'chevrons',
          'text',
        ];
        const failed = [];
        const zones = ['s0', 's1', 's2', 's3', 'kops', 'all'];
        for (const zone of zones) {
          for (const tier of ['all', '0', '1', '2']) {
            if (tier !== 'all' && !tifo.hasTier(zone, Number(tier))) continue;
            const sides = tifo.sidesOf(zone);
            const seatCount = bowl.seats.filter(
              (seat) => sides.includes(seat.side) && (tier === 'all' || seat.tier === Number(tier)),
            ).length;
            for (const pattern of patterns) {
              tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
              tifo.apply({
                pattern,
                zone,
                tier,
                colors: ['#ff0000', '#00ff00', '#0000ff'],
                text: 'ALLEZ',
                count: 9,
              });
              if (tifo.countSheets() !== seatCount) failed.push([zone, tier, pattern].join(' '));
            }
          }
        }
        return failed;
      });
      assert.deepEqual(failures, []);
    });

    await t.test('hangs a banner above the seats of each side', async () => {
      const banners = await page.evaluate(async (image) => {
        const { tifo, bannerCloths, bowl } = window.virage.game.world;
        tifo.setBanner('all', 'all', image, 0.8);
        await new Promise((resolve) => setTimeout(resolve, 500));
        return [...bannerCloths.cloths].map(([side, { mesh }]) => {
          mesh.geometry.computeBoundingBox();
          const { min, max } = mesh.geometry.boundingBox;
          const lowestRow = Math.min(
            ...bowl.seats.filter((seat) => seat.side === side).map((seat) => seat.y),
          );
          // The smallest stand, in Brest, only rises by 2.5 m.
          return { isAboveSeats: min.y > lowestRow, isTall: max.y - min.y > 1 };
        });
      }, IMAGE);
      assert.equal(banners.length, 4);
      for (const banner of banners) {
        assert.deepEqual(banner, { isAboveSeats: true, isTall: true });
      }
    });

    await t.test('counts a goal', async () => {
      const goals = await page.evaluate(() => {
        const { game } = window.virage;
        const { ball } = game.world;
        ball.reset();
        ball.position.set(40, 0.11, 0);
        ball.velocity.set(25, 2, 0);
        for (let i = 0; i < 60; i++) ball.update(1 / 60);
        return { score: game.displays.score, isInGoal: ball.isInGoal };
      });
      assert.deepEqual(goals, { score: 1, isInGoal: true });
    });

    await t.test('saves a tifo and reads it back unchanged', async () => {
      const result = await page.evaluate(() => {
        const { tifo } = window.virage.game.world;
        const colors = ['#d6202e', '#1a3f94', '#ffffff'];
        tifo.apply({ pattern: 'checkers', zone: 'all', tier: 'all', colors, count: 12 });
        const saved = tifo.colors.slice();
        const file = JSON.parse(tifo.toJSON());
        tifo.apply({ pattern: 'clear', zone: 'all', tier: 'all' });
        const status = tifo.load(file);
        const planLines = tifo.toSeatPlan().split('\n').length - 1;
        return {
          status,
          isSame: saved.every((color, index) => color === tifo.colors[index]),
          bannerCount: tifo.banners.size,
          isPlanComplete: planLines === tifo.countSheets(),
        };
      });
      assert.deepEqual(result, {
        status: true,
        isSame: true,
        bannerCount: 4,
        isPlanComplete: true,
      });
    });

    assert.deepEqual(page.problems, []);
  });
}
