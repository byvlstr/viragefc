import {
  Beams,
  evenPositions,
  geometryFrom,
  profileCurve,
  sweepAlongCurve,
} from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/** The envelope: 2,784 diamond-shaped cushions, 96 per row on 29 rows. */
const CUSHIONS_PER_ROW = 96;
const CUSHION_ROWS = 29;
/** Rows of the facade; the rest is the roof. */
const FACADE_ROWS = 11;
/** The envelope is sampled eight times per row. */
const SAMPLES = 8;

/** Cross-section from the ground, over the top, to the opening: [offset, height]. */
const ENVELOPE = [
  [64.6, 4],
  [68.3, 12],
  [69.6, 21],
  [69.2, 31],
  [66.8, 39.6],
  [59.5, 45.8],
  [47, 48.8],
  [33, 49.8],
  [20, 49.2],
  [10, 47.6],
  [4, 45.6],
];

/** Dark textile ceiling seen from the stands. */
const CEILING = [
  [3.6, 44.7],
  [9, 45.7],
  [18, 46.5],
  [29, 46.8],
  [40, 46.3],
  [50, 45],
  [57, 43.8],
  [62, 42.9],
];

const COLOR = {
  slit: 0xffffff,
  ceilingBeam: 0x2c2e2d,
  catwalk: 0x222426,
  rail: 0x3a3d40,
  speaker: 0x17181a,
};

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addEnvelope(kit);
  addCeiling(kit);
  addCatwalk(kit);
  addLamps(kit);
  kit.finish();
}

/** Envelope points as [offset, height, normalOffset, normalHeight]. */
function sampleEnvelope() {
  const curve = profileCurve(ENVELOPE);
  const count = CUSHION_ROWS * SAMPLES;
  return Array.from({ length: count + 1 }, (_, i) => {
    const point = curve.getPoint(i / count);
    const tangent = curve.getTangent(i / count);
    return [point.x, point.y, tangent.y, -tangent.x];
  });
}

function addEnvelope(kit) {
  const { curve, materials } = kit;
  const envelope = sampleEnvelope();
  const tableSize = 768;
  const table = evenPositions(curve, 46, tableSize);

  const cushions = (firstRow, lastRow) => {
    const parts = 4;
    const positions = [];
    const indices = [];
    for (let row = firstRow; row < lastRow; row++) {
      for (let i = 0; i < CUSHIONS_PER_ROW; i++) {
        const first = positions.length / 3;
        for (let a = 0; a <= parts; a++) {
          for (let b = 0; b <= parts; b++) {
            const x = (a / parts) * 2 - 1;
            const y = (b / parts) * 2 - 1;
            const along = i + (row % 2) / 2 + (x + y) / 4;
            const up = Math.max(0, Math.min(CUSHION_ROWS, row + 0.5 + (x - y) / 2));
            const swell = (1 - x * x) * (1 - y * y) * 0.75 - 0.05;
            const [offset, height, normalOffset, normalHeight] = envelope[Math.round(up * SAMPLES)];
            const slot = ((along / CUSHIONS_PER_ROW) * tableSize) % tableSize;
            const t = table[Math.round((slot + tableSize) % tableSize) % tableSize];
            positions.push(
              ...kit.at(t, offset + normalOffset * swell, height + normalHeight * swell),
            );
          }
        }
        for (let a = 0; a < parts; a++) {
          for (let b = 0; b < parts; b++) {
            const corner = first + a * (parts + 1) + b;
            const next = corner + parts + 1;
            indices.push(corner, next, corner + 1, corner + 1, next, next + 1);
          }
        }
      }
    }
    return geometryFrom({ positions, indices });
  };
  /** Plain surface behind the cushions, so that the grooves are not see-through. */
  const backing = (firstRow, lastRow) => {
    const positions = Array.from({ length: 192 }, (_, i) => table[i * 4]);
    const profile = envelope
      .slice(firstRow * SAMPLES, lastRow * SAMPLES + 1)
      .filter((_, i) => i % 4 === 0)
      .map(([offset, height, normalOffset, normalHeight]) => [
        offset - normalOffset * 0.45,
        height - normalHeight * 0.45,
      ]);
    return sweepAlongCurve(curve, positions, () => profile);
  };

  for (const build of [cushions, backing]) {
    kit.addSurface(build(0, FACADE_ROWS), materials.cushionFacade, { castShadow: false });
    kit.addSurface(build(FACADE_ROWS, CUSHION_ROWS), materials.cushionRoof, {
      castShadow: false,
    });
  }
}

