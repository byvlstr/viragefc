import { addAvenue, addCarParks, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const STREET = [0, -146, 300, 15];
const CAR_PARK = [-10, 146, 150, 52];

export const isFreeForTrees = (x, z) => isOutsideAreas([STREET, CAR_PARK], x, z, 7);

/** Only what touches the stadium: the boulevard and a car park. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, STREET);
  addCarParks(root, materials, [CAR_PARK]);
}
