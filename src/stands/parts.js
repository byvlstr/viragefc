import * as THREE from 'three';

/** Vertex colours of the concrete. */
export const TINT = {
  opening: grey(0.1),
  aisle: grey(0.43),
  step: grey(0.31),
  riser: [0.22, 0.22, 0.225],
  doorway: [0.035, 0.035, 0.04],
  stairNosing: [0.55, 0.5, 0.3],
  sideWall: [0.3, 0.3, 0.31],
  gable: [0.2, 0.203, 0.21],
  /** Behind the front edge of an upper tier. */
  shadow: [0.05, 0.052, 0.058],
  standEnd: [0.2, 0.203, 0.21],
  tunnelEnd: [0.05, 0.055, 0.07],
};

function grey(value) {
  return [value, value, value * 1.02];
}

const UP = [0, 1, 0];
const at = (point, height) => [point[0], height, point[1]];

/** Horizontal strip between two rows. Points are [x, z, normalX, normalZ]. */
export function addTread(mesh, { frontA, frontB, backA, backB, height, color }) {
  mesh.quad(
    at(frontA, height),
    at(frontB, height),
    at(backB, height),
    at(backA, height),
    UP,
    color,
  );
}

/** Vertical face between two heights. */
export function addWall(mesh, { from, to, low, high, normal, color, highEnd = high }) {
  mesh.quad(at(from, low), at(to, low), at(to, highEnd), at(from, high), normal, color);
}

/** A row crossed by an aisle: two half-steps with a visible nosing. */
export function addStairs(mesh, strip) {
  const { frontA, frontB, middleA, middleB, backA, backB, height, nextHeight, facing } = strip;
  const middleHeight = height + (nextHeight - height) / 2;
  const color = strip.color ?? TINT.aisle;
  addTread(mesh, { frontA, frontB, backA: middleA, backB: middleB, height, color });
  if (middleHeight > height) {
    addWall(mesh, {
      from: middleA,
      to: middleB,
      low: height,
      high: middleHeight,
      normal: [-facing[0], 0, -facing[1]],
      color: strip.color ?? TINT.stairNosing,
    });
  }
  addTread(mesh, {
    frontA: middleA,
    frontB: middleB,
    backA,
    backB,
    height: middleHeight,
    color,
  });
}

/** Adds a mesh that receives shadows, and optionally casts one. */
export function addMesh(root, geometry, material, { castShadow = false } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = castShadow;
  root.add(mesh);
  return mesh;
}
