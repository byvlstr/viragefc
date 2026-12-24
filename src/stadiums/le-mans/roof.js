import * as THREE from 'three';
import {
  evenPositions,
  geometryFrom,
  gridIndices,
  scaleU,
  sweepAlongCurve,
} from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside: a white shell rounded towards the facade, a
 * glazed strip around the rectangular opening, glass over the whole Sud stand, and white lattice
 * trusses underneath. Offsets are in metres behind the first row.
 */
const TRUSS_COUNT = 56;
/** Positions of the curve covered by the wide glass roof. */
const GLASS_SIDE = { from: 1.78, to: 3.22 };
const GLASS_WIDTH = 11;
const GLASS_BACK = 31;

/** Cross-section of the shell, from the opening to the foot of the facade: [offset, height]. */
const SHELL = [
  [2.6, 25.4],
  [GLASS_WIDTH, 26],
  [21, 26.5],
  [GLASS_BACK, 26.2],
  [34.6, 25.3],
  [37.2, 23.2],
  [38.6, 20.2],
  [38.9, 16.5],
  [38.3, 12.6],
  [37.2, 9],
];
/** First point of the shell that belongs to the facade. */
const FACADE_START = 5;
const WALL_OFFSET = 34.4;

const COLOR = { truss: 0xe6e8ea, thin: 0xd9dcde, frame: 0xf1f2f3, column: 0xeceded };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addShell(kit);
  addTrusses(kit);
  addCornerTrusses(kit);
  addGroundFloor(kit);
  addRearWall(kit);
  addLounge(kit);
  kit.finish({ lampWidth: 1.8 });
}

/** Height of the shell at an offset. */
function shellHeight(offset) {
  let i = 0;
  while (i < SHELL.length - 2 && offset > SHELL[i + 1][0]) i++;
  const [fromOffset, from] = SHELL[i];
  const [toOffset, to] = SHELL[i + 1];
  return from + ((to - from) * (offset - fromOffset)) / (toOffset - fromOffset);
}

/** Positions of the part of the ring from `from` to `to`, going clockwise. */
function positionsBetween(curve, from, to, count) {
  const start = curve.arcLength(from % 8, 20);
  const perimeter = curve.perimeter(20);
  const width = (curve.arcLength(to % 8, 20) - start + perimeter) % perimeter;
  return Array.from({ length: count + 1 }, (_, i) =>
    curve.fromArcLength((start + (width * i) / count) % perimeter, 20),
  );
}

function addShell(kit) {
  const { curve, materials } = kit;
  const around = evenPositions(curve, 20, 320);
  const glass = { castShadow: false, receiveShadow: false };
  kit.addSweep(around, SHELL.slice(0, 2), materials.tealGlass, glass);

  const { from, to } = GLASS_SIDE;
  const glassSide = positionsBetween(curve, from, to, 90);
  const opaqueSide = positionsBetween(curve, to, from + 8, 260);
  kit.addSweep(glassSide, SHELL.slice(1, 4), materials.tealGlass, { ...glass, closed: false });
  kit.addSweep(opaqueSide, SHELL.slice(1, 4), materials.whiteRoof, {
    closed: false,
    receiveShadow: false,
  });
  kit.addSweep(around, SHELL.slice(3, FACADE_START + 1), materials.whiteRoof, {
    receiveShadow: false,
  });

  const facade = SHELL.slice(FACADE_START);
  const ribs = scaleU(
    sweepAlongCurve(curve, around, () => facade),
    90,
  );
  kit.addSurface(ribs, materials.ribbedShell);

  // Edges of the opening, of the glass and of the facade.
  const strip = (offset, width, drop, lift) => [
    [offset, shellHeight(offset) - drop],
    [offset, shellHeight(offset) + lift],
    [offset + width, shellHeight(offset + width) + lift],
  ];
  kit.addSweep(around, strip(2.4, 0.5, 0.9, 0.25), materials.roofEdge, { castShadow: false });
  kit.addSweep(around, strip(GLASS_WIDTH - 0.2, 0.5, 0.2, 0.12), materials.roofEdge);
  for (const offset of [17.5, 24.2, GLASS_BACK - 0.4]) {
    kit.addSweep(glassSide, strip(offset, 0.6, 0.2, 0.12), materials.roofEdge, { closed: false });
  }
  const foot = [
    [37.2, 9],
    [36.6, 8.8],
    [WALL_OFFSET, 8.8],
  ];
  kit.addSweep(around, foot, materials.greyDeck);
}

/** Lattice truss between two points of the roof, `depth` metres high. */
function addLattice(kit, pointAt, { parts, depth, chord }) {
  const { steel } = kit;
  const top = (i) => pointAt(i / parts, 0.3);
  const bottom = (i) => pointAt(i / parts, 0.3 + depth(i / parts));
  for (let i = 0; i < parts; i++) {
    steel.add(top(i), top(i + 1), chord, chord, COLOR.truss);
    steel.add(bottom(i), bottom(i + 1), chord, chord, COLOR.truss);
    steel.add(bottom(i), top(i + 1), chord * 0.55, chord * 0.55, COLOR.thin);
    steel.add(top(i), bottom(i), chord * 0.55, chord * 0.55, COLOR.thin);
  }
}

