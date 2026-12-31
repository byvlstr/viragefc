import { addAvenue, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const STREET = [0, 214, 700, 14];

export const isFreeForTrees = (x, z) => isOutsideAreas([STREET], x, z, 8);

/** Only what touches the stadium: the esplanade comes from the settings, then one street. */
export function buildSurroundings({ root, materials }) {
  addAvenue(root, materials, STREET);
}
