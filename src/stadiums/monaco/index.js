import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { hills } from '../../engine/landscape.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { buildTrack } from './track.js';

const palette = ['#e2001a', '#ffffff', '#c9a24a'];
const [red, white, gold] = palette;

const SIDE_BY_BLOCK = { C: 3, D: 3, E: 0, F: 0, G: 1, H: 1 };
const HONNEUR = 2;

const isMainStand = (name) => !(name in SIDE_BY_BLOCK);
/** Distance from the centre spot where the upper tier of the main stand starts. */
const MAIN_STAND_SPLIT = 69.7;

export const monaco = stadiumFromPlan({
  key: 'monaco',
  country: 'mc',
  city: 'Monaco',
  officialCapacity: 16360,

  sides: ['Secondes', 'Populaires', 'Honneur', 'Pesage'],
  endSides: [1, 3],
  endSidesLabel: 'Pesage et Populaires',
  homeSide: 3,
  benchSide: 1,
  sideOfBlock: (name) => SIDE_BY_BLOCK[name] ?? HONNEUR,

  palette,
  accent: '#c8102e',
  accentAlt: '#8b0f1f',
  screenColor: '#4a0610',
  seatColor: 0xd8454f,
  wallColor: 0xd9cdb8,
  crowdColors: [0xd0142c, 0xd0142c, 0xa80f24, 0xf4f4f6, 0xf4f4f6, 0xf4f4f6, 0x22252c, 0x6a7180],
  boards: ['DAGHE MUNEGU', 'MONACO', 'ALLEZ MONACO'],
  defaultText: 'MONACO',
  defaultTextSize: 0.8,
  openingTifo: [
    { pattern: 'diagonal', zone: 's3', tier: 'all', colors: [red, white, white], count: 7 },
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [red, white, red], count: 11 },
    {
      pattern: 'text',
      zone: 's0',
      tier: 'all',
      colors: [white, red, gold],
      text: 'MONACO',
      count: 8,
      textSize: 0.8,
    },
  ],

  grassHalfSize: [56.5, 36],
  // The turf is rounded behind the goals, where the athletics track turns.
  roundedTurf: { straightHalfLength: 42.2, radius: 36.4 },
  walkLimits: [90, 51],
  apronHalfSize: [100, 66],
  apronColor: 0x8d8f90,
  dronePosition: [172, 132, 46],
  screens: [],
  landscape: {
    ridges: hills.valley,
    city: { clearance: [150, 128] },
    trees: { clearance: 66 },
    podiumWidth: 300,
  },
  createMaterials,
  buildRoof,
  buildTrack,

  plan,
  planDepthScale: 0.559,
  rowDepth: 0.92,
  aisleHalfWidth: 0.55,
  landmarks: [
    [0, -65],
    [85, -44],
    [110, 0],
    [77, 62],
    [0, 70],
    [-77, 62],
    [-110, 0],
    [-85, -44],
  ],
  levels: [
    {
      tier: 0,
      vomitoryRow: 8,
      includes: (name) => !isMainStand(name),
      baseHeight: 2.2,
      slope: 0.42,
      curvature: 0.002,
    },
    {
      tier: 0,
      side: HONNEUR,
      includes: (name, x, z) => isMainStand(name) && z < MAIN_STAND_SPLIT,
      baseHeight: 2.2,
      slope: 0.42,
      curvature: 0.002,
    },
    {
      tier: 2,
      side: HONNEUR,
      hasLedBand: true,
      includes: (name, x, z) => isMainStand(name) && z >= MAIN_STAND_SPLIT,
      baseHeight: 8.8,
      slope: 0.5,
    },
  ],
});
