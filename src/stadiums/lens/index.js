import { buildRoof } from './roof.js';
import { curve, halfLength, halfWidth, sections } from './sections.js';

const palette = ['#f7c600', '#d6111e', '#ffffff'];
const [gold, red, white] = palette;

export const lens = {
  key: 'lens',
  country: 'fr',
  city: 'Lens',
  officialCapacity: 38223,

  sides: ['Marek-Xercès', 'Delacourt', 'Max-Lepagnot', 'Trannin'],
  endSides: [1, 3],
  endSidesLabel: 'Trannin et Delacourt',
  homeSide: 0,
  benchSide: 1,

  palette,
  accent: '#c8101c',
  accentAlt: '#e0a800',
  screenColor: '#3d0508',
  seatColor: 0x4a4c50,
  wallColor: 0xd9dcdf,
  crowdColors: [0xe9b800, 0xe9b800, 0xc4141f, 0xa30f1a, 0x1b1c20, 0x24262c, 0xe8e8ea, 0x555a66],
  boards: ['ALLEZ LENS', 'LENS', 'SANG ET OR'],
  defaultText: 'LENS',
  openingTifo: [
    { pattern: 'stripes', zone: 's0', tier: 'all', colors: [red, gold, red], count: 11 },
    { pattern: 'text', zone: 's0', tier: '2', colors: [red, gold, red], text: 'LENS', count: 8 },
    { pattern: 'checkers', zone: 's1', tier: 'all', colors: [red, gold, white], count: 10 },
  ],

  grassHalfSize: [56, 37.4],
  walkLimits: [61.2, 38.9],
  apronHalfSize: [78, 62],
  apronColor: 0x3b3c40,
  dronePosition: [-58, 116, 132],
  screens: [
    { t: 1.5, mount: 'posts' },
    { t: 5.5, mount: 'posts' },
  ],
  surroundingsOffset: 66,
  hasOpenCorners: true,
  facadeMaterial: 'cladding',
  buildRoof,

  usesSections: true,
  curve,
  sections,
  seatPitch: 0.5,
  maxBlockWidth: 30,
  halfLength,
  halfWidth,
  cornerRadius: 0,
};
