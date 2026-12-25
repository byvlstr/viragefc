import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';

const palette = ['#d6142a', '#ffffff', '#17181b'];
const [red, white, black] = palette;

const PEN_HUEL = 0;
const ATLANTIQUE = 1;
const FOUCAULD = 2;
const QUIMPER = 3;

/** Blocks are named after the letter of their stand on the ticket plan. */
const startsWith = (letter) => (name) => name.startsWith(letter);

/** The Foucauld stand has grey seats, with brown ones in front of the halfway line. */
function seatColorAt(seat) {
  if (seat.side !== FOUCAULD) return 0xcf1626;
  return seat.x > -27 && seat.x < 26 ? 0x7c4238 : 0xaaa69b;
}

/**
 * The ticket plan is a sketch: its stands were brought closer to the pitch, and the depth of each
 * one was set to match its published number of seats.
 */
export const brest = stadiumFromPlan({
  key: 'brest',
  country: 'fr',
  city: 'Brest',
  officialCapacity: 15220,

  sides: ['Pen Huel', 'Atlantique', 'Foucauld', 'Quimper'],
  endSides: [ATLANTIQUE, QUIMPER],
  endSidesLabel: 'Atlantique et Quimper',
  homeSide: QUIMPER,
  benchSide: 1,

  palette,
  accent: '#cf1428',
  accentAlt: '#17181b',
  screenColor: '#3d0710',
  seatColorAt,
  wallColor: 0xc9cbcc,
  crowdColors: [0xcf1626, 0xcf1626, 0xb01020, 0xf0f0f2, 0xf0f0f2, 0x24262c, 0x3a3e46, 0x5c6270],
  boards: ['ALLEZ BREST', 'BREST', 'ALLEZ LES TI-ZEFS'],
  defaultText: 'BREST',
  openingTifo: [
    { pattern: 'stripes', zone: 's3', tier: 'all', colors: [red, white, red], count: 9 },
    { pattern: 'text', zone: 's0', tier: 'all', colors: [red, white, black], text: 'BREST' },
    { pattern: 'checkers', zone: 's1', tier: 'all', colors: [red, white, black], count: 10 },
  ],

  grassHalfSize: [56.4, 37.2],
  walkLimits: [58, 38.4],
  apronHalfSize: [88, 74],
  apronColor: 0x55575b,
  dronePosition: [84, 78, 74],
  screens: [{ t: 7.5, mount: 'freestanding', position: [-59.5, -40], height: 9.5, width: 6 }],
  landscape: {
    city: { clearance: [116, 104], roofColor: 0x75869c, storeys: [2, 3], facade: 'plainFacade' },
    trees: { count: 900 },
  },
  surroundingsOffset: 28,
  createMaterials,
  buildRoof,

  plan,
  planDepthScale: 1,
  rowDepth: 0.8,
  aisleHalfWidth: 0.56,
  frontRow: [
    [-58.5, -40],
    [59, -40],
    [59, 44],
    [-58.5, 44],
  ],
  landmarks: [
    [0, -40],
    [59, -40],
    [59, 0],
    [59, 44],
    [0, 44],
    [-58.5, 44],
    [-58.5, 0],
    [-58.5, -40],
  ],
  levels: [
    {
      tier: 0,
      side: PEN_HUEL,
      includes: startsWith('A'),
      baseHeight: 1.3,
      slope: 0.42,
      vomitoryRow: 6,
      vomitorySpacing: 1,
    },
    {
      tier: 0,
      side: ATLANTIQUE,
      includes: startsWith('Q'),
      baseHeight: 1.1,
      slope: 0.34,
      vomitoryRow: 2,
      vomitorySpacing: 1,
    },
    { tier: 0, side: FOUCAULD, includes: startsWith('F'), baseHeight: 5, slope: 0.46 },
    { tier: 0, side: QUIMPER, includes: startsWith('E'), baseHeight: 1.1, slope: 0.36 },
  ],
});
