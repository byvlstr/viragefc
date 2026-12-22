/**
 * Finds the settings that bring a stadium drawn from its plan to its real capacity.
 *
 *   node tools/fit-capacity.mjs <stadium key> [capacity]
 *
 * Copy the result into src/stadiums/<city>/index.js. Three settings are tried in this order:
 *  1. rowDepth, between 74 and 92 cm
 *  2. planDepthScale, when that is not enough: the plan was drawn stretched
 *  3. aisleHalfWidth, to finish
 */
import { importSource } from '../scripts/import-source.mjs';

const ROW_DEPTH = { min: 0.74, max: 0.92, start: 0.8 };
const AISLE = { min: 0.46, max: 0.68, typical: 0.56 };

const { STADIUMS, buildSectionBowl } = await importSource(`
  export { STADIUMS } from './stadiums/index.js';
  export { buildSectionBowl } from './bowl/section-bowl.js';
`);

function fitCapacity(stadium, capacity) {
  const countSeats = (fit) => {
    stadium.applyFit(fit);
    return buildSectionBowl(stadium).seats.length;
  };
  const fit = { rowDepth: ROW_DEPTH.start, depthScale: 1, aisleHalfWidth: AISLE.typical };
  const firstCount = countSeats(fit);

  let count = firstCount;
  for (let i = 0; i < 14 && Math.abs(count / capacity - 1) >= 0.004; i++) {
    const wanted = fit.rowDepth * (1 + (count / capacity - 1) * 0.9);
    fit.rowDepth = Math.min(ROW_DEPTH.max, Math.max(ROW_DEPTH.min, wanted));
    fit.depthScale *= fit.rowDepth / wanted;
    count = countSeats(fit);
  }

  let best = null;
  for (let centimetres = AISLE.min * 100; centimetres <= AISLE.max * 100; centimetres++) {
    const aisleHalfWidth = Math.round(centimetres) / 100;
    const candidate = { ...fit, aisleHalfWidth };
    const candidateCount = countSeats(candidate);
    const strangeness = Math.abs(aisleHalfWidth - AISLE.typical) * capacity * 0.012;
    const error = Math.abs(candidateCount - capacity) + strangeness;
    if (!best || error < best.error) best = { fit: candidate, count: candidateCount, error };
  }
  return { ...best, firstCount };
}

const [key, capacityText] = process.argv.slice(2);
const stadium = STADIUMS[key];
if (!stadium?.applyFit) {
  const keys = Object.keys(STADIUMS).filter((name) => STADIUMS[name].applyFit);
  console.error(`Give the key of a stadium drawn from its plan: ${keys.join(', ')}`);
  process.exit(1);
}
const capacity = Number(capacityText) || stadium.officialCapacity;
const { fit, count, firstCount } = fitCapacity(stadium, capacity);
const round = (value) => Number(value.toFixed(3));
const difference = ((count / capacity - 1) * 100).toFixed(2);
console.log(
  `${key}: ${firstCount} seats before, ${count} after, for ${capacity} (${difference} %)`,
);
console.log(`  planDepthScale: ${round(fit.depthScale)},`);
console.log(`  rowDepth: ${round(fit.rowDepth)},`);
console.log(`  aisleHalfWidth: ${round(fit.aisleHalfWidth)},`);
