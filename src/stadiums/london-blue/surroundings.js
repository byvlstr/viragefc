import { addAvenue, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const STREET = [-168, 0, 12, 330];

export const isFreeForTrees = (x, z) => isOutsideAreas([STREET], x, z, 7);

/** Only what touches the stadium: the hotels are drawn with the roof, then one street. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, STREET);
}
