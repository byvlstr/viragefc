import { evenPositions, TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { addStandDetails } from './stands.js';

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
 * The 360° screen is one ribbon hanging from the roof, with round corners and a level top edge.
 * Along the touchlines it repeats the adverts of the pitch. Above each goal its bottom edge slopes
 * down to a taller part, which shows the match.
 */
const SCREEN = {
  halfLength: 63,
  halfWidth: 44.5,
  radius: 15,
  top: 57.4,
  sideHeight: 6,
  endHeight: 10.4,
  /** Half-width of the tall part, then length of the slope on each side of it. */
  tallHalf: 24.5,
  slope: 5,
  pictures: 3,
};
/** How far the bottom of the screen is behind its top, per metre of height. */
const SCREEN_TILT = 0.14;
/** Part of the match picture without any text, for the corners: from left to right. */
const PLAIN = [0.004, 0.03];

const COLOR = { truss: 0x9a9fa6, catwalk: 0x3a3e44, column: 0x8b8f94 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const around = evenPositions(kit.curve, 40, 288);
  addSkin(kit, around);
  addGroundFloor(kit, around);
  addCeiling(kit, around);
  addScreen(kit);
  addStandDetails(kit, bowl);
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

/**
 * Points of the ribbon, always from left to right seen from the pitch: { x, z, outX, outZ, part },
 * where `part` is the picture shown up to the next point.
 */
function screenPath() {
  const { halfLength, halfWidth, radius, tallHalf, slope } = SCREEN;
  const points = [];
  const straight = halfWidth - radius;
  for (const side of [1, -1]) {
    const add = (x, z, outX, outZ, part) =>
      points.push({ x: side * x, z: side * z, outX: side * outX, outZ: side * outZ, part });
    const corner = (centreX, centreZ, from) => {
      const steps = 14;
      for (let i = 0; i < steps; i++) {
        const angle = from + ((i / steps) * Math.PI) / 2;
        const [outX, outZ] = [Math.cos(angle), Math.sin(angle)];
        add(centreX + radius * outX, centreZ + radius * outZ, outX, outZ, 'plain');
      }
    };
    // Along the touchline, around the corner, then above the goal.
    add(halfLength - radius, halfWidth, 0, 1, 'adverts');
    corner(radius - halfLength, straight, Math.PI / 2);
    add(-halfLength, straight, -1, 0, 'plain');
    add(-halfLength, tallHalf + slope, -1, 0, 'plain');
    add(-halfLength, tallHalf, -1, 0, 'match');
    add(-halfLength, -tallHalf, -1, 0, 'plain');
    add(-halfLength, -tallHalf - slope, -1, 0, 'plain');
    corner(radius - halfLength, -straight, Math.PI);
  }
  return points.filter(({ x, z }, i) => {
    const next = points[(i + 1) % points.length];
    return Math.hypot(next.x - x, next.z - z) > 0.01;
  });
}

function addScreen(kit) {
  const { materials, steel } = kit;
  const { top, sideHeight, endHeight, tallHalf, halfLength, pictures } = SCREEN;
  const path = screenPath();
  const heightOf = ({ x, z }) =>
    Math.abs(x) > halfLength - 0.01 && Math.abs(z) < tallHalf + 0.01 ? endHeight : sideHeight;
  /** Point of the ribbon, `share` of its height above the bottom and `shift` metres behind it. */
  const at = (point, share, shift = 0) => {
    const height = heightOf(point);
    const back = height * (1 - share) * SCREEN_TILT + shift;
    return [point.x + point.outX * back, top - height * (1 - share), point.z + point.outZ * back];
  };
  const between = (from, to, share) => ({
    x: mix(from.x, to.x, share),
    z: mix(from.z, to.z, share),
    outX: from.outX,
    outZ: from.outZ,
  });

  const [match, adverts, back] = [new TexturedMesh(), new TexturedMesh(), new TexturedMesh()];
  const pane = (mesh, from, to, [start, end], shift = 0) =>
    mesh.quad(
      at(from, 0, shift),
      at(to, 0, shift),
      at(to, 1, shift),
      at(from, 1, shift),
      [start, 0],
      [end, 0],
      [end, 1],
      [start, 1],
    );
  path.forEach((point, i) => {
    const next = path[(i + 1) % path.length];
    if (point.part === 'adverts') {
      pane(adverts, point, { ...next, outX: point.outX, outZ: point.outZ }, [0, 1]);
    } else if (point.part === 'match') {
      for (let k = 0; k < pictures; k++) {
        const [from, to] = [k, k + 1].map((step) => between(point, next, step / pictures));
        pane(match, from, to, [0, 1]);
      }
    } else {
      pane(match, point, next, PLAIN);
    }
    pane(back, point, next, [0, 1], 0.7);
    // Thin frame along both edges, which also closes the thickness of the ribbon.
    for (const [share, lift] of [
      [1, 0.12],
      [0, -0.12],
    ]) {
      const [from, to] = [at(point, share, 0.32), at(next, share, 0.32)];
      from[1] += lift;
      to[1] += lift;
      steel.add(from, to, 0.84, 0.24, COLOR.catwalk);
    }
  });
  const flat = { castShadow: false, receiveShadow: false };
  kit.addSurface(match.toGeometry(), materials.screen, flat);
  kit.addSurface(adverts.toGeometry(), materials.led, flat);
  kit.addSurface(back.toGeometry(), materials.darkWall, { castShadow: false });

  // Short arms up to the roof.
  path.forEach((point, i) => {
    if (point.part !== 'plain' || i % 4) return;
    const foot = at(point, 1, 0.4);
    steel.add(foot, [foot[0], top + 1.6, foot[2]], 0.3, 0.3, COLOR.truss);
  });
}
