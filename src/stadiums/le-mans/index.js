import { alignFront, stackRings } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { createMaterials } from './materials.js';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#d8141f', '#f7c21a', '#ffffff'];
const [red, gold, white] = palette;

const EST = 0;
const SUD = 1;
const NORD = 3;

/**
 * Lower blocks are numbered from 101, the rows of the boxes from 201 and the upper tier from 301.
 * The first two make a single lower tier.
 */
const TIER_BY_NAME = { Présidentielle: 0, Salon: 0, Loges: 1, Média: 2 };
const tierOf = (name) => TIER_BY_NAME[name] ?? Number(name[0]) - 1;
/** Where the upper tier starts, in metres behind the first row. */
const UPPER_FRONT = 17.4;

/** Red and yellow seats are mixed: mostly yellow in the lower tier, red in the upper one. */
function seatColorAt(seat) {
  const random = Math.abs(Math.sin(seat.row * 12.99 + seat.number * 78.23 + seat.block * 37.7));
  const redShare = seat.tier ? 0.8 : 0.16;
  return random < redShare ? 0xc9151f : 0xefb71b;
}

/**
 * The ticket plan is a sketch: the stands were made narrower to match the capacity, and brought
 * closer to the pitch from the pictures.
 */
export const leMans = stadiumFromPlan({
  key: 'lemans',
  country: 'fr',
  city: 'Le Mans',
  officialCapacity: 25064,

  sides: ['Est', 'Sud', 'Ouest', 'Nord'],
  endSides: [SUD, NORD],
  endSidesLabel: 'Nord et Sud',
  homeSide: SUD,
  benchSide: 1,

  palette,
  accent: '#c9151f',
  accentAlt: '#d99a00',
  screenColor: '#43060a',
  seatColorAt,
  wallColor: 0xbcbdbe,
  crowdColors: [0xc9151f, 0xc9151f, 0xa80f1a, 0xefb71b, 0xefb71b, 0xf0f0f2, 0x24262c, 0x5c6270],
  boards: ['ALLEZ LE MANS', 'LE MANS', 'SANG ET OR'],
  defaultText: 'LE MANS',
  openingTifo: [
    { pattern: 'stripes', zone: `s${SUD}`, tier: 'all', colors: [red, gold, red], count: 13 },
    {
      pattern: 'text',
      zone: `s${EST}`,
      tier: '2',
      colors: [gold, red, white],
      text: 'LE MANS',
    },
    { pattern: 'checkers', zone: `s${NORD}`, tier: 'all', colors: [red, gold, white], count: 12 },
  ],

  grassHalfSize: [57.4, 38.4],
  walkLimits: [60, 41.2],
  apronHalfSize: [76, 58],
  apronColor: 0x6f7072,
  dronePosition: [-96, 92, 104],
  screens: [
    { t: 3.5, mount: 'hanging', offset: 25, height: 16.8, width: 7.4 },
    { t: 7.5, mount: 'hanging', offset: 25, height: 16.8, width: 7.4 },
  ],
  landscape: {
    trees: { count: 2300, clearance: 34, spread: 340, isFree: isFreeForTrees },
    podiumWidth: 30,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 32,
  createMaterials,
  buildRoof,
  buildSurroundings,

  plan,
  planDepthScale: 0.666,
  rowDepth: 0.908,
  aisleHalfWidth: 0.63,
  frontRow: [
    [-58.8, -42.7],
    [58.8, -42.7],
    [61.5, -40],
    [61.5, 40],
    [58.8, 42.7],
    [-58.8, 42.7],
    [-61.5, 40],
    [-61.5, -40],
  ],
  landmarks: [
    [0, -42.7],
    [60.2, -41.4],
    [61.5, 0],
    [60.2, 41.4],
    [0, 42.7],
    [-60.2, 41.4],
    [-61.5, 0],
    [-60.2, -41.4],
  ],
  levels: [
    {
      tier: 0,
      includes: (name) => tierOf(name) < 2,
      arrange: (blocks, length) =>
        stackRings(
          [0, 1].map((ring) => blocks.filter(({ name }) => tierOf(name) === ring)),
          { offset: 0, gap: 0.9, length },
        ),
      baseHeight: 1,
      slope: 0.33,
      curvature: 0.002,
      aisleVomitories: [9, null],
    },
    {
      tier: 2,
      hasLedBand: true,
      includes: (name) => tierOf(name) === 2,
      arrange: (blocks, length) => alignFront(blocks, UPPER_FRONT, length),
      baseHeight: 11.6,
      slope: 0.52,
      aisleVomitories: [4, null],
    },
  ],
});
