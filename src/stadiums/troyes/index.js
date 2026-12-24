import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#0b6fb8', '#ffffff', '#10233f'];
const [blue, white, navy] = palette;

const VITOUX = 0;
const CHAMPAGNE = 1;
const HONNEUR = 2;
const SEINE = 3;

/** Both tiers use the same letters: only the place of a block tells them apart. */
const SIDE_BY_LETTER = {
  ...Object.fromEntries([...'EFGHIJK'].map((letter) => [letter, VITOUX])),
  ...Object.fromEntries([...'MNO'].map((letter) => [letter, CHAMPAGNE])),
  ...Object.fromEntries([...'ABCD'].map((letter) => [letter, SEINE])),
};
const sideOfBlock = (name) => SIDE_BY_LETTER[name] ?? HONNEUR;

/** The Honneur stand turns the corners: distance to the quarter circle between its two tiers. */
const CORNER_START = 53;
const TIER_LIMIT = { x: 73, top: -54, z: 54.4 };
function isUpper(name, x, z) {
  const side = sideOfBlock(name);
  if (side === VITOUX) return z < TIER_LIMIT.top;
  if (side !== HONNEUR) return Math.abs(x) > TIER_LIMIT.x;
  if (Math.abs(x) < CORNER_START) return z > TIER_LIMIT.z;
  const reachX = (Math.abs(x) - CORNER_START) / (TIER_LIMIT.x - CORNER_START);
  const reachZ = (z - 37) / (TIER_LIMIT.z - 37);
  return Math.hypot(reachX, reachZ) > 1;
}

const BLUE_SEAT = 0x2457a6;
const BROWN_SEAT = 0xa9683c;
const ORANGE_SEAT = 0xe08a1e;
const GREEN_SEAT = 0x1f5a4c;

function seatColorAt(seat) {
  const fromMiddle = Math.abs(seat.x);
  if (seat.side === CHAMPAGNE) return GREEN_SEAT;
  if (seat.side === VITOUX) return fromMiddle < 31 ? BROWN_SEAT : BLUE_SEAT;
  if (seat.side === HONNEUR) {
    if (seat.tier === 2) return fromMiddle < 30 ? BROWN_SEAT : BLUE_SEAT;
    if (fromMiddle < 5) return ORANGE_SEAT;
  }
  return BLUE_SEAT;
}

/** The ticket plan is a sketch: the stands were brought closer to the pitch from the pictures. */
export const troyes = stadiumFromPlan({
  key: 'troyes',
  country: 'fr',
  city: 'Troyes',
  officialCapacity: 20400,

  sides: ['Vitoux', 'Champagne', 'Honneur', 'Seine'],
  endSides: [CHAMPAGNE, SEINE],
  endSidesLabel: 'Champagne et Seine',
  homeSide: CHAMPAGNE,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#0b6fb8',
  accentAlt: '#10233f',
  screenColor: '#06284a',
  seatColorAt,
  wallColor: 0xc4c6c8,
  crowdColors: [0x0b6fb8, 0x0b6fb8, 0x2c86c8, 0x10233f, 0xf0f0f2, 0xf0f0f2, 0x24262c, 0x5c6270],
  boards: ['ALLEZ TROYES', 'TROYES', "ICI C'EST TROYES"],
  defaultText: 'TROYES',
  openingTifo: [
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [blue, white, blue], count: 11 },
    { pattern: 'text', zone: 's0', tier: 'all', colors: [blue, white, navy], text: 'TROYES' },
    { pattern: 'checkers', zone: 's3', tier: 'all', colors: [blue, white, navy], count: 10 },
  ],

  grassHalfSize: [57, 38],
  walkLimits: [59.4, 39.8],
  apronHalfSize: [92, 80],
  apronColor: 0x6d6e70,
  dronePosition: [-92, 84, 104],
  screens: [{ t: 4.5, mount: 'hanging', offset: 23, height: 16.2, width: 4.2 }],
  landscape: {
    trees: { count: 2200, clearance: 26, spread: 330, isFree: isFreeForTrees },
    podiumWidth: 14,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 26,
  buildRoof,
  buildSurroundings,

  plan,
  planDepthScale: 1,
  rowDepth: 0.8,
  aisleHalfWidth: 0.56,
  frontRow: [
    [-61.3, -42],
    [60.6, -42],
    [60.6, 35.5],
    [54, 41.6],
    [-54.8, 41.6],
    [-61.3, 35.5],
  ],
  landmarks: [
    [0, -42],
    [60.6, -42],
    [60.6, 0],
    [57.4, 38.6],
    [0, 41.6],
    [-58, 38.6],
    [-61.3, 0],
    [-61.3, -42],
  ],
  levels: [
    {
      tier: 0,
      includes: (...block) => !isUpper(...block),
      baseHeight: 1.3,
      slope: 0.38,
      aisleVomitories: [6, null],
    },
    ...[VITOUX, CHAMPAGNE, HONNEUR, SEINE].map((side) => ({
      tier: 2,
      side,
      hasLedBand: true,
      includes: (...block) => isUpper(...block) && sideOfBlock(block[0]) === side,
      baseHeight: side === CHAMPAGNE ? 7.4 : 8.4,
      slope: 0.5,
      aisleVomitories: [3, null],
    })),
  ],
});
