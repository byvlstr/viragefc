import { alignFront, fitBetween, limitDepth, scaleDepth } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#131f45', '#ffffff', '#8d99ae'];
const [navy, white, silver] = palette;

const EAST = 0;
const SOUTH = 1;
const WEST = 2;
const NORTH = 3;

/** Decks of the plan. */
const [LEVEL_1, LEVEL_2, LEVEL_3, LEVEL_4, LEVEL_5, SOUTH_TIER] = [0, 1, 2, 3, 4, 5];
const isDeck =
  (...numbers) =>
  (name, x, z, deck) =>
    numbers.includes(deck);
const between = (front, back) => (blocks, length) => fitBetween(blocks, front, back, length);

/** Depths of the lower tier: end of its first ring of blocks, and last row. */
const RING = 17.2;
const LOWER_BACK = 23.2;
const isInCorner = (name) => name === '248' || name === '260';
const isNorthMiddle = (name) => Number(name) >= 416 && Number(name) <= 424;
/** The upper tier passes behind these two blocks of the South stand. */
const CORNER_LIMIT = 27;
const SOUTH_DEPTH = 0.86;

function arrangeLowerTier(blocks, length) {
  const fit = (deck, front, back) =>
    fitBetween(
      blocks.filter((block) => block.deck === deck),
      front,
      back,
      length,
    );
  return [...fit(LEVEL_1, 0, RING), ...fit(LEVEL_2, RING + 0.7, LOWER_BACK)];
}

/** One tier, as deep as on the plan: more behind the goal than in the corners. */
function arrangeSouth(blocks, length) {
  const aligned = scaleDepth(alignFront(blocks, 0, length), SOUTH_DEPTH);
  return aligned.flatMap((block) =>
    isInCorner(block.name) ? limitDepth([block], CORNER_LIMIT) : [block],
  );
}

/** The corners are shared between the North and the long stands along their diagonal. */
const sideOfName = new Map(
  plan.map(([name, outline, deck]) => {
    const average = (axis) =>
      outline.reduce((sum, value, i) => sum + (i % 2 === axis ? value : 0), 0) /
      (outline.length / 2);
    const [x, z] = [average(0), average(1)];
    if (deck === SOUTH_TIER) return [name, SOUTH];
    if (-x - 63 > Math.abs(z) - 44) return [name, NORTH];
    return [name, z < 0 ? EAST : WEST];
  }),
);

/** Blocks come from the ticket plan; heights come from pictures. */
export const londonBlack = stadiumFromPlan({
  key: 'london-black',
  country: 'en',
  officialCapacity: 62850,

  sides: ['East', 'South', 'West', 'North'],
  endSides: [SOUTH, NORTH],
  endSidesLabel: 'South et North',
  homeSide: SOUTH,
  benchSide: 1,
  sideOfBlock: (name) => sideOfName.get(name),

  palette,
  accent: '#131f45',
  accentAlt: '#0b1026',
  screenColor: '#0d1530',
  seatColorAt: () => 0x2a3358,
  wallColor: 0xb9bcc0,
  crowdColors: [0xf0f0f2, 0xf0f0f2, 0xdfe2e8, 0x131f45, 0x131f45, 0x24262c, 0x3a4058, 0x8d99ae],
  defaultText: 'LONDON',
  openingTifo: [
    { pattern: 'stripes', zone: `s${SOUTH}`, tier: 'all', colors: [navy, white, navy], count: 13 },
    { pattern: 'text', zone: `s${EAST}`, tier: '2', colors: [navy, white, silver], text: 'LONDON' },
  ],

  grassHalfSize: [57.6, 38.4],
  walkLimits: [58.6, 39.2],
  apronHalfSize: [80, 60],
  apronColor: 0x4f8a45,
  dronePosition: [168, 108, 132],
  screens: [
    { t: 1.7, mount: 'hanging', offset: 33, height: 33.4, width: 12 },
    { t: 3.3, mount: 'hanging', offset: 33, height: 33.4, width: 12 },
    { t: 5.7, mount: 'hanging', offset: 33, height: 33.4, width: 12 },
    { t: 7.3, mount: 'hanging', offset: 33, height: 33.4, width: 12 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 92, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 60,
  },
  surroundingsOffset: 40,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 100,
  planMargin: 3,
  rowDepth: 0.76,
  seatPitch: 0.5,
  aisleHalfWidth: 0.52,
  frontRow: [
    [-50, -40.6],
    [50, -40.6],
    [55.6, -38.6],
    [59, -34.6],
    [60.6, -29],
    [60.6, 29],
    [59, 34.6],
    [55.6, 38.6],
    [50, 40.6],
    [-50, 40.6],
    [-55.6, 38.6],
    [-59, 34.6],
    [-60.6, 29],
    [-60.6, -29],
    [-59, -34.6],
    [-55.6, -38.6],
  ],
  landmarks: [
    [0, -40.6],
    [57.5, -36.4],
    [60.6, 0],
    [57.5, 36.4],
    [0, 40.6],
    [-57.5, 36.4],
    [-60.6, 0],
    [-57.5, -36.4],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(LEVEL_1, LEVEL_2),
      arrange: arrangeLowerTier,
      baseHeight: 1,
      slope: 0.27,
      curvature: 0.0014,
      vomitoryRow: 14,
    },
    {
      tier: 0,
      side: SOUTH,
      includes: isDeck(SOUTH_TIER),
      arrange: arrangeSouth,
      baseHeight: 1,
      slope: 0.33,
      curvature: 0.0012,
      vomitoryRow: 16,
      vomitorySpacing: 1,
    },
    {
      tier: 1,
      includes: isDeck(LEVEL_3),
      arrange: between(22.4, 27.2),
      hasLedBand: true,
      baseHeight: 13,
      slope: 0.38,
    },
    // Two shallow tiers along the pitch become a single one in the North.
    {
      tier: 1,
      includes: (name, x, z, deck) => deck === LEVEL_4 && !isNorthMiddle(name),
      arrange: between(26.6, 32.4),
      hasLedBand: true,
      baseHeight: 17.2,
      wallsFrom: 16.2,
      slope: 0.42,
    },
    {
      tier: 1,
      includes: isNorthMiddle,
      arrange: between(22.4, 32.4),
      hasLedBand: true,
      baseHeight: 13,
      slope: 0.42,
    },
    {
      tier: 2,
      includes: isDeck(LEVEL_5),
      arrange: between(31.2, 49.5),
      hasLedBand: true,
      baseHeight: 21.8,
      wallsFrom: 20.6,
      slope: 0.45,
      curvature: 0.0026,
      vomitoryRow: 7,
      vomitorySpacing: 1,
    },
  ],
});
