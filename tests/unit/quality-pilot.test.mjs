/** The automatic image quality, with a simulated device. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { importSource } from '../../scripts/import-source.mjs';

const { QualityPilot } = await importSource(
  `export { QualityPilot } from './app/quality-pilot.js';`,
);

/** Plays for some seconds. `speedOf({ quality, scale })`: pictures per second of the device. */
function play(speedOf, { quality = 'medium', highest = 'high', isAutomatic = true } = {}) {
  const state = { quality, scale: 1, changes: [] };
  const pilot = new QualityPilot({
    quality,
    highest,
    isAutomatic,
    setScale: (scale) => (state.scale = scale),
    setQuality: (next) => {
      Object.assign(state, { quality: next, scale: 1 });
      state.changes.push(next);
    },
  });
  for (let seconds = 0; seconds < 120;) {
    const duration = 1 / speedOf(state);
    pilot.update(duration);
    seconds += duration;
  }
  return state;
}

test('a strong device goes up to the best quality and stays there', () => {
  assert.deepEqual(play(() => 60).changes, ['high']);
});

test('the best quality is left when it is not smooth, and not tried again', () => {
  const speeds = { high: 40, medium: 60, low: 60 };
  assert.deepEqual(play(({ quality }) => speeds[quality]).changes, ['high', 'medium']);
});

test('nothing goes above the limit', () => {
  assert.deepEqual(play(() => 60, { highest: 'medium' }).changes, []);
});

test('a weak device gets the light quality, without a useless blur', () => {
  const { changes, scale } = play(({ quality }) => (quality === 'low' ? 22 : 12));
  assert.deepEqual(changes, ['low']);
  assert.equal(scale, 1);
});

test('the resolution goes down when it really helps', () => {
  const { quality, scale } = play(({ scale: share }) => 20 / share ** 2);
  assert.equal(quality, 'low');
  assert.ok(scale < 0.9 && scale >= 0.6, String(scale));
});

test('a phone that stops at 30 pictures per second keeps its quality and its resolution', () => {
  const { changes, scale } = play(() => 30);
  assert.deepEqual(changes, []);
  assert.equal(scale, 1);
});

test('the quality chosen by the player never changes', () => {
  assert.deepEqual(play(() => 10, { isAutomatic: false }).changes, []);
  assert.deepEqual(play(() => 60, { isAutomatic: false }).changes, []);
});

test('pauses are not taken for slowness', () => {
  const changes = [];
  const pilot = new QualityPilot({
    quality: 'medium',
    highest: 'medium',
    isAutomatic: true,
    setScale: () => changes.push('scale'),
    setQuality: () => changes.push('quality'),
  });
  for (let i = 0; i < 2000; i++) pilot.update(i % 100 ? 1 / 60 : 30);
  assert.deepEqual(changes, []);
});
