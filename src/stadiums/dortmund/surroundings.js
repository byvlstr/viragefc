import { addCarParks, isOutsideAreas } from '../../engine/outdoors.js';
import { addMesh } from '../../stands/parts.js';
import * as THREE from 'three';

/** [x, z, width, depth] */
const CAR_PARK = [-30, 156, 150, 52];
const FAN_SHOP = [120, 128, 60, 18];

export const isFreeForTrees = (x, z) => isOutsideAreas([CAR_PARK, FAN_SHOP], x, z, 7);

/** One car park and the low building at the corner; trees do the rest. */
export function buildSurroundings({ root, materials }) {
  addCarParks(root, materials, [CAR_PARK]);
  const [x, z, width, depth] = FAN_SHOP;
  const addPart = (size, material, y) =>
    addMesh(root, new THREE.BoxGeometry(...size), material, { castShadow: true }).position.set(
      x,
      y,
      z,
    );
  addPart([width, 5, depth], materials.litGlass, 2.5);
  addPart([width + 2, 0.8, depth + 2], materials.slateCladding, 5.4);
}
