import { alignFront, fitBetween, scaleDepth } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#c8102e', '#ffffff', '#16171a'];
const [red, white, black] = palette;

const NORTH = 0;
const EAST = 1;
const SOUTH = 2;
const WEST = 3;
/** The first letter of a block gives its side; NE and NW go with the North. */
const SIDES = { N: NORTH, E: EAST, S: SOUTH, W: WEST };

/** Decks of the plan. The South stand has a single tier. */
const [FRONT, BACK, UPPER, TOP, SOUTH_TIER] = [0, 1, 2, 3, 4];
const isDeck =
  (...numbers) =>
  (name, x, z, deck) =>
    numbers.includes(deck);
/** Correction of the depth of the upper tier. */
const DEPTH = 1.16;
/** Depths of the lower tier: end of the first ring of blocks, first row of the upper tier. */
const RING = 15.8;
const UPPER_FRONT = 31.6;
/** The South stand and both corners next to it have nothing above them: one deep, even slope. */
const SINGLE_TIER_BACK = 41;
const isCorner = ({ name }) => /^(W2(09|1)|E23[0-2])/.test(name);

function arrangeLowerTier(blocks, length) {
  const fit = (accepts, front, back) => fitBetween(blocks.filter(accepts), front, back, length);
  return [
    ...fit(({ deck }) => deck === FRONT, 0, RING),
    ...fit(({ deck }) => deck === SOUTH_TIER, 0, SINGLE_TIER_BACK),
    ...fit((block) => block.deck === BACK && !isCorner(block), RING + 0.7, UPPER_FRONT - 0.8),
    ...fit((block) => block.deck === BACK && isCorner(block), RING + 0.7, SINGLE_TIER_BACK),
  ];
}

/** Blocks come from the ticket plan; heights come from pictures. */
export const manchesterRed = stadiumFromPlan({
  key: 'manchester-red',
  country: 'en',
  city: 'Manchester Red',
  officialCapacity: 74158,

  sides: ['North', 'East', 'South', 'West'],
  endSides: [EAST, WEST],
  endSidesLabel: 'East et West',
  homeSide: WEST,
  benchSide: 1,
  sideOfBlock: (name) => SIDES[name[0]],

  palette,
  accent: '#c8102e',
  accentAlt: '#16171a',
  screenColor: '#5e0b14',
  seatColorAt: () => 0xc4161f,
  wallColor: 0x8e2a2f,
  crowdColors: [0xc8102e, 0xc8102e, 0xa50d24, 0xf0f0f2, 0x16171a, 0x16171a, 0x2a2c30, 0x5c6270],
  defaultText: 'MANCHESTER',
  openingTifo: [
    { pattern: 'stripes', zone: `s${WEST}`, tier: 'all', colors: [red, white, black], count: 13 },
    {
      pattern: 'text',
      zone: `s${NORTH}`,
      tier: '1',
      colors: [white, red, black],
      text: 'MANCHESTER',
    },
  ],

  grassHalfSize: [57.4, 38],
  walkLimits: [58.4, 38.8],
  apronHalfSize: [80, 58],
  apronColor: 0x6b4a45,
  dronePosition: [150, 104, -150],
  // No giant screen in this stadium.
  screens: [],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 84, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 46,
  },
  surroundingsOffset: 33,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 100,
  planMargin: 3,
  rowDepth: 0.72,
  seatPitch: 0.463,
  aisleHalfWidth: 0.5,
  frontRow: [
    [-50, -39.8],
    [50, -39.8],
    [55.6, -37.4],
    [58.8, -33],
    [60.2, -28],
    [60.2, 28],
    [58.8, 33],
    [55.6, 37.6],
    [50, 40.2],
    [-50, 40.2],
    [-55.6, 37.6],
    [-58.8, 33],
    [-60.2, 28],
    [-60.2, -28],
    [-58.8, -33],
    [-55.6, -37.4],
  ],
  landmarks: [
    [0, -39.8],
    [57.2, -35.2],
    [60.2, 0],
    [57.2, 35.3],
    [0, 40.2],
    [-57.2, 35.3],
    [-60.2, 0],
    [-57.2, -35.2],
  ],
  levels: [
    // One slope from the pitch to the boxes, in two rings of blocks except in the South.
    {
      tier: 0,
      includes: isDeck(FRONT, BACK, SOUTH_TIER),
      arrange: arrangeLowerTier,
      baseHeight: 1,
      slope: 0.25,
      curvature: 0.0026,
      vomitoryRow: 19,
      vomitorySpacing: 3,
    },
    {
      tier: 1,
      includes: isDeck(UPPER),
      arrange: (blocks, length) =>
        alignFront(scaleDepth(alignFront(blocks, 0, length), DEPTH), UPPER_FRONT, length),
      hasLedBand: true,
      baseHeight: 21,
      wallsFrom: 19.8,
      slope: 0.4,
      curvature: 0.002,
      vomitoryRow: 6,
      vomitorySpacing: 3,
    },
    {
      tier: 2,
      includes: isDeck(TOP),
      arrange: (blocks, length) => fitBetween(blocks, 55.6, 75.2, length),
      baseHeight: 36.4,
      slope: 0.48,
      curvature: 0.001,
      vomitoryRow: 3,
    },
  ],
});
