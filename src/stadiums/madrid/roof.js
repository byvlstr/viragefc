import {
  evenPositions,
  geometryFrom,
  gridIndices,
  scaleU,
  sweepAlongCurve,
} from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { standOutline, sweepOutline } from '../../roofs/stand-outline.js';

/*
 * From an aerial picture of the renovated stadium: a skin of steel bands, a dark slit, and a
 * domed roof whose middle part slides away. The roof is drawn open. Offsets are in metres behind
 * the first row.
 */
const OPENING = 5;
const BACK_WALL = 62.8;

/** Skin from the plaza to the slit: [offset, height]. */
const BODY = [
  [65.8, 9],
  [68.8, 17],
  [70.2, 26],
  [70, 36],
  [68.6, 44.5],
];
/** Dome from the slit to the opening. */
const DOME = [
  [69.6, 47],
  [70, 49],
  [68, 52.4],
  [61.8, 55.8],
  [49, 58.4],
  [34, 60],
  [20, 60.7],
  [OPENING, 60.9],
];
/** Dark ceiling seen from the seats. */
const CEILING = [
  [OPENING + 0.6, 58.7],
  [20, 58],
  [38, 56],
  [BACK_WALL, 53],
];
const BAND_HEIGHT = 1.5;

/** The 360° screen hangs from the edge of the roof; it is taller behind the goals. */
const SCREEN = { offset: 7.6, top: 57.5, sideHeight: 6.5, endHeight: 11, tilt: 0.14 };

const COLOR = { truss: 0x3a3e44, catwalk: 0x25282c, column: 0x8b8f94 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const around = evenPositions(kit.curve, 40, 288);
  addSkin(kit, around);
  addGroundFloor(kit, around);
  addCeiling(kit, around);
  addScreen(kit);
  addDeckWalls(kit, bowl.stadium);
  addLedRings(kit, bowl.stadium);
  addCornerTowers(kit);
  kit.finish({ lampWidth: 2.2 });
}

/** Points along a line, one every `step` metres, with the direction of the line. */
function sampleLine(line, step) {
  const points = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [from, to] = [line[i], line[i + 1]];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(1, Math.round(length / step));
    for (let k = 0; k < count; k++) {
      const share = k / count;
      points.push([
        from[0] + (to[0] - from[0]) * share,
        from[1] + (to[1] - from[1]) * share,
        (to[1] - from[1]) / length,
        -(to[0] - from[0]) / length,
      ]);
    }
  }
  return points;
}

/** Overlapping bands of steel: each one leans outwards, then steps back. */
function bandProfile(line) {
  return sampleLine(line, BAND_HEIGHT).flatMap(([offset, height, outX, outY]) => [
    [offset, height],
    [offset + outX * 0.6, height + outY * 0.6],
  ]);
}

function addSkin(kit, around) {
  const { materials } = kit;
  kit.addSweep(around, bandProfile(BODY), materials.steelBands);
  // The bands fade out towards the smooth middle of the roof.
  kit.addSweep(around, bandProfile(DOME.slice(0, 5)), materials.steelBands, {
    receiveShadow: false,
  });
  kit.addSweep(around, DOME.slice(4), materials.silverRoof, { receiveShadow: false });

  // Dark slit between the skin and the dome, and lip of the opening.
  const slit = [
    [68.6, 44.4],
    [65.8, 44.4],
    [65.8, 47.2],
    [69.6, 47.2],
  ];
  kit.addSweep(around, slit, materials.bronze);
  const lip = [
    [OPENING, 61.1],
    [OPENING - 0.4, 59.9],
    [OPENING, 58.5],
    [OPENING + 0.7, 58.5],
  ];
  kit.addSweep(around, lip, materials.roofEdge, { castShadow: false });

  // Sliding panels, parked on the roof along both touchlines.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const position = [-52 + i * 13, 61.2, side * 57];
      kit.addBox(materials.etfe, [12, 0.5, 14], position);
    }
  }
}

