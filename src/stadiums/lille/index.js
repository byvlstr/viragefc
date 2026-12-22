import { stadiumFromPlan } from '../../bowl/plan-bowl.js';
import plan from './plan.json';
import { buildRoof } from './roof.js';

const palette = ['#e01e2d', '#ffffff', '#1d2a55'];
const [red, white, navy] = palette;

const NORD = 1;
const SUD = 3;

/**
 * Names give the tier: C04 is on level 0, CA on level 1 and C24 on level 2. The boxes and the
 * blocks without a name are sorted by their place, in metres from the centre spot.
 */
function tierOf(name, x, z) {
  if (/^[A-N]0/.test(name)) return 0;
  if (/^[A-N]2/.test(name)) return 2;
  if (name === 'Loges') return z > -72 ? 1 : 2;
  if (name === '') return Math.abs(x) < 75 && Math.abs(z) < 60 ? 0 : 2;
  return 1;
}
const isInTier = (tier) => (name, x, z) => tierOf(name, x, z) === tier;

export const lille = stadiumFromPlan({
  key: 'lille',
  country: 'fr',
  city: 'Lille',
  officialCapacity: 50186,

  sides: ['Ouest', 'Nord', 'Est', 'Sud'],
  endSides: [NORD, SUD],
  endSidesLabel: 'Nord et Sud',
  homeSide: NORD,
  benchSide: -1,

  palette,
  accent: '#d01a29',
  accentAlt: '#1b2648',
  screenColor: '#3d0710',
  seatColorAt: (seat) => [0xa4a9ae, 0x8d9298, 0x777c83][seat.tier],
  wallColor: 0xaeb1b4,
  crowdColors: [0xd41c2a, 0xd41c2a, 0xb01522, 0xf2f2f4, 0xf2f2f4, 0x1d2a55, 0x22252c, 0x6d7480],
  boards: ['ALLEZ LILLE', 'LILLE', 'LES DOGUES'],
  defaultText: 'LILLE',
  openingTifo: [
    { pattern: 'stripes', zone: 's1', tier: 'all', colors: [red, white, red], count: 13 },
    { pattern: 'text', zone: 's1', tier: '2', colors: [white, red, navy], text: 'LILLE', count: 8 },
    { pattern: 'checkers', zone: 's3', tier: 'all', colors: [red, white, navy], count: 12 },
  ],

  grassHalfSize: [58.6, 40.4],
  walkLimits: [60, 41.4],
  apronHalfSize: [84, 64],
  apronColor: 0x4b4e53,
  dronePosition: [-96, 128, 108],
  screens: [
    { t: 1.5, mount: 'hanging', offset: 30, height: 30, width: 11 },
    { t: 5.5, mount: 'hanging', offset: 30, height: 30, width: 11 },
  ],
  landscape: { podiumWidth: 74, trees: { clearance: 84 } },
  usesAsphaltPodium: true,
  buildRoof,

  plan,
  // Small blocks stand alone behind the open corners of level 0.
  frontRow: [
    [-55, -41.6],
    [53.5, -41.6],
    [62, -34.2],
    [62, 35.6],
    [53.5, 43],
    [-55, 43],
    [-62, 35.6],
    [-62, -34.2],
  ],
  planDepthScale: 0.98,
  rowDepth: 0.76,
  aisleHalfWidth: 0.52,
  landmarks: [
    [0, -65],
    [84, -64],
    [90, 0],
    [84, 64],
    [0, 65],
    [-84, 64],
    [-90, 0],
    [-84, -64],
  ],
  levels: [
    { tier: 0, includes: isInTier(0), baseHeight: 1.4, slope: 0.36, curvature: 0.003 },
    { tier: 1, includes: isInTier(1), hasLedBand: true, baseHeight: 9.2, slope: 0.46 },
    {
      tier: 2,
      includes: isInTier(2),
      hasLedBand: true,
      baseHeight: 15,
      slope: 0.52,
      curvature: 0.002,
    },
  ],
});
