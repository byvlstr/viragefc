import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { openBaseline } from '../support/baseline.mjs';
import { hashNumbers } from '../support/hash.mjs';
import { importSource } from '../../scripts/import-source.mjs';

const { STADIUMS, COUNTRIES, buildSectionBowl, buildTracedBowl } = await importSource(`
  export { STADIUMS, COUNTRIES } from './stadiums/index.js';
  export { buildSectionBowl } from './bowl/section-bowl.js';
  export { buildTracedBowl } from './bowl/traced-bowl.js';
`);
const baseline = await openBaseline('seats');
/** Largest accepted difference with the published capacity. */
const CAPACITY_TOLERANCE = 0.015;
const COLOR = /^#[0-9a-f]{6}$/;

/** Seats that share the same place, found with a 10 cm grid. */
function countOverlaps(seats) {
  const places = new Set(
    seats.map(({ x, y, z }) => [x, y, z].map((value) => Math.round(value * 10)).join()),
  );
  return seats.length - places.size;
}

for (const [key, stadium] of Object.entries(STADIUMS)) {
  const bowl = stadium.usesSections ? buildSectionBowl(stadium) : buildTracedBowl(stadium);
  const { seats, blocks } = bowl;

  test(`${key}: the description is complete`, () => {
    assert.equal(stadium.key, key);
    assert.ok(COUNTRIES[stadium.country]);
    assert.equal(stadium.sides.length, 4);
    assert.equal(stadium.palette.length, 3);
    for (const color of [...stadium.palette, stadium.accent, stadium.accentAlt]) {
      assert.match(color, COLOR);
    }
    assert.equal(stadium.boards.length, 3);
    assert.ok(stadium.openingTifo.length > 0);
    assert.equal(typeof stadium.buildRoof, 'function');
  });

  test(`${key}: the number of seats is close to the published capacity`, () => {
    const difference = seats.length / stadium.officialCapacity - 1;
    assert.ok(
      Math.abs(difference) < CAPACITY_TOLERANCE,
      `${seats.length} seats for ${stadium.officialCapacity}`,
    );
  });

  test(`${key}: every seat has its own place, block, row and number`, () => {
    assert.equal(countOverlaps(seats), 0);
    for (const seat of seats) {
      assert.ok(blocks[seat.block]);
      assert.ok(seat.rowNumber >= 1 && seat.number >= 1);
    }
    const seatCount = blocks.reduce((sum, block) => sum + block.seatCount, 0);
    assert.equal(seatCount, seats.length);
  });

  test(`${key}: no seat has moved since the last recorded version`, () => {
    const numbers = seats.flatMap((seat) => [
      seat.x,
      seat.y,
      seat.z,
      seat.block,
      seat.row,
      seat.rowNumber,
      seat.number,
    ]);
    const current = { seats: seats.length, blocks: blocks.length, hash: hashNumbers(numbers) };
    if (baseline.isUpdating) baseline.set(key, current);
    else assert.deepEqual(current, baseline.get(key));
  });
}

after(() => baseline.isUpdating && baseline.save());
