import { separateStands } from '../../bowl/curves.js';
import { parabolicRise } from '../../bowl/rise.js';

export const TENNIS = 0;
export const VAUX = 1;
export const OFFICIELLE = 2;
export const LECLERC = 3;

/** Distance from the centre spot to the first row, and half of the length of each stand. */
export const STANDS = [
  { front: 41, halfSpan: 53 },
  { front: 59.5, halfSpan: 38 },
  { front: 41, halfSpan: 53 },
  { front: 59.5, halfSpan: 38 },
];
export const curve = separateStands(STANDS);

/** Ends of the stands on the ticket plan, in pixels: x for the long sides, y for the others. */
const PLAN_ENDS = [
  [277, 1164],
  [278, 726],
];

/** On the plan, the positions along these stands go against the direction of the seat curve. */
const isReversed = (side) => side === OFFICIELLE || side === LECLERC;

/** One tier. `blocks` lists [name, from, to] in plan pixels, then its first and last rows. */
function tier(side, { offset = 0, rowCount, rowDepth, ...settings }, blocks) {
  const length = STANDS[side].halfSpan * 2;
  const [start, end] = PLAN_ENDS[side % 2];
  const toAlong = (pixel) => {
    const share = (pixel - start) / (end - start);
    return length * (isReversed(side) ? 1 - share : share);
  };
  return {
    isPolygonal: true,
    side,
    length,
    offset,
    rowCount,
    rowDepth,
    backOffset: offset + rowCount * rowDepth + 0.9,
    maxBlockWidth: 12.5,
    ...settings,
    blocks: blocks.map(([name, from, to, firstRow = 0, endRow = rowCount]) => {
      const [near, far] = [firstRow, endRow].map((row) => offset + row * rowDepth);
      const [a, b] = [toAlong(from), toAlong(to)];
      return {
        name,
        polygon: [
          [a, near],
          [b, near],
          [b, far],
          [a, far],
        ],
      };
    }),
  };
}

const END_LOWER = {
  tier: 0,
  rowCount: 10,
  rowDepth: 0.74,
  baseHeight: 1.1,
  rise: parabolicRise(0.24, 0.002),
};
/** The upper tier starts above the last rows of the lower one, on pillars. */
export const END_UPPER = {
  tier: 1,
  hasLedBand: true,
  offset: 6.6,
  rowCount: 18,
  rowDepth: 0.72,
  baseHeight: 6,
  rise: parabolicRise(0.4, 0.002),
  wallsFrom: 4.8,
  vomitoryRow: 1,
  vomitorySpacing: 1,
};
/** Half width of the place of the giant screen, in the middle of the last rows of Leclerc. */
const SCREEN_PIXELS = [479, 525];
const SCREEN_FIRST_ROW = 11;

const lowerEnd = (names) => {
  const limits = [
    [278, 366],
    [372, 455],
    [461, 544],
    [550, 633],
    [639, 726],
  ];
  return names.map((name, i) => [name, ...limits[i]]);
};

/** Depth of the main stand: A, B, E and F below, the others above. */
const MAIN = { rowCount: 29, middleRow: 14 };

export const sections = [
  // Low stand on the tennis side.
  tier(
    TENNIS,
    {
      tier: 0,
      rowCount: 21,
      rowDepth: 0.73,
      baseHeight: 1.1,
      rise: parabolicRise(0.3, 0.003),
    },
    [
      ['K', 277, 554],
      ['L', 560, 717],
      ['M', 723, 882],
      ['N', 888, 1164],
    ],
  ),

  tier(VAUX, END_LOWER, lowerEnd(['O', 'P', 'Q', 'R', 'S'])),
  tier(VAUX, END_UPPER, [
    ['T', 278, 387],
    ['U', 394, 500],
    ['V', 506, 611],
    ['W', 618, 726],
  ]),

  // Main stand: a single slope, with the lounges above the last rows.
  tier(
    OFFICIELLE,
    {
      tier: 0,
      rowCount: MAIN.rowCount,
      rowDepth: 0.74,
      baseHeight: 1.2,
      rise: parabolicRise(0.29, 0.0025),
      vomitoryRow: 9,
      vomitorySpacing: 1,
    },
    [
      ['F', 277, 452, 0, MAIN.middleRow],
      ['H', 277, 452, MAIN.middleRow],
      ['E', 458, 629, 0, MAIN.middleRow],
      ['G', 458, 629, MAIN.middleRow],
      ['OFFICIELLE', 635, 807],
      ['B', 813, 984, 0, MAIN.middleRow],
      ['PRESSE', 813, 984, MAIN.middleRow],
      ['A', 990, 1164, 0, MAIN.middleRow],
      ['C', 990, 1164, MAIN.middleRow],
    ],
  ),
  tier(
    OFFICIELLE,
    {
      tier: 2,
      offset: 19.4,
      rowCount: 3,
      rowDepth: 0.85,
      baseHeight: 14.4,
      rise: parabolicRise(0.3, 0),
      wallsFrom: 13.3,
    },
    [['LOGES', 300, 1141]],
  ),

  tier(LECLERC, END_LOWER, lowerEnd(['S', 'R', 'Q', 'P', 'O'])),
  tier(LECLERC, END_UPPER, [
    ['W', 278, 387],
    ['V', 394, SCREEN_PIXELS[0]],
    ['V', SCREEN_PIXELS[0], 500, 0, SCREEN_FIRST_ROW],
    ['U', 506, SCREEN_PIXELS[1], 0, SCREEN_FIRST_ROW],
    ['U', SCREEN_PIXELS[1], 611],
    ['T', 618, 726],
  ]),
];

/** Block outlines seen from above, for the picker. */
export const outlines = sections.flatMap(({ side, length, blocks }) =>
  blocks.map(({ polygon }) =>
    polygon.map(([along, offset]) =>
      curve.pointAt(side * 2 + Math.min(0.999999, along / length), offset).slice(0, 2),
    ),
  ),
);
