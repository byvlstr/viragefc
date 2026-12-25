import { parabolicRise } from '../../bowl/rise.js';
import tracedBlocks from './blocks.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { buildSurroundings } from './surroundings.js';

const planBox = { left: 30, right: 152, top: 407.5, bottom: 469.2 };

/** Two blue tiers and a red one; behind the goals, white blocks with a blue and red stripe. */
function seatColorAt(seat) {
  const fromMiddle = (seat.t - (seat.side * 2 + 0.5)) * 52;
  const isBehindGoal = seat.side % 2 === 1 && Math.abs(fromMiddle) < 15;
  if (isBehindGoal) {
    if (fromMiddle > -4.2 && fromMiddle < -1) return 0x1d3f9c;
    if (fromMiddle > 1 && fromMiddle < 4.2) return 0xd21f2d;
    return 0xe4e6e8;
  }
  return [0x2349ab, 0x2f62c6, 0xd21f2d][seat.tier];
}

const palette = ['#d6202e', '#1a3f94', '#ffffff'];
const [red, blue, white] = palette;

export const lyon = {
  key: 'lyon',
  country: 'fr',
  city: 'Lyon',
  officialCapacity: 59186,

  sides: ['Ouest', 'Nord', 'Est', 'Sud'],
  endSides: [1, 3],
  homeSide: 3,
  benchSide: -1,
  kickOffSide: -1,

  palette,
  accent: '#cf1f2e',
  accentAlt: '#1b43a0',
  screenColor: '#0f2560',
  seatColorAt,
  crowdColors: [0xd0202e, 0xd0202e, 0x1a3f94, 0x1a3f94, 0xf4f4f6, 0xf4f4f6, 0x20232b, 0x5a6172],
  boards: ['ALLEZ LES GONES', 'LYON', 'DÉCINES-CHARPIEU'],
  defaultText: 'LYON',
  openingTifo: [
    { pattern: 'stripes', zone: 's3', tier: 'all', colors: [red, blue, white], count: 9 },
    { pattern: 'text', zone: 's3', tier: '2', colors: [white, blue, red], text: 'LYON', count: 8 },
    { pattern: 'checkers', zone: 's1', tier: 'all', colors: [red, blue, white], count: 14 },
  ],

  dronePosition: [-46, 128, 118],
  screens: [
    { t: 3.5, mount: 'roof', lift: 1.2 },
    { t: 7.5, mount: 'roof', lift: 1.2 },
  ],
  landscape: { seed: 7 },
  usesAsphaltPodium: true,
  createMaterials,
  buildRoof,
  buildSurroundings,

  halfLength: 47,
  halfWidth: 26,
  cornerRadius: 15,
  seatPitch: 0.516,
  maxBlockWidth: 16.4,
  tracedBlocks,
  tiers: [
    {
      offset: 15,
      backOffset: 36,
      rowDepth: 0.8,
      baseHeight: 1.3,
      rise: parabolicRise(0.3, 0.0035),
      rowsAtEnds: 20,
      rowsAtSides: 17,
      vomitoryRow: 0,
      plan: {
        ...planBox,
        frontX: [18.5, 18.5],
        backX: [39.4, 39.4],
        frontZ: [24.1, 24.6],
        backZ: [41.5, 41.5],
      },
    },
    {
      offset: 32.6,
      backOffset: 45,
      rowDepth: 0.8,
      baseHeight: 9.2,
      rise: parabolicRise(0.43, 0.003),
      rowsAtEnds: 14,
      rowsAtSides: 14,
      vomitoryRow: 9,
      plan: {
        ...planBox,
        frontX: [40.2, 40.4],
        backX: [54.6, 55.9],
        frontZ: [46.3, 45.6],
        backZ: [58.3, 56.9],
      },
    },
    {
      offset: 44.6,
      backOffset: 72,
      rowDepth: 0.8,
      baseHeight: 18.6,
      rise: parabolicRise(0.5, 0.0035),
      rowsAtEnds: 31,
      rowsAtSides: 31,
      vomitoryRow: 8,
      plan: {
        ...planBox,
        frontX: [58, 62.3],
        backX: [84.2, 86.3],
        frontZ: [64.7, 64.8],
        backZ: [92.8, 91.2],
      },
    },
  ],
};