function ceilingHeight(offset) {
  let i = 0;
  while (i < CEILING.length - 2 && offset > CEILING[i + 1][0]) i++;
  const [fromOffset, from] = CEILING[i];
  const [toOffset, to] = CEILING[i + 1];
  return from + ((to - from) * (offset - fromOffset)) / (toOffset - fromOffset);
}

/** Ceiling, white rim, red neon rings and glowing radial slits. */
function addCeiling(kit) {
  const { curve, materials, steel } = kit;
  const positions = evenPositions(curve, 30, 360);
  const rim = [
    [3.7, 44.2],
    [3, 44.4],
    [2.7, 45.2],
    [3.2, 46],
    [4.2, 46.2],
  ];
  const innerNeon = [
    [2.95, 44.05],
    [3.9, 44.1],
  ];
  const outerNeon = [
    [60.4, 42.2],
    [60.2, 42.55],
    [60.4, 42.95],
  ];
  kit.addSweep(positions, CEILING, materials.textileCeiling);
  kit.addSweep(positions, rim, materials.roofEdge, { castShadow: false });
  kit.addSweep(positions, innerNeon, materials.redNeon, { castShadow: false });
  kit.addSweep(positions, outerNeon, materials.redNeon, { castShadow: false });

  const slits = new Beams();
  const radialCount = 64;
  const perimeter = curve.perimeter(30);
  for (let i = 0; i < radialCount; i++) {
    const t = curve.fromArcLength(((i + 0.5) * perimeter) / radialCount, 30);
    const below = (offset, drop) => kit.at(t, offset, ceilingHeight(offset) - drop);
    for (let k = 0; k < 17; k++) {
      const start = 6 + k * 3.1;
      slits.add(below(start, 0.1), below(start + 2.35, 0.1), 0.3, 0.06, COLOR.slit);
    }
    for (const [from, to] of [
      [4.5, 18],
      [18, 34],
      [34, 50],
      [50, 61],
    ]) {
      steel.add(below(from, 0.16), below(to, 0.16), 0.1, 0.22, COLOR.ceilingBeam);
    }
  }
  kit.root.add(slits.toMesh(materials.ceilingSlit));
}

/** Catwalk hanging from the ceiling, with the loudspeakers. */
function addCatwalk(kit) {
  const { curve, steel } = kit;
  const count = 180;
  const positions = evenPositions(curve, 30, count * 2);
  const point = (t, offset, drop) => kit.at(t, offset, ceilingHeight(offset) - drop);
  for (let i = 0; i < count; i++) {
    const t = positions[i * 2];
    const next = positions[(i * 2 + 2) % positions.length];
    steel.add(point(t, 17.5, 1.7), point(next, 17.5, 1.7), 0.9, 0.5, COLOR.catwalk);
    steel.add(point(t, 18.2, 1), point(next, 18.2, 1), 0.12, 0.12, COLOR.rail);
    if (i % 4 === 0) steel.add(point(t, 17.5, 1.7), point(t, 17.5, 0), 0.14, 0.14, COLOR.rail);
    if (i % 10 === 5) {
      const top = point(t, 17.5, 2);
      steel.add(top, [top[0], top[1] - 3.4, top[2]], 2, 1.7, COLOR.speaker);
    }
  }
}

/** Floodlights in pairs, on two staggered rows. */
function addLamps(kit) {
  const { curve } = kit;
  const count = 76;
  const perimeter = curve.perimeter(40);
  for (let i = 0; i < count; i++) {
    const t = curve.fromArcLength(((i + 0.5) * perimeter) / count, 40);
    const offset = i % 2 ? 42 : 51;
    for (const shift of [-0.012, 0.012]) {
      kit.addLamp(kit.at((t + shift + 8) % 8, offset, ceilingHeight(offset) - 0.75));
    }
  }
}
