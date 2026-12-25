import * as THREE from 'three';
import { addCarParks, isOutsideAreas } from '../../engine/outdoors.js';
import { addMesh } from '../../stands/parts.js';

/** [x, z, width, depth] */
const CAR_PARK = [-30, 192, 150, 50];
/** Round flat canopies above the gates, on an oval around the stadium. */
const CANOPIES = { count: 14, halfLength: 158, halfWidth: 138, radius: 9, height: 6.4 };

export const isFreeForTrees = (x, z) =>
  isOutsideAreas([CAR_PARK], x, z, 7) && Math.hypot(x / 176, z / 156) > 1;

/** Only what touches the stadium: the canopies of the gates and a car park. */
export function buildSurroundings({ root, materials }) {
  addCarParks(root, materials, [CAR_PARK]);
  const { count, halfLength, halfWidth, radius, height } = CANOPIES;
  const disc = new THREE.CylinderGeometry(radius, radius, 0.6, 32);
  const post = new THREE.CylinderGeometry(0.28, 0.28, height, 8);
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.5) / count) * Math.PI * 2;
    const [x, z] = [Math.cos(angle) * halfLength, Math.sin(angle) * halfWidth];
    addMesh(root, disc.clone(), materials.roofEdge, { castShadow: true }).position.set(
      x,
      height,
      z,
    );
    for (const side of [-1, 1]) {
      const [shiftX, shiftZ] = [-Math.sin(angle) * 4.5 * side, Math.cos(angle) * 4.5 * side];
      addMesh(root, post.clone(), materials.steel).position.set(x + shiftX, height / 2, z + shiftZ);
    }
  }
}
