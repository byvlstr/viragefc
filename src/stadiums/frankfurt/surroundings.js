import { addTrainingPitch, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const PITCHES = [
  [-44, -172, 74, 60],
  [44, -172, 74, 60],
];
const PATH = [0, -148, 8, 110];

export const isFreeForTrees = (x, z) => isOutsideAreas([...PITCHES, PATH], x, z, 7);

/** The stadium stands in a forest, with two training pitches in front of the main entrance. */
export function buildSurroundings({ root, materials }) {
  for (const pitch of PITCHES) addTrainingPitch(root, materials, pitch);
}
