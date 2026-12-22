import { roundedRectangle } from './curves.js';
import { isInside } from './polygons.js';

const HALF_PI = Math.PI / 2;
const NO_BLOCK = -1;
const AISLE_HALF_WIDTH = 0.62;
const VOMITORY_HALF_WIDTH = 1.5;
/** Rows are sampled every 10 cm to find which block they cross. */
const ROW_SAMPLE = 0.1;

/**
 * Places the seats of a stadium whose blocks were traced as an SVG plan (Lyon, Nice). Each tier maps
 * its rows onto the plan with `tier.plan`, and a seat exists where a block polygon is crossed.
 */
export function buildTracedBowl(stadium) {
  const curve = roundedRectangle(stadium);
  const blocks = stadium.tracedBlocks.map((block, index) => ({
    index,
    name: block.name,
    polygon: block.outline,
    bounds: boundsOf(block.outline),
    tier: NO_BLOCK,
    seatCount: 0,
  }));
  const bowl = { stadium, curve, blocks, seats: [], isSectioned: false };
  bowl.tiers = stadium.tiers.map((config, index) => buildTier(bowl, config, index));
  return bowl;
}

function boundsOf(polygon) {
  const xs = polygon.map((point) => point[0]);
  const ys = polygon.map((point) => point[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function findBlock(candidates, x, y) {
  for (const block of candidates) {
    const [left, top, right, bottom] = block.bounds;
    const inBounds = x >= left && x <= right && y >= top && y <= bottom;
    if (inBounds && isInside(block.polygon, x, y)) return block.index;
  }
  return NO_BLOCK;
}

/** Position of row `row` (decimal) at `t` on the SVG plan. */
function toPlan(tier, t, row) {
  const { left, right, top, bottom, frontX, backX, frontZ, backZ } = tier.plan;
  const segment = Math.floor(t);
  const fraction = t - segment;
  const depthX = (index) =>
    frontX[index] + (backX[index] - frontX[index]) * (row / tier.rowsAtEnds);
  const depthZ = (index) =>
    frontZ[index] + (backZ[index] - frontZ[index]) * (row / tier.rowsAtSides);
  switch (segment) {
    case 0:
      return [left + (right - left) * fraction, top - depthZ(0)];
    case 2:
      return [right + depthX(1), top + (bottom - top) * fraction];
    case 4:
      return [right - (right - left) * fraction, bottom + depthZ(1)];
    case 6:
      return [left - depthX(0), bottom - (bottom - top) * fraction];
    default: {
      const start = { 1: -HALF_PI, 3: 0, 5: HALF_PI, 7: 2 * HALF_PI }[segment];
      const angle = start + fraction * HALF_PI;
      const isRight = segment === 1 || segment === 3;
      const isTop = segment === 1 || segment === 7;
      return [
        (isRight ? right : left) + (isRight ? depthX(1) : depthX(0)) * Math.cos(angle),
        (isTop ? top : bottom) + (isTop ? depthZ(0) : depthZ(1)) * Math.sin(angle),
      ];
    }
  }
}

function buildTier(bowl, config, tierIndex) {
  const { stadium, curve, blocks } = bowl;
  const rowCount = Math.max(config.rowsAtEnds, config.rowsAtSides);
  const midOffset = config.offset + (rowCount * config.rowDepth) / 2;
  const length = curve.perimeter(midOffset);
  const stepCount = Math.round(length / 0.8);
  const stepPositions = [];
  for (let i = 0; i < stepCount; i++) {
    stepPositions.push(curve.fromArcLength(((i + 0.5) * length) / stepCount, midOffset));
  }

  // Which block lies under each step and row?
  const hits = stepPositions.map((t) => {
    const rows = new Int16Array(rowCount);
    for (let row = 0; row < rowCount; row++) {
      rows[row] = findBlock(blocks, ...toPlan(config, t, row + 0.5));
    }
    return rows;
  });
  claimBlocks(blocks, hits, tierIndex);
  const candidates = blocks.filter((block) => block.tier === tierIndex);
  const { firstRow, lastRow } = usedRows(blocks, hits, tierIndex, rowCount);

  const { aisles, gaps } = findAisles({
    curve,
    candidates,
    hits,
    length,
    midOffset,
    maxBlockWidth: stadium.maxBlockWidth,
  });
  const vomitories = config.vomitoryRow
    ? [...aisles, ...gaps].filter((t) => {
        const step = Math.floor((curve.arcLength(t, midOffset) / length) * stepCount) % stepCount;
        return lastRow[step] >= config.vomitoryRow + 4 && firstRow[step] <= config.vomitoryRow;
      })
    : [];

  const tier = {
    ...config,
    index: tierIndex,
    rowCount,
    heightAt: (row) => config.baseHeight + config.rise(row),
    firstRow,
    lastRow,
    stepCount,
    length,
    midOffset,
    aisles,
    gaps,
    vomitories,
  };
  tier.topHeight = tier.heightAt(rowCount);
  placeSeats(bowl, tier, candidates);
  return tier;
}

/** A block belongs to the tier that covers it most. */
function claimBlocks(blocks, hits, tierIndex) {
  const counts = new Map();
  for (const rows of hits) {
    for (const index of rows) {
      if (index !== NO_BLOCK) counts.set(index, (counts.get(index) ?? 0) + 1);
    }
  }
  for (const [index, count] of counts) {
    const block = blocks[index];
    if (!block.coverage || count > block.coverage) {
      block.coverage = count;
      block.tier = tierIndex;
    }
  }
}

/** First and last occupied row at each step; short gaps borrow their neighbours' values. */
function usedRows(blocks, hits, tierIndex, rowCount) {
  const stepCount = hits.length;
  const firstRow = new Float32Array(stepCount).fill(99);
  const lastRow = new Float32Array(stepCount).fill(-1);
  hits.forEach((rows, step) => {
    for (let row = 0; row < rowCount; row++) {
      if (rows[row] === NO_BLOCK || blocks[rows[row]].tier !== tierIndex) continue;
      firstRow[step] = Math.min(firstRow[step], row);
      lastRow[step] = Math.max(lastRow[step], row);
    }
  });
  for (let pass = 0; pass < 3; pass++) {
    const previousFirst = firstRow.slice();
    const previousLast = lastRow.slice();
    for (let step = 0; step < stepCount; step++) {
      if (previousLast[step] >= 0) continue;
      const before = (step + stepCount - 1) % stepCount;
      const after = (step + 1) % stepCount;
      firstRow[step] = Math.min(previousFirst[before], previousFirst[after]);
      lastRow[step] = Math.max(previousLast[before], previousLast[after]);
    }
  }
  return { firstRow, lastRow };
}

/** Aisles split wide blocks; gaps are the limits between two blocks. */
function findAisles({ curve, candidates, hits, length, midOffset, maxBlockWidth }) {
  const stepCount = hits.length;
  const aisles = [];
  const limits = [];
  for (const block of candidates) {
    const steps = [];
    hits.forEach((rows, step) => {
      if (rows.includes(block.index)) steps.push(step);
    });
    if (!steps.length) continue;

    // The block starts right after the widest hole between its steps.
    let widest = 0;
    let first = 0;
    for (let k = 0; k < steps.length; k++) {
      const wraps = k === steps.length - 1;
      const next = steps[(k + 1) % steps.length] + (wraps ? stepCount : 0);
      if (next - steps[k] > widest) {
        widest = next - steps[k];
        first = (k + 1) % steps.length;
      }
    }
    const firstStep = steps[first];
    const lastStep = steps[(first + steps.length - 1) % steps.length];
    const spanned = ((lastStep - firstStep + stepCount) % stepCount) + 1;
    const width = (spanned * length) / stepCount;
    const start = (firstStep * length) / stepCount;
    const parts = Math.max(1, Math.round(width / maxBlockWidth));
    for (let i = 1; i < parts; i++) {
      aisles.push(curve.fromArcLength(start + (width * i) / parts, midOffset));
    }
    if (width > 9) limits.push(start - 0.5);
  }

  const gaps = [];
  for (const limit of limits.sort((a, b) => a - b)) {
    const t = curve.fromArcLength(limit, midOffset);
    const isDuplicate = gaps.some(
      (other) => Math.abs(curve.arcLength(other, midOffset) - curve.arcLength(t, midOffset)) < 4,
    );
    if (!isDuplicate) gaps.push(t);
  }
  return { aisles, gaps };
}

function placeSeats({ curve, stadium, blocks, seats }, tier, candidates) {
  const { seatPitch } = stadium;
  for (let row = 0; row < tier.rowCount; row++) {
    const offset = tier.offset + (row + 0.55) * tier.rowDepth;
    const perimeter = curve.perimeter(offset);
    const sampleCount = Math.ceil(perimeter / ROW_SAMPLE);
    const sampleLength = perimeter / sampleCount;
    const height = tier.heightAt(row);

    const obstacles = tier.aisles.map((t) => [curve.arcLength(t, offset), AISLE_HALF_WIDTH]);
    if (tier.vomitoryRow && row >= tier.vomitoryRow && row < tier.vomitoryRow + 4) {
      for (const t of tier.vomitories) {
        obstacles.push([curve.arcLength(t, offset), VOMITORY_HALF_WIDTH]);
      }
    }

    const owner = new Int16Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      const t = curve.fromArcLength((i + 0.5) * sampleLength, offset);
      owner[i] = findBlock(candidates, ...toPlan(tier, t, row + 0.5));
    }
    for (const [centre, halfWidth] of obstacles) {
      const middle = Math.round(centre / sampleLength);
      const reach = Math.ceil(halfWidth / sampleLength);
      for (let j = -reach; j <= reach; j++) {
        owner[(((middle + j) % sampleCount) + sampleCount) % sampleCount] = NO_BLOCK;
      }
    }

    // Start on a change of owner so that no run is cut in two.
    let origin = 0;
    while (
      origin < sampleCount &&
      owner[origin] === owner[(origin + sampleCount - 1) % sampleCount]
    ) {
      origin++;
    }
    if (origin === sampleCount) origin = 0;

    const numbers = {};
    for (let i = 0; i < sampleCount;) {
      const blockIndex = owner[(origin + i) % sampleCount];
      let end = i;
      while (end < sampleCount && owner[(origin + end) % sampleCount] === blockIndex) end++;
      const runLength = (end - i) * sampleLength;
      const count = Math.floor((runLength + 0.08) / seatPitch);
      if (blockIndex !== NO_BLOCK && count > 1) {
        const start = (origin + i) * sampleLength + (runLength - count * seatPitch) / 2;
        for (let k = 0; k < count; k++) {
          const t = curve.fromArcLength(start + (k + 0.5) * seatPitch, offset);
          const [x, z, nx, nz] = curve.pointAt(t, offset);
          numbers[blockIndex] = (numbers[blockIndex] ?? 0) + 1;
          blocks[blockIndex].seatCount++;
          seats.push({
            x,
            y: height,
            z,
            nx,
            nz,
            t,
            block: blockIndex,
            tier: tier.index,
            row,
            rowNumber: row + 1,
            number: numbers[blockIndex],
          });
        }
      }
      i = end;
    }
  }
}
