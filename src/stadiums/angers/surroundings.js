import * as THREE from 'three';
import { addFlatArea, isOutsideAreas } from '../../engine/outdoors.js';
import { addMesh } from '../../stands/parts.js';

/** [x, z, width, depth] */
const ROADS = [
  [0, 108, 420, 11],
  [-126, 0, 11, 420],
];
/** Sports halls next to Jean-Bouin: [x, z, width, depth, height]. */
const HALLS = [
  [28, -112, 58, 42, 10],
  [-48, -112, 62, 36, 8],
];

export const isFreeForTrees = (x, z) => isOutsideAreas([...ROADS, ...HALLS], x, z, 7);

/** Only what touches the stadium: two streets and the sports halls. */
export function buildSurroundings({ root, materials }) {
  for (const [x, z, width, depth] of ROADS) {
    addFlatArea(root, materials.asphalt, [x, z, width, depth], 0.01);
    const isAlongX = width > depth;
    for (let along = -205; along < 205; along += 9) {
      const line = isAlongX ? [x + along, z, 3, 0.15] : [x, z + along, 0.15, 3];
      addFlatArea(root, materials.roofEdge, line, 0.04);
    }
  }
  for (const [x, z, width, depth, height] of HALLS) {
    const walls = new THREE.BoxGeometry(width, height, depth);
    addMesh(root, walls, materials.cladding).position.set(x, height / 2, z);
    const roof = new THREE.BoxGeometry(width + 1, 0.7, depth + 1);
    addMesh(root, roof, materials.flatRoof).position.set(x, height + 0.3, z);
  }
}
