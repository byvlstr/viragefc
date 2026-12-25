import { alignFront, fitBetween, scaleDepth } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#db0007', '#ffffff', '#1c2541'];
const [red, white, navy] = palette;

const EAST = 0;
const SOUTH = 1;
const WEST = 2;
const NORTH = 3;

/** Numbers of the blocks turn clockwise: first ones of each side, from the East. */
const FIRST_NUMBERS = {
  lower: { count: 32, starts: [14, 20, 30, 4] },
  club: { count: 44, from: 41, starts: [59, 66, 81, 45] },
  upper: { count: 44, from: 91, starts: [110, 116, 132, 94] },
};

function sideOfBlock(name) {
  if (name === 'Club Level') return WEST;
  if (name.startsWith('Loges')) return ['East', 'South', 'West', 'North'].indexOf(name.slice(6));
  const number = Number(name.replace('B', ''));
  let kind = number > 90 ? 'upper' : 'lower';
  if (name.startsWith('B')) kind = 'club';
  const { count, from = 1, starts } = FIRST_NUMBERS[kind];
  const rank = (value) => (value - from - (starts[EAST] - from) + count) % count;
  return starts.findLastIndex((start) => rank(start) <= rank(number));
}

/** Decks of the plan. */
const [LOWER, CLUB, BOXES, UPPER] = [0, 1, 2, 3];
const isDeck = (number) => (name, x, z, deck) => deck === number;
const between = (front, back) => (blocks, length) => fitBetween(blocks, front, back, length);

/** The upper tier keeps the shape of the plan: deep in the middle of the sides, less in corners. */
const UPPER_FRONT = 34;
const UPPER_DEPTH = 1.06;

/** Blocks come from the ticket plan; depths and heights come from pictures. */
export const londonRed = stadiumFromPlan({
  key: 'london-red',
  country: 'en',
  city: 'London Red',
  officialCapacity: 60704,

  sides: ['East', 'South', 'West', 'North'],
  endSides: [SOUTH, NORTH],
  endSidesLabel: 'South et North',
  homeSide: NORTH,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#db0007',
  accentAlt: '#1c2541',
  screenColor: '#7d0a10',
  seatColorAt: ({ tier }) => (tier === 1 ? 0xb81a24 : 0xcc1a22),
  wallColor: 0xc3c4c3,
  crowdColors: [0xdb0007, 0xdb0007, 0xc01018, 0xf0f0f2, 0xf0f0f2, 0x1c2541, 0x24262c, 0x5c6270],
  defaultText: 'LONDON',
  openingTifo: [
    { pattern: 'stripes', zone: `s${NORTH}`, tier: 'all', colors: [red, white, red], count: 13 },
    { pattern: 'text', zone: `s${EAST}`, tier: '2', colors: [navy, white, red], text: 'LONDON' },
  ],

  grassHalfSize: [58, 38.6],
  walkLimits: [59, 39.4],
  apronHalfSize: [78, 58],
  apronColor: 0x7a3b3c,
  dronePosition: [160, 104, 140],
  screens: [
    { t: 1.5, mount: 'hanging', offset: 44, height: 35.4, width: 11 },
    { t: 5.5, mount: 'hanging', offset: 44, height: 35.4, width: 11 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 88, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 44,
  },
  surroundingsOffset: 48,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 100,
  planMargin: 3,
  rowDepth: 0.78,
  seatPitch: 0.47,
  aisleHalfWidth: 0.56,
  frontRow: [
    [-43, -41],
    [0, -41.6],
    [43, -41],
    [51.4, -38],
    [57.6, -32],
    [61, -23],
    [61.8, 0],
    [61, 23],
    [57.6, 32],
    [51.4, 38],
    [43, 41],
    [0, 41.6],
    [-43, 41],
    [-51.4, 38],
    [-57.6, 32],
    [-61, 23],
    [-61.8, 0],
    [-61, -23],
    [-57.6, -32],
    [-51.4, -38],
  ],
  landmarks: [
    [0, -41.6],
    [54.6, -35],
    [61.8, 0],
    [54.6, 35],
    [0, 41.6],
    [-54.6, 35],
    [-61.8, 0],
    [-54.6, -35],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(LOWER),
      arrange: between(0, 25),
      baseHeight: 0.9,
      slope: 0.22,
      curvature: 0.0014,
    },
    {
      tier: 1,
      includes: isDeck(CLUB),
      arrange: between(24, 31.6),
      hasLedBand: true,
      baseHeight: 12.6,
      slope: 0.36,
    },
    // Boxes: two rows in front of the glass.
    {
      tier: 1,
      includes: isDeck(BOXES),
      arrange: between(32.6, 34.2),
      baseHeight: 17.2,
      slope: 0.4,
    },
    {
      tier: 2,
      includes: isDeck(UPPER),
      arrange: (blocks, length) =>
        alignFront(scaleDepth(alignFront(blocks, 0, length), UPPER_DEPTH), UPPER_FRONT, length),
      baseHeight: 22,
      wallsFrom: 21,
      slope: 0.34,
      curvature: 0.0028,
      vomitoryRow: 6,
    },
  ],
});