function addTrusses(kit) {
  const { curve, steel } = kit;
  const positions = evenPositions(curve, 20, TRUSS_COUNT);
  const point = (t, offset, drop) => kit.at(t, offset, shellHeight(offset) - drop);
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % TRUSS_COUNT];
    addLattice(kit, (share, drop) => point(t, 3 + share * 30, drop), {
      parts: 9,
      depth: (share) => 1 + Math.sin(Math.min(1, share * 1.3) * Math.PI * 0.75) * 1.5,
      chord: 0.24,
    });
    for (const offset of [3, 11, 19, 27]) {
      steel.add(point(t, offset, 0.4), point(next, offset, 0.4), 0.16, 0.22, COLOR.thin);
    }
    steel.add(kit.at(t, 32.6, 8), point(t, 32.6, 0.5), 0.42, 0.42, COLOR.column);
    for (const shift of [-0.02, 0.02]) {
      kit.addLamp(point((t + shift + 8) % 8, 4, 1.7));
    }
  });
}

/** Four big trusses carry the corners of the opening. */
function addCornerTrusses(kit) {
  for (const t of [1.5, 3.5, 5.5, 7.5]) {
    const pointAt = (share, drop) => {
      const offset = 2.6 + share * 30;
      return kit.at(t, offset, shellHeight(offset) - drop);
    };
    addLattice(kit, pointAt, { parts: 10, depth: () => 3.2, chord: 0.5 });
  }
}

/** Recessed ground floor: dark wall, glazing, coloured gates and slanted columns. */
function addGroundFloor(kit) {
  const { curve, materials, steel } = kit;
  const around = evenPositions(curve, WALL_OFFSET, 240);
  const band = (offset, low, high) => [
    [offset, low],
    [offset, high],
  ];
  kit.addSweep(around, band(WALL_OFFSET, 0, 5), materials.darkWall);
  kit.addSweep(around, band(WALL_OFFSET + 0.05, 5, 8.8), materials.darkGlass);
  kit.addSweep(around, band(WALL_OFFSET + 0.2, 4.7, 5.3), materials.greyDeck);

  const gates = [materials.redPanel, materials.goldPanel, materials.amberPanel, materials.redPanel];
  const count = 44;
  const columns = evenPositions(curve, WALL_OFFSET, count * 2);
  for (let i = 0; i < count; i++) {
    const t = columns[i * 2];
    const [x, z, normalX, normalZ] = curve.pointAt(t, WALL_OFFSET + 0.3);
    if (i % 5 !== 4) {
      const gate = kit.addSurface(new THREE.BoxGeometry(8, 2.9, 0.3), gates[(i * 3) % 4]);
      gate.position.set(x, 2, z);
      gate.rotation.y = Math.atan2(normalX, normalZ);
    }
    const foot = kit.at(columns[i * 2 + 1], WALL_OFFSET + 1.2, 0);
    for (const shift of [0, 2]) {
      const top = kit.at(columns[(i * 2 + shift) % columns.length], 36.2, 8.7);
      steel.add(foot, top, 0.3, 0.3, COLOR.column);
    }
  }
}

/** White wall behind the last row, up to the roof. */
function addRearWall(kit) {
  const { curve, materials } = kit;
  const wall = [
    [33.2, 0],
    [33.2, 22.4],
  ];
  const rail = [
    [32.4, 22.2],
    [32.4, 22.6],
    [33.3, 22.6],
  ];
  const around = evenPositions(curve, 33, 240);
  kit.addSweep(around, wall, materials.wall);
  kit.addSweep(around, rail, materials.roofEdge, { castShadow: false });
}

/** Function room in the middle of the lower tier of the Est stand, as on the ticket plan. */
function addLounge(kit) {
  const { materials } = kit;
  const [middle, width] = [0.35, 25.2];
  const add = ([boxWidth, height, depth], material, y, z) =>
    kit
      .addSurface(new THREE.BoxGeometry(boxWidth, height, depth), material)
      .position.set(middle, y, z);
  add([width, 3.6, 6], materials.wall, 1.8, -51.4);
  add([width, 3.2, 3], materials.darkGlass, 5.2, -52.9);
  add([width + 0.6, 0.4, 4.6], materials.roofEdge, 7, -52.4);

  // Glazed lounges between the two tiers, where the ring of boxes stops.
  const [length, low, high, z] = [46.5, 7.8, 12, -60.9];
  const glass = geometryFrom({
    positions: [-23, low, z, -23, high, z, length - 23, low, z, length - 23, high, z],
    uvs: [0, 0, 0, 1, 7, 0, 7, 1],
    indices: gridIndices(2, 2),
  });
  kit.addSurface(glass, materials.boxes, { castShadow: false });
}
