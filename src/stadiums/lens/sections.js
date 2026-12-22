import { splitStands } from '../../bowl/curves.js';
import { parabolicRise } from '../../bowl/rise.js';

const TOP = 0;
const RIGHT = 1;
const BOTTOM = 2;
const LEFT = 3;

export const halfLength = 59;
export const halfWidth = 45;
export const curve = splitStands({ halfLength, halfWidth });

/** Seating-plan pixels to a fraction of the stand. */
const alongX = (pixel) => (pixel - 331) / (1022 - 331);
const alongY = (pixel) => (pixel - 247) / (867 - 247);

/**
 * One tier of one stand. `limits` lists [name, from, to, first row] in plan pixels, left to right or
 * top to bottom; the bottom and left stands run the other way round the curve.
 */
function stand(side, tier, { vomitoryRow, ...settings }, limits) {
  const toFraction = side % 2 ? alongY : alongX;
  const isReversed = side === BOTTOM || side === LEFT;
  const place = (fraction) => side * 2 + (isReversed ? 1 - fraction : fraction);
  const cutouts =
    vomitoryRow === undefined
      ? []
      : limits.slice(1).map(([, from]) => ({
          t: place(toFraction(from)),
          halfWidth: 1.3,
          fromRow: vomitoryRow,
          toRow: vomitoryRow + 4,
        }));
  const blocks = limits.map(([name, from, to, firstRow = 0]) => {
    const first = toFraction(from);
    const last = toFraction(to);
    return {
      name,
      start: side * 2 + (isReversed ? 1 - last : first),
      end: side * 2 + Math.min(0.999999, isReversed ? 1 - first : last),
      fromRow: firstRow,
      toRow: settings.rowCount,
    };
  });
  return { tier, side, start: side * 2, end: side * 2 + 1, ...settings, cutouts, blocks };
}

const endLower = {
  offset: 3,
  backOffset: 21.8,
  rowDepth: 0.78,
  rowCount: 23,
  baseHeight: 1.1,
  rise: parabolicRise(0.33, 0.003),
};
const endMiddle = {
  hasLedBand: true,
  vomitoryRow: 1,
  offset: 21.8,
  backOffset: 42.1,
  rowDepth: 0.78,
  rowCount: 25,
  baseHeight: 11.8,
  rise: parabolicRise(0.47, 0.003),
};
const endUpper = {
  vomitoryRow: 1,
  offset: 42.1,
  backOffset: 61.6,
  rowDepth: 0.78,
  rowCount: 24,
  baseHeight: 26.6,
  rise: parabolicRise(0.58, 0.002),
};

/** The outer lower blocks of both ends only start at this row. */
const RECESSED = 9;

const delacourtLimits = [
  [247, 311],
  [311, 392],
  [392, 475],
  [475, 557],
  [557, 639],
  [639, 721],
  [721, 803],
  [803, 867],
];
const numberedDown = (first) =>
  delacourtLimits.map(([from, to], index) => [String(first - index), from, to]);

export const sections = [
  // Marek-Xercès: two tiers
  stand(
    TOP,
    0,
    {
      offset: -5.5,
      backOffset: 10.6,
      rowDepth: 0.8,
      rowCount: 18,
      baseHeight: 1.1,
      rise: parabolicRise(0.36, 0.003),
    },
    [
      ['2', 331, 403],
      ['3', 403, 495],
      ['4', 495, 585],
      ['5', 585, 677],
      ['6', 677, 768],
      ['7', 768, 861],
      ['8', 861, 952],
      ['9', 952, 1022],
    ],
  ),
  stand(
    TOP,
    2,
    {
      hasLedBand: true,
      vomitoryRow: 1,
      offset: 10.6,
      backOffset: 28.4,
      rowDepth: 0.8,
      rowCount: 21,
      baseHeight: 11,
      rise: parabolicRise(0.52, 0.004),
    },
    [
      ['11', 331, 440],
      ['12', 440, 558],
      ['13', 558, 677],
      ['14', 677, 802],
      ['15', 802, 920],
      ['16', 920, 1022],
    ],
  ),

  // Max-Lepagnot: lower tier, boxes, two upper tiers
  stand(
    BOTTOM,
    0,
    {
      offset: -3,
      backOffset: 8.6,
      rowDepth: 0.8,
      rowCount: 13,
      baseHeight: 1.1,
      rise: parabolicRise(0.34, 0.003),
    },
    [
      ['2', 331, 409],
      ['3', 409, 515],
      ['4', 515, 621],
      ['5', 621, 725],
      ['7', 725, 831],
      ['8', 831, 937],
      ['9', 937, 1022],
    ],
  ),
  stand(
    BOTTOM,
    1,
    {
      vomitoryRow: 1,
      offset: 8.6,
      backOffset: 18.2,
      rowDepth: 0.8,
      rowCount: 11,
      baseHeight: 11.8,
      rise: parabolicRise(0.52, 0.004),
    },
    [
      ['21', 331, 409],
      ['22', 409, 515],
      ['23', 515, 621],
      ['Officielle', 621, 725],
      ['24', 725, 831],
      ['25', 831, 937],
      ['26', 937, 1022],
    ],
  ),
  stand(
    BOTTOM,
    2,
    {
      hasLedBand: true,
      offset: 18.2,
      backOffset: 28.8,
      rowDepth: 0.8,
      rowCount: 12,
      baseHeight: 19.6,
      rise: parabolicRise(0.6, 0.004),
    },
    [
      ['31', 331, 409],
      ['32', 409, 515],
      ['33', 515, 621],
      ['Presse', 621, 725],
      ['34', 725, 831],
      ['35', 831, 937],
      ['36', 937, 1022],
    ],
  ),

  // Trannin
  stand(LEFT, 0, endLower, [
    ['11', 247, 325, RECESSED],
    ['2', 325, 416],
    ['3', 416, 508],
    ['4', 508, 600],
    ['5', 600, 692],
    ['6', 692, 783],
    ['19', 783, 867, RECESSED],
  ]),
  stand(LEFT, 1, endMiddle, [
    ['12', 247, 325],
    ['13', 325, 416],
    ['14', 416, 508],
    ['15', 508, 600],
    ['16', 600, 692],
    ['17', 692, 783],
    ['18', 783, 867],
  ]),
  stand(LEFT, 2, endUpper, [
    ['21', 247, 325],
    ['22', 325, 416],
    ['23', 416, 508],
    ['24', 508, 600],
    ['25', 600, 692],
    ['26', 692, 783],
    ['27', 783, 867],
  ]),

  // Delacourt
  stand(RIGHT, 0, endLower, [
    ['19', 247, 325, RECESSED],
    ['6', 325, 417],
    ['5', 417, 508],
    ['4', 508, 600],
    ['3', 600, 692],
    ['2', 692, 784],
    ['10', 784, 867, RECESSED],
  ]),
  stand(RIGHT, 1, endMiddle, numberedDown(18)),
  stand(RIGHT, 2, endUpper, numberedDown(28)),
];
