import { alignFront, scaleDepth, stackRings } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#fde100', '#111111', '#ffffff'];
const [yellow, black, white] = palette;

const WEST = 0;
const NORD = 1;
const OST = 2;
const SUED = 3;

/** Block numbers of the ticket plan, ring by ring from the pitch. */
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
const SUED_LOWER = range(10, 15);
const SUED_UPPER = range(80, 84);
const LOWER_RINGS = [
  [...range(1, 9), '35', '36', '55', '56', '64', '65', '85', '86'],
  ['20', '23', '26', '40', '41', '42', '43', '60', '61', '62', '63'],
  ['21', '24', '27', '44', '45', '46'],
  ['22', '25', '47', '48', '49'],
];
const WEST_UPPER = range(30, 34);
const OST_UPPER = range(50, 54);
const NORD_UPPER_RINGS = [range(70, 74), range(75, 78)];
/** The corners were added last: they go with the stands behind the goals. */
const NORD_CORNERS = ['57', '58', '59', '66', '67', '68'];
const SUED_CORNERS = ['37', '38', '39', '87', '88', '89'];

const isAmong =
  (...lists) =>
  (name) =>
    lists.some((list) => list.includes(name));
const only = (blocks, names) => blocks.filter(({ name }) => names.includes(name));

const sideOfBlock = (name) => {
  if (isAmong(SUED_LOWER, SUED_UPPER, SUED_CORNERS, ['36', '85'])(name)) return SUED;
  const number = Number(name);
  if (isAmong(NORD_CORNERS)(name) || (number >= 60 && number <= 78 && name !== '65')) return NORD;
  if (['8', '9', '56'].includes(name)) return NORD;
  return isAmong(['1', '2', '3', '4', '35', '65'], range(20, 34))(name) ? WEST : OST;
};

/** Standing places are closer to each other than seats. */
const STANDING = { seatPitch: 0.4, rowDepth: 0.62 };
/** The bank is a little shallower than on the plan. */
const BANK_DEPTH = 0.85;

const BLACK_SEAT = 0x1d1e20;
const YELLOW_SEAT = 0xe9c21a;
const GREY_SEAT = 0x9b9ea2;

/** Slanted yellow and black stripes along the touchlines, grey behind the Nord goal. */
function seatColorAt(seat) {
  if (seat.side === NORD) return GREY_SEAT;
  if (seat.side === SUED) return BLACK_SEAT;
  if (seat.tier === 2) return 0x55585c;
  return Math.floor((seat.x + seat.row * 0.9 + 400) / 11) % 2 ? YELLOW_SEAT : BLACK_SEAT;
}

/** The ticket plan is a sketch: its rings were brought together, as in the pictures. */
export const dortmund = stadiumFromPlan({
  key: 'dortmund',
  country: 'de',
  city: 'Dortmund',
  officialCapacity: 81365,

  sides: ['Ouest', 'Nord', 'Est', 'Sud'],
  endSides: [NORD, SUED],
  endSidesLabel: 'Nord et Sud',
  homeSide: SUED,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#e0b400',
  accentAlt: '#17181a',
  screenColor: '#2a2300',
  seatColorAt,
  wallColor: 0xa9abad,
  crowdColors: [0xf4d200, 0xf4d200, 0xf4d200, 0xe0be00, 0x17181a, 0x17181a, 0x2a2c30, 0xe8e8ea],
  boards: ['HEJA DORTMUND', 'DORTMUND', 'DIE GELBE WAND'],
  defaultText: 'DORTMUND',
  openingTifo: [
    { pattern: 'solid', zone: `s${SUED}`, tier: 'all', colors: [yellow, black, white] },
    {
      pattern: 'text',
      zone: `s${WEST}`,
      tier: '0',
      colors: [black, yellow, white],
      text: 'DORTMUND',
    },
    {
      pattern: 'checkers',
      zone: `s${NORD}`,
      tier: 'all',
      colors: [yellow, black, white],
      count: 12,
    },
  ],

  grassHalfSize: [57, 38],
  walkLimits: [58.4, 40.4],
  apronHalfSize: [84, 66],
  apronColor: 0x55575a,
  dronePosition: [-118, 92, 128],
  screens: [
    { t: 1.5, mount: 'hanging', offset: 10, height: 8.2, width: 7.6 },
    { t: 5.5, mount: 'hanging', offset: 10, height: 8.2, width: 7.6 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 26, spread: 210, isFree: isFreeForTrees },
    podiumWidth: 26,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 56,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  seatPitch: 0.48,
  planReach: 90,
  planMargin: 1,
  planDepthScale: 2.178,
  rowDepth: 0.74,
  aisleHalfWidth: 0.56,
  frontRow: [
    [-59.6, -39.5],
    [59.6, -39.5],
    [59.6, 39.5],
    [-59.6, 39.5],
  ],
  landmarks: [
    [0, -39.5],
    [59.6, -39.5],
    [59.6, 0],
    [59.6, 39.5],
    [0, 39.5],
    [-59.6, 39.5],
    [-59.6, 0],
    [-59.6, -39.5],
  ],
  levels: [
    {
      tier: 0,
      includes: isAmong(...LOWER_RINGS),
      arrange: (blocks, length) =>
        stackRings(
          LOWER_RINGS.map((names) => only(blocks, names)),
          { offset: 0, gap: 0.9, length },
        ),
      baseHeight: 1.2,
      slope: 0.31,
      curvature: 0.001,
      aisleVomitories: [8, null],
    },
    ...[
      [WEST, WEST_UPPER],
      [OST, OST_UPPER],
    ].map(([side, names]) => ({
      tier: 2,
      side,
      hasLedBand: true,
      includes: isAmong(names),
      arrange: (blocks, length) => alignFront(blocks, 30, length),
      baseHeight: 18.2,
      slope: 0.5,
    })),
    {
      tier: 2,
      side: NORD,
      hasLedBand: true,
      includes: isAmong(...NORD_UPPER_RINGS, NORD_CORNERS),
      arrange: (blocks, length) => [
        ...stackRings(
          NORD_UPPER_RINGS.map((names) => only(blocks, names)),
          { offset: 13, gap: 0.9, length },
        ),
        ...alignFront(only(blocks, NORD_CORNERS), 13, length),
      ],
      baseHeight: 9.6,
      slope: 0.48,
      aisleVomitories: [10, null, 26, null],
    },
    // The largest standing terrace in Europe: one steep bank, with narrower rows and places.
    {
      ...STANDING,
      tier: 0,
      side: SUED,
      includes: isAmong(SUED_LOWER),
      arrange: (blocks, length) => scaleDepth(alignFront(blocks, 0, length), BANK_DEPTH),
      baseHeight: 1.2,
      slope: 0.33,
      curvature: 0.001,
    },
    {
      ...STANDING,
      tier: 2,
      side: SUED,
      includes: isAmong(SUED_UPPER),
      arrange: (blocks, length) => scaleDepth(alignFront(blocks, 32.8, length), BANK_DEPTH),
      baseHeight: 18.4,
      slope: 0.4,
      aisleVomitories: [2, null],
    },
    {
      tier: 2,
      side: SUED,
      includes: isAmong(SUED_CORNERS),
      arrange: (blocks, length) => scaleDepth(alignFront(blocks, 21, length), 0.9),
      baseHeight: 12.4,
      slope: 0.46,
    },
  ],
});
