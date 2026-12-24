import { addAvenue, addFlatArea, addTreeRows, isOutsideAreas } from '../../engine/outdoors.js';

/** The avenue runs behind the Oeste side, with a service road: [x, z, width, depth]. */
const AVENUE = [0, 192, 800, 34];
const SERVICE_ROAD = [0, 222, 800, 10];
/** Street behind the Este side. */
const STREET = [0, -132, 800, 14];
const ROADS = [AVENUE, SERVICE_ROAD, STREET];

/** No building on the roads nor on their pavements. */
export const isFreeForBuildings = (x, z) => isOutsideAreas(ROADS, x, z, 21);

export const isFreeForTrees = (x, z) =>
  isOutsideAreas([...ROADS, [0, 60, 330, 250]], x, z, 6) && isFreeForBuildings(x, z);

/** Pale esplanade in front of the Oeste side, then the avenue between its rows of trees. */
export function buildSurroundings({ root, materials }) {
  addFlatArea(root, materials.paving, [0, 206, 800, 74], -0.03);
  for (const road of ROADS) addAvenue(root, materials, road);
  addTreeRows(root, [
    [-390, 390, 171],
    [-390, -60, 162],
    [70, 390, 162],
    [-390, 390, 213],
    [-390, 390, 231],
    [-390, 390, -121],
  ]);
}
