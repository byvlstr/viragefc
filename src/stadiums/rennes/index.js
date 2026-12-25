import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';

const palette = ['#d5121f', '#111214', '#ffffff'];
const [red, black, white] = palette;

const LORIENT = 0;
const RENNES = 1;
const VILAINE = 2;
const MORDELLES = 3;

/** Blocks start with SU, VR or GR; the Vilaine stand only has numbers. */
const SIDE_BY_PREFIX = { SU: LORIENT, VR: RENNES, GR: MORDELLES };
const sideOfBlock = (name) => {
  if (name === 'Visiteurs') return RENNES;
  return SIDE_BY_PREFIX[name.slice(0, 2)] ?? VILAINE;
};
const LOWER_BLOCKS = [
  ...['SU1', 'SU2', 'SU3', 'SU4', 'SU5', 'SU6', 'SU7', 'SU8', 'SU9', 'SU10'],
  ...['VR2', 'VR5', 'Visiteurs', 'GR2', 'GR5'],
  ...['1', '2', '3', '4', '5', '6', '7', '8'],
];
/** "Loges" is written on both tiers of the Vilaine stand. */
const LOWER_LOGES_LIMIT = 54;
const isLower = (name, x, z) =>
  name === 'Loges' ? z < LOWER_LOGES_LIMIT : LOWER_BLOCKS.includes(name);
const isUpperOf = (side) => (name, x, z) => !isLower(name, x, z) && sideOfBlock(name) === side;

export const rennes = stadiumFromPlan({
  key: 'rennes',
  country: 'fr',
  city: 'Rennes',
  officialCapacity: 29778,

  sides: ['Lorient', 'Rennes', 'Vilaine', 'Mordelles'],
  endSides: [RENNES, MORDELLES],
  endSidesLabel: 'Mordelles et Rennes',
  homeSide: MORDELLES,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#c8101c',
  accentAlt: '#17181b',
  screenColor: '#3a0509',
  seatColor: 0xcf1626,
  wallColor: 0xa9abae,
  crowdColors: [0xc8121f, 0xc8121f, 0xa80f1a, 0x17181b, 0x17181b, 0x24262c, 0xf0f0f2, 0x5c6270],
  boards: ['ALLEZ RENNES', 'ROAZHON', 'ROUGE ET NOIR'],
  defaultText: 'RENNES',
  openingTifo: [
    { pattern: 'stripes', zone: 's3', tier: 'all', colors: [red, black, red], count: 11 },
    {
      pattern: 'text',
      zone: 's3',
      tier: '2',
      colors: [white, red, black],
      text: 'RENNES',
      count: 8,
    },
    { pattern: 'checkers', zone: 's1', tier: 'all', colors: [red, black, white], count: 10 },
  ],

  grassHalfSize: [57.5, 38.4],
  walkLimits: [60, 40.6],
  apronHalfSize: [80, 58],
  apronColor: 0x77756f,
  dronePosition: [-58, 104, 112],
  screens: [
    { t: 2.5, mount: 'hanging', offset: 15, height: 23.5, width: 9.2 },
    { t: 6.5, mount: 'hanging', offset: 15, height: 23.5, width: 9.2 },
  ],
  landscape: { trees: { count: 1300 } },
  createMaterials,
  buildRoof,

  plan,
  planDepthScale: 0.933,
  rowDepth: 0.92,
  aisleHalfWidth: 0.57,
  landmarks: [
    [0, -65],
    [82, -46],
    [82, -4],
    [82, 35.5],
    [0, 56],
    [-82, 35.5],
    [-82, -4],
    [-82, -46],
  ],
  levels: [
    { tier: 0, includes: isLower, baseHeight: 1.5, slope: 0.36, curvature: 0.002, vomitoryRow: 6 },
    {
      tier: 2,
      side: LORIENT,
      hasLedBand: true,
      hasBoxesBelow: true,
      boxesPosition: 0.5,
      frontQuantile: 0.3,
      includes: isUpperOf(LORIENT),
      baseHeight: 13.4,
      slope: 0.6,
    },
    {
      tier: 2,
      side: RENNES,
      hasLedBand: true,
      includes: isUpperOf(RENNES),
      baseHeight: 8.4,
      slope: 0.62,
      vomitoryRow: 8,
    },
    {
      tier: 2,
      side: VILAINE,
      hasLedBand: true,
      frontQuantile: 0.3,
      includes: isUpperOf(VILAINE),
      baseHeight: 7.2,
      slope: 0.42,
    },
    {
      tier: 2,
      side: MORDELLES,
      hasLedBand: true,
      includes: isUpperOf(MORDELLES),
      baseHeight: 8.4,
      slope: 0.62,
      vomitoryRow: 8,
    },
  ],
});
