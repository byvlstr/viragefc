import { addAvenue, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const PATH = [0, 212, 330, 7];

export const isFreeForTrees = (x, z) => isOutsideAreas([PATH], x, z, 6);

/** Only one street: the old embankment around the stadium is drawn with the roof. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, PATH);
}
