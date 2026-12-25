/** The list of sponsors is complete, and readable on the LED boards. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const SPONSORS = JSON.parse(await readFile(new URL('../../src/sponsors.json', import.meta.url)));
const LOWEST_CONTRAST = 4.5;

/** Relative luminance, see https://www.w3.org/TR/WCAG22/#dfn-relative-luminance */
function luminance(color) {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(color.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

test('every sponsor has a name, a colour and a readable text', () => {
  assert.ok(SPONSORS.length > 0);
  for (const { name, color, textColor } of SPONSORS) {
    assert.ok(name);
    for (const value of [color, textColor]) assert.match(value, /^#[0-9a-f]{6}$/);
    const [light, dark] = [luminance(color), luminance(textColor)].sort((a, b) => b - a);
    const contrast = (light + 0.05) / (dark + 0.05);
    assert.ok(contrast >= LOWEST_CONTRAST, `${name}: ${contrast.toFixed(1)}`);
  }
});
