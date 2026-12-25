import { separateStands } from '../../bowl/curves.js';
import { parabolicRise } from '../../bowl/rise.js';

export const DALGLISH = 0;
export const KOP = 1;
export const MAIN = 2;
export const ANFIELD_ROAD = 3;

/** Distance from the centre spot to the first row, and half of the length of each stand. */
const STANDS = [
  { front: 40, halfSpan: 60.6 },
  { front: 58, halfSpan: 62 },
  { front: 41, halfSpan: 77.4 },
  { front: 58, halfSpan: 51.6 },
];
export const curve = separateStands(STANDS);

/** Pitch centre and scale of the ticket plan, in pixels. */
const CENTRE = [621.5, 518];
const PIXELS_PER_METRE = 4.25;

/** Slight narrowing of the stands behind the goals: brought to the pitch, they would touch the Main. */
const narrowing = (side, z) => {
  if (side === ANFIELD_ROAD) return z > 0 ? 0.9 : 1;
  if (side === KOP) return z > 0 ? 0.95 : 0.97;
  return 1;
};

const rectangle = (left, right, top, bottom) => [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
];

/**
 * One tier of one stand. `pixels` gives the plan pixels of its first and last rows: plans draw every
 * tier flat, so depths are set by the number of rows. `blocks` lists [name, outline in pixels].
 */
function tier(side, { pixels: [near, far], offset, rowCount, rowDepth, ...settings }, blocks) {
  const { halfSpan } = STANDS[side];
  const depth = rowCount * rowDepth;
  const isEnd = side % 2 === 1;
  const toRow = ([x, y]) => {
    const across = isEnd ? x : y;
    return offset + ((across - near) / (far - near)) * depth;
  };
  const toAlong = ([x, y]) => {
    if (!isEnd) {
      const metres = (x - CENTRE[0]) / PIXELS_PER_METRE;
      return side === DALGLISH ? halfSpan + metres : halfSpan - metres;
    }
    const plain = (y - CENTRE[1]) / PIXELS_PER_METRE;
    const metres = plain * narrowing(side, plain);
    return side === KOP ? halfSpan + metres : halfSpan - metres;
  };
  return {
    isPolygonal: true,
    side,
    length: halfSpan * 2,
    offset,
    rowCount,
    rowDepth,
    backOffset: offset + depth + 1,
    maxBlockWidth: 17,
    ...settings,
    blocks: blocks.map(([name, outline]) => ({
      name,
      polygon: outline.map((point) => [toAlong(point), toRow(point)]),
    })),
  };
}

const columns = (names, limits, top, bottom) =>
  names.map((name, i) => [name, rectangle(...limits[i], top, bottom)]);

const DALGLISH_COLUMNS = [
  [365, 408],
  [412, 461],
  [466, 523],
  [528, 588],
  [593, 650],
  [655, 715],
  [720, 777],
  [782, 832],
  [836, 878],
];
const UPPER_KOP_ROWS = [
  ['207', 357, 417, 1086],
  ['206', 421, 483, 1069],
  ['205', 487, 547, 1069],
  ['204', 551, 612, 1069],
  ['203', 616, 676, 1086],
];
const ANFIELD_ROWS = [
  [302, 352],
  [356, 408],
  [412, 466],
  [470, 523],
  [527, 580],
  [584, 638],
  [643, 694],
  [698, 756],
];
const MIDDLE_COLUMNS = [
  [294, 360],
  [363, 433],
  [437, 505],
  [509, 578],
  [582, 658],
  [662, 730],
  [734, 801],
  [805, 875],
  [879, 945],
];
const numbered = (letter, count) => Array.from({ length: count }, (_, i) => `${letter}${i + 1}`);

