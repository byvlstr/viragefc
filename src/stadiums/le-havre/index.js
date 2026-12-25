import { fitBetween } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import { createMaterials } from './materials.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#7cc3ec', '#14264f', '#ffffff'];
const [sky, navy, white] = palette;

const EST = 0;
const SUD = 1;
const OUEST = 2;
const NORD = 3;

/** Blocks of each side, with the corners. */
const SIDES = {
  [EST]: /^[GY]/,
  [SUD]: /^(T|V|BL4)/,
  [OUEST]: /^(B\d|BL1|C|N|Honneur)/,
  [NORD]: /^(P|BL[23])/,
};
const sideOfBlock = (name) => Number(Object.keys(SIDES).find((side) => SIDES[side].test(name)));

/** The first tier is deeper in the Ouest stand. */
const isDeep = ({ name }) => /^(B[123]|C|N[23]|Honneur)$/.test(name);
const isDeck = (number) => (name, x, z, deck) => deck === number;
const between = (front, back) => (blocks, length) => fitBetween(blocks, front, back, length);

/** Depths and heights come from pictures; the blocks come from the ticket plan. */
export const leHavre = stadiumFromPlan({
  key: 'le-havre',
  country: 'fr',
  city: 'Le Havre',
  officialCapacity: 25178,

  sides: ['Est', 'Sud', 'Ouest', 'Nord'],
  endSides: [SUD, NORD],
  endSidesLabel: 'Nord et Sud',
  homeSide: NORD,
  benchSide: 1,
  sideOfBlock,

  palette,
  accent: '#1f6fb5',
  accentAlt: '#14264f',
  screenColor: '#0d2350',
  seatColorAt: () => 0x2c61a6,
  wallColor: 0xc8cacb,
  crowdColors: [0x7cc3ec, 0x7cc3ec, 0x4a9fd6, 0x14264f, 0x14264f, 0xf0f0f2, 0x24262c, 0x5c6270],
  boards: ['ALLEZ LE HAVRE', 'LE HAVRE', 'CIEL ET MARINE'],
  defaultText: 'LE HAVRE',
  openingTifo: [
    { pattern: 'stripes', zone: `s${NORD}`, tier: 'all', colors: [sky, navy, sky], count: 11 },
    {
      pattern: 'text',
      zone: `s${EST}`,
      tier: '2',
      colors: [navy, sky, white],
      text: 'LE HAVRE',
    },
  ],

  grassHalfSize: [57, 38],
  walkLimits: [58, 39],
  apronHalfSize: [72, 54],
  apronColor: 0x66696c,
  dronePosition: [128, 92, -118],
  screens: [
    { t: 5.5, mount: 'hanging', offset: 15, height: 19.4, width: 8.4 },
    { t: 1.5, mount: 'hanging', offset: 15, height: 19.4, width: 8.4 },
  ],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 64, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 38,
  },
  surroundingsOffset: 28.5,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 60,
  planMargin: 2,
  rowDepth: 0.8,
  aisleHalfWidth: 0.6,
  frontRow: [
    [-55.5, -41],
    [55.5, -41],
    [59.5, -37],
    [59.5, 37.4],
    [55.5, 41.4],
    [-55.5, 41.4],
    [-59.5, 37.4],
    [-59.5, -37],
  ],
  landmarks: [
    [0, -41],
    [57.5, -39],
    [59.5, 0],
    [57.5, 39.4],
    [0, 41.4],
    [-57.5, 39.4],
    [-59.5, 0],
    [-57.5, -39],
  ],
  levels: [
    {
      tier: 0,
      includes: isDeck(0),
      arrange: (blocks, length) => [
        ...fitBetween(
          blocks.filter((block) => !isDeep(block)),
          0,
          8,
          length,
        ),
        ...fitBetween(blocks.filter(isDeep), 0, 13.6, length),
      ],
      baseHeight: 1,
      slope: 0.3,
      curvature: 0.002,
    },
    // Two small tiers for the guests of the Ouest stand.
    {
      tier: 1,
      side: OUEST,
      includes: isDeck(1),
      arrange: between(14.4, 19.2),
      baseHeight: 8.4,
      slope: 0.44,
    },
    {
      tier: 2,
      side: OUEST,
      includes: isDeck(3),
      arrange: between(20.6, 26.2),
      baseHeight: 13.6,
      slope: 0.5,
    },
    {
      tier: 2,
      includes: isDeck(2),
      arrange: between(8.8, 25),
      hasLedBand: true,
      baseHeight: 7.3,
      slope: 0.47,
      curvature: 0.004,
      aisleVomitories: [6, null],
    },
  ],
});
