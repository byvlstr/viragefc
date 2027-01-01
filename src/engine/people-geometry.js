import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Geometries of the seats, spectators and tifo sheets.
 *
 * Every vertex carries two attributes read by the shaders of crowd-materials.js:
 *  - `part`: which material zone it belongs to (see PART)
 *  - `raised`: 1 for the arms, which go up when the crowd gets excited
 */
const PART = { body: 0, skin: 1, legs: 2 };
/** Seats use the same attribute: 0 for the shell, 1 for the dark foot. */
const SEAT_PART = { shell: 0, foot: 1 };

/** Face order of THREE.BoxGeometry. */
const FACE = { right: 0, left: 1, top: 2, bottom: 3, front: 4, back: 5 };
const { right, left, top, bottom, back } = FACE;
const HEAD_HEIGHT = 1.24;

/** A box centred on `centre`, without the faces nobody can see. */
function box(size, centre, hiddenFaces = []) {
  const geometry = new THREE.BoxGeometry(...size);
  geometry.translate(...centre);
  const indices = [...geometry.index.array];
  const visible = [];
  for (let face = 0; face < 6; face++) {
    if (!hiddenFaces.includes(face)) visible.push(...indices.slice(face * 6, face * 6 + 6));
  }
  geometry.setIndex(visible);
  return geometry;
}

/** Octahedron with the normals of a sphere, so that few triangles are enough. */
function smoothBall(radius, detail) {
  const geometry = new THREE.OctahedronGeometry(radius, detail);
  const { position, normal } = geometry.attributes;
  const direction = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    direction.fromBufferAttribute(position, i).normalize();
    normal.setXYZ(i, direction.x, direction.y, direction.z);
  }
  return geometry;
}

function head(radius, detail, scale) {
  const geometry = smoothBall(radius, detail);
  if (scale) geometry.scale(...scale);
  geometry.translate(0, HEAD_HEIGHT, 0);
  return geometry;
}

/** Joins [geometry, part, isRaised] pieces into one geometry. */
function merge(pieces) {
  const positions = [];
  const normals = [];
  const parts = [];
  const raised = [];
  for (const [source, part, isRaised] of pieces) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const { position, normal } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      parts.push(part);
      raised.push(isRaised ? 1 : 0);
    }
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('part', new THREE.Float32BufferAttribute(parts, 1));
  merged.setAttribute('raised', new THREE.Float32BufferAttribute(raised, 1));
  // Neighbouring triangles share their corners: about half as many points to compute.
  return mergeVertices(merged, 1e-5);
}

const backrest = (hidden) => box([0.44, 0.42, 0.05], [0, 0.62, -0.2], hidden);
const cushion = (hidden) => box([0.44, 0.06, 0.4], [0, 0.42, 0.02], hidden);
const foot = () => box([0.06, 0.4, 0.06], [0, 0.2, -0.12], [top, bottom, back]);

const arms = (hidden) => [
  [box([0.09, 0.5, 0.1], [0.25, 0.86, 0.02], hidden), PART.body, true],
  [box([0.09, 0.5, 0.1], [-0.25, 0.86, 0.02], hidden), PART.body, true],
];
const chest = (hidden) => box([0.4, 0.7, 0.24], [0, 0.78, 0], hidden);
const lap = () => box([0.36, 0.2, 0.42], [0, 0.5, 0.12], [bottom, back]);

function torso() {
  const geometry = new THREE.CylinderGeometry(0.17, 0.21, 0.56, 6, 1, false);
  geometry.scale(1.18, 1, 0.72);
  geometry.translate(0, 0.82, 0);
  return geometry;
}

function sheet() {
  const width = 0.255;
  const height = 0.4;
  const geometry = new THREE.BufferGeometry();
  const corners = [
    [-width, -height, 0.04],
    [width, -height, 0.04],
    [width, height, -0.04],
    [-width, height, -0.04],
  ];
  const normals = [0, 0.1, 1, 0, 0.1, 1, 0, 0.1, 1, 0, 0.1, 1];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

/** Faces that never show from far away. */
const farHidden = [right, left, bottom, back];
const plainHead = head(0.14, 0);

export const seatGeometry = {
  near: merge([
    [backrest([bottom]), SEAT_PART.shell],
    [cushion([back]), SEAT_PART.shell],
    [foot(), SEAT_PART.foot],
  ]),
  far: merge([
    [backrest(farHidden), SEAT_PART.shell],
    [cushion(farHidden), SEAT_PART.shell],
  ]),
};

export const personGeometry = {
  /** Close-up versions, one per image quality. */
  near: {
    high: merge([
      [head(0.135, 3, [0.76, 0.98, 0.88]), PART.skin],
      [torso(), PART.body],
      [lap(), PART.legs],
      ...arms([bottom]),
    ]),
    medium: merge([
      [head(0.135, 2, [0.78, 0.98, 0.88]), PART.skin],
      [torso(), PART.body],
      ...arms([bottom]),
    ]),
    low: merge([
      [plainHead, PART.skin],
      [chest([bottom, back]), PART.body],
    ]),
  },
  far: merge([[plainHead, PART.skin], [chest(farHidden), PART.body], ...arms(farHidden)]),
  minimal: merge([
    [halfHead(), PART.skin],
    [chest(farHidden), PART.body],
  ]),
};

/** Only the faces turned to the pitch. */
function halfHead() {
  const { position, normal } = new THREE.OctahedronGeometry(0.15, 0).attributes;
  const corners = [];
  for (let i = 0; i < position.count; i += 3) {
    const depth = position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2);
    if (depth > 0) corners.push(i, i + 1, i + 2);
  }
  const pick = (attribute) =>
    new THREE.Float32BufferAttribute(
      corners.flatMap((i) => [attribute.getX(i), attribute.getY(i), attribute.getZ(i)]),
      3,
    );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', pick(position));
  geometry.setAttribute('normal', pick(normal));
  geometry.translate(0, HEAD_HEIGHT, 0);
  return geometry;
}

export const sheetGeometry = sheet();
