import { addAvenue, addCarParks, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const STREET = [0, 176, 330, 15];
const CAR_PARK = [-172, -70, 66, 96];

export const isFreeForTrees = (x, z) => isOutsideAreas([STREET, CAR_PARK], x, z, 7);

/** Only what touches the stadium: a street and a car park beyond the esplanade. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, STREET);
  addCarParks(root, materials, [CAR_PARK]);
}
