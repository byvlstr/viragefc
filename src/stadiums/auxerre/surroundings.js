import { addFlatArea, addTrainingPitch, isOutsideAreas } from '../../engine/outdoors.js';

/** [x, z, width, depth] */
const ROAD = [106, 0, 9, 420];
const TENNIS_COURTS = [
  [-2, -84, 34, 36],
  [38, -84, 34, 36],
];
const PITCHES = [
  [34, 118, 96, 60],
  [-72, 118, 96, 60],
  [-86, -112, 100, 62],
];

export const isFreeForTrees = (x, z) =>
  isOutsideAreas([ROAD, ...TENNIS_COURTS, ...PITCHES], x, z, 7);

/** Only what touches the stadium: the road behind Vaux, clay courts and training pitches. */
export function buildSurroundings({ root, materials }) {
  addFlatArea(root, materials.asphalt, ROAD, 0.01);
  const [roadX, , , length] = ROAD;
  for (let z = -length / 2; z < length / 2; z += 9) {
    addFlatArea(root, materials.roofEdge, [roadX, z, 0.15, 3], 0.04);
  }
  for (const pitch of PITCHES) addTrainingPitch(root, materials, pitch);
  for (const [x, z, width, depth] of TENNIS_COURTS)
    addTennisCourts(root, materials, x, z, width, depth);
}

/** Two courts side by side, each with its lines. */
function addTennisCourts(root, materials, x, z, width, depth) {
  addFlatArea(root, materials.clayCourt, [x, z, width, depth], 0.02);
  for (const shift of [-width / 4, width / 4]) {
    const [halfWidth, halfDepth] = [5.5, 11.9];
    for (const side of [-1, 1]) {
      const lines = [
        [shift + side * halfWidth, 0, 0.12, halfDepth * 2],
        [shift + side * (halfWidth - 1.4), 0, 0.12, halfDepth * 2],
        [shift, side * halfDepth, halfWidth * 2, 0.12],
        [shift, side * 6.4, halfWidth * 2 - 2.8, 0.12],
      ];
      for (const [lineX, lineZ, lineWidth, lineDepth] of lines) {
        addFlatArea(root, materials.roofEdge, [x + lineX, z + lineZ, lineWidth, lineDepth], 0.05);
      }
    }
    addFlatArea(root, materials.roofEdge, [x + shift, z, 0.12, 12.8], 0.05);
  }
}