/** Glazed ground floor, with bronze walls at the corners. */
function addGroundFloor(kit, around) {
  const { curve, materials, steel } = kit;
  const band = (offset, low, high) => [
    [offset, low],
    [offset, high],
  ];
  kit.addSweep(around, band(63.4, 0, 10), materials.darkGlass);
  const soffit = [
    [63, 9.4],
    [66, 9],
  ];
  kit.addSweep(around, soffit, materials.bronze);
  const perimeter = curve.perimeter(59);
  for (const corner of [1.5, 3.5, 5.5, 7.5]) {
    const middle = curve.arcLength(corner, 59);
    const positions = Array.from({ length: 25 }, (_, i) =>
      curve.fromArcLength((middle + (i / 12 - 1) * 20 + perimeter) % perimeter, 59),
    );
    kit.addSweep(positions, band(64.4, 0, 9.4), materials.bronze, { closed: false });
  }
  for (const t of evenPositions(curve, 59, 72)) {
    steel.add(kit.at(t, 63.6, 0), kit.at(t, 63.6, 9.4), 0.35, 0.5, COLOR.column);
  }
}

function ceilingHeight(offset) {
  let i = 0;
  while (i < CEILING.length - 2 && offset > CEILING[i + 1][0]) i++;
  const [[fromOffset, from], [toOffset, to]] = [CEILING[i], CEILING[i + 1]];
  return from + ((to - from) * (offset - fromOffset)) / (toOffset - fromOffset);
}

/** Dark ceiling with radial trusses, a catwalk and two rings of floodlights. */
function addCeiling(kit, around) {
  const { curve, materials, steel } = kit;
  kit.addSweep(around, CEILING, materials.textileCeiling);
  const wall = [
    [BACK_WALL, 0],
    [BACK_WALL, 53.2],
  ];
  kit.addSweep(around, wall, materials.darkWall);

  const count = 72;
  const bays = evenPositions(curve, 40, count);
  const point = (t, offset, drop) => kit.at(t, offset, ceilingHeight(offset) - drop);
  bays.forEach((t, bay) => {
    const next = bays[(bay + 1) % count];
    for (const [from, to] of [
      [OPENING + 1, 20],
      [20, 38],
      [38, BACK_WALL],
    ]) {
      steel.add(point(t, from, 0.3), point(t, to, 0.3), 0.3, 0.5, COLOR.truss);
      steel.add(point(t, from, 1.9), point(t, to, 1.9), 0.25, 0.25, COLOR.truss);
      steel.add(point(t, from, 1.9), point(t, (from + to) / 2, 0.3), 0.16, 0.16, COLOR.truss);
      steel.add(point(t, (from + to) / 2, 0.3), point(t, to, 1.9), 0.16, 0.16, COLOR.truss);
    }
    for (const offset of [14, 30, 46]) {
      steel.add(point(t, offset, 1.9), point(next, offset, 1.9), 0.8, 0.3, COLOR.catwalk);
    }
    for (const shift of [-0.014, 0.014]) {
      kit.addLamp(point((t + shift + 8) % 8, 14, 2.4));
      if (bay % 2) kit.addLamp(point((t + shift + 8) % 8, 30, 2.4));
    }
  });
}

