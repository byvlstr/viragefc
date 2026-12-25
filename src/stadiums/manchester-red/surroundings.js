import { addAvenue, addCarParks, addFlatArea, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const RAILWAY = [0, 104, 420, 12];
const CAR_PARK = [-178, -60, 60, 100];
const STREET = [0, -196, 330, 12];

export const isFreeForTrees = (x, z) => isOutsideAreas([RAILWAY, CAR_PARK, STREET], x, z, 7);

/** Only what touches the stadium: the railway behind the South stand, a car park, a street. */
export function buildSurroundings({ root, materials }) {
  addFlatArea(root, materials.brownUnderside, RAILWAY, 0.03);
  for (const shift of [-3.4, -2, 2, 3.4]) {
    addFlatArea(root, materials.steel, [0, RAILWAY[1] + shift, RAILWAY[2], 0.18], 0.08);
  }
  addAvenue(root, materials, STREET);
  addCarParks(root, materials, [CAR_PARK]);
}
