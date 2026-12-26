import { fitBetween } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#e1000f', '#16171a', '#ffffff'];
const [red, black, white] = palette;

const MAIN = 0;
const OST = 1;
const GEGEN = 2;
const NORDWEST = 3;

/** Decks of the plan. */
const [LOWER, BALCONY, UPPER, LOUNGES] = [0, 1, 2, 3];
/** Corners of the first row on the plan: the sides meet along the diagonals that start there. */
const CORNER = { x: 71, z: 49 };

const isNordwest = (x, z) => -x - CORNER.x > Math.abs(z) - CORNER.z;

/** Balcony of the lounges, only above the lower tier of the main stand. */
const MAIN_BALCONY = ['42I', '42H', '42G', 'Balkon VIP', '14G', '14H'];
const isMainBalcony = (name) => MAIN_BALCONY.includes(name);
const between = (front, back) => (blocks, length) => fitBetween(blocks, front, back, length);

const ROW_DEPTH = 0.77;
/** Standing places are closer to each other than seats, on the same slope. */
const STANDING = { seatPitch: 0.42, rowDepth: 0.66 };
function asStanding({ slope, curvature, ...tier }) {
  const share = STANDING.rowDepth / ROW_DEPTH;
  return { ...tier, ...STANDING, slope: slope * share, curvature: curvature * share ** 2 };
}

/** Rows of the main stand stop under the balcony; the others go up to the lounges. */
const LOWER_BACK = 26;
const MAIN_LOWER_BACK = 20;
const isMain = ({ name }) => /^(42[DEF]|2A|4[BC]|6[DE]|8F|14[DEF])$/.test(name);
function arrangeLowerTier(blocks, length) {
  const main = blocks.filter(isMain);
  const others = blocks.filter((block) => !isMain(block));
  return [
    ...fitBetween(main, 0, MAIN_LOWER_BACK, length),
    ...fitBetween(others, 0, LOWER_BACK, length),
  ];
}

const LOWER_TIER = {
  tier: 0,
  arrange: arrangeLowerTier,
  baseHeight: 1.1,
  slope: 0.27,
  curvature: 0.0014,
  vomitoryRow: 14,
};
const UPPER_TIER = {
  tier: 2,
  arrange: between(30.6, 50.1),
  hasLedBand: true,
  baseHeight: 20.4,
  wallsFrom: 19.2,
  slope: 0.42,
  curvature: 0.0022,
  vomitoryRow: 9,
  vomitorySpacing: 1,
};

/** Blocks come from the ticket plan; heights come from pictures. */
export const frankfurt = stadiumFromPlan({
  key: 'frankfurt',
  country: 'de',
  officialCapacity: 60100,

  sides: ['Haupttribüne', 'Ostkurve', 'Gegentribüne', 'Nordwestkurve'],
  endSides: [OST, NORDWEST],
  endSidesLabel: 'Ostkurve et Nordwestkurve',
  homeSide: NORDWEST,
  benchSide: 1,

  palette,
  accent: '#e1000f',
  accentAlt: '#16171a',
  screenColor: '#17181b',
  seatColorAt: () => 0x25272b,
  wallColor: 0xa9aaa8,
  crowdColors: [0x16171a, 0x16171a, 0x24262c, 0xe1000f, 0xc00a16, 0xf0f0f2, 0xf0f0f2, 0x5c6270],
  defaultText: 'FRANKFURT',
  openingTifo: [
    {
      pattern: 'stripes',
      zone: `s${NORDWEST}`,
      tier: 'all',
      colors: [red, black, white],
      count: 13,
    },
    {
      pattern: 'text',
      zone: `s${GEGEN}`,
      tier: '2',
      colors: [red, white, black],
      text: 'FRANKFURT',
    },
  ],

  grassHalfSize: [58, 39],
  walkLimits: [59.6, 40.4],
  apronHalfSize: [82, 64],
  apronColor: 0x4f8a45,
  dronePosition: [150, 104, 116],
  // The giant screens are on the cube above the centre spot, drawn with the roof.
  screens: [],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 3000, clearance: 92, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 30,
  },
  surroundingsOffset: 48,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 90,
  planMargin: 3,
  rowDepth: ROW_DEPTH,
  seatPitch: 0.5,
  aisleHalfWidth: 0.52,
  frontRow: [
    [-40, -42.4],
    [0, -44.4],
    [40, -42.4],
    [51, -39],
    [57, -33.4],
    [60.6, -24],
    [62.6, 0],
    [60.6, 24],
    [57, 33.4],
    [51, 39],
    [40, 42.4],
    [0, 44.4],
    [-40, 42.4],
    [-51, 39],
    [-57, 33.4],
    [-60.6, 24],
    [-62.6, 0],
    [-60.6, -24],
    [-57, -33.4],
    [-51, -39],
  ],
  landmarks: [
    [0, -44.4],
    [54, -36.2],
    [62.6, 0],
    [54, 36.2],
    [0, 44.4],
    [-54, 36.2],
    [-62.6, 0],
    [-54, -36.2],
  ],
  levels: [
    { ...LOWER_TIER, includes: (name, x, z, deck) => deck === LOWER && !isNordwest(x, z) },
    asStanding({
      ...LOWER_TIER,
      vomitoryRow: 17,
      side: NORDWEST,
      includes: (name, x, z, deck) => deck === LOWER && isNordwest(x, z),
    }),
    {
      tier: 1,
      side: MAIN,
      includes: isMainBalcony,
      arrange: between(18.8, 25),
      baseHeight: 11.2,
      slope: 0.36,
    },
    // Two rows on the balcony that goes around the rest of the stadium.
    {
      tier: 1,
      includes: (name, x, z, deck) => deck === BALCONY && !isMainBalcony(name),
      arrange: between(26.4, 28),
      baseHeight: 12.6,
      wallsFrom: 11.6,
      slope: 0.4,
    },
    {
      tier: 1,
      includes: (name, x, z, deck) => deck === LOUNGES,
      arrange: between(28.6, 30.2),
      hasLedBand: true,
      baseHeight: 16.2,
      wallsFrom: 15.2,
      slope: 0.4,
    },
    { ...UPPER_TIER, includes: (name, x, z, deck) => deck === UPPER && !isNordwest(x, z) },
    asStanding({
      ...UPPER_TIER,
      side: NORDWEST,
      includes: (name, x, z, deck) => deck === UPPER && isNordwest(x, z),
    }),
  ],
});
