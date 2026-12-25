import { addAvenue, addCarParks, addFlatArea, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const STREET = [142, 0, 15, 330];
const CAR_PARK = [-168, -84, 86, 96];
const FORECOURT = [0, 126, 190, 44];

export const isFreeForTrees = (x, z) => isOutsideAreas([STREET, CAR_PARK, FORECOURT], x, z, 7);

/** Only what touches the stadium: the street behind the Kop, a forecourt and a car park. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, STREET);
  addCarParks(root, materials, [CAR_PARK]);
  addFlatArea(root, materials.podium, FORECOURT, -0.02);
}
