import { evenPositions, TexturedMesh } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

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

/**
 * The 360° screen is a rectangle hanging from the roof. Along the touchlines it repeats the adverts
 * of the pitch; above the goals it is taller and shows the match.
 */
const SCREEN = { halfLength: 63, halfWidth: 44.5, top: 57.4, sideHeight: 6.5, endHeight: 11 };
/** How far the bottom of the screen is behind its top, per metre of height. */
const SCREEN_TILT = 0.14;

const COLOR = { truss: 0x9a9fa6, catwalk: 0x3a3e44, column: 0x8b8f94 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const around = evenPositions(kit.curve, 40, 288);
  addSkin(kit, around);
  addGroundFloor(kit, around);
  addCeiling(kit, around);
  addScreen(kit);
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
  kit.addSweep(around, CEILING, materials.roofLining);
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
    // Unbroken line of floodlights.
    for (const shift of [-0.03, -0.01, 0.01, 0.03]) {
      kit.addLamp(point((t + shift + 8) % 8, 27, 1.2));
    }
  });
}

function addScreen(kit) {
  const { halfLength, halfWidth, top, sideHeight, endHeight } = SCREEN;
  for (const side of [-1, 1]) {
    // Seen from the pitch, the left end of each panel comes first.
    addScreenPanel(kit, {
      from: [side * halfLength, side * halfWidth],
      to: [-side * halfLength, side * halfWidth],
      outwards: [0, side],
      height: sideHeight,
      material: kit.materials.led,
      // One pass of the slogans is 32 times longer than high on the texture.
      repeats: (2 * halfLength) / (sideHeight * 16),
    });
    addScreenPanel(kit, {
      from: [side * halfLength, -side * halfWidth],
      to: [side * halfLength, side * halfWidth],
      outwards: [side, 0],
      height: endHeight,
      material: kit.materials.screen,
      pictures: 5,
    });
  }

  // Frame above and below the screen.
  const { steel } = kit;
  const corners = [
    [-halfLength, -halfWidth],
    [halfLength, -halfWidth],
    [halfLength, halfWidth],
    [-halfLength, halfWidth],
  ];
  corners.forEach(([x, z], index) => {
    const [nextX, nextZ] = corners[(index + 1) % 4];
    const height = index % 2 ? endHeight : sideHeight;
    for (const level of [top + 0.3, top - height - 0.3]) {
      const reach = 1 + ((top - level) * SCREEN_TILT) / 50;
      const from = [x * reach, level, z * reach];
      steel.add(from, [nextX * reach, level, nextZ * reach], 0.8, 0.6, COLOR.catwalk);
    }
  });
}

/** Straight part of the screen, leaning towards the pitch, with its dark back. */
function addScreenPanel(kit, { from, to, outwards, height, material, repeats = 1, pictures = 1 }) {
  const { top } = SCREEN;
  const lean = height * SCREEN_TILT;
  const point = (share, level, shift) => [
    from[0] + (to[0] - from[0]) * share + outwards[0] * shift,
    level,
    from[1] + (to[1] - from[1]) * share + outwards[1] * shift,
  ];
  const panel = new TexturedMesh();
  for (let i = 0; i < pictures; i++) {
    const [start, end] = [i / pictures, (i + 1) / pictures];
    panel.quad(
      point(start, top - height, lean),
      point(end, top - height, lean),
      point(end, top, 0),
      point(start, top, 0),
      [0, 0],
      [repeats, 0],
      [repeats, 1],
      [0, 1],
    );
  }
  kit.addSurface(panel.toGeometry(), material, { castShadow: false, receiveShadow: false });
  kit.addGrid(kit.materials.darkWall, (u, v) => point(u, top - height * v, lean * v + 0.5));
}

/** Glazed towers in the two gaps of the upper decks, on both sides of the Este stand. */
function addCornerTowers(kit) {
  const { curve, materials } = kit;
  for (const side of [-1, 1]) {
    const limits = [curve.nearest(side * 76, -98), curve.nearest(side * 88, -101)];
    const [from, to] = [Math.min(...limits), Math.max(...limits)];
    const positions = Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8);
    const tower = [
      [40, 26],
      [40, 48],
      [BACK_WALL, 48],
    ];
    kit.addSweep(positions, tower, materials.darkGlass, { closed: false });
  }
}
