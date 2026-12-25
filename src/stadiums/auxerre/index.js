import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import {
  curve,
  END_UPPER,
  LECLERC,
  OFFICIELLE,
  outlines,
  sections,
  TENNIS,
  VAUX,
} from './sections.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#1d4fc0', '#ffffff', '#0d2350'];
const [blue, white, navy] = palette;

const SEAT = { white: 0xd9dbdb, grey: 0x8b8e90, darkGrey: 0x55585b, blue: 0x2350b8 };
/** The middle of the main stand has blue seats, between white ones. */
const BLUE_HALF_LENGTH = 25;

function seatColorAt({ side, tier, row, x }) {
  if (side === OFFICIELLE) {
    if (Math.abs(x) < BLUE_HALF_LENGTH) return SEAT.blue;
    return row < 15 ? SEAT.white : SEAT.grey;
  }
  if (side === TENNIS || tier === 0) return SEAT.white;
  // Behind the goals, the seats get darker towards the back.
  return row < END_UPPER.rowCount / 2 ? SEAT.grey : SEAT.darkGrey;
}

export const auxerre = {
  key: 'auxerre',
  country: 'fr',
  city: 'Auxerre',
  officialCapacity: 18541,

  sides: ['Tennis', 'Vaux', 'Officielle', 'Leclerc'],
  endSides: [VAUX, LECLERC],
  endSidesLabel: 'Vaux et Leclerc',
  homeSide: LECLERC,
  benchSide: 1,

  palette,
  accent: '#1d4fc0',
  accentAlt: '#0d2350',
  screenColor: '#0b1f4d',
  seatColorAt,
  wallColor: 0xd4d6d6,
  crowdColors: [0x1d4fc0, 0x1d4fc0, 0xf0f0f2, 0xf0f0f2, 0xf0f0f2, 0x0d2350, 0x24262c, 0x5c6270],
  boards: ['ALLEZ AUXERRE', 'AUXERRE', 'TRIBUNE VAUX'],
  defaultText: 'AUXERRE',
  openingTifo: [
    {
      pattern: 'text',
      zone: `s${LECLERC}`,
      tier: '0',
      colors: [white, blue, navy],
      text: 'ALLEZ AUXERRE',
    },
    { pattern: 'checkers', zone: `s${LECLERC}`, tier: '1', colors: [blue, white, blue], count: 14 },
  ],

  grassHalfSize: [55.6, 36.8],
  walkLimits: [58, 39.6],
  apronHalfSize: [59.4, 40.9],
  apronColor: 0x1c46b4,
  dronePosition: [86, 62, -92],
  screens: [{ mount: 'freestanding', position: [-75.4, 0], height: 13, width: 7.4 }],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1700, clearance: 62, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 41,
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
  seatPitch: 0.48,
  aisleHalfWidth: 0.5,
  halfLength: 59.5,
  halfWidth: 41,
  cornerRadius: 0,
};
