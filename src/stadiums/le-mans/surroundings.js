import { addCarParks, addFlatArea, isOutsideAreas } from '../../engine/outdoors.js';

/** Car park along the Ouest side and a smaller one on the Nord side: [x, z, width, depth]. */
const CAR_PARKS = [
  [34, 178, 250, 118],
  [-178, 24, 78, 96],
];

export const isFreeForTrees = (x, z) => isOutsideAreas(CAR_PARKS, x, z);

export function buildSurroundings({ root, materials }) {
  addCarParks(root, materials, CAR_PARKS);
  // Access road from the forecourt to the large car park.
  addFlatArea(root, materials.asphalt, [-40, 106, 16, 40]);
}
