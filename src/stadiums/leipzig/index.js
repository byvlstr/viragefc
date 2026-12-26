import { alignFront, fitBetween } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#dd0b2f', '#ffffff', '#0c1f45'];
const [red, white, navy] = palette;

const SEKTOR_A = 0;
const SEKTOR_B = 1;
const SEKTOR_C = 2;
const SEKTOR_D = 3;

/** Blocks turn clockwise from the middle of Sektor C, 1 to 35; 100 more in the upper tier. */
function sideOfBlock(name) {
  if (name === 'Sky Boxes') return SEKTOR_A;
  const number = Number(name) % 100;
  if (Number(name) > 100) return number > 12 && number < 26 ? SEKTOR_A : SEKTOR_C;
  if (number < 3.15 || number > 32.15) return SEKTOR_C;
  if (number < 13.15) return SEKTOR_D;
  return number < 24.15 ? SEKTOR_A : SEKTOR_B;
}

/** First row of the terrace of the lounges. */
const LOUNGE_FRONT = 23.4;

const [LOWER, BOXES, UPPER] = [0, 1, 2];
const isDeck = (number) => (name, x, z, deck) => deck === number;
/** Pale padded seats in the middle of Sektor A, just below the lounges. */
const isBusinessSeat = ({ side, tier, row, x }) =>
  side === SEKTOR_A && tier === 0 && row >= 14 && Math.abs(x) < 38;

/** Blocks come from the ticket plan; depths and heights come from pictures. */
export const leipzig = stadiumFromPlan({
  key: 'leipzig',
  country: 'de',
  city: 'Leipzig',
  officialCapacity: 47800,

  sides: ['Sektor A', 'Sektor B', 'Sektor C', 'Sektor D'],
  endSides: [SEKTOR_B, SEKTOR_D],
  endSidesLabel: 'Sektor B et Sektor D',
  homeSide: SEKTOR_B,
  benchSide: -1,
  sideOfBlock,

  palette,
  accent: '#dd0b2f',
  accentAlt: '#0c1f45',
  screenColor: '#0c1f45',
  seatColorAt: (seat) => (isBusinessSeat(seat) ? 0xe3d3cf : 0xc2242b),
  wallColor: 0xb4b7ba,
  crowdColors: [0xdd0b2f, 0xdd0b2f, 0xf0f0f2, 0xf0f0f2, 0xf0f0f2, 0x0c1f45, 0x24262c, 0x5c6270],
  defaultText: 'LEIPZIG',
  openingTifo: [
    {
      pattern: 'stripes',
      zone: `s${SEKTOR_B}`,
      tier: 'all',
      colors: [red, white, navy],
      count: 13,
    },
    {
      pattern: 'text',
      zone: `s${SEKTOR_C}`,
      tier: '2',
      colors: [white, red, navy],
      text: 'LEIPZIG',
    },
  ],

  grassHalfSize: [57.6, 38.2],
  walkLimits: [58.6, 39],
  apronHalfSize: [82, 60],
  apronColor: 0x8f8f8b,
  dronePosition: [168, 96, 110],
  screens: [
    { mount: 'freestanding', position: [93, 0], height: 21, width: 12.5 },
    { mount: 'freestanding', position: [-93, 0], height: 21, width: 12.5 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1900, clearance: 106, spread: 180, isFree: isFreeForTrees },
    podiumWidth: 14,
  },
  surroundingsOffset: 58,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 100,
  planMargin: 3,
  rowDepth: 0.8,
  aisleHalfWidth: 0.52,
  frontRow: [
    [-46, -43.2],
    [0, -43.8],
    [46, -43.2],
    [54.6, -40],
    [60.8, -33.4],
    [64.2, -24],
    [65.2, 0],
    [64.2, 24],
    [60.8, 33.4],
    [54.6, 40],
    [46, 43.2],
    [0, 43.8],
    [-46, 43.2],
    [-54.6, 40],
    [-60.8, 33.4],
    [-64.2, 24],
    [-65.2, 0],
    [-64.2, -24],
    [-60.8, -33.4],
    [-54.6, -40],
  ],
  landmarks: [
    [0, -43.8],
    [57.8, -36.8],
    [65.2, 0],
    [57.8, 36.8],
    [0, 43.8],
    [-57.8, 36.8],
    [-65.2, 0],
    [-57.8, -36.8],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(LOWER),
      arrange: (blocks, length) => alignFront(blocks, 0, length),
      baseHeight: 0.9,
      slope: 0.31,
      curvature: 0.0022,
      vomitoryRow: 15,
    },
    {
      tier: 1,
      side: SEKTOR_A,
      includes: isDeck(BOXES),
      arrange: (blocks, length) => fitBetween(blocks, LOUNGE_FRONT, 26.6, length),
      baseHeight: 14.6,
      wallsFrom: 14,
      slope: 0.4,
    },
    {
      tier: 2,
      includes: isDeck(UPPER),
      arrange: (blocks, length) => fitBetween(blocks, 28.6, 52.6, length),
      hasLedBand: true,
      baseHeight: 18,
      wallsFrom: 16.9,
      slope: 0.42,
      curvature: 0.0024,
      vomitoryRow: 8,
    },
  ],
});
