import * as THREE from 'three';
import { geometryFrom } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From photos: quilted roof of white cushions, smooth wavy band around it, dark steel frame, oval
 * opening. The roof does not follow the stands: it is described by the angle seen from the centre
 * spot, and by `depth`, 0 at the opening and 1 at the outer edge.
 */
const TAU = Math.PI * 2;
const STEEL_COLOR = 0x3b4046;
const EDGE_COLOR = 0xe9ebec;

/** Height of the roof above the stands, by depth. */
const CROSS_SECTION = [
  [0, 4.6],
  [0.22, 7.8],
  [0.48, 9.8],
  [0.72, 9.2],
  [0.88, 6.9],
  [1, 3.4],
];

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const shape = roofShape(bowl.stadium.sections);
  addSkin(kit, shape);
  addSpaceFrame(kit, shape);
  addEdgeFrame(kit, shape);
  addCornerGates(kit);
  kit.finish();
}

function superellipsePoint(angle, halfLength, halfWidth, exponent) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const radius = Math.pow(
    Math.pow(Math.abs(cos) / halfLength, exponent) + Math.pow(Math.abs(sin) / halfWidth, exponent),
    -1 / exponent,
  );
  return [radius * cos, radius * sin];
}

/** Cubic Hermite interpolation of CROSS_SECTION. */
function heightAboveStands(depth) {
  const last = CROSS_SECTION.length - 1;
  let i = 0;
  while (i < last - 1 && depth > CROSS_SECTION[i + 1][0]) i++;
  const [fromDepth, from] = CROSS_SECTION[i];
  const [toDepth, to] = CROSS_SECTION[i + 1];
  const span = toDepth - fromDepth;
  const slopeBetween = ([depthA, a], [depthB, b]) => ((b - a) / (depthB - depthA)) * span;
  const startSlope = i ? slopeBetween(CROSS_SECTION[i - 1], CROSS_SECTION[i + 1]) : to - from;
  const endSlope = i < last - 1 ? slopeBetween(CROSS_SECTION[i], CROSS_SECTION[i + 2]) : to - from;
  const u = (depth - fromDepth) / span;
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * from +
    (u3 - 2 * u2 + u) * startSlope +
    (3 * u2 - 2 * u3) * to +
    (u3 - u2) * endSlope
  );
}

function roofShape(sections) {
  const sideTops = [0, 1, 2, 3].map((side) =>
    Math.max(
      ...sections
        .filter((section) => section.side === side)
        .map((section) => section.heightAt(section.rowCount)),
    ),
  );
  const [topSide, rightSide, bottomSide, leftSide] = sideTops;

  /** Height of the stands, blended from one side to the next. */
  const standTop = (angle) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const share = Math.pow(sin * sin, 0.9);
    return (
      (1 - share) * (cos > 0 ? rightSide : leftSide) + share * (sin < 0 ? topSide : bottomSide)
    );
  };
  const opening = (angle) => superellipsePoint(angle, 67, 45, 2.6);
  const outerEdge = (angle) => superellipsePoint(angle, 140.5, 137.5, 2.25);
  const pointAt = (angle, depth, drop = 0) => {
    const inner = opening(angle);
    const outer = outerEdge(angle);
    return [
      inner[0] + (outer[0] - inner[0]) * depth,
      standTop(angle) + heightAboveStands(depth) - drop,
      inner[1] + (outer[1] - inner[1]) * depth,
    ];
  };
  /** Wavy lower edge of the band. */
  const bandBottom = (angle) => {
    const top = standTop(angle) + 3.4;
    return Math.max(3.2, top - 26 - 13 * Math.cos(angle) ** 2 - 2 * Math.sin(angle * 2 + 0.6));
  };
  return { standTop, outerEdge, pointAt, bandBottom };
}

/** Closed surface sampled on `columns` × `rows`. */
function roundSurface(columns, rows, pointFor) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= columns; i++) {
    for (let j = 0; j <= rows; j++) {
      positions.push(...pointFor((i / columns) * TAU, j / rows));
      uvs.push(i / columns, j / rows);
    }
  }
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = a + rows + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return geometryFrom({ positions, uvs, indices });
}

function addSkin(kit, { standTop, outerEdge, pointAt, bandBottom }) {
  const { materials } = kit;
  const lining = roundSurface(224, 18, (angle, depth) => pointAt(angle, depth, 0.35));
  kit.addSurface(lining, materials.roofLining);
  kit.addSurface(cushions(pointAt), materials.roofCushion, { castShadow: false });

  const band = roundSurface(320, 8, (angle, down) => {
    const [x, z] = outerEdge(angle);
    const top = standTop(angle) + 3.6;
    const bulge = 1 + 0.012 * Math.sin(down * Math.PI) - 0.02 * down * down;
    return [x * bulge, top + (bandBottom(angle) - top) * down, z * bulge];
  });
  kit.addSurface(band, materials.facadeBand);
}

