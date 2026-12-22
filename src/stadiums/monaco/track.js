import * as THREE from 'three';
import { addMesh } from '../../stands/parts.js';

/** 400 m athletics track: eight lanes around the pitch. */
const STRAIGHT_HALF_LENGTH = 42.2;
const INNER_RADIUS = 36.6;
const OUTER_RADIUS = 46.4;
const LANE_WIDTH = 1.22;
const LANE_COUNT = 8;

function trackOutline(radius, PathType = THREE.Shape) {
  const outline = new PathType();
  const straight = STRAIGHT_HALF_LENGTH;
  outline.moveTo(-straight, -radius);
  outline.lineTo(straight, -radius);
  outline.absarc(straight, 0, radius, -Math.PI / 2, Math.PI / 2);
  outline.lineTo(-straight, radius);
  outline.absarc(-straight, 0, radius, Math.PI / 2, Math.PI * 1.5);
  return outline;
}

export function buildTrack({ stadium, root, materials }) {
  const addFlat = (shape, material, height) => {
    const geometry = new THREE.ShapeGeometry(shape, 48).rotateX(-Math.PI / 2);
    addMesh(root, geometry, material).position.y = height;
  };
  const addRing = (inner, outer, material, height) => {
    const shape = trackOutline(outer);
    shape.holes.push(trackOutline(inner, THREE.Path));
    addFlat(shape, material, height);
  };

  // Sand-coloured jumping areas between the pitch and the track.
  const [halfLength, halfWidth] = stadium.grassHalfSize;
  const infield = trackOutline(INNER_RADIUS + 0.1);
  const pitch = new THREE.Path();
  pitch.moveTo(1 - halfLength, 2 - halfWidth);
  pitch.lineTo(1 - halfLength, halfWidth - 2);
  pitch.lineTo(halfLength - 1, halfWidth - 2);
  pitch.lineTo(halfLength - 1, 2 - halfWidth);
  pitch.lineTo(1 - halfLength, 2 - halfWidth);
  infield.holes.push(pitch);
  addFlat(infield, materials.sand, 0.012);

  // Landing mats.
  const red = new THREE.MeshStandardMaterial({ color: 0xb3262a, roughness: 0.8 });
  const addMat = (x, z, [width, height, depth], material, heading = 0) => {
    const mat = addMesh(root, new THREE.BoxGeometry(width, height, depth), material, {
      castShadow: true,
    });
    mat.position.set(x, height / 2, z);
    mat.rotation.y = heading;
  };
  for (const end of [-1, 1]) {
    addMat(end * 66, -14 * end, [5, 0.45, 8], red, 0.15);
    addMat(end * 66, -14 * end, [4.6, 1, 7.4], materials.landingMat, 0.15);
    addMat(end * 63, 19 * end, [3.2, 0.1, 9], materials.landingMat);
    addMat(end * 71, 4 * end, [4, 0.7, 4], materials.landingMat, 0.4);
  }

  addRing(INNER_RADIUS, OUTER_RADIUS, materials.runningTrack, 0.045);
  const paint = new THREE.MeshBasicMaterial({ color: 0xd9d4cc });
  for (let lane = 0; lane <= LANE_COUNT; lane++) {
    const radius = INNER_RADIUS + lane * LANE_WIDTH;
    addRing(radius, radius + 0.06, paint, 0.055);
  }
}
