import { addAvenue, addCarParks, addTrainingPitch, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const STREET = [0, -139, 300, 15];
const CAR_PARK = [-154, -30, 60, 86];
const TRAINING_PITCH = [6, 162, 104, 66];

export const isFreeForTrees = (x, z) => isOutsideAreas([STREET, CAR_PARK, TRAINING_PITCH], x, z, 7);

/** Only what touches the stadium: the street, the car park of the hotel and a training pitch. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, STREET);
  addCarParks(root, materials, [CAR_PARK]);
  addTrainingPitch(root, materials, TRAINING_PITCH);
}
