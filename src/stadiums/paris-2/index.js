import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';

const palette = ['#14265f', '#ffffff', '#7fb6e6'];
const [navy, white, sky] = palette;

export const paris2 = stadiumFromPlan({
  key: 'paris2',
  country: 'fr',
  city: 'Paris 2',
  officialCapacity: 20000,

  sides: ['Côté loges', 'Virage droit', 'Face aux loges', 'Virage gauche'],
  endSides: [1, 3],
  homeSide: 1,
  benchSide: -1,

  palette,
  accent: '#1c3a8c',
  accentAlt: '#0d1838',
  screenColor: '#0b1636',
  seatColor: 0xe6e8ea,
  wallColor: 0xc9cacb,
  crowdColors: [0x14265f, 0x14265f, 0x1c3a8c, 0x7fb6e6, 0xf2f2f4, 0xf2f2f4, 0x20232b, 0x5c6472],
  boards: ['ALLEZ PARIS', 'PARIS 2', 'ALLEZ LE PFC'],
  defaultText: 'PARIS',
  openingTifo: [
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [navy, sky, navy], count: 9 },
    { pattern: 'text', zone: 's2', tier: '0', colors: [white, navy, sky], text: 'PARIS', count: 8 },
    { pattern: 'checkers', zone: 's3', tier: 'all', colors: [navy, white, sky], count: 10 },
  ],

  grassHalfSize: [58.6, 40.6],
  walkLimits: [70, 43.6],
  apronHalfSize: [86, 60],
  apronColor: 0x2f3a4d,
  dronePosition: [-52, 104, 112],
  screens: [
    { t: 1.5, mount: 'hanging', offset: 14, height: 20, width: 9 },
    { t: 5.5, mount: 'hanging', offset: 14, height: 20, width: 9 },
  ],
  landscape: { city: { clearance: [150, 140], roofColor: 0x9aa3ad } },
  createMaterials,
  buildRoof,

  plan,
  planDepthScale: 0.826,
  rowDepth: 0.917,
  aisleHalfWidth: 0.48,
  landmarks: [
    [0, -65],
    [69, -57],
    [84, 0],
    [68.5, 56],
    [0, 57],
    [-70, 56.7],
    [-84, 0],
    [-70.5, -55],
  ],
  levels: [
    {
      tier: 0,
      includes: (name) => name === '' || Number(name) < 100,
      baseHeight: 1.6,
      slope: 0.36,
      curvature: 0.004,
    },
    {
      tier: 2,
      side: 0,
      hasLedBand: true,
      hasBoxesBelow: true,
      frontQuantile: 0.25,
      includes: (name, x, z) => Number(name) >= 100 && z < 0,
      baseHeight: 16.6,
      slope: 0.52,
    },
    {
      tier: 2,
      side: 2,
      hasLedBand: true,
      includes: (name, x, z) => Number(name) >= 100 && z > 0,
      baseHeight: 13.4,
      slope: 0.52,
    },
  ],
});
