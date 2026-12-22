import { splitStands } from '../../bowl/curves.js';
import { pairs } from '../../bowl/polygons.js';
import { parabolicRise } from '../../bowl/rise.js';
import plan from './plan.json';

const TOP = 0;
const RIGHT = 1;
const BOTTOM = 2;
const LEFT = 3;

export const halfLength = 100;
export const halfWidth = 80;
export const curve = splitStands({ halfLength, halfWidth });

/** World position to [distance along the stand, offset]. */
function toStand(side, [x, z]) {
  switch (side) {
    case TOP:
      return [x + halfLength, -z - halfWidth];
    case RIGHT:
      return [z + halfWidth, x - halfLength];
    case BOTTOM:
      return [halfLength - x, z - halfWidth];
    default:
      return [halfWidth - z, -x - halfLength];
  }
}

export const outlines = plan.map(([, , flat]) => pairs(flat));

const blocksBySide = [TOP, RIGHT, BOTTOM, LEFT].map((side) =>
  plan
    .filter(([, blockSide]) => blockSide === side)
    .map(([name, , flat]) => ({
      name,
      polygon: pairs(flat).map((point) => toStand(side, point)),
    })),
);

/**
 * Rows are straight while the outer edge of the stadium is almost round, so every tier is cut out of
 * the traced blocks. `front`, `end` and `back` are distances from the centre spot.
 */
function tierOf(side, tier, settings) {
  const { front, end, back, rowDepth, baseHeight, slope, curvature, ...rest } = settings;
  const origin = side % 2 ? halfLength : halfWidth;
  const rowCount = Math.round((end - front) / rowDepth);
  return {
    isPolygonal: true,
    side,
    tier,
    start: side * 2,
    end: side * 2 + 0.99999,
    length: side % 2 ? 2 * halfWidth : 2 * halfLength,
    offset: front - origin,
    backOffset: back - origin,
    rowCount,
    rowDepth: (end - front) / rowCount,
    baseHeight,
    rise: parabolicRise(slope, curvature),
    maxBlockWidth: 15,
    blocks: blocksBySide[side],
    ...rest,
  };
}

const endStand = (side) => [
  tierOf(side, 0, {
    front: 70.8,
    end: 91.6,
    back: 92.8,
    rowDepth: 0.85,
    baseHeight: 1.4,
    slope: 0.33,
    curvature: 0.003,
  }),
  tierOf(side, 1, {
    hasLedBand: true,
    vomitoryRow: 2,
    front: 92.8,
    end: 106.8,
    back: 107.9,
    rowDepth: 0.83,
    baseHeight: 12.6,
    slope: 0.46,
    curvature: 0.002,
  }),
  tierOf(side, 2, {
    vomitoryRow: 3,
    front: 107.9,
    end: 133,
    back: 133.8,
    rowDepth: 0.86,
    baseHeight: 22.6,
    slope: 0.56,
    curvature: 0.002,
  }),
];

export const sections = [
  // Ganay
  tierOf(TOP, 0, {
    front: 43.9,
    end: 74.6,
    back: 75.9,
    rowDepth: 0.808,
    baseHeight: 1.5,
    slope: 0.31,
    curvature: 0.003,
  }),
  tierOf(TOP, 1, {
    hasLedBand: true,
    vomitoryRow: 2,
    front: 75.9,
    end: 101.9,
    back: 103.2,
    rowDepth: 0.808,
    baseHeight: 18.6,
    slope: 0.47,
    curvature: 0.002,
  }),
  tierOf(TOP, 2, {
    vomitoryRow: 2,
    front: 103.2,
    end: 123.2,
    back: 124,
    rowDepth: 0.8,
    baseHeight: 37.6,
    slope: 0.58,
    curvature: 0.002,
  }),

  // Jean-Bouin
  tierOf(BOTTOM, 0, {
    front: 43.6,
    end: 66.4,
    back: 67.7,
    rowDepth: 0.92,
    baseHeight: 1.5,
    slope: 0.33,
    curvature: 0.003,
  }),
  tierOf(BOTTOM, 1, {
    hasLedBand: true,
    front: 67.7,
    end: 90.6,
    back: 91.8,
    rowDepth: 0.92,
    baseHeight: 14.4,
    slope: 0.5,
    curvature: 0.002,
  }),
  tierOf(BOTTOM, 2, {
    vomitoryRow: 2,
    front: 91.8,
    end: 130.7,
    back: 131.4,
    rowDepth: 0.93,
    baseHeight: 30.4,
    slope: 0.58,
    curvature: 0.0014,
  }),

  ...endStand(RIGHT),
  ...endStand(LEFT),
];
