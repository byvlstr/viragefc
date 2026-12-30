import { fitBetween, limitDepth, stackRings } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForBuildings, isFreeForTrees } from './surroundings.js';

const palette = ['#ffffff', '#1e3f94', '#e3b23c'];
const [white, blue, gold] = palette;

const ESTE = 0;
const SUR = 1;
const NORTE = 3;

/** The seven rings of the ticket plan make three continuous tiers. */
const isDeck =
  (...numbers) =>
  (name, x, z, deck) =>
    numbers.includes(deck);
const stack = (decks, offset) => (blocks, length) =>
  stackRings(
    decks.map((number) => blocks.filter(({ deck }) => deck === number)),
    { offset, gap: 0.9, length },
  );
/** The plan draws aisles twice as wide as this, in metres. */
const AISLE_WIDTH = 1.1;
/** From the rows behind these offsets, the balcony above would hide the other side of the pitch. */
const LOWER_BACK = 21.5;
const MIDDLE_BACK = 35.7;
const upTo = (limit, arrange) => (blocks, length) => limitDepth(arrange(blocks, length), limit);
/** Where the balconies start, in metres behind the first row. */
const MIDDLE_FRONT = 17;
const UPPER_FRONT = 30;
/** The top of the Este stand is a balcony of its own. */
const isEsteTop = (name, x, z, deck) => deck >= 6 && z < -85 && Math.abs(x) < 80;
const ESTE_TOP = { front: 44.6, back: 60.2 };

/** The ticket plan is a sketch: depths were reduced to match the capacity. */
export const madrid = stadiumFromPlan({
  key: 'madrid',
  country: 'es',
  officialCapacity: 83186,

  sides: ['Este', 'Fondo Sur', 'Oeste', 'Fondo Norte'],
  endSides: [SUR, NORTE],
  endSidesLabel: 'Fondo Norte et Sur',
  homeSide: SUR,
  benchSide: -1,

  palette,
  accent: '#1e3f94',
  accentAlt: '#14213f',
  screenColor: '#0a1c44',
  seatColor: 0x1d3f86,
  aisleColor: 0xc87d55,
  wallColor: 0xb9bcc0,
  crowdColors: [0xf4f4f6, 0xf4f4f6, 0xf4f4f6, 0xe2e4ea, 0x1e3f94, 0x24262c, 0x4a4f5c, 0x8a6f4a],
  defaultText: 'MADRID',
  openingTifo: [
    { pattern: 'stripes', zone: `s${SUR}`, tier: 'all', colors: [white, blue, white], count: 13 },
    { pattern: 'text', zone: 's2', tier: '2', colors: [blue, white, gold], text: 'MADRID' },
    { pattern: 'checkers', zone: `s${NORTE}`, tier: 'all', colors: [white, blue, gold], count: 12 },
  ],

  grassHalfSize: [57, 38],
  walkLimits: [58.6, 40.2],
  apronHalfSize: [76, 58],
  apronColor: 0x4c5056,
  dronePosition: [-112, 118, 168],
  screens: [],
  landscape: {
    city: {
      clearance: [160, 145],
      isFree: isFreeForBuildings,
      facade: 'plainFacade',
      roofColor: 0xa9654c,
      storeys: [4, 9],
    },
    trees: { count: 900, isFree: isFreeForTrees },
  },
  surroundingsOffset: 63,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  seatPitch: 0.4815,
  planReach: 105,
  planDepthScale: 1.065,
  rowDepth: 0.741,
  aisleHalfWidth: 0.59,
  landmarks: [
    [0, -43],
    [55, -40],
    [60.5, 0],
    [55, 38],
    [0, 40],
    [-55, 38],
    [-60.5, 0],
    [-55, -40],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(1, 2),
      aisleWidth: AISLE_WIDTH,
      arrange: upTo(LOWER_BACK, stack([1, 2], 0)),
      baseHeight: 1.2,
      slope: 0.27,
      curvature: 0.0035,
    },
    {
      tier: 1,
      includes: isDeck(3, 4),
      aisleWidth: AISLE_WIDTH,
      arrange: upTo(MIDDLE_BACK, stack([3, 4], MIDDLE_FRONT)),
      hasLedBand: true,
      baseHeight: 15,
      slope: 0.42,
      vomitoryRow: 9,
    },
    {
      tier: 2,
      includes: (name, x, z, deck) => deck >= 5 && !isEsteTop(name, x, z, deck),
      aisleWidth: AISLE_WIDTH,
      arrange: stack([5, 6], UPPER_FRONT),
      hasLedBand: true,
      baseHeight: 27.9,
      slope: 0.5,
      curvature: 0.001,
      vomitoryRow: 15,
      vomitorySpacing: 1,
    },
    {
      tier: 2,
      side: ESTE,
      includes: isEsteTop,
      aisleWidth: AISLE_WIDTH,
      arrange: (blocks, length) => fitBetween(blocks, ESTE_TOP.front, ESTE_TOP.back, length),
      hasLedBand: true,
      baseHeight: 42,
      wallsFrom: 40.8,
      slope: 0.42,
    },
  ],
});
