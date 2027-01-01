import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const gameFile = fileURLToPath(new URL('../../dist/virage-fc.html', import.meta.url));

/** Playwright from the project, or the one installed on the machine. */
async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    return createRequire('/')('playwright');
  }
}

const { chromium } = await loadPlaywright();

export const launchBrowser = () =>
  chromium.launch({
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

/**
 * Opens the built game on a stadium and waits until it is ready. `page.problems` lists the errors
 * seen since then. `isFirstVisit` lets the presentation of the game appear. `address` opens another page than the one that works on its own.
 */
export async function openGame(browser, { stadium, enter = false, ...options } = {}) {
  const page = await browser.newPage({
    viewport: options.viewport ?? { width: 900, height: 600 },
    reducedMotion: options.reducedMotion ?? 'reduce',
    locale: options.locale ?? 'fr-FR',
    userAgent: options.userAgent,
  });
  if (!options.isFirstVisit) {
    // Without writing in the storage, which would come before what the last page saved.
    await page.addInitScript(() => {
      const { getItem } = Storage.prototype;
      Storage.prototype.getItem = function read(key) {
        return key === 'tifo3d-intro-vue' ? '1' : getItem.call(this, key);
      };
    });
  }
  page.problems = [];
  page.on('pageerror', (error) => page.problems.push(error.stack));
  page.on('console', (message) => {
    const isProblem = message.type() === 'error' && !message.text().includes('ERR_');
    if (isProblem) page.problems.push(message.text());
  });
  const parameters = { fix: 1, ff: 1, dpr: 0.1, q: 'low', ...options.parameters };
  if (stadium) parameters.s = stadium;
  const address = options.address ?? pathToFileURL(gameFile);
  await page.goto(`${address}?${new URLSearchParams(parameters)}`);
  await waitUntilLoaded(page);
  if (enter) {
    await page.click('#enter-pitch');
    await settle(page);
  }
  return page;
}

export const waitUntilLoaded = (page) =>
  page.waitForFunction(() => window.virage && !window.virage.game.isLoading, null, {
    timeout: 120_000,
  });

/** Several games at once are very slow without a graphics card: call it after each test. */
export const closePages = (browser) =>
  Promise.all(browser.contexts().map((context) => context.close()));

/** Lets a few frames pass. */
export const settle = (page, milliseconds = 400) => page.waitForTimeout(milliseconds);

/** Screen position of a seat, in front of its backrest. */
export const seatOnScreen = (page, index) =>
  page.evaluate((seatIndex) => {
    const { world, viewport } = window.virage.game;
    const seat = world.bowl.seats[seatIndex];
    const point = viewport.camera.position.clone();
    point.set(seat.x - seat.nx * 0.2, seat.y + 0.02, seat.z - seat.nz * 0.2);
    point.project(viewport.camera);
    return { x: ((point.x + 1) / 2) * innerWidth, y: ((1 - point.y) / 2) * innerHeight };
  }, index);
