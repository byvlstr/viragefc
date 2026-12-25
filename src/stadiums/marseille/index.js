import { superellipse } from '../../bowl/curves.js';
import { hills } from '../../engine/landscape.js';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { curve, halfLength, halfWidth, outlines, sections } from './sections.js';

const palette = ['#ffffff', '#2a9fdc', '#0b2d4f'];
const [white, sky, navy] = palette;

export const marseille = {
  key: 'marseille',
  country: 'fr',
  city: 'Marseille',
  officialCapacity: 67394,

  sides: ['Ganay', 'Virage Sud', 'Jean-Bouin', 'Virage Nord'],
  endSides: [1, 3],
  homeSide: 1,
  benchSide: 1,

  palette,
  accent: '#0b74b4',
  accentAlt: '#0b2d4f',
  screenColor: '#062b45',
  seatColor: 0xdde6ee,
  wallColor: 0xb9bdc1,
  crowdColors: [0xf4f6f8, 0xf4f6f8, 0xf4f6f8, 0x2a9fdc, 0x2a9fdc, 0x1b3a5c, 0x23262e, 0x8d97a3],
  boards: ['ALLEZ MARSEILLE', 'MARSEILLE', 'ALLEZ L’OM'],
  defaultText: 'MARSEILLE',
  openingTifo: [
    {
      pattern: 'text',
      zone: 's0',
      tier: '1',
      colors: ['#1f78c1', white, white],
      text: 'MARSEILLE',
      count: 8,
    },
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [sky, white, sky], count: 11 },
    {
      pattern: 'text',
      zone: 's1',
      tier: '2',
      colors: [navy, white, sky],
      text: 'MARSEILLE',
      count: 8,
    },
    { pattern: 'checkers', zone: 's3', tier: 'all', colors: [white, sky, navy], count: 12 },
  ],

  grassHalfSize: [59, 40.6],
  walkLimits: [69.6, 42.6],
  apronHalfSize: [112, 104],
  apronColor: 0x4a5058,
  dronePosition: [-88, 172, 166],
  screens: [
    { t: 1.5, mount: 'hanging', corner: [80, 56], height: 27, width: 12 },
    { t: 5.5, mount: 'hanging', corner: [80, 56], height: 27, width: 12 },
  ],
  landscape: {
    ridges: hills.valley,
    ridgeColors: [0x8f9180, 0xb3afa2],
    city: { clearance: [185, 172] },
  },
  surroundingsOffset: 71,
  surroundingsCurve: superellipse({
    halfLength: 62,
    halfWidth: 56,
    exponent: 2,
    landmarks: [
      [0, -80],
      [70, -70],
      [90, 0],
      [70, 70],
      [0, 80],
      [-70, 70],
      [-90, 0],
      [-70, -70],
    ],
  }),
  createMaterials,
  buildRoof,

  usesSections: true,
  curve,
  sections,
  outlines,
  seatPitch: 0.5,
  maxBlockWidth: 15,
  halfLength,
  halfWidth,
  cornerRadius: 0,
};
