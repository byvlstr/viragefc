import { buildRoof } from './roof.js';
import { curve, sections } from './sections.js';

const palette = ['#102a83', '#da1a32', '#ffffff'];
const [blue, red, white] = palette;

export const paris = {
  key: 'psg',
  country: 'fr',
  city: 'Paris',
  officialCapacity: 47929,

  sides: ['Paris', 'Boulogne', 'Borelli', 'Auteuil'],
  endSides: [1, 3],
  homeSide: 3,
  benchSide: 1,

  palette,
  accent: '#12307f',
  accentAlt: '#da1a32',
  screenColor: '#081633',
  seatColor: 0x23398f,
  wallColor: 0x9a9c9e,
  crowdColors: [0x14265f, 0x14265f, 0x1b3180, 0x10193a, 0xc4202f, 0xf2f2f4, 0x23262e, 0x6d7482],
  boards: ['ICI C’EST PARIS', 'PARIS', 'ALLEZ PARIS'],
  defaultText: 'PARIS',
  openingTifo: [
    { pattern: 'stripes', zone: 's3', tier: 'all', colors: [blue, red, blue], count: 9 },
    { pattern: 'text', zone: 's3', tier: '0', colors: [white, blue, red], text: 'PARIS', count: 8 },
    { pattern: 'diagonal', zone: 's1', tier: 'all', colors: [blue, red, white], count: 9 },
  ],

  grassHalfSize: [58.3, 38.2],
  walkLimits: [72, 42.2],
  apronHalfSize: [88, 56],
  apronColor: 0x24349a,
  dronePosition: [60, 122, 126],
  screens: [
    { t: 3.5, mount: 'tier' },
    { t: 7.5, mount: 'tier' },
  ],
  surroundingsOffset: 44.1,
  surroundingsCurve: curve,
  buildRoof,

  usesSections: true,
  curve,
  sections,
  lowerTierShadeOnly: true,
  seatPitch: 0.516,
  aisleHalfWidth: 0.59,
  maxBlockWidth: 11.5,
  halfLength: 75,
  halfWidth: 43.5,
  cornerRadius: 0,
};
