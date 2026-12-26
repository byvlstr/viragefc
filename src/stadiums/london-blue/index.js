import { fitBetween } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#034694', '#ffffff', '#d9a520'];
const [blue, white, gold] = palette;

const WEST = 0;
const NORTH = 1;
const EAST = 2;
const SOUTH = 3;
/** First deck of each side in the plan: decks are numbered stand by stand, from the pitch up. */
const FIRST_DECKS = [
  [EAST, 6],
  [NORTH, 4],
  [WEST, 0],
];
const sideOfDeck = (deck) => {
  if (deck >= 10) return SOUTH;
  return FIRST_DECKS.find(([, first]) => deck >= first)[0];
};
const sideOfName = new Map(plan.map(([name, , deck]) => [name, sideOfDeck(deck)]));

/** One tier of one stand: from `front` to `back` metres behind the first row of the stadium. */
const tierOf = (deck, [front, back], options) => ({
  side: sideOfDeck(deck),
  includes: (name, x, z, number) => number === deck,
  arrange: (blocks, length) => fitBetween(blocks, front, back, length),
  ...options,
});

/** Blocks come from the ticket plan; depths and heights come from pictures. */
export const londonBlue = stadiumFromPlan({
  key: 'london-blue',
  country: 'en',
  officialCapacity: 40044,

  sides: ['West', 'North', 'East', 'South'],
  endSides: [NORTH, SOUTH],
  endSidesLabel: 'North et South',
  homeSide: NORTH,
  benchSide: 1,
  sideOfBlock: (name) => sideOfName.get(name),

  palette,
  accent: '#034694',
  accentAlt: '#0a2a5e',
  screenColor: '#032a5c',
  seatColorAt: () => 0x1f4fae,
  wallColor: 0xcbb78f,
  crowdColors: [0x034694, 0x034694, 0x0b3c86, 0x1d5fc0, 0xf0f0f2, 0xf0f0f2, 0x24262c, 0x5c6270],
  defaultText: 'LONDON',
  openingTifo: [
    { pattern: 'stripes', zone: `s${NORTH}`, tier: 'all', colors: [blue, white, blue], count: 13 },
    { pattern: 'text', zone: `s${WEST}`, tier: '0', colors: [blue, white, gold], text: 'LONDON' },
  ],

  grassHalfSize: [57, 37.6],
  walkLimits: [58, 38.4],
  apronHalfSize: [74, 54],
  apronColor: 0x2f7f6c,
  dronePosition: [-150, 96, 128],
  screens: [
    { t: 1.5, mount: 'hanging', corner: [62.4, 43], height: 29.9, width: 10.5 },
    { t: 5.5, mount: 'hanging', corner: [60.8, 41.4], height: 25.1, width: 10.5 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 84, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 58,
  },
  surroundingsOffset: 24,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 90,
  planMargin: 2,
  rowDepth: 0.76,
  seatPitch: 0.5,
  aisleHalfWidth: 0.52,
  frontRow: [
    [-53, -40],
    [53, -40],
    [57.6, -38.1],
    [59.5, -33.5],
    [59.5, 33.5],
    [57.6, 38.1],
    [53, 40],
    [-53, 40],
    [-57.6, 38.1],
    [-59.5, 33.5],
    [-59.5, -33.5],
    [-57.6, -38.1],
  ],
  landmarks: [
    [0, -40],
    [57.6, -38.1],
    [59.5, 0],
    [57.6, 38.1],
    [0, 40],
    [-57.6, 38.1],
    [-59.5, 0],
    [-57.6, -38.1],
  ],
  levels: [
    // West: a deep lower tier, a small one, two rows of lounge seats, then the upper tier.
    tierOf(0, [0, 21.3], {
      tier: 0,
      baseHeight: 1.3,
      slope: 0.27,
      curvature: 0.0016,
      vomitoryRow: 13,
      vomitorySpacing: 1,
    }),
    tierOf(1, [19.4, 25.4], { tier: 1, baseHeight: 12.4, wallsFrom: 11.4, slope: 0.42 }),
    tierOf(2, [25.6, 27.9], { tier: 1, baseHeight: 17.2, wallsFrom: 16.2, slope: 0.4 }),
    tierOf(3, [26.6, 41.8], {
      tier: 2,
      baseHeight: 21.4,
      wallsFrom: 20.2,
      slope: 0.52,
      curvature: 0.003,
      vomitoryRow: 5,
      vomitorySpacing: 1,
    }),
    // North: two tiers that go around both corners.
    tierOf(4, [0, 15.2], {
      tier: 0,
      baseHeight: 1.1,
      slope: 0.32,
      curvature: 0.003,
      vomitoryRow: 9,
    }),
    tierOf(5, [14, 30.7], {
      tier: 1,
      baseHeight: 10.6,
      wallsFrom: 9.4,
      slope: 0.46,
      curvature: 0.002,
      vomitoryRow: 6,
      vomitorySpacing: 1,
    }),
    // East: the oldest one, with a very deep upper tier.
    tierOf(6, [0, 12.2], { tier: 0, baseHeight: 1.1, slope: 0.3, curvature: 0.002 }),
    tierOf(7, [11.8, 18.6], { tier: 1, baseHeight: 8.2, wallsFrom: 7.2, slope: 0.44 }),
    tierOf(8, [18.8, 20.4], { tier: 1, baseHeight: 12.8, wallsFrom: 11.8, slope: 0.4 }),
    tierOf(9, [19.8, 40.3], {
      tier: 2,
      baseHeight: 16.8,
      wallsFrom: 15.8,
      slope: 0.56,
      curvature: 0.002,
      vomitoryRow: 7,
      vomitorySpacing: 1,
    }),
    // South: same shape as the North, with fewer rows.
    tierOf(10, [0, 11.4], { tier: 0, baseHeight: 1.1, slope: 0.34, curvature: 0.003 }),
    tierOf(11, [10.6, 22.8], {
      tier: 1,
      baseHeight: 9,
      wallsFrom: 8,
      slope: 0.48,
      curvature: 0.002,
      vomitoryRow: 4,
      vomitorySpacing: 1,
    }),
  ],
});
