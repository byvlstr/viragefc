/**
 * Compares every object of the stadiums with the last recorded version: shape, place,
 * material. Sheet colours are left out because fonts differ from one computer to the next.
 */
import assert from 'node:assert/strict';
import { after, afterEach, before, test } from 'node:test';
import { openBaseline } from '../support/baseline.mjs';
import { closePages, launchBrowser, openGame } from '../support/game-page.mjs';
import { hashNumbers } from '../support/hash.mjs';
import { TESTED_KEYS } from '../support/stadiums.mjs';

const baseline = await openBaseline('scenes');
let browser;

before(async () => {
  browser = await launchBrowser();
});
afterEach(() => closePages(browser));
after(async () => {
  await browser.close();
  if (baseline.isUpdating) await baseline.save();
});

/** Runs in the page: { "geometry, material": fingerprint of all the objects of that kind }. */
function describeScene(hashSource) {
  const hash = new Function(`return ${hashSource}`)();
  const randomAttributes = ['blade', 'phase'];
  const { root } = window.virage.game.world;
  root.updateMatrixWorld(true);
  const kinds = {};
  root.traverse((object) => {
    const { geometry, material } = object;
    if (!geometry) return;
    const isSheet = Boolean(geometry.attributes.sheetState);
    const parts = Object.keys(geometry.attributes)
      .filter((name) => !randomAttributes.includes(name) && name !== 'sheetState')
      .sort()
      .map((name) => hash(geometry.attributes[name].array));
    if (geometry.index) parts.push(hash(geometry.index.array));
    if (object.isInstancedMesh) {
      const matrices = object.instanceMatrix.array;
      const colors = isSheet ? null : object.instanceColor?.array;
      const instances = [];
      for (let i = 0; i < object.count; i++) {
        const numbers = [...matrices.slice(i * 16, i * 16 + 16)];
        if (colors) numbers.push(...colors.slice(i * 3, i * 3 + 3));
        instances.push(hash(numbers));
      }
      parts.push(...instances.sort());
    }
    parts.push(hash(object.matrixWorld.elements));
    const look = [
      material.type,
      material.color?.getHexString(),
      material.emissive?.getHexString(),
      `opacity ${material.opacity}`,
      `shadows ${Number(object.castShadow)}${Number(object.receiveShadow)}`,
    ];
    const kind = [geometry.type, ...look].filter(Boolean).join(', ');
    const letters = [...parts.join()].map((letter) => letter.charCodeAt(0));
    (kinds[kind] ??= []).push(hash(letters));
  });
  for (const [kind, hashes] of Object.entries(kinds)) {
    const letters = [...hashes.sort().join()].map((letter) => letter.charCodeAt(0));
    kinds[kind] = `${hashes.length} × ${hash(letters)}`;
  }
  return Object.fromEntries(Object.entries(kinds).sort());
}

for (const stadium of TESTED_KEYS) {
  test(`${stadium}: the scene has not changed`, async () => {
    const page = await openGame(browser, {
      stadium,
      parameters: { fresh: 1, time: 'soir', apart: 1 },
    });
    const scene = await page.evaluate(describeScene, hashNumbers.toString());
    assert.deepEqual(page.problems, []);
    if (baseline.isUpdating) baseline.set(stadium, scene);
    else assert.deepEqual(scene, baseline.get(stadium));
  });
}