export const sections = [
  // Sir Kenny Dalglish stand: two tiers with boxes in between.
  tier(
    DALGLISH,
    {
      tier: 0,
      pixels: [333, 254],
      offset: 0,
      rowCount: 32,
      rowDepth: 0.75,
      baseHeight: 1,
      rise: parabolicRise(0.3, 0.002),
      vomitoryRow: 13,
    },
    [
      ['K', rectangle(379, 409, 254, 333)],
      ['K', rectangle(409, 461, 287, 333)],
      ['KG', rectangle(412, 461, 254, 283)],
      ...columns(['KH', 'KJ', 'KK', 'KL', 'KM', 'KN'], DALGLISH_COLUMNS.slice(2, 8), 254, 333),
      [
        'KP',
        [
          [836, 254],
          [878, 254],
          [878, 288],
          [858, 333],
          [836, 333],
        ],
      ],
    ],
  ),
  tier(
    DALGLISH,
    {
      tier: 2,
      hasLedBand: true,
      pixels: [252, 151],
      offset: 22.4,
      rowCount: 23,
      rowDepth: 0.75,
      baseHeight: 14.6,
      rise: parabolicRise(0.48, 0.002),
      vomitoryRow: 5,
    },
    columns(numbered('CE', 9), DALGLISH_COLUMNS, 151, 252),
  ),

  // Kop: a single tier.
  tier(
    KOP,
    {
      tier: 0,
      pixels: [886, 1069],
      offset: 0,
      rowCount: 68,
      rowDepth: 0.7,
      baseHeight: 1,
      rise: parabolicRise(0.27, 0.0012),
      vomitoryRow: 9,
      vomitorySpacing: 1,
    },
    [
      ['109', rectangle(918, 967, 252, 293)],
      [
        '108',
        [
          [886, 340],
          [910, 340],
          [946, 297],
          [967, 297],
          [967, 354],
          [886, 354],
        ],
      ],
      ...columns(['107', '106', '105', '104', '103'], Array(5).fill([886, 985]), 0, 0).map(
        ([name], i) => [name, rectangle(886, 985, ...UPPER_KOP_ROWS[i].slice(1, 3))],
      ),
      [
        '102',
        [
          [886, 680],
          [967, 680],
          [967, 737],
          [947, 737],
          [910, 696],
          [886, 696],
        ],
      ],
      ['208', rectangle(970, 1069, 297, 354)],
      ...UPPER_KOP_ROWS.map(([name, top, bottom]) => [name, rectangle(985, 1036, top, bottom)]),
      ['306', rectangle(1036, 1069, 421, 483)],
      ['305', rectangle(1036, 1069, 487, 547)],
      ['304', rectangle(1036, 1069, 551, 612)],
      ['207', rectangle(1036, 1069, 357, 417)],
      ['203', rectangle(1036, 1069, 616, 676)],
      ['202', rectangle(970, 1069, 680, 737)],
    ],
  ),

  // Main stand: three tiers, lounges behind the middle one.
  tier(
    MAIN,
    {
      tier: 0,
      pixels: [708, 861],
      offset: 0,
      rowCount: 40,
      rowDepth: 0.79,
      baseHeight: 1,
      rise: parabolicRise(0.28, 0.0016),
      vomitoryRow: 24,
      vomitorySpacing: 1,
    },
    [
      [
        'L1',
        [
          [347, 739],
          [347, 861],
          [294, 861],
          [294, 787],
        ],
      ],
      [
        'L2',
        [
          [380, 708],
          [411, 708],
          [411, 818],
          [369, 818],
          [369, 861],
          [351, 861],
          [351, 736],
        ],
      ],
      ['L3', rectangle(416, 475, 708, 818)],
      ['L4', rectangle(480, 540, 708, 818)],
      [
        'L5',
        [
          [545, 708],
          [584, 708],
          [584, 728],
          [616, 728],
          [616, 818],
          [545, 818],
        ],
      ],
      [
        'L6',
        [
          [655, 708],
          [694, 708],
          [694, 818],
          [623, 818],
          [623, 728],
          [655, 728],
        ],
      ],
      ['L7', rectangle(699, 759, 708, 818)],
      ['L8', rectangle(764, 823, 708, 818)],
      [
        'L9',
        [
          [827, 708],
          [860, 708],
          [881, 727],
          [881, 818],
          [827, 818],
        ],
      ],
      ['L10', rectangle(890, 945, 750, 861)],
      ['L11', rectangle(374, 433, 818, 861)],
      ['L12', rectangle(437, 505, 818, 861)],
      ['L13', rectangle(509, 617, 818, 861)],
      ['L14', rectangle(622, 730, 818, 861)],
      ['L15', rectangle(734, 801, 818, 861)],
      ['L16', rectangle(805, 881, 818, 861)],
    ],
  ),
  tier(
    MAIN,
    {
      tier: 1,
      hasLedBand: true,
      pixels: [865, 918],
      offset: 29.6,
      rowCount: 12,
      rowDepth: 0.78,
      baseHeight: 17.2,
      rise: parabolicRise(0.45, 0.002),
    },
    columns(numbered('M', 9), MIDDLE_COLUMNS, 865, 918),
  ),
  tier(
    MAIN,
    {
      tier: 2,
      hasLedBand: true,
      pixels: [922, 1051],
      offset: 37,
      rowCount: 31,
      rowDepth: 0.74,
      baseHeight: 25.4,
      rise: parabolicRise(0.43, 0.0015),
      vomitoryRow: 7,
      vomitorySpacing: 1,
    },
    [
      [
        'U1',
        [
          [294, 922],
          [379, 922],
          [379, 1051],
          [363, 1051],
          [294, 983],
        ],
      ],
      ['U2', rectangle(384, 449, 922, 1051)],
      ['U3', rectangle(453, 512, 922, 1051)],
      ['U4', rectangle(517, 577, 922, 1051)],
      ['U5', rectangle(582, 658, 922, 1051)],
      ['U6', rectangle(663, 722, 922, 1051)],
      ['U7', rectangle(727, 788, 922, 1051)],
      ['U8', rectangle(793, 855, 922, 1051)],
      [
        'U9',
        [
          [858, 922],
          [945, 922],
          [945, 981],
          [877, 1051],
          [858, 1051],
        ],
      ],
    ],
  ),

  // Anfield Road stand: two tiers. The plan cuts the upper one in two, AM then AU.
  tier(
    ANFIELD_ROAD,
    {
      tier: 0,
      pixels: [356, 269],
      offset: 0,
      rowCount: 36,
      rowDepth: 0.74,
      baseHeight: 1,
      rise: parabolicRise(0.28, 0.0015),
      vomitoryRow: 10,
      vomitorySpacing: 1,
    },
    [
      ['AL1', rectangle(312, 356, 302, 352)],
      ['AL2', rectangle(269, 310, 302, 352)],
      ...ANFIELD_ROWS.slice(1, 7).map((limits, i) => [
        `AL${i + 3}`,
        rectangle(269, 356, ...limits),
      ]),
      [
        'AL9',
        [
          [269, 698],
          [356, 698],
          [356, 711],
          [303, 756],
          [269, 756],
        ],
      ],
    ],
  ),
  tier(
    ANFIELD_ROAD,
    {
      tier: 2,
      hasLedBand: true,
      pixels: [266, 142],
      offset: 24.8,
      rowCount: 49,
      rowDepth: 0.73,
      baseHeight: 14.8,
      rise: parabolicRise(0.42, 0.0012),
      vomitoryRow: 8,
      vomitorySpacing: 1,
    },
    [
      ...ANFIELD_ROWS.map((limits, i) => [`AM${i + 1}`, rectangle(204, 266, ...limits)]),
      ...ANFIELD_ROWS.map((limits, i) => [`AU${i + 1}`, rectangle(142, 204, ...limits)]),
    ],
  ),
];

/** Block outlines seen from above, for the picker. */
export const outlines = sections.flatMap(({ side, length, blocks }) =>
  blocks.map(({ polygon }) =>
    polygon.map(([along, offset]) =>
      curve.pointAt(side * 2 + Math.min(0.999999, Math.max(0, along / length)), offset).slice(0, 2),
    ),
  ),
);
