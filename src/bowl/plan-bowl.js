import { convexOutline } from './curves.js';
import { convexHull, pairs, simplifyOutline } from './polygons.js';
import { parabolicRise } from './rise.js';

const TAU = Math.PI * 2;
/** Distance given to a ray that meets no block. */
const NO_BLOCK = 1e9;

/**
 * Describes a stadium from its traced seating plan (see tools/read_plan.py) and a few settings.
 *
 * Specific options, on top of the usual stadium settings:
 *  - plan: [[blockName, [x, z, x, z, …], deck?], …] in metres, pitch centred on the origin; the
 *    deck number is only useful when names and places are not enough to sort the blocks
 *  - landmarks: eight [x, z] points, see `superellipse` in curves.js
 *  - frontRow: convex outline of the first row, clockwise from the top left, when it cannot be
 *    worked out from the blocks
 *  - levels: [{ tier, side?, includes(name, x, z, deck), baseHeight, slope, curvature?, … }];
 *    `arrange(blocks, length, ring)` moves the blocks, see deck-alignment.js; `seatPitch` and
 *    `rowDepth` replace the ones of the stadium, for standing areas; `aisleWidth` narrows the gaps
 *    between the blocks
 *  - planMargin: how far in front of it, in metres (6 unless given; less for sharp corners)
 *  - planReach: how far from the first row the plan goes, in metres (70 unless given)
 *  - rowDepth, planDepthScale, aisleHalfWidth: found by tools/fit-capacity.mjs
 *
 * The geometry is only computed when the stadium is opened.
 */
export function stadiumFromPlan(options) {
  const fit = { rowDepth: options.rowDepth ?? 0.8, depthScale: options.planDepthScale ?? 1 };
  const stadium = {
    usesSections: true,
    seatPitch: 0.5,
    maxBlockWidth: 14,
    halfLength: 52.5,
    halfWidth: 34,
    cornerRadius: 0,
    ...options,
  };
  let isReady = false;

  stadium.applyFit = ({ aisleHalfWidth, rowDepth, depthScale }) => {
    stadium.aisleHalfWidth = aisleHalfWidth;
    fit.rowDepth = rowDepth;
    fit.depthScale = depthScale;
    isReady = false;
  };

  stadium.prepare = () => {
    if (isReady) return;
    isReady = true;
    const blocks = options.plan.map(([name, flat, deck]) => {
      const outline = pairs(flat);
      const average = (axis) => outline.reduce((sum, p) => sum + p[axis], 0) / outline.length;
      return { name, outline, deck, x: average(0), z: average(1) };
    });
    const front = options.frontRow ?? frontLine(blocks);
    const curve = convexOutline({
      points: front,
      landmarks: options.landmarks,
      reach: options.planReach ?? 70,
      margin: options.planMargin,
    });
    stadium.curve = curve;
    stadium.surroundingsCurve = curve;
    stadium.sections = options.levels.map((level) => createSection(level, blocks, curve, fit));
  };

  return stadium;
}

/** First row: first block met by rays from the centre spot, then convex hull. */
function frontLine(blocks) {
  const rayCount = 720;
  const rays = [];
  for (let i = 0; i < rayCount; i++) {
    const cos = Math.cos((i / rayCount) * TAU);
    const sin = Math.sin((i / rayCount) * TAU);
    let nearest = NO_BLOCK;
    for (const { outline } of blocks) {
      for (let k = 0; k < outline.length; k++) {
        const from = outline[k];
        const to = outline[(k + 1) % outline.length];
        const edgeX = to[0] - from[0];
        const edgeZ = to[1] - from[1];
        const determinant = cos * edgeZ - sin * edgeX;
        if (Math.abs(determinant) < 1e-9) continue;
        const distance = (from[0] * edgeZ - from[1] * edgeX) / determinant;
        const alongEdge = (from[0] * sin - from[1] * cos) / determinant;
        if (distance > 20 && alongEdge >= 0 && alongEdge <= 1) {
          nearest = Math.min(nearest, distance);
        }
      }
    }
    rays.push([nearest, cos, sin]);
  }

  // A ray slipping between two blocks hits the stand behind: compare it with its neighbours.
  const points = [];
  rays.forEach(([distance, cos, sin], index) => {
    if (distance === NO_BLOCK) return; // open corner
    const neighbours = [];
    for (let k = -10; k <= 10; k++) neighbours.push(rays[(index + k + rayCount) % rayCount][0]);
    neighbours.sort((a, b) => a - b);
    if (distance < neighbours[10] * 1.012) points.push([distance * cos, distance * sin]);
  });
  return simplifyOutline(convexHull(points));
}

function createSection(level, blocks, curve, fit) {
  const referenceOffset = 12;
  const length = curve.perimeter(referenceOffset);
  const plannedBlocks = blocks
    .filter((block) => level.includes(block.name, block.x, block.z, block.deck))
    .map((block) => {
      block.unrolled ??= {};
      block.unrolled[fit.depthScale] ??= unroll(block, curve, referenceOffset, length, fit);
      return { name: block.name, deck: block.deck, polygon: block.unrolled[fit.depthScale] };
    });
  const sectionBlocks =
    level.arrange?.(plannedBlocks, length, { curve, referenceOffset }) ?? plannedBlocks;
  const rowDepth = level.rowDepth ?? fit.rowDepth;

  const offsets = sectionBlocks
    .flatMap((block) => block.polygon.map((point) => point[1]))
    .sort((a, b) => a - b);
  const start = offsets[Math.floor(offsets.length * (level.frontQuantile ?? 0.03))];
  const end = offsets[offsets.length - 1];
  const rowCount = Math.round((end - start) / rowDepth);
  return {
    isPolygonal: true,
    isRing: true,
    referenceOffset,
    length,
    cutouts: [],
    maxBlockWidth: 14,
    ...level,
    offset: start,
    rowCount,
    rowDepth: (end - start) / rowCount,
    backOffset: end + 1,
    rise: parabolicRise(level.slope, level.curvature ?? 0),
    blocks: sectionBlocks,
  };
}

/** Converts a block outline from world coordinates to [distance along the ring, offset]. */
function unroll(block, curve, referenceOffset, length, fit) {
  const centre = curve.arcLength(curve.nearest(block.x, block.z), referenceOffset);
  const polygon = [];
  block.outline.forEach((from, index) => {
    const to = block.outline[(index + 1) % block.outline.length];
    const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 1.2));
    for (let step = 0; step < steps; step++) {
      const x = from[0] + ((to[0] - from[0]) * step) / steps;
      const z = from[1] + ((to[1] - from[1]) * step) / steps;
      const t = curve.nearest(x, z);
      const [frontX, frontZ, normalX, normalZ] = curve.pointAt(t, 0);
      const raw = curve.arcLength(t, referenceOffset);
      const along = centre + ((raw - centre + length * 1.5) % length) - length / 2;
      const offset = (x - frontX) * normalX + (z - frontZ) * normalZ;
      polygon.push([along, offset * fit.depthScale]);
    }
  });
  return polygon;
}
