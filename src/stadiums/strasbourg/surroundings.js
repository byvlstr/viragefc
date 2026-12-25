import * as THREE from 'three';
import { addCarParks, addFlatArea, isOutsideAreas } from '../../engine/outdoors.js';
import { addMesh } from '../../stands/parts.js';

/** [x, z, width, depth] */
const CAR_PARK = [150, -10, 56, 110];
const FORECOURT = [-142, 0, 72, 120];
/** Low pavilions with a grass roof on the forecourt: [x, z, half width, half depth, height]. */
const PAVILIONS = [
  [-152, -42, 11, 24, 5.4],
  [-140, 14, 8, 17, 4.6],
];

export const isFreeForTrees = (x, z) => isOutsideAreas([CAR_PARK, FORECOURT], x, z, 6);

/** Only what touches the stadium: the fan zone on the Ouest side and a car park. */
export function buildSurroundings({ root, materials }) {
  addFlatArea(root, materials.podium, FORECOURT, -0.02);
  addCarParks(root, materials, [CAR_PARK]);
  for (const pavilion of PAVILIONS) addPavilion(root, materials, pavilion);
}

function addPavilion(root, materials, [x, z, halfWidth, halfDepth, height]) {
  const addLayer = (material, scale, thickness, bottom) => {
    const geometry = new THREE.CylinderGeometry(1, 1, thickness, 40);
    geometry.scale(halfWidth * scale, 1, halfDepth * scale);
    addMesh(root, geometry, material).position.set(x, bottom + thickness / 2, z);
  };
  addLayer(materials.darkGlass, 0.9, height, 0);
  addLayer(materials.roofEdge, 1, 0.8, height);
  addLayer(materials.meadow, 0.95, 0.3, height + 0.65);
}
