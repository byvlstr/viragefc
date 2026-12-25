import { alignFront, fitBetween, scaleDepth } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#6cabdd', '#1c2c5b', '#ffffff'];
const [sky, navy, white] = palette;

const EAST = 0;
const SOUTH = 1;
const WEST = 2;
const NORTH = 3;

/** Side of the blocks that have a name instead of a number. */
const NAMED_BLOCKS = {
  [EAST]: /^(Kits|Citizens|Loges East)$/,
  [SOUTH]: /^(Legends|Legends Balcony|The Ardwick|Managers Corner)$/,
  [WEST]: /^(Tunnel Club|Directors Box|Loges West)$/,
  [NORTH]: /^(Loges North|North (East|West) Corner)$/,
};
/** Last number of each side, clockwise from the East: blocks x01–x42, upper tiers, and boxes. */
const LAST_NUMBERS = { block: [10, 21, 31, 42], upper: [9, 18, 30], box: [34, 34, 58, 73] };

function sideOfBlock(name) {
  const named = Object.keys(NAMED_BLOCKS).find((side) => NAMED_BLOCKS[side].test(name));
  if (named) return Number(named);
  const isBox = name.startsWith('Loge');
  const number = isBox ? Number(name.slice(5)) : Number(name) % 100;
  const kind = name.startsWith('3') ? 'upper' : 'block';
  return LAST_NUMBERS[isBox ? 'box' : kind].findIndex((last) => number <= last);
}

/** Decks of the plan. */
const [LOWER, MIDDLE, BOXES, UPPER] = [0, 1, 2, 3];
const isSouthUpper = (name) => /^31\d$/.test(name);
const isDeck = (number) => (name, x, z, deck) => deck === number;
const between = (front, back) => (blocks, length) => fitBetween(blocks, front, back, length);

/** First row of the upper tiers, and depth of the East and West ones compared with the plan. */
const UPPER_FRONT = 35.2;
const UPPER_DEPTH = 1.12;

/**
 * Before the works of 2023–2026 at the north end. Blocks come from the ticket plan; depths and
 * heights come from pictures.
 */
export const manchesterBlue = stadiumFromPlan({
  key: 'manchester-blue',
  country: 'en',
  city: 'Manchester Blue',
  officialCapacity: 53400,

  sides: ['East', 'South', 'West', 'North'],
  endSides: [SOUTH, NORTH],
  endSidesLabel: 'South et North',
  homeSide: SOUTH,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#6cabdd',
  accentAlt: '#1c2c5b',
  screenColor: '#14234a',
  seatColorAt: ({ side, tier }) => (side === WEST && tier === 1 ? 0x2a6db5 : 0x3287cf),
  wallColor: 0xb9bdc1,
  crowdColors: [0x6cabdd, 0x6cabdd, 0x8fc3ea, 0x1c2c5b, 0xf0f0f2, 0x24262c, 0x3b3f48, 0x5c6270],
  defaultText: 'MANCHESTER',
  openingTifo: [
    { pattern: 'stripes', zone: `s${SOUTH}`, tier: 'all', colors: [sky, white, sky], count: 13 },
    {
      pattern: 'text',
      zone: `s${EAST}`,
      tier: '2',
      colors: [navy, sky, white],
      text: 'MANCHESTER',
    },
  ],

  grassHalfSize: [58, 39],
  walkLimits: [59, 39.6],
  apronHalfSize: [78, 58],
  apronColor: 0x5d6064,
  dronePosition: [-150, 104, 150],
  screens: [
    { t: 7.5, mount: 'hanging', offset: 38, height: 27, width: 9 },
    { t: 3.5, mount: 'hanging', offset: 38, height: 27, width: 9 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 92, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 46,
  },
  surroundingsOffset: 40,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 90,
  planMargin: 3,
  rowDepth: 0.76,
  seatPitch: 0.48,
  aisleHalfWidth: 0.58,
  frontRow: [
    [-42, -41.6],
    [0, -42.4],
    [42, -41.6],
    [51, -38.4],
    [57.4, -32],
    [60.4, -22],
    [61.2, 0],
    [60.4, 22],
    [57.4, 32],
    [51, 38.4],
    [42, 41.6],
    [0, 42.4],
    [-42, 41.6],
    [-51, 38.4],
    [-57.4, 32],
    [-60.4, 22],
    [-61.2, 0],
    [-60.4, -22],
    [-57.4, -32],
    [-51, -38.4],
  ],
  landmarks: [
    [0, -42.4],
    [54.4, -35.4],
    [61.2, 0],
    [54.4, 35.4],
    [0, 42.4],
    [-54.4, 35.4],
    [-61.2, 0],
    [-54.4, -35.4],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(LOWER),
      arrange: between(0, 23.4),
      baseHeight: 0.9,
      slope: 0.24,
      curvature: 0.0016,
    },
    {
      tier: 1,
      includes: isDeck(MIDDLE),
      arrange: between(21.6, 35),
      hasLedBand: true,
      baseHeight: 11.8,
      slope: 0.35,
      curvature: 0.003,
      vomitoryRow: 5,
    },
    // Boxes and lounges: two rows in front of the glass.
    {
      tier: 1,
      includes: isDeck(BOXES),
      arrange: between(36, 37.6),
      baseHeight: 19.8,
      slope: 0.4,
    },
    {
      tier: 2,
      includes: (name, x, z, deck) => deck === UPPER && !isSouthUpper(name),
      arrange: (blocks, length) =>
        alignFront(scaleDepth(alignFront(blocks, 0, length), UPPER_DEPTH), UPPER_FRONT, length),
      baseHeight: 24,
      wallsFrom: 23,
      slope: 0.44,
      curvature: 0.003,
      vomitoryRow: 5,
    },
    {
      tier: 2,
      includes: (name, x, z, deck) => deck === UPPER && isSouthUpper(name),
      arrange: between(UPPER_FRONT, 57),
      hasLedBand: true,
      baseHeight: 24,
      wallsFrom: 23,
      slope: 0.44,
      curvature: 0.002,
      vomitoryRow: 5,
    },
  ],
});
