import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { COLOMBIER, COUBERTIN, curve, outlines, SAINT_LEONARD, sections } from './sections.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#141518', '#ffffff', '#8d9196'];
const [black, white, grey] = palette;

export const angers = {
  key: 'angers',
  country: 'fr',
  city: 'Angers',
  officialCapacity: 19800,

  sides: ['Jean-Bouin', 'Coubertin', 'Saint-Léonard', 'Colombier'],
  endSides: [COUBERTIN, COLOMBIER],
  endSidesLabel: 'Coubertin et Colombier',
  homeSide: COUBERTIN,
  benchSide: 1,

  palette,
  accent: '#3b3e45',
  accentAlt: '#141518',
  screenColor: '#17181c',
  seatColor: 0x1d1e21,
  wallColor: 0x8b8e92,
  crowdColors: [0x1b1c20, 0x1b1c20, 0x1b1c20, 0xf0f0f2, 0xf0f0f2, 0x2a2c30, 0x5c6270, 0x6d1f28],
  boards: ['ALLEZ ANGERS', 'ANGERS', 'TRIBUNE COLOMBIER'],
  defaultText: 'ANGERS',
  openingTifo: [
    {
      pattern: 'stripes',
      zone: `s${COUBERTIN}`,
      tier: 'all',
      colors: [black, white, black],
      count: 13,
    },
    {
      pattern: 'text',
      zone: `s${SAINT_LEONARD}`,
      tier: '0',
      colors: [white, black, grey],
      text: 'ANGERS',
    },
  ],

  grassHalfSize: [56.2, 37.6],
  walkLimits: [58, 39.4],
  apronHalfSize: [59.5, 43.4],
  apronColor: 0x4b4d50,
  dronePosition: [-104, 66, 98],
  screens: [
    { mount: 'freestanding', position: [64.5, 45.5], height: 13, width: 8.2 },
    { mount: 'freestanding', position: [-65, -47.5], height: 13, width: 8.2 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 78, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 52,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 2,
  createMaterials,
  buildRoof,
  buildSurroundings,

  usesSections: true,
  curve,
  sections,
  outlines,
  sideLimits: [1.5, 3.5, 5.5, 7.5],
  seatPitch: 0.5,
  aisleHalfWidth: 0.5,
  halfLength: 59.6,
  halfWidth: 42,
  cornerRadius: 0,
};
