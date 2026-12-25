import { stackRings } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#c4122f', '#111111', '#0b4ea2'];
const [red, black, blue] = palette;

const ROSSO = 0;
const VERDE = 1;
const ARANCIO = 2;
const BLU = 3;

/** The rings of the ticket plan make three continuous tiers; Arancio has no third one. */
const isDeck =
  (...numbers) =>
  (name, x, z, deck) =>
    numbers.includes(deck);
const stack = (decks, offset) => (blocks, length) =>
  stackRings(
    decks.map((number) => blocks.filter(({ deck }) => deck === number)),
    { offset, gap: 0.9, length },
  );
/** Where the balconies start, in metres behind the first row. */
const MIDDLE_FRONT = 19;
const UPPER_FRONT = 38;

/** Each stand has the colour of its name. The corners of the first tier go with the long sides. */
const SEAT_COLORS = {
  [ROSSO]: 0xc4202c,
  [VERDE]: 0x1f8a63,
  [ARANCIO]: 0xe2702f,
  [BLU]: 0x1f57b0,
};
const FIRST_TIER_CORNER = 32;
function standOf({ z, side, tier }) {
  if (tier > 0) return side;
  if (Math.abs(z) > FIRST_TIER_CORNER) return z < 0 ? ROSSO : ARANCIO;
  return side;
}

/** The ticket plan is a sketch: its rings were brought together from the pictures. */
export const milan = stadiumFromPlan({
  key: 'milan',
  country: 'it',
  city: 'Milan',
  officialCapacity: 75817,

  sides: ['Rosso', 'Verde', 'Arancio', 'Blu'],
  endSides: [VERDE, BLU],
  endSidesLabel: 'Verde et Blu',
  homeSide: BLU,
  benchSide: -1,

  palette,
  accent: '#c4122f',
  accentAlt: '#0b4ea2',
  screenColor: '#1b1d22',
  seatColorAt: (seat) => SEAT_COLORS[standOf(seat)],
  wallColor: 0xb9b5a8,
  crowdColors: [0xc4122f, 0xc4122f, 0x0b4ea2, 0x0b4ea2, 0x17181b, 0x24262c, 0xf0f0f2, 0x5c6270],
  boards: ['CURVA SUD', 'MILANO', 'CURVA NORD'],
  defaultText: 'MILANO',
  openingTifo: [
    { pattern: 'stripes', zone: `s${BLU}`, tier: 'all', colors: [red, black, red], count: 13 },
    { pattern: 'stripes', zone: `s${VERDE}`, tier: 'all', colors: [blue, black, blue], count: 13 },
  ],

  grassHalfSize: [58.5, 38.6],
  walkLimits: [60, 40],
  apronHalfSize: [80, 58],
  apronColor: 0x8c8a84,
  dronePosition: [-150, 96, 150],
  screens: [{ t: 4.5, mount: 'hanging', offset: 18, height: 43.5, width: 14 }],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 78, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 60,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 48,
  buildRoof,
  buildSurroundings,

  plan,
  seatPitch: 0.46,
  planReach: 105,
  planDepthScale: 1.122,
  rowDepth: 0.74,
  aisleHalfWidth: 0.56,
  planMargin: 2,
  frontRow: [
    [-49, -41],
    [49, -41],
    [56, -38.6],
    [61, -34],
    [62.8, -28],
    [62.8, 31],
    [61, 37],
    [56, 41],
    [49, 42.6],
    [-49, 42.6],
    [-56, 41],
    [-61, 37],
    [-62.8, 31],
    [-62.8, -28],
    [-61, -34],
    [-56, -38.6],
  ],
  landmarks: [
    [0, -41],
    [58.6, -36.4],
    [62.8, 0],
    [58.6, 39],
    [0, 42.6],
    [-58.6, 39],
    [-62.8, 0],
    [-58.6, -36.4],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(0, 1, 2),
      arrange: stack([0, 1, 2], 0),
      baseHeight: 1.6,
      slope: 0.37,
      curvature: 0.002,
      vomitoryRow: 12,
    },
    {
      tier: 1,
      includes: isDeck(3, 4),
      arrange: stack([3, 4], MIDDLE_FRONT),
      hasLedBand: true,
      baseHeight: 14.2,
      slope: 0.52,
      curvature: 0.001,
      vomitoryRow: 8,
    },
    {
      tier: 2,
      includes: isDeck(5, 6),
      arrange: stack([5, 6], UPPER_FRONT),
      baseHeight: 31,
      wallsFrom: 29.6,
      slope: 0.6,
      curvature: 0.001,
    },
  ],
});
