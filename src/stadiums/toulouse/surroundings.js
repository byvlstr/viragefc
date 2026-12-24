import * as THREE from 'three';
import { TexturedMesh } from '../../engine/geometry.js';
import { addFlatArea, addTrainingPitch, isOutsideAreas } from '../../engine/outdoors.js';
import { addMesh } from '../../stands/parts.js';

/** Training pitches north and east of the stadium: [x, z, length, width]. */
const TRAINING_PITCHES = [
  [-52, -146, 104, 66],
  [62, -146, 104, 66],
  [168, -30, 66, 104],
];
/** The stadium stands on an island: one arm of the river on each side, [x, width]. */
const RIVER = [
  [262, 74],
  [-292, 96],
];
/** Road bridge crossing the south-east corner: from, to, in [x, z]. */
const BRIDGE = { from: [-60, 196], to: [330, -10], width: 17, height: 7.5 };
/** Long blocks of flats on the east bank: [x, z, width, depth, height]. */
const FLATS = [
  [322, -130, 14, 110, 34],
  [326, 10, 14, 90, 30],
  [334, 130, 14, 80, 40],
  [352, -40, 14, 70, 46],
];

/** Distance from a point to the axis of the bridge. */
function distanceToBridge(x, z) {
  const [fromX, fromZ] = BRIDGE.from;
  const [dx, dz] = [BRIDGE.to[0] - fromX, BRIDGE.to[1] - fromZ];
  const share = Math.max(
    0,
    Math.min(1, ((x - fromX) * dx + (z - fromZ) * dz) / (dx ** 2 + dz ** 2)),
  );
  return Math.hypot(x - fromX - dx * share, z - fromZ - dz * share);
}

/** Forecourt of the main stand. */
const FORECOURT = [0, 134, 180, 40];

export function isFreeForTrees(x, z) {
  return (
    isOutsideAreas(
      [...TRAINING_PITCHES, ...FLATS.map((flat) => flat.slice(0, 4)), FORECOURT],
      x,
      z,
    ) &&
    RIVER.every(([riverX, width]) => Math.abs(x - riverX) > width / 2 + 3) &&
    distanceToBridge(x, z) > BRIDGE.width / 2 + 6
  );
}

export function buildSurroundings({ root, materials }) {
  const block = (size, material, position) => {
    addMesh(root, new THREE.BoxGeometry(...size), material, { castShadow: true }).position.set(
      ...position,
    );
  };

  for (const pitch of TRAINING_PITCHES) addTrainingPitch(root, materials, pitch);
  for (const [x, width] of RIVER) {
    addFlatArea(root, materials.river, [x, 0, width, 1100], -0.02);
    for (const side of [-1, 1]) {
      block([1.2, 2.2, 1100], materials.podium, [x + (side * width) / 2, 0, 0]);
    }
  }
  addFlatArea(root, materials.asphalt, FORECOURT, 0.02);
  addBridge(root, materials);

  const walls = new TexturedMesh();
  for (const [x, z, width, depth, height] of FLATS) {
    addWalls(walls, x, z, width, depth, height);
    block([width + 0.8, 0.8, depth + 0.8], materials.greyDeck, [x, height + 0.3, z]);
  }
  addMesh(root, walls.toGeometry(), materials.plainFacade, { castShadow: true });
}

/** Four walls of windows; the texture repeats every 5 × 5 m. */
function addWalls(mesh, x, z, width, depth, height) {
  const corners = [
    [x - width / 2, z - depth / 2],
    [x + width / 2, z - depth / 2],
    [x + width / 2, z + depth / 2],
    [x - width / 2, z + depth / 2],
  ];
  corners.forEach(([fromX, fromZ], index) => {
    const [toX, toZ] = corners[(index + 1) % 4];
    const columns = Math.round(Math.hypot(toX - fromX, toZ - fromZ) / 5);
    const rows = Math.round(height / 3.2);
    mesh.quad(
      [fromX, 0, fromZ],
      [toX, 0, toZ],
      [toX, height, toZ],
      [fromX, height, fromZ],
      [0, 0],
      [columns, 0],
      [columns, rows],
      [0, rows],
    );
  });
}

function addBridge(root, materials) {
  const { from, to, width, height } = BRIDGE;
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dz);
  const bridge = new THREE.Group();
  const add = (size, material, position) => {
    const part = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    part.position.set(...position);
    part.castShadow = part.receiveShadow = true;
    bridge.add(part);
  };
  add([length, 1.2, width], materials.podium, [0, height - 0.7, 0]);
  add([length, 0.1, width - 5], materials.asphalt, [0, height, 0]);
  for (const side of [-1, 1]) {
    add([length, 1, 0.3], materials.podium, [0, height + 0.4, (side * width) / 2]);
  }
  for (let along = -length / 2 + 12; along < length / 2; along += 24) {
    add([1.6, height - 1, width - 5], materials.podium, [along, (height - 1) / 2, 0]);
  }
  bridge.position.set((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2);
  bridge.rotation.y = -Math.atan2(dz, dx);
  root.add(bridge);
}
