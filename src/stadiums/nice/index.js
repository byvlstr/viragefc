import { parabolicRise } from '../../bowl/rise.js';
import { hills } from '../../engine/landscape.js';
import tracedBlocks from './blocks.json';
import { buildExtras } from './extras.js';
import { buildRoof } from './roof.js';

const palette = ['#d3122a', '#111214', '#ffffff'];
const [red, black, white] = palette;

export const nice = {
  key: 'nice',
  country: 'fr',
  city: 'Nice',
  officialCapacity: 36178,

  sides: ['Garibaldi (Est)', 'Populaire Sud', 'Ségurane (Ouest)', 'Ray (Nord)'],
  endSides: [1, 3],
  homeSide: 1,
  benchSide: 1,

  palette,
  accent: '#d3122a',
  accentAlt: '#111214',
  screenColor: '#33060d',
  flareColor: 0xff2a18,
  seatColor: 0xb9bcc2,
  crowdColors: [0xc4122a, 0xc4122a, 0x9f1022, 0x17181b, 0x17181b, 0x24262c, 0xe8e8ea, 0x555a66],
  boards: ['ISSA NISSA', 'NICE', 'ALLEZ LE GYM'],
  defaultText: 'NISSA',
  openingTifo: [
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [red, black, red], count: 12 },
    {
      pattern: 'text',
      zone: 's1',
      tier: '0',
      colors: [white, red, black],
      text: 'ISSA NISSA',
      count: 8,
    },
    { pattern: 'sunburst', zone: 's3', tier: 'all', colors: [red, black, white], count: 9 },
  ],

  dronePosition: [-70, 112, 128],
  screens: [
    { t: 3.5, mount: 'roof', lift: 0 },
    { t: 7.5, mount: 'roof', lift: 0 },
  ],
  landscape: { ridges: hills.valley, seed: 23 },
  buildRoof,
  buildExtras,

  halfLength: 58,
  halfWidth: 32,
  cornerRadius: 8,
  seatPitch: 0.516,
  maxBlockWidth: 16,
  tracedBlocks,
  tiers: [
    {
      offset: 8,
      backOffset: 29,
      rowDepth: 0.8,
      baseHeight: 2,
      rise: parabolicRise(0.32, 0.003),
      rowsAtEnds: 20,
      rowsAtSides: 20,
      vomitoryRow: 0,
      plan: {
        left: 9,
        right: 171,
        top: 107,
        bottom: 211,
        frontX: [2.7, 2.8],
        backX: [27.8, 24.9],
        frontZ: [6, 4.2],
        backZ: [28.1, 26.3],
      },
    },
    {
      offset: 25.2,
      backOffset: 37,
      rowDepth: 0.85,
      baseHeight: 10.8,
      rise: parabolicRise(0.47, 0.004),
      rowsAtEnds: 10,
      rowsAtSides: 10,
      vomitoryRow: 4,
      plan: {
        left: 17,
        right: 160,
        top: 106.3,
        bottom: 214.5,
        frontX: [36.8, 36.7],
        backX: [63.2, 63.4],
        frontZ: [28.5, 24.2],
        backZ: [53.1, 48.5],
      },
    },
    {
      offset: 35.4,
      backOffset: 50,
      rowDepth: 0.8,
      baseHeight: 19.4,
      rise: parabolicRise(0.55, 0.006),
      rowsAtEnds: 9,
      rowsAtSides: 15,
      vomitoryRow: 3,
      plan: {
        left: 26,
        right: 150,
        top: 115,
        bottom: 200,
        frontX: [73, 74.4],
        backX: [83.1, 84.2],
        frontZ: [62.6, 62.8],
        backZ: [81.9, 83.1],
      },
    },
  ],
};
