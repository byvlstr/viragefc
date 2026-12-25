import * as THREE from 'three';
import { addFlatArea, isOutsideAreas } from '../../engine/outdoors.js';
import { addMesh } from '../../stands/parts.js';

/** Low wedges with a planted roof on the esplanade: corners [x, z], then the highest corner. */
const WEDGES = [
  {
    corners: [
      [-150, 128],
      [-112, 150],
      [-136, 168],
    ],
    height: 6,
  },
  {
    corners: [
      [-92, 162],
      [-52, 166],
      [-60, 190],
    ],
    height: 6,
  },
  {
    corners: [
      [128, 138],
      [160, 116],
      [168, 146],
    ],
    height: 5,
  },
];
/** [x, z, width, depth] */
const COURTS = [4, 192, 58, 32];

export const isFreeForTrees = (x, z) => isOutsideAreas([COURTS], x, z, 8) && !isNearWedge(x, z);

const isNearWedge = (x, z) =>
  WEDGES.some(({ corners }) => corners.some(([a, b]) => Math.hypot(x - a, z - b) < 24));

/** Only what touches the stadium: planted wedges and a sports court on the esplanade. */
export function buildSurroundings({ root, materials }) {
  addFlatArea(root, materials.podium, COURTS, 0.03);
  for (const wedge of WEDGES) addWedge(root, materials, wedge);
}

/** The roof starts at the ground on the first corner and rises towards the two others. */
function addWedge(root, materials, { corners, height }) {
  const heights = [0.3, height, height];
  const roof = new THREE.BufferGeometry();
  const top = corners.map(([x, z], i) => [x, heights[i], z]);
  roof.setAttribute('position', new THREE.Float32BufferAttribute(top.flat(), 3));
  roof.computeVertexNormals();
  addMesh(root, roof, materials.meadow);
  const walls = [];
  corners.forEach(([x, z], i) => {
    const next = (i + 1) % 3;
    const [nextX, nextZ] = corners[next];
    const [a, b] = [heights[i], heights[next]];
    walls.push(x, 0, z, nextX, 0, nextZ, nextX, b, nextZ, x, 0, z, nextX, b, nextZ, x, a, z);
  });
  const sides = new THREE.BufferGeometry();
  sides.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
  sides.computeVertexNormals();
  addMesh(root, sides, materials.stoneTower);
}
