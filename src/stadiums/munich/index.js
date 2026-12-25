import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { curve, sections } from './sections.js';
import { buildSurroundings } from './surroundings.js';

const palette = ['#dc052d', '#ffffff', '#0066b2'];
const [red, white, blue] = palette;

export const munich = {
  key: 'munich',
  country: 'de',
  city: 'Munich',
  officialCapacity: 75000,

  sides: ['Ouest', 'Nord', 'Est', 'Sud'],
  endSides: [1, 3],
  endSidesLabel: 'Nord et Sud',
  homeSide: 3,
  benchSide: -1,

  palette,
  accent: '#c4042a',
  accentAlt: '#1d2430',
  screenColor: '#4a0312',
  seatColorAt: (seat) => [0xc9cdd2, 0xc4112b, 0xa9aeb5][seat.tier],
  wallColor: 0xaeb2b6,
  crowdColors: [0xd0122f, 0xd0122f, 0xb00c26, 0xd0122f, 0xf2f2f4, 0xf2f2f4, 0x20242c, 0x4a5a78],
  boards: ['FORZA MÜNCHEN', 'MÜNCHEN', 'SÜDKURVE'],
  defaultText: 'MÜNCHEN',
  openingTifo: [
    { pattern: 'stripes', zone: 's3', tier: 'all', colors: [red, white, red], count: 13 },
    {
      pattern: 'text',
      zone: 's3',
      tier: '1',
      colors: [white, red, blue],
      text: 'MÜNCHEN',
      count: 8,
    },
    { pattern: 'checkers', zone: 's1', tier: 'all', colors: [red, white, blue], count: 12 },
  ],

  grassHalfSize: [57, 37.6],
  walkLimits: [58.4, 40.4],
  apronHalfSize: [78, 60],
  apronColor: 0x3a3d42,
  dronePosition: [72, 146, 146],
  screens: [
    { t: 2.5, mount: 'hanging', offset: 9, height: 37.4, width: 13.3 },
    { t: 6.5, mount: 'hanging', offset: 9, height: 37.4, width: 13.3 },
  ],
  landscape: { trees: { count: 1900, clearance: 122, spread: 250 } },
  surroundingsOffset: 61,
  surroundingsCurve: curve,
  createMaterials,
  buildRoof,
  buildSurroundings,

  usesSections: true,
  curve,
  sections,
  sideLimits: [1.5, 3.427, 5.57, 7.48],
  seatPitch: 0.467,
  aisleHalfWidth: 0.6,
  maxBlockWidth: 12.5,
  halfLength: 59.5,
  halfWidth: 41.5,
  cornerRadius: 0,
};
