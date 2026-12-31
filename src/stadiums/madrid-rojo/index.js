import { fitBetween } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#c8102e', '#ffffff', '#1b2a5c'];
const [red, white, blue] = palette;

const ESTE = 0;
const SUR = 1;
const OESTE = 2;
const NORTE = 3;

/** Decks of the plan: the upper stand of the Oeste side has three of its own. */
const [LEVEL_1, LEVEL_2, BOXES, LEVEL_3, LEVEL_4, OESTE_3, OESTE_4, OESTE_5] = [
  0, 1, 2, 3, 4, 5, 6, 7,
];
const isDeck =
  (...numbers) =>
  (name, x, z, deck) =>
    numbers.includes(deck);
const between = (front, back) => (blocks, length) => fitBetween(blocks, front, back, length);

const AISLE_WIDTH = 1.1;
/** First row of the upper stands, and the passage in the middle of them. */
const UPPER_FRONT = 36.6;
const PASSAGE = { front: 41.4, back: 42.4 };
/** The ring gets shallower at both ends, where the screens stand. */
const isRingEnd = ({ name }) => ['413', '414', '438', '439'].includes(name);

/** Shallow decks: every block goes from the first row to the last, without slanted edges. */
const straighten = (blocks, front, back) =>
  blocks.map((block) => {
    const offsets = block.polygon.map(([, offset]) => offset);
    const middle = (Math.min(...offsets) + Math.max(...offsets)) / 2;
    const polygon = block.polygon.map(([along, offset]) => [along, offset < middle ? front : back]);
    return { ...block, polygon };
  });

function arrangeUpperRing(blocks, length) {
  const decks = [LEVEL_3, LEVEL_4].map((number) => blocks.filter(({ deck }) => deck === number));
  return [
    ...straighten(decks[0], UPPER_FRONT, PASSAGE.front),
    ...fitBetween(
      decks[1].filter((block) => !isRingEnd(block)),
      PASSAGE.back,
      58,
      length,
    ),
    ...straighten(decks[1].filter(isRingEnd), PASSAGE.back, 48.6),
  ];
}

/** The 500s keep the shape of the plan, deeper in the middle and with stairwells between them. */
function arrangeUpperOeste(blocks) {
  const decks = [OESTE_3, OESTE_4, OESTE_5].map((number) =>
    blocks.filter(({ deck }) => deck === number),
  );
  return [
    ...straighten(decks[0], UPPER_FRONT, PASSAGE.front),
    ...straighten(decks[1], PASSAGE.back, 50.6),
    ...decks[2],
  ];
}

const UPPER_TIER = {
  tier: 2,
  aisleWidth: AISLE_WIDTH,
  baseHeight: 28.8,
  wallsFrom: 27.6,
  slope: 0.47,
};

/** Blocks come from the ticket plan; the size of the roof from its engineers; heights from photos. */
export const madridRojo = stadiumFromPlan({
  key: 'madrid-rojo',
  country: 'es',
  officialCapacity: 70813,

  sides: ['Lateral Este', 'Fondo Sur', 'Lateral Oeste', 'Fondo Norte'],
  endSides: [SUR, NORTE],
  endSidesLabel: 'Fondo Norte et Sur',
  homeSide: SUR,
  benchSide: 1,

  palette,
  accent: '#c8102e',
  accentAlt: '#1b2a5c',
  screenColor: '#1a2550',
  seatColor: 0xb3202c,
  wallColor: 0xd2cfc9,
  crowdColors: [0xc8102e, 0xc8102e, 0xa50d26, 0xf4f4f6, 0xf4f4f6, 0x1b2a5c, 0x24262c, 0x5c6270],
  defaultText: 'MADRID ROJO',
  openingTifo: [
    { pattern: 'stripes', zone: `s${SUR}`, tier: 'all', colors: [red, white, red], count: 15 },
    { pattern: 'text', zone: `s${ESTE}`, tier: '1', colors: [red, white, blue], text: 'MADRID' },
  ],

  grassHalfSize: [57.5, 39.4],
  walkLimits: [59, 40.4],
  apronHalfSize: [84, 66],
  apronColor: 0x4f8a45,
  dronePosition: [-150, 116, 170],
  // At both ends of the upper ring, and in the opening behind block 426.
  screens: [
    { t: 3.45, mount: 'hanging', offset: 53, height: 41.8, width: 13 },
    { t: 5.72, mount: 'hanging', offset: 53, height: 41.8, width: 13 },
    { t: 0.5, mount: 'hanging', offset: 57, height: 45.4, width: 9 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 900, clearance: 80, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 60,
  },
  surroundingsOffset: 64,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 100,
  planMargin: 3,
  rowDepth: 0.8,
  seatPitch: 0.533,
  aisleHalfWidth: 0.55,
  frontRow: [
    [-50, -42.6],
    [0, -43.6],
    [50, -42.6],
    [55, -40],
    [57.6, -36],
    [61, -20],
    [62.4, 0],
    [61, 20],
    [57.6, 37],
    [55.6, 41.6],
    [52, 44],
    [-52, 44],
    [-55.6, 41.6],
    [-57.6, 37],
    [-61, 20],
    [-62.4, 0],
    [-61, -20],
    [-57.6, -36],
    [-55, -40],
  ],
  landmarks: [
    [0, -43.6],
    [55, -40],
    [62.4, 0],
    [55.6, 41.6],
    [0, 44],
    [-55.6, 41.6],
    [-62.4, 0],
    [-55, -40],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(LEVEL_1),
      arrange: between(0, 25),
      aisleWidth: AISLE_WIDTH,
      baseHeight: 1.2,
      slope: 0.25,
      curvature: 0.003,
    },
    {
      tier: 1,
      includes: isDeck(LEVEL_2),
      arrange: between(23.4, 36.6),
      aisleWidth: AISLE_WIDTH,
      hasLedBand: true,
      baseHeight: 15,
      wallsFrom: 13.8,
      slope: 0.42,
    },
    // Two rows on the balcony of the boxes, all around the stadium.
    {
      tier: 2,
      includes: isDeck(BOXES),
      arrange: between(35.6, 37.2),
      baseHeight: 24.4,
      wallsFrom: 23.4,
      slope: 0.4,
    },
    {
      ...UPPER_TIER,
      includes: isDeck(LEVEL_3, LEVEL_4),
      arrange: arrangeUpperRing,
      vomitoryRow: 12,
      vomitorySpacing: 1,
    },
    {
      ...UPPER_TIER,
      side: OESTE,
      includes: isDeck(OESTE_3, OESTE_4, OESTE_5),
      arrange: arrangeUpperOeste,
      slope: 0.5,
    },
  ],
});