/** Inflated cushions, separated by grooves. */
function cushions(pointAt) {
  const around = 72;
  const deep = 10;
  const parts = 5;
  const positions = [];
  const indices = [];
  for (let i = 0; i < around; i++) {
    for (let k = 0; k < deep; k++) {
      const first = positions.length / 3;
      const start = 0.02 + (k / deep) * 0.965;
      const end = 0.02 + ((k + 1) / deep) * 0.965;
      for (let x = 0; x <= parts; x++) {
        for (let y = 0; y <= parts; y++) {
          const u = x / parts;
          const v = y / parts;
          const swell = Math.pow(4 * u * (1 - u), 0.6) * Math.pow(4 * v * (1 - v), 0.6) * 1.9;
          const point = pointAt(((i + u) / around) * TAU, start + (end - start) * v);
          positions.push(point[0], point[1] + swell - 0.05, point[2]);
        }
      }
      for (let x = 0; x < parts; x++) {
        for (let y = 0; y < parts; y++) {
          const a = first + x * (parts + 1) + y;
          const b = a + parts + 1;
          indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    }
  }
  return geometryFrom({ positions, indices });
}

const FRAME_BAYS = 64;
const FRAME_ROWS = 8;

/** Two layers of dark bars linked by diagonals. */
function addSpaceFrame(kit, { pointAt }) {
  const { steel } = kit;
  const node = (bay, row, drop) => {
    const wrapped = ((bay % FRAME_BAYS) + FRAME_BAYS) % FRAME_BAYS;
    return pointAt((wrapped / FRAME_BAYS) * TAU, (row / FRAME_ROWS) * 0.985, drop);
  };
  const thickness = (row) =>
    0.9 + 4.6 * Math.pow(Math.sin(((row + 0.35) / (FRAME_ROWS + 0.7)) * Math.PI), 0.7);
  const upper = (bay, row) => node(bay, row, 0.8);
  const lower = (bay, row) => node(bay + 0.5, row, 0.8 + thickness(row));
  const bar = (from, to, width) => steel.add(from, to, width, width, STEEL_COLOR);

  for (let bay = 0; bay < FRAME_BAYS; bay++) {
    for (let row = 0; row <= FRAME_ROWS; row++) {
      bar(upper(bay, row), upper(bay + 1, row), 0.24);
      bar(lower(bay, row), lower(bay + 1, row), row % 2 ? 0.26 : 0.42);
      bar(upper(bay, row), lower(bay, row), 0.17);
      bar(lower(bay, row), upper(bay + 1, row), 0.17);
      if (row === FRAME_ROWS) continue;
      bar(upper(bay, row), upper(bay, row + 1), 0.26);
      bar(lower(bay, row), lower(bay, row + 1), 0.34);
      bar(upper(bay, row), lower(bay, row + 1), 0.17);
      bar(upper(bay + 1, row), lower(bay, row + 1), 0.17);
    }
    steel.add(node(bay, 0, 0.1), node(bay + 1, 0, 0.1), 0.55, 0.9, EDGE_COLOR);
    kit.addLamp(pointAt((bay / FRAME_BAYS) * TAU, 0.012, 1.5));
    if (bay % 2) kit.addLamp(pointAt(((bay + 0.5) / FRAME_BAYS) * TAU, 0.13, 5.4));
  }
}

/** Posts and truss behind the outer band. */
function addEdgeFrame({ steel }, { standTop, outerEdge, bandBottom }) {
  for (let bay = 0; bay < FRAME_BAYS; bay += 2) {
    const angle = (bay / FRAME_BAYS) * TAU;
    const nextAngle = ((bay + 2) / FRAME_BAYS) * TAU;
    const inset = ([x, z]) => [x * 0.972, z * 0.972];
    const [x, z] = inset(outerEdge(angle));
    const [nextX, nextZ] = inset(outerEdge(nextAngle));
    const top = [x, standTop(angle) + 2, z];
    const bottom = [x, bandBottom(angle) + 1, z];
    const nextTop = [nextX, standTop(nextAngle) + 2, nextZ];
    const nextBottom = [nextX, bandBottom(nextAngle) + 1, nextZ];
    steel.add([x, 0, z], top, 0.6, 0.6, STEEL_COLOR);
    steel.add(bottom, nextBottom, 0.35, 0.35, STEEL_COLOR);
    steel.add(bottom, nextTop, 0.28, 0.28, STEEL_COLOR);
    steel.add(top, nextBottom, 0.28, 0.28, STEEL_COLOR);
  }
}

/** Concrete gates in the four corners. */
function addCornerGates(kit) {
  const { materials } = kit;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const heading = (x * z * Math.PI) / 4;
      const gate = kit.addSurface(new THREE.BoxGeometry(6, 13, 4), materials.stoneTower);
      gate.position.set(x * 83, 6.5, z * 54.5);
      gate.rotation.y = heading;
      const doorway = kit.addSurface(new THREE.BoxGeometry(4.2, 5, 4.2), materials.darkRecess, {
        castShadow: false,
      });
      doorway.position.set(x * 82.9, 2.5, z * 54.4);
      doorway.rotation.y = heading;
    }
  }
}
