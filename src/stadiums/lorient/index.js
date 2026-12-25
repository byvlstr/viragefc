import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';

const palette = ['#f26a1b', '#111214', '#ffffff'];
const [orange, black, white] = palette;

const PRESIDENTIELLE = 0;
const SUD = 1;
const HONNEUR = 2;
const NORD = 3;

/** Where the upper tiers start, in metres from the centre spot. */
const UPPER_PRESIDENTIELLE = -57.5;
const UPPER_SUD = 76;
const isUpperPresidentielle = (name, x, z) => z < UPPER_PRESIDENTIELLE && Math.abs(x) < 58;
const isUpperSud = (name, x) => x > UPPER_SUD;
const isNord = (name, x) => x < -57;
const isHonneur = (name, x, z) => z > 39 && !isNord(name, x);

/** The visitors sit on blue seats, in the open corner next to the Nord stand. */
const isVisitorSeat = (seat) => seat.x < -50 && seat.z > 34;

/** The outlines of plan.json were measured on an aerial picture: the ticket plan is a sketch. */
export const lorient = stadiumFromPlan({
  key: 'lorient',
  country: 'fr',
  city: 'Lorient',
  officialCapacity: 18100,

  sides: ['Présidentielle', 'Sud', 'Honneur', 'Nord'],
  endSides: [SUD, NORD],
  endSidesLabel: 'Sud et Nord',
  homeSide: SUD,
  benchSide: -1,

  palette,
  accent: '#d95310',
  accentAlt: '#17181b',
  screenColor: '#3f1a04',
  seatColorAt: (seat) => (isVisitorSeat(seat) ? 0x2f6fb5 : 0xf0642a),
  wallColor: 0xc3c4c4,
  crowdColors: [0xf06a20, 0xf06a20, 0xd95a14, 0x17181b, 0x17181b, 0x2a2c31, 0xf0f0f2, 0x5e6470],
  boards: ['ALLEZ LORIENT', 'LORIENT', 'ALLEZ LES MERLUS'],
  defaultText: 'LORIENT',
  openingTifo: [
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [orange, black, orange], count: 11 },
    {
      pattern: 'text',
      zone: 's0',
      tier: '2',
      colors: [black, orange, white],
      text: 'LORIENT',
      count: 8,
    },
    { pattern: 'checkers', zone: 's3', tier: 'all', colors: [orange, black, white], count: 10 },
  ],

  grassHalfSize: [57, 37.4],
  walkLimits: [59.4, 38.8],
  apronHalfSize: [88, 70],
  apronColor: 0x26272a,
  dronePosition: [-52, 98, 104],
  screens: [
    { t: 3.5, mount: 'freestanding', position: [57, 50], height: 12, width: 6.6 },
    { t: 7.5, mount: 'freestanding', position: [-57, -53], height: 14, width: 6.6 },
  ],
  landscape: { trees: { count: 1500, clearance: 40 } },
  surroundingsOffset: 34,
  createMaterials,
  buildRoof,

  plan,
  planDepthScale: 0.956,
  rowDepth: 0.912,
  aisleHalfWidth: 0.56,
  landmarks: [
    [0, -60],
    [60, -41.5],
    [75, 0],
    [60, 42],
    [0, 50],
    [-58, 41],
    [-75, 0],
    [-57, -42],
  ],
  levels: [
    {
      tier: 0,
      side: PRESIDENTIELLE,
      includes: (name, x, z) => z < -38 && !isUpperPresidentielle(name, x, z) && !isNord(name, x),
      baseHeight: 1.5,
      slope: 0.42,
      vomitoryRow: 5,
    },
    {
      tier: 2,
      side: PRESIDENTIELLE,
      hasLedBand: true,
      includes: isUpperPresidentielle,
      baseHeight: 11,
      slope: 0.6,
    },
    {
      tier: 0,
      side: SUD,
      includes: (name, x, z) => x > 60 && !isUpperSud(name, x) && z > -42,
      baseHeight: 1.5,
      slope: 0.44,
      vomitoryRow: 5,
    },
    {
      tier: 2,
      side: SUD,
      hasLedBand: true,
      includes: isUpperSud,
      baseHeight: 8.8,
      slope: 0.58,
      vomitoryRow: 4,
    },
    { tier: 0, side: HONNEUR, includes: isHonneur, baseHeight: 1.5, slope: 0.46 },
    { tier: 0, side: NORD, includes: isNord, baseHeight: 1.6, slope: 0.5, vomitoryRow: 9 },
  ],
});
