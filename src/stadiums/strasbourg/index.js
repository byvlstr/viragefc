import { alignFront, limitDepth } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#0a62b8', '#ffffff', '#0d2347'];
const [blue, white, navy] = palette;

const NORD = 0;
const EST = 1;
const SUD = 2;
const OUEST = 3;

const BALCONY = 'Balcon Sud';
const LOUNGES = 'Loges Sud';
/** Farther than this from the front rows, a block is in the upper part. */
const LOWER_LIMIT = { x: 72, z: 52 };

const isUpstairs = (name) => name === BALCONY || name === LOUNGES;
const isRear = (name, x, z) => {
  if (isUpstairs(name) || name === 'Ouest') return false;
  if (name === 'Nord' || name === 'Sud') return Math.abs(z) > LOWER_LIMIT.z;
  if (name === 'Est') return x > LOWER_LIMIT.x;
  return Math.abs(x) + Math.abs(z) > 112;
};

/** The rear rows carry on the slope of the front ones, one step higher. */
const FRONT_DEPTH = 13.6;
const REAR = {
  arrange: (blocks, length) => alignFront(blocks, FRONT_DEPTH + 0.4, length),
  baseHeight: 7.5,
  slope: 0.52,
  curvature: 0.002,
  aisleVomitories: [4, null],
};

/** Renovated stadium: the ticket plan has no blocks, the depths come from pictures. */
export const strasbourg = stadiumFromPlan({
  key: 'strasbourg',
  country: 'fr',
  city: 'Strasbourg',
  officialCapacity: 32047,

  sides: ['Nord', 'Est', 'Sud', 'Ouest'],
  endSides: [EST, OUEST],
  endSidesLabel: 'Est et Ouest',
  homeSide: OUEST,
  benchSide: 1,

  palette,
  accent: '#0a62b8',
  accentAlt: '#0d2347',
  screenColor: '#06284f',
  seatColorAt: () => 0x1d56a5,
  wallColor: 0xc9cacb,
  crowdColors: [0x0a62b8, 0x0a62b8, 0x2f8fd8, 0x0d2347, 0xf0f0f2, 0xf0f0f2, 0x24262c, 0x5c6270],
  boards: ['ALLEZ RACING', 'STRASBOURG', 'TRIBUNE OUEST'],
  defaultText: 'STRASBOURG',
  openingTifo: [
    { pattern: 'stripes', zone: `s${OUEST}`, tier: 'all', colors: [blue, white, blue], count: 11 },
    {
      pattern: 'text',
      zone: `s${NORD}`,
      tier: 'all',
      colors: [blue, white, navy],
      text: 'STRASBOURG',
    },
  ],

  grassHalfSize: [58.6, 38.6],
  walkLimits: [59.4, 39.4],
  apronHalfSize: [70, 50],
  apronColor: 0x1f4f97,
  dronePosition: [-104, 88, -118],
  screens: [
    { t: 3.5, mount: 'hanging', corner: [71, 51], height: 17.6, width: 8.6 },
    { t: 7.5, mount: 'hanging', corner: [71, 51], height: 17.6, width: 8.6 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1700, clearance: 62, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 40,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 34,
  buildRoof,
  buildSurroundings,

  plan,
  planMargin: 1.2,
  planReach: 60,
  planDepthScale: 0.982,
  rowDepth: 0.92,
  aisleHalfWidth: 0.53,
  frontRow: [
    [-57.4, -41],
    [57.4, -41],
    [61, -37.4],
    [61, 37.4],
    [57.4, 41],
    [-57.4, 41],
    [-61, 37.4],
    [-61, -37.4],
  ],
  landmarks: [
    [0, -41],
    [59.2, -39.2],
    [61, 0],
    [59.2, 39.2],
    [0, 41],
    [-59.2, 39.2],
    [-61, 0],
    [-59.2, -39.2],
  ],
  levels: [
    {
      tier: 0,
      includes: (name, x, z) => name !== 'Ouest' && !isUpstairs(name) && !isRear(name, x, z),
      arrange: (blocks) => limitDepth(blocks, FRONT_DEPTH),
      baseHeight: 1,
      slope: 0.42,
      curvature: 0.002,
    },
    // The home end is a single stand, without a break.
    {
      tier: 0,
      side: OUEST,
      includes: (name) => name === 'Ouest',
      baseHeight: 1,
      slope: 0.43,
      curvature: 0.0028,
      aisleVomitories: [19, null],
    },
    { tier: 1, includes: isRear, ...REAR },
    {
      tier: 2,
      side: SUD,
      hasLedBand: true,
      includes: (name) => name === BALCONY,
      baseHeight: 20.8,
      slope: 0.56,
    },
    {
      tier: 2,
      side: SUD,
      hasLedBand: true,
      includes: (name) => name === LOUNGES,
      baseHeight: 28,
      slope: 0.45,
    },
  ],
});
