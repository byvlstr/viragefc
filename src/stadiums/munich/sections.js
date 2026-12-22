import { superellipse } from '../../bowl/curves.js';
import { parabolicRise } from '../../bowl/rise.js';
import plan from './plan.json';

const LOWER = 27;
const MIDDLE = 24;
const UPPER = 20;
/** First row of the lower corner blocks sitting above the pitch entrances. */
const CORNER = 15;
/** The west side of the middle tier stops here, in front of the lounges. */
const LOUNGE = 14;

const toMetres = ([x, y]) => [(x - 673.5) / 4.05, (y - 608.5) / 4];

export const curve = superellipse({
  halfLength: 59.5,
  halfWidth: 41.5,
  exponent: 6,
  reach: 95,
  landmarks: [
    [673, 160],
    [1053, 340],
    [1193, 608],
    [1040, 900],
    [674, 1056],
    [308, 900],
    [154, 612],
    [290, 335],
  ].map(toMetres),
});

const block = (name, start, end, fromRow, toRow) => ({ name, start, end, fromRow, toRow });

// [name, start, end, first row, last row]
const lowerBlocks = [
  ['106', 7.884, 0.044],
  ['105', 0.044, 0.279],
  ['104', 0.279, 0.479],
  ['103', 0.479, 0.677],
  ['102', 0.677, 0.879],
  ['101', 0.879, 1.114],
  ['136', 1.114, 1.365, 0, CORNER],
  ['136', 1.114, 1.3, CORNER],
  ['135', 1.3, 1.476, CORNER],
  ['134', 1.476, 1.68, CORNER],
  ['133', 1.425, 1.82, 0, CORNER],
  ['133', 1.68, 1.82, CORNER],
  ['132', 1.82, 2.229],
  ['131', 2.229, 2.497],
  ['130', 2.497, 2.753],
  ['129', 2.753, 3.118],
  ['128', 3.118, 3.42, 0, CORNER],
  ['128', 3.118, 3.275, CORNER],
  ['127', 3.275, 3.503, CORNER],
  ['126', 3.42, 3.672, 0, CORNER],
  ['126', 3.503, 3.672, CORNER],
  ['125', 3.672, 3.865],
  ['124', 3.865, 4.089],
  ['123', 4.089, 4.296],
  ['122', 4.296, 4.506],
  ['121', 4.506, 4.713],
  ['120', 4.713, 4.921],
  ['119', 4.921, 5.147],
  ['118', 5.147, 5.336],
  ['117', 5.336, 5.585, 0, CORNER],
  ['117', 5.336, 5.5, CORNER],
  ['116', 5.5, 5.732, CORNER],
  ['115', 5.585, 5.97, 0, CORNER],
  ['115', 5.732, 5.97, CORNER],
  ['114', 5.97, 6.246],
  ['113', 6.246, 6.512],
  ['112', 6.512, 6.78],
  ['111', 6.78, 7.072],
  ['110', 7.072, 7.5, 0, CORNER],
  ['110', 7.072, 7.289, CORNER],
  ['109', 7.289, 7.525, CORNER],
  ['108', 7.525, 7.708, CORNER],
  ['107', 7.56, 7.884, 0, CORNER],
  ['107', 7.708, 7.884, CORNER],
].map(([name, start, end, fromRow = 0, toRow = LOWER]) => block(name, start, end, fromRow, toRow));

const startsWest = (start) => start > 7.88 || start < 1.11;

const middleBlocks = [
  ...plan.t1
    .filter(([name]) => name !== '209' && name !== '205')
    .map(([name, start, end]) => {
      const facesLounge = startsWest(start) && (end < 1.12 || end > 7.9) && name !== '214';
      return block(name, start, end, 0, facesLounge ? LOUNGE : MIDDLE);
    }),
  // Central blocks 205 to 209, redrawn by hand around the unnumbered ones.
  block('209', 0.2404, 0.355, 0, LOUNGE),
  block('', 0.355, 0.445, 0, 10),
  block('207', 0.445, 0.555, 0, 10),
  block('', 0.555, 0.655, 0, 10),
  block('', 0.355, 0.655, 10, LOUNGE),
  block('205', 0.655, 0.748, 0, LOUNGE),
];

const limitOf = (name) => plan.t1.find(([blockName]) => blockName === name)[2];

const middleRise = parabolicRise(0.47, 0.0012);
const middleHeight = 13.9;

function loungeCutout() {
  const offset = 33;
  const start = curve.arcLength(limitOf('214'), offset);
  const end = curve.arcLength(limitOf('201'), offset) + curve.perimeter(offset);
  const halfLength = (end - start) / 2;
  return {
    t: curve.fromArcLength(start + halfLength, offset),
    halfWidth: halfLength - 0.6,
    fromRow: LOUNGE,
    toRow: MIDDLE,
    floorHeight: middleHeight + middleRise(LOUNGE),
    isLounge: true,
  };
}

/** Entrances at the start of every other block. */
const entrances = (limits, parity, fromRow) =>
  limits
    .filter((_, index) => index % 2 === parity)
    .map(([, start]) => ({ t: start, halfWidth: 1.3, fromRow, toRow: fromRow + 4 }));

const cornerTunnel = (t) => ({
  t,
  halfWidth: 1.5,
  fromRow: 0,
  toRow: CORNER,
  floorHeight: 0,
});

export const sections = [
  {
    tier: 0,
    offset: 0.6,
    backOffset: 24.4,
    rowDepth: 0.85,
    rowCount: LOWER,
    baseHeight: 1.5,
    rise: parabolicRise(0.355, 0.0009),
    blocks: lowerBlocks,
    cutouts: [cornerTunnel(1.395), cornerTunnel(7.53)],
  },
  {
    tier: 1,
    hasLedBand: true,
    offset: 24.4,
    backOffset: 45.6,
    rowDepth: 0.85,
    rowCount: MIDDLE,
    baseHeight: middleHeight,
    rise: middleRise,
    blocks: middleBlocks,
    cutouts: [
      loungeCutout(),
      ...entrances(
        plan.t1.filter(([, start]) => !startsWest(start)),
        0,
        5,
      ),
    ],
  },
  {
    tier: 2,
    hasLedBand: true,
    offset: 45.6,
    backOffset: 62,
    rowDepth: 0.78,
    rowCount: UPPER,
    baseHeight: 29.2,
    rise: parabolicRise(0.535, 0.0012),
    blocks: plan.t2.map(([name, start, end]) => block(name, start, end, 0, UPPER)),
    cutouts: entrances(plan.t2, 1, 3),
  },
];