/** Continuous screen all around the opening, leaning towards the pitch. */
function addScreen(kit) {
  const { curve, materials } = kit;
  const { offset, top, sideHeight, endHeight, tilt } = SCREEN;
  const perimeter = curve.perimeter(offset);
  const parts = [
    { from: 7.62, to: 1.38, height: sideHeight },
    { from: 1.38, to: 3.62, height: endHeight },
    { from: 3.62, to: 5.38, height: sideHeight },
    { from: 5.38, to: 7.62, height: endHeight },
  ];
  for (const { from, to, height } of parts) {
    const start = curve.arcLength(from, offset);
    const length = (curve.arcLength(to, offset) - start + perimeter) % perimeter;
    const pictures = Math.round(length / (height * (16 / 9)));
    const steps = 6;
    const positions = [];
    const back = [];
    const uvs = [];
    const indices = [];
    for (let picture = 0; picture < pictures; picture++) {
      const first = positions.length / 3;
      for (const index of gridIndices(steps + 1, 2)) indices.push(first + index);
      for (let i = 0; i <= steps; i++) {
        const share = (picture + i / steps) / pictures;
        const t = curve.fromArcLength((start + length * share) % perimeter, offset);
        for (const [level, v] of [
          [top, 1],
          [top - height, 0],
        ]) {
          const reach = offset + (top - level) * tilt;
          positions.push(...kit.at(t, reach, level));
          back.push(...kit.at(t, reach + 0.5, level));
          uvs.push(i / steps, v);
        }
      }
    }
    const picture = geometryFrom({ positions, uvs, indices });
    kit.addSurface(picture, materials.screen, { castShadow: false, receiveShadow: false });
    kit.addSurface(geometryFrom({ positions: back, indices }), materials.darkWall);
  }
}

/** Walls behind the last row of each deck, up to the one above: glazed boxes, or plain. */
function addDeckWalls(kit, { sections }) {
  const { curve, materials } = kit;
  const walls = [
    { deck: 1, height: 2.6, material: materials.boxes },
    { deck: 2, height: 2.4, material: materials.boxes },
    { deck: 3, height: 2.6, material: materials.darkWall },
    { deck: 4, height: 2.6, material: materials.wall },
    { deck: 5, height: 3.4, material: materials.wall },
  ];
  for (const { deck, height, material } of walls) {
    const outline = standOutline({ curve, sections: [sections[deck]] }, { smoothing: 2 });
    const profileAt = (index) => {
      const offset = outline.backOffset[index] + 0.95;
      return [
        [offset, outline.topHeight[index] - 0.3],
        [offset, outline.topHeight[index] + height],
      ];
    };
    const pictures = Math.round(curve.perimeter(outline.backOffset[0]) / 7);
    kit.addSurface(sweepOutline(outline, profileAt, pictures), material, { castShadow: false });
  }
}

/** Continuous LED boards on the front of the two main balconies. */
function addLedRings(kit, { sections }) {
  const { curve, materials } = kit;
  for (const deck of [2, 4]) {
    const section = sections[deck];
    const positions = evenPositions(curve, section.offset, 240);
    const rows = positions.map((t) => {
      const along = curve.arcLength(t, section.referenceOffset);
      const isSeated = (row) =>
        section.rowIntervals[row].some(([from, to]) => along > from - 1 && along < to + 1);
      return section.rowIntervals.findIndex((_, row) => isSeated(row));
    });
    const ribbon = sweepAlongCurve(curve, positions, (t, turn, index) => {
      const row = Math.max(0, rows[index]);
      const offset = section.offset + row * section.rowDepth - 0.3;
      const height = section.heightAt(row);
      return [
        [offset, height - 0.9],
        [offset, height + 0.1],
      ];
    });
    scaleU(ribbon, Math.round(curve.perimeter(section.offset) / 26));
    kit.addSurface(ribbon, materials.led, { castShadow: false, receiveShadow: false });
  }
}

/** Glazed towers in the two gaps of the upper decks, on both sides of the Este stand. */
function addCornerTowers(kit) {
  const { curve, materials } = kit;
  for (const side of [-1, 1]) {
    const limits = [curve.nearest(side * 76, -98), curve.nearest(side * 88, -101)];
    const [from, to] = [Math.min(...limits), Math.max(...limits)];
    const positions = Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8);
    const tower = [
      [37, 24],
      [37, 49],
      [BACK_WALL, 49],
    ];
    kit.addSweep(positions, tower, materials.darkGlass, { closed: false });
  }
}
