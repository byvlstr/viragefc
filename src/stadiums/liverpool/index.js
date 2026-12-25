import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { ANFIELD_ROAD, curve, KOP, MAIN, outlines, sections } from './sections.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#c8102e', '#ffffff', '#f6c945'];
const [red, white, gold] = palette;

export const liverpool = {
  key: 'liverpool',
  country: 'en',
  city: 'Liverpool',
  officialCapacity: 61276,

  sides: ['Kenny Dalglish', 'Kop', 'Main Stand', 'Anfield Road'],
  endSides: [KOP, ANFIELD_ROAD],
  endSidesLabel: 'Kop et Anfield Road',
  homeSide: KOP,
  benchSide: 1,

  palette,
  accent: '#c8102e',
  accentAlt: '#7d0a1d',
  screenColor: '#4a0610',
  seatColor: 0xb8121f,
  wallColor: 0xc3c6c8,
  crowdColors: [0xc8102e, 0xc8102e, 0xc8102e, 0x9a0c22, 0xf0f0f2, 0x1b1c20, 0x2a2c30, 0x5c6270],
  boards: ['COME ON REDS', 'LIVERPOOL', 'THE KOP'],
  defaultText: 'LIVERPOOL',
  openingTifo: [
    { pattern: 'stripes', zone: `s${KOP}`, tier: 'all', colors: [red, white, gold], count: 11 },
    { pattern: 'text', zone: `s${MAIN}`, tier: '0', colors: [red, white, gold], text: 'LIVERPOOL' },
  ],

  grassHalfSize: [56.6, 38.4],
  walkLimits: [57, 39],
  apronHalfSize: [108, 90],
  apronColor: 0x55585c,
  dronePosition: [138, 92, -70],
  screens: [{ t: 1.5, mount: 'hanging', corner: [66, 50], height: 15.6, width: 8.4 }],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1700, clearance: 70, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 30,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 48,
  createMaterials,
  buildRoof,
  buildSurroundings,

  usesSections: true,
  curve,
  sections,
  outlines,
  sideLimits: [1.5, 3.5, 5.5, 7.5],
  seatPitch: 0.5,
  aisleHalfWidth: 0.46,
  halfLength: 58,
  halfWidth: 41,
  cornerRadius: 0,
};
