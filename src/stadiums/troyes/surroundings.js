import {
  addCarParks,
  addFlatArea,
  addTrainingPitch,
  isOutsideAreas,
} from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const CAR_PARKS = [
  [-160, 116, 100, 120],
  [96, 170, 130, 86],
];
const TRAINING_PITCHES = [
  [150, -28, 68, 105],
  [236, -28, 68, 105],
];
/** Forecourt of the Honneur stand. */
const FORECOURT = [0, 98, 200, 58];

export const isFreeForTrees = (x, z) =>
  isOutsideAreas([...CAR_PARKS, ...TRAINING_PITCHES, FORECOURT], x, z);

/** Car parks towards the town, training pitches behind the Champagne stand. */
export function buildSurroundings({ root, materials }) {
  addFlatArea(root, materials.asphalt, FORECOURT, -0.03);
  addCarParks(root, materials, CAR_PARKS);
  for (const pitch of TRAINING_PITCHES) addTrainingPitch(root, materials, pitch);
}
