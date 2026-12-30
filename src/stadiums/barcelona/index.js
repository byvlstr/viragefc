import { fitBetween, stackRings } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#a50044', '#004d98', '#edbb00'];
const [garnet, blue, yellow] = palette;

const LATERAL = 0;
const GOL_SUD = 1;
const GOL_NORD = 3;

/**
 * Where each tier starts and stops, in metres behind the first row. The ring that carries the roof,
 * at the back, is 830 m long; the building is 40 m high above a pitch dug about 9 m deep.
 */
const DEPTHS = [
  [0, 25.4],
  [23.4, 52],
  [46, 71],
];
const fitTier = (tier, blocks, length) => fitBetween(blocks, ...DEPTHS[tier], length);

/** Metres left between two blocks: the plan draws its aisles wider than they are. */
const AISLE_WIDTH = 1.1;

const RED_SEAT = 0xc01232;
const BLUE_SEAT = 0x2b2a78;
/** Share of blue seats at the front and at the back of each tier: red below, blue at the top. */
const BLUE_SHARE = [
  [0, 0],
  [0.12, 0.62],
  [0.8, 0.94],
];
/** Same draw at every visit for a given seat. */
const drawFor = ({ x, z }) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

function seatColorAt(seat) {
  const [front, back] = BLUE_SHARE[seat.tier];
  const share = front + (back - front) * (seat.row / seat.tierRows);
  return drawFor(seat) < share ? BLUE_SEAT : RED_SEAT;
}

const isDeck =
  (...numbers) =>
  (name, x, z, deck) =>
    numbers.includes(deck);

/** Stadium as planned at the end of the works: ticket plan of today, pictures of the project. */
export const barcelona = stadiumFromPlan({
  key: 'barcelona',
  country: 'es',
  officialCapacity: 105000,

  sides: ['Lateral', 'Gol Sud', 'Tribuna', 'Gol Nord'],
  endSides: [GOL_SUD, GOL_NORD],
  endSidesLabel: 'Gol Sud et Gol Nord',
  homeSide: GOL_NORD,
  benchSide: 1,

  palette,
  accent: '#a50044',
  accentAlt: '#004d98',
  screenColor: '#1c1b3f',
  seatColorAt,
  wallColor: 0x6f7480,
  crowdColors: [0xa50044, 0xa50044, 0x8a1538, 0x004d98, 0x004d98, 0x1c1d22, 0xf0f0f2, 0x5c6270],
  defaultText: 'BARCELONA',
  openingTifo: [
    {
      pattern: 'stripes',
      zone: `s${GOL_NORD}`,
      tier: 'all',
      colors: [blue, garnet, blue],
      count: 11,
    },
    {
      pattern: 'text',
      zone: `s${LATERAL}`,
      tier: '1',
      colors: [garnet, yellow, blue],
      text: 'BARCELONA',
    },
  ],

  grassHalfSize: [57.6, 38.6],
  walkLimits: [58.6, 39.2],
  apronHalfSize: [80, 58],
  apronColor: 0x4b5038,
  dronePosition: [-190, 118, 190],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1700, clearance: 56, spread: 190, isFree: isFreeForTrees },
    podiumWidth: 62,
  },
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 140,
  planDepthScale: 0.75,
  rowDepth: 0.76,
  seatPitch: 0.515,
  aisleHalfWidth: 0.55,
  planMargin: 3,
  frontRow: [
    [-46, -40],
    [0, -41.4],
    [46, -40],
    [54, -36.6],
    [59, -30],
    [61.6, 0],
    [59, 30],
    [54, 36.6],
    [46, 40],
    [0, 41.4],
    [-46, 40],
    [-54, 36.6],
    [-59, 30],
    [-61.6, 0],
    [-59, -30],
    [-54, -36.6],
  ],
  landmarks: [
    [0, -41.4],
    [56.4, -33.6],
    [61.6, 0],
    [56.4, 33.6],
    [0, 41.4],
    [-56.4, 33.6],
    [-61.6, 0],
    [-56.4, -33.6],
  ],
  levels: [
    {
      tier: 0,
      aisleWidth: AISLE_WIDTH,
      includes: isDeck(0),
      arrange: (blocks, length) => fitTier(0, blocks, length),
      baseHeight: 1.1,
      slope: 0.215,
      curvature: 0.0018,
    },
    {
      tier: 1,
      aisleWidth: AISLE_WIDTH,
      includes: isDeck(1, 2),
      arrange: (blocks, length) => {
        const rings = [1, 2].map((number) => blocks.filter(({ deck }) => deck === number));
        return fitTier(1, stackRings(rings, { offset: 0, gap: 0.9, length }), length);
      },
      hasLedBand: true,
      baseHeight: 12.8,
      wallsFrom: 11.7,
      slope: 0.3,
      curvature: 0.0012,
      vomitoryRow: 14,
    },
    {
      tier: 2,
      aisleWidth: AISLE_WIDTH,
      includes: isDeck(3),
      arrange: (blocks, length) => fitTier(2, blocks, length),
      hasLedBand: true,
      baseHeight: 31.4,
      wallsFrom: 30.2,
      slope: 0.41,
      curvature: 0.0015,
      vomitoryRow: 5,
    },
  ],
});
