import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#5b2a91', '#ffffff', '#1d1430'];
const [violet, white, dark] = palette;

const NORD = 0;
const BRICE_TATON = 1;
const JUST_FONTAINE = 2;
const REVAULT = 3;

/** First and last block number of each side; the north side is everything else. */
const between = (first, last) => (name) => Number(name) >= first && Number(name) <= last;
const isWest = (name) => between(4, 13)(name) || name === '15';
const isEast = between(26, 35);
const isSouth = (name) => between(1, 3)(name) || between(37, 43)(name);
const isBalcony = between(40, 43);

const sideOfBlock = (name) => {
  if (isSouth(name)) return JUST_FONTAINE;
  if (isEast(name)) return BRICE_TATON;
  return isWest(name) ? REVAULT : NORD;
};

/** A quarter of the first row, the same in the four corners, and its centre. */
const FRONT_QUARTER = [
  [0, 44.8],
  [26, 44.7],
  [32.2, 44.2],
  [38.6, 42.7],
  [44.7, 40],
  [50.3, 36.3],
  [55.2, 31.7],
  [59.5, 26.4],
  [62.9, 20.3],
  [65.4, 13.8],
  [66.7, 7],
  [67.1, 0],
];
const mirror = (signX, signZ) => FRONT_QUARTER.map(([x, z]) => [0.9 + signX * x, 0.7 + signZ * z]);
/** Clockwise from the middle of the north side. */
const frontRow = [
  ...mirror(1, -1).slice(0, -1),
  ...mirror(1, 1).reverse().slice(0, -1),
  ...mirror(-1, 1).slice(0, -1),
  ...mirror(-1, -1).reverse().slice(0, -1),
];

/** First violet row at the top of the ring; the rows below are grey. */
const FIRST_VIOLET_ROW = 24;
const GREYS = [0xa3a4aa, 0x94959c, 0xb4b5ba];

function seatColorAt(seat) {
  if (seat.tier === 0 && seat.row >= FIRST_VIOLET_ROW) return 0x4b2d78;
  const random = Math.abs(Math.sin(seat.row * 12.99 + seat.number * 78.23 + seat.block * 37.7));
  if (random > 0.985) return 0x6f4fa0;
  return GREYS[Math.floor(random * 997) % GREYS.length];
}

/**
 * The ticket plan draws the stands too far from the pitch: they were brought closer, by 24 % along
 * the pitch and 17 % across, from the pictures.
 */
export const toulouse = stadiumFromPlan({
  key: 'toulouse',
  country: 'fr',
  city: 'Toulouse',
  officialCapacity: 33150,

  sides: ['Honneur Nord', 'Brice Taton', 'Just Fontaine', 'Revault'],
  endSides: [BRICE_TATON, REVAULT],
  endSidesLabel: 'Brice Taton et Revault',
  homeSide: BRICE_TATON,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#5b2a91',
  accentAlt: '#1d1430',
  screenColor: '#24103f',
  seatColorAt,
  wallColor: 0xc6c7ca,
  crowdColors: [0x5b2a91, 0x5b2a91, 0x4a2178, 0x7c54b0, 0xf0f0f2, 0xf0f0f2, 0x24262c, 0x5c6270],
  boards: ['ALLEZ TOULOUSE', 'TOULOUSE', 'ALLEZ LES VIOLETS'],
  defaultText: 'TOULOUSE',
  openingTifo: [
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [violet, white, violet], count: 13 },
    {
      pattern: 'text',
      zone: 's0',
      tier: 'all',
      colors: [violet, white, dark],
      text: 'TOULOUSE',
    },
    { pattern: 'checkers', zone: 's3', tier: 'all', colors: [violet, white, dark], count: 12 },
  ],

  grassHalfSize: [58.5, 38.6],
  walkLimits: [63.5, 41.5],
  apronHalfSize: [78, 62],
  apronColor: 0x77787a,
  dronePosition: [-128, 92, 62],
  screens: [
    { t: 2.86, mount: 'hanging', offset: 30.5, height: 17.4, width: 9 },
    { t: 6.86, mount: 'hanging', offset: 30.5, height: 17.4, width: 9 },
  ],
  landscape: { trees: { count: 1700, clearance: 26, spread: 380, isFree: isFreeForTrees } },
  surroundingsOffset: 34,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planDepthScale: 1.154,
  rowDepth: 0.741,
  aisleHalfWidth: 0.63,
  frontRow,
  landmarks: [
    [0, -44],
    [50, -37],
    [67, 0],
    [50, 37],
    [0, 45],
    [-50, 37],
    [-67, 0],
    [-50, -37],
  ],
  levels: [
    {
      tier: 0,
      includes: (name) => !isBalcony(name),
      baseHeight: 1,
      slope: 0.2,
      curvature: 0.0016,
      aisleVomitories: [12, null, 20, null],
    },
    {
      tier: 2,
      side: JUST_FONTAINE,
      hasLedBand: true,
      hasBoxesBelow: true,
      boxesPosition: 4.35,
      frontQuantile: 0.3,
      includes: isBalcony,
      baseHeight: 9.8,
      slope: 0.4,
    },
  ],
});
