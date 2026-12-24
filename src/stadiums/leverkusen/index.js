import { alignFront, limitDepth, limitRadius, stackRings } from '../../bowl/deck-alignment.js';
import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';
import { buildSurroundings, isFreeForTrees } from './surroundings.js';

const palette = ['#e2131c', '#111111', '#ffffff'];
const [red, black, white] = palette;

const WEST = 0;
const NORD = 1;
const OST = 2;
const SUED = 3;

/** Blocks of each side, clockwise like the ticket plan. */
const SIDES = {
  [WEST]: /^(F\w+|G4|SG1|E3|E6|SE3|VIP West)$/,
  [NORD]: /^(S?D\d+|E[1245]|SE[12]|C[2356]|SC[23]|VIP Nord)$/,
  [OST]: /^(B\w+|A3|A5|C1|C4|SC1|VIP Ost)$/,
  [SUED]: /^(H\d|G5|SG[23]|A[124]|VIP Süd)$/,
};
const sideOfBlock = (name) => Number(Object.keys(SIDES).find((side) => SIDES[side].test(name)));

const UPPER = /^(F[5-9]|G[45]|E[456]|D([6-9]|10)|C[456]|B[5-9]|A[45])$/;
const LOUNGE = 'VIP Süd';
/** Rings of the lower tier behind the first one: rear blocks, then business seats. */
const SECOND_RING = /^(D[1-5]|E[123]|C[123]|VIP West)$/;
const THIRD_RING = /^VIP (Nord|Ost)$/;
const isLower = (name) => name !== LOUNGE && !UPPER.test(name);
const ringOf = (name) => {
  if (THIRD_RING.test(name)) return 2;
  return SECOND_RING.test(name) ? 1 : 0;
};
/** Where the upper tier starts, in metres behind the first row. */
const UPPER_FRONT = 23.6;

/** Süd side, from a picture: a short lower tier, then a balcony of four rows on the lounges. */
const SUED_LOWER = /^H\d$/;
const SUED_LOWER_DEPTH = 11.3;
const BALCONY = { front: 11.9, depth: 3.3, height: 9.2 };

/** The upper corners are cut to stay under the round roof. */
const SEATS_RADIUS = 98.5;

const RED_SEAT = 0xc01a22;
const GREY_SEAT = 0x6d7683;

/** Red seats, with a grey area in the lower tier of the Ost stand. */
function seatColorAt(seat) {
  const isGrey = seat.side === OST && seat.tier === 0 && seat.x > -40 && seat.x < -4;
  return isGrey ? GREY_SEAT : RED_SEAT;
}

/** The ticket plan is a sketch: it was made narrower, and its rings brought together. */
export const leverkusen = stadiumFromPlan({
  key: 'leverkusen',
  country: 'de',
  city: 'Leverkusen',
  officialCapacity: 30210,

  sides: ['Ouest', 'Nord', 'Est', 'Sud'],
  endSides: [NORD, SUED],
  endSidesLabel: 'Nord et Sud',
  homeSide: NORD,
  benchSide: -1,
  sideOfBlock,

  palette,
  accent: '#d3141c',
  accentAlt: '#17181a',
  screenColor: '#3a0508',
  seatColorAt,
  wallColor: 0xcfd1d3,
  crowdColors: [0xd3141c, 0xd3141c, 0xb01018, 0x17181a, 0x17181a, 0x2a2c30, 0xf0f0f2, 0x5c6270],
  boards: ['HEJA LEVERKUSEN', 'LEVERKUSEN', 'NORDKURVE'],
  defaultText: 'LEVERKUSEN',
  openingTifo: [
    { pattern: 'stripes', zone: `s${NORD}`, tier: 'all', colors: [red, black, red], count: 13 },
    {
      pattern: 'text',
      zone: `s${OST}`,
      tier: '0',
      colors: [red, white, black],
      text: 'LEVERKUSEN',
    },
  ],

  grassHalfSize: [56.6, 37.6],
  walkLimits: [58, 39.4],
  apronHalfSize: [80, 66],
  apronColor: 0x6d6f72,
  dronePosition: [-70, 92, -150],
  screens: [{ t: 6.5, mount: 'hanging', offset: 14.2, height: 16.6, width: 11 }],
  landscape: {
    hasDistantBuildings: false,
    trees: { count: 1500, clearance: 50, spread: 200, isFree: isFreeForTrees },
    podiumWidth: 44,
  },
  usesAsphaltPodium: true,
  surroundingsOffset: 26,
  buildRoof,
  buildSurroundings,

  plan,
  planReach: 90,
  planMargin: 1.5,
  planDepthScale: 1,
  rowDepth: 0.786,
  aisleHalfWidth: 0.5,
  frontRow: [
    [-56.9, -40.6],
    [56.9, -40.6],
    [60.2, -37.4],
    [60.2, 39.5],
    [57, 42.5],
    [-57, 42.5],
    [-59, 39.5],
    [-59, -37.4],
  ],
  landmarks: [
    [0, -40.6],
    [58.6, -39],
    [60.2, 0],
    [58.6, 41],
    [0, 42.5],
    [-58, 41],
    [-59, 0],
    [-58, -39],
  ],
  levels: [
    {
      tier: 0,
      includes: isLower,
      arrange: (blocks, length) =>
        stackRings(
          [0, 1, 2].map((ring) => {
            const own = blocks.filter(({ name }) => ringOf(name) === ring);
            const isShort = ({ name }) => SUED_LOWER.test(name);
            return [
              ...own.filter((block) => !isShort(block)),
              ...limitDepth(own.filter(isShort), SUED_LOWER_DEPTH),
            ];
          }),
          { offset: 0, gap: 0.9, length },
        ),
      baseHeight: 1.1,
      slope: 0.36,
      curvature: 0.002,
      aisleVomitories: [11, null],
    },
    {
      tier: 2,
      hasLedBand: true,
      includes: (name) => UPPER.test(name),
      arrange: (blocks, length, ring) =>
        limitRadius(alignFront(blocks, UPPER_FRONT, length), SEATS_RADIUS, ring),
      baseHeight: 15.4,
      slope: 0.56,
    },
    // A few rows on the balcony of the lounges, above the lower Süd stand.
    {
      tier: 2,
      side: SUED,
      hasLedBand: true,
      includes: (name) => name === LOUNGE,
      arrange: (blocks, length) =>
        limitDepth(alignFront(blocks, BALCONY.front, length), BALCONY.front + BALCONY.depth),
      baseHeight: BALCONY.height,
      slope: 0.36,
    },
  ],
});
