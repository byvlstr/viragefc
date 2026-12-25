import { separateStands } from '../../bowl/curves.js';
import { parabolicRise } from '../../bowl/rise.js';

export const JEAN_BOUIN = 0;
export const COUBERTIN = 1;
export const SAINT_LEONARD = 2;
export const COLOMBIER = 3;

/** Distance from the centre spot to the first row, and half of the length of each stand. */
export const STANDS = [
  { front: 43.5, halfSpan: 53 },
  { front: 59.6, halfSpan: 41 },
  { front: 40.6, halfSpan: 57.5 },
  { front: 59.6, halfSpan: 41 },
];
export const curve = separateStands(STANDS);

/** Ends of the stands on the ticket plan, in pixels: x for the long sides, y for the others. */
const PLAN_ENDS = [
  [258, 1089],
  [337, 877],
];

/** On the plan, the positions along these stands go against the direction of the seat curve. */
const isReversed = (side) => side === SAINT_LEONARD || side === COLOMBIER;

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
    maxBlockWidth: 13,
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

const COLOMBIER_BLOCKS = [
  ['A', 337, 436],
  ['B', 440, 545],
  ['C', 548, 665],
  ['D', 668, 769],
  ['E', 772, 877],
];
/** Rows of the standing area of the home fans, at the front of Coubertin. */
const FANS_ROWS = 7;

export const sections = [
  // Jean-Bouin: public below, officials above, press at the back in the middle.
  tier(
    JEAN_BOUIN,
    {
      tier: 0,
      rowCount: 14,
      rowDepth: 0.76,
      baseHeight: 1.2,
      rise: parabolicRise(0.3, 0.002),
    },
    [
      ['11', 258, 400],
      ['9', 403, 539],
      ['7', 542, 676],
      ['5', 679, 815],
      ['3', 818, 948],
      ['1', 951, 1089],
    ],
  ),
  tier(
    JEAN_BOUIN,
    {
      tier: 1,
      offset: 11.2,
      rowCount: 13,
      rowDepth: 0.78,
      baseHeight: 7.6,
      rise: parabolicRise(0.4, 0.002),
    },
    [
      ['', 258, 469, 0, 10],
      ['OFFICIELLE', 472, 878, 0, 8],
      ['VIP', 881, 1089, 0, 10],
      ['PRESSE', 472, 878, 8],
    ],
  ),

  // Coubertin: a single slope on scaffolding.
  tier(
    COUBERTIN,
    {
      tier: 0,
      rowCount: 33,
      rowDepth: 0.74,
      baseHeight: 1.1,
      rise: parabolicRise(0.31, 0.0012),
      vomitoryRow: 14,
      vomitorySpacing: 1,
    },
    [
      ['A', 337, 419],
      ['B', 421, 466],
      ['B', 466, 513, FANS_ROWS],
      ['SUPPORTERS', 468, 743, 0, FANS_ROWS],
      ['C', 515, 605, FANS_ROWS],
      ['D', 608, 693, FANS_ROWS],
      ['E', 696, 745, FANS_ROWS],
      ['E', 745, 795],
      ['VISITEURS', 799, 877],
    ],
  ),

  // Saint-Léonard: two tiers. Blocks 4 and 8 are small ones between the two.
  tier(
    SAINT_LEONARD,
    {
      tier: 0,
      rowCount: 12,
      rowDepth: 0.78,
      baseHeight: 1.1,
      rise: parabolicRise(0.33, 0.002),
      vomitoryRow: 4,
      vomitorySpacing: 3,
    },
    [
      ['11', 258, 357],
      ['10', 359, 440],
      ['9', 442, 539],
      ['7', 541, 626],
      ['6', 628, 718],
      ['5', 721, 811],
      ['3', 813, 906],
      ['2', 908, 997],
      ['1', 999, 1089],
    ],
  ),
  tier(
    SAINT_LEONARD,
    {
      tier: 1,
      offset: 9,
      rowCount: 12,
      rowDepth: 0.8,
      baseHeight: 7.8,
      rise: parabolicRise(0.42, 0.002),
    },
    [
      ['11', 258, 357],
      ['10', 359, 440],
      ['9', 442, 518],
      ['8', 520, 560, 0, 4],
      ['9', 520, 539, 4],
      ['7', 541, 560, 4],
      ['7', 562, 626],
      ['6', 628, 718],
      ['5', 721, 790],
      ['4', 792, 833, 0, 4],
      ['5', 792, 811, 4],
      ['3', 813, 833, 4],
      ['3', 835, 906],
      ['2', 908, 997],
      ['1', 999, 1089],
    ],
  ),

  // Colombier: same section as Saint-Léonard, a little deeper.
  tier(
    COLOMBIER,
    {
      tier: 0,
      rowCount: 15,
      rowDepth: 0.78,
      baseHeight: 1.1,
      rise: parabolicRise(0.32, 0.002),
    },
    COLOMBIER_BLOCKS,
  ),
  tier(
    COLOMBIER,
    {
      tier: 1,
      offset: 11.9,
      rowCount: 14,
      rowDepth: 0.78,
      baseHeight: 7.8,
      rise: parabolicRise(0.4, 0.002),
    },
    COLOMBIER_BLOCKS,
  ),
];

/** Block outlines seen from above, for the picker. */
export const outlines = sections.flatMap(({ side, length, blocks }) =>
  blocks.map(({ polygon }) =>
    polygon.map(([along, offset]) =>
      curve.pointAt(side * 2 + Math.min(0.999999, along / length), offset).slice(0, 2),
    ),
  ),
);
