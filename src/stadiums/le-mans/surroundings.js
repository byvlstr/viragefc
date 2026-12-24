import * as THREE from 'three';
import { addMesh } from '../../stands/parts.js';

/** Car park along the Ouest side and a smaller one on the Nord side: [x, z, width, depth]. */
const CAR_PARKS = [
  [34, 178, 250, 118],
  [-178, 24, 78, 96],
];
const LANE = 17;
const BAY_WIDTH = 2.9;
const CAR_COLORS = [0xf2f3f4, 0x1b1d20, 0x8b9096, 0x2a3f63, 0xb2232b, 0xd6d8da];

export function isFreeForTrees(x, z) {
  return CAR_PARKS.every(
    ([centreX, centreZ, width, depth]) =>
      Math.abs(x - centreX) > width / 2 + 5 || Math.abs(z - centreZ) > depth / 2 + 5,
  );
}

/** Large car parks in the meadows, with a grass strip between the lanes. */
export function buildSurroundings({ root, materials }) {
  const flat = (width, depth, material, x, height, z) => {
    const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
    addMesh(root, geometry, material).position.set(x, height, z);
  };

  const cars = [];
  const lines = [];
  for (const [x, z, width, depth] of CAR_PARKS) {
    flat(width, depth, materials.asphalt, x, -0.02, z);
    const lanes = Math.floor(depth / LANE);
    for (let lane = 0; lane < lanes; lane++) {
      const middle = z - depth / 2 + (lane + 0.5) * LANE;
      flat(width - 16, 1.6, materials.meadow, x, 0.03, middle + LANE / 2);
      for (const side of [-1, 1]) {
        const bays = Math.floor((width - 18) / BAY_WIDTH);
        for (let bay = 0; bay < bays; bay++) {
          const bayX = x - width / 2 + 9 + bay * BAY_WIDTH;
          lines.push([bayX, middle + side * 5]);
          const random = Math.abs(Math.sin(bay * 37.3 + lane * 91.7 + side * 11.1 + x));
          if (random > 0.52) cars.push([bayX + BAY_WIDTH / 2, middle + side * 5, random]);
        }
      }
    }
  }
  // Access road from the forecourt to the large car park.
  flat(16, 40, materials.asphalt, -40, 0, 106);

  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  const carMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.8, 1.35, 4.2).translate(0, 0.68, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
    cars.length,
  );
  cars.forEach(([x, z, random], index) => {
    helper.position.set(x, 0, z);
    helper.updateMatrix();
    carMesh.setMatrixAt(index, helper.matrix);
    carMesh.setColorAt(index, color.set(CAR_COLORS[Math.floor(random * 997) % CAR_COLORS.length]));
  });
  carMesh.castShadow = true;
  const lineMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.12, 4.8).rotateX(-Math.PI / 2),
    materials.roofEdge,
    lines.length,
  );
  lines.forEach(([x, z], index) => {
    helper.position.set(x, 0.03, z);
    helper.updateMatrix();
    lineMesh.setMatrixAt(index, helper.matrix);
  });
  for (const mesh of [carMesh, lineMesh]) {
    mesh.frustumCulled = false;
    root.add(mesh);
  }
}
