import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForBuildings, isFreeForTrees } from './surroundings.js';

const palette = ['#ffffff', '#1e3f94', '#e3b23c'];
const [white, blue, gold] = palette;

const ESTE = 0;
const SUR = 1;
const NORTE = 3;

/** Seven decks, numbered as on the ticket plan, share the three tiers of the game. */
const isDeck = (number) => (name, x, z, deck) => deck === number;

/** The ticket plan is a sketch: depths were reduced to match the capacity. */
export const madrid = stadiumFromPlan({
  key: 'madrid',
  country: 'es',
  city: 'Madrid',
  officialCapacity: 78297,

  sides: ['Este', 'Fondo Sur', 'Oeste', 'Fondo Norte'],
  endSides: [SUR, NORTE],
  endSidesLabel: 'Fondo Norte et Sur',
  homeSide: SUR,
  benchSide: -1,

  palette,
  accent: '#1e3f94',
  accentAlt: '#14213f',
  screenColor: '#0a1c44',
  seatColor: 0x1d3f86,
  wallColor: 0xb9bcc0,
  crowdColors: [0xf4f4f6, 0xf4f4f6, 0xf4f4f6, 0xe2e4ea, 0x1e3f94, 0x24262c, 0x4a4f5c, 0x8a6f4a],
  boards: ['HALA MADRID', 'MADRID', 'VAMOS MADRID'],
  defaultText: 'MADRID',
  openingTifo: [
    { pattern: 'stripes', zone: `s${SUR}`, tier: 'all', colors: [white, blue, white], count: 13 },
    { pattern: 'text', zone: 's2', tier: '2', colors: [blue, white, gold], text: 'MADRID' },
    { pattern: 'checkers', zone: `s${NORTE}`, tier: 'all', colors: [white, blue, gold], count: 12 },
  ],

  grassHalfSize: [57, 38],
  walkLimits: [58.6, 40.2],
  apronHalfSize: [76, 58],
  apronColor: 0x4c5056,
  dronePosition: [-112, 118, 168],
  screens: [],
  landscape: {
    city: {
      clearance: [160, 145],
      isFree: isFreeForBuildings,
      facade: 'plainFacade',
      roofColor: 0xa9654c,
      storeys: [4, 9],
    },
    trees: { count: 900, isFree: isFreeForTrees },
  },
  surroundingsOffset: 63,
  buildRoof,
  buildSurroundings,

  plan,
  seatPitch: 0.47,
  planReach: 105,
  planDepthScale: 1.014,
  rowDepth: 0.74,
  aisleHalfWidth: 0.55,
  landmarks: [
    [0, -43],
    [55, -40],
    [60.5, 0],
    [55, 38],
    [0, 40],
    [-55, 38],
    [-60.5, 0],
    [-55, -40],
  ],
  levels: [
    { tier: 0, includes: isDeck(1), baseHeight: 1.2, slope: 0.27 },
    { tier: 0, includes: isDeck(2), rowsBelow: 18, baseHeight: 6.6, slope: 0.33 },
    { tier: 1, includes: isDeck(3), overhang: 4, baseHeight: 13.2, slope: 0.38 },
    { tier: 1, includes: isDeck(4), overhang: 7, rowsBelow: 16, baseHeight: 20.2, slope: 0.42 },
    {
      tier: 2,
      includes: isDeck(5),
      overhang: 10,

      baseHeight: 27,
      slope: 0.45,
      vomitoryRow: 16,
    },
    { tier: 2, includes: isDeck(6), overhang: 15, rowsBelow: 26, baseHeight: 37.4, slope: 0.47 },
    {
      tier: 2,
      side: ESTE,
      includes: isDeck(7),
      overhang: 15,
      rowsBelow: 36,
      baseHeight: 43,
      slope: 0.47,
    },
  ],
});
