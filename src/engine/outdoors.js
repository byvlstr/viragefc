import * as THREE from 'three';
import { addMesh } from '../stands/parts.js';
import { TexturedMesh } from './geometry.js';
import { foliageGeometry } from './foliage.js';

const LANE = 17;
const BAY_WIDTH = 2.9;
const CAR_COLORS = [0xf2f3f4, 0x1b1d20, 0x8b9096, 0x2a3f63, 0xb2232b, 0xd6d8da];

/** Horizontal rectangle laid on the ground. */
export function addFlatArea(root, material, [x, z, width, depth], height = 0) {
  const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  addMesh(root, geometry, material).position.set(x, height, z);
}

/** True when a point is farther than `margin` from every [x, z, width, depth] rectangle. */
export function isOutsideAreas(areas, x, z, margin = 5) {
  return areas.every(
    ([centreX, centreZ, width, depth]) =>
      Math.abs(x - centreX) > width / 2 + margin || Math.abs(z - centreZ) > depth / 2 + margin,
  );
}

/** Car parks with marked bays and a strip of grass between the lanes: [x, z, width, depth]. */
export function addCarParks(root, materials, carParks) {
  const cars = [];
  const lines = [];
  for (const area of carParks) {
    const [x, z, width, depth] = area;
    addFlatArea(root, materials.asphalt, area, -0.02);
    const lanes = Math.floor(depth / LANE);
    for (let lane = 0; lane < lanes; lane++) {
      const middle = z - depth / 2 + (lane + 0.5) * LANE;
      addFlatArea(root, materials.meadow, [x, middle + LANE / 2, width - 16, 1.6], 0.03);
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

/** Grass pitch with its outline and halfway line: [x, z, width, depth]. */
export function addTrainingPitch(root, materials, [x, z, width, depth]) {
  addFlatArea(root, materials.trainingGrass, [x, z, width + 8, depth + 8], 0.02);
  const [lineX, lineZ] = [width - 4, depth - 4];
  const lines = [
    [0, -lineZ / 2, lineX, 0.2],
    [0, lineZ / 2, lineX, 0.2],
    [-lineX / 2, 0, 0.2, lineZ],
    [lineX / 2, 0, 0.2, lineZ],
    width > depth ? [0, 0, 0.2, lineZ] : [0, 0, lineX, 0.2],
  ];
  for (const [shiftX, shiftZ, lineWidth, lineDepth] of lines) {
    addFlatArea(root, materials.roofEdge, [x + shiftX, z + shiftZ, lineWidth, lineDepth], 0.06);
  }
}

/** Blocks of flats with a flat roof: [x, z, width, depth, height]. */
export function addFlats(root, materials, flats) {
  const walls = new TexturedMesh();
  for (const [x, z, width, depth, height] of flats) {
    addWalls(walls, x, z, width, depth, height);
    const roof = new THREE.BoxGeometry(width + 0.8, 0.8, depth + 0.8);
    addMesh(root, roof, materials.greyDeck, { castShadow: true }).position.set(x, height + 0.3, z);
  }
  addMesh(root, walls.toGeometry(), materials.plainFacade, { castShadow: true });
}

/** Four walls of windows; the texture repeats every 5 × 5 m. */
function addWalls(mesh, x, z, width, depth, height) {
  const corners = [
    [x - width / 2, z - depth / 2],
    [x + width / 2, z - depth / 2],
    [x + width / 2, z + depth / 2],
    [x - width / 2, z + depth / 2],
  ];
  corners.forEach(([fromX, fromZ], index) => {
    const [toX, toZ] = corners[(index + 1) % 4];
    const columns = Math.round(Math.hypot(toX - fromX, toZ - fromZ) / 5);
    const rows = Math.round(height / 3.2);
    mesh.quad(
      [fromX, 0, fromZ],
      [toX, 0, toZ],
      [toX, height, toZ],
      [fromX, height, fromZ],
      [0, 0],
      [columns, 0],
      [columns, rows],
      [0, rows],
    );
  });
}

/** Straight rows of trees: [fromX, toX, z]. */
export function addTreeRows(root, rows, spacing = 9) {
  const places = rows.flatMap(([from, to, z]) =>
    Array.from({ length: Math.floor((to - from) / spacing) }, (_, i) => [from + i * spacing, z]),
  );
  const material = new THREE.MeshLambertMaterial();
  const trees = new THREE.InstancedMesh(foliageGeometry(), material, places.length);
  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  places.forEach(([x, z], index) => {
    const random = Math.abs(Math.sin(x * 12.7 + z * 3.1));
    const size = 3.4 + random * 1.6;
    helper.position.set(x + random * 2, size * 1.25, z + random * 2);
    helper.scale.set(size, size * 1.15, size);
    helper.rotation.y = random * 6;
    helper.updateMatrix();
    trees.setMatrixAt(index, helper.matrix);
    trees.setColorAt(index, color.setHSL(0.25 + random * 0.05, 0.36, 0.2 + random * 0.07));
  });
  trees.castShadow = true;
  trees.frustumCulled = false;
  root.add(trees);
}

/** Wide road along x with lane markings and traffic: [x, z, width, depth]. */
export function addAvenue(root, materials, [x, z, width, depth]) {
  addFlatArea(root, materials.asphalt, [x, z, width, depth], 0.02);
  const laneWidth = 3.4;
  const lanes = Math.floor(depth / laneWidth);
  const cars = [];
  const dashes = [];
  for (let lane = 0; lane < lanes; lane++) {
    const laneZ = z - depth / 2 + (lane + 0.5) * laneWidth;
    for (let along = -width / 2; along < width / 2; along += 9) {
      if (lane) dashes.push([x + along, laneZ - laneWidth / 2]);
      const random = Math.abs(Math.sin(along * 7.3 + lane * 51.7));
      if (random > 0.8) cars.push([x + along + (random - 0.9) * 40, laneZ, random]);
    }
  }
  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  const carMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(4.2, 1.35, 1.8).translate(0, 0.68, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
    cars.length,
  );
  cars.forEach(([carX, carZ, random], index) => {
    helper.position.set(carX, 0, carZ);
    helper.updateMatrix();
    carMesh.setMatrixAt(index, helper.matrix);
    carMesh.setColorAt(index, color.set(CAR_COLORS[Math.floor(random * 997) % CAR_COLORS.length]));
  });
  const dashMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(3, 0.16).rotateX(-Math.PI / 2),
    materials.roofEdge,
    dashes.length,
  );
  dashes.forEach(([dashX, dashZ], index) => {
    helper.position.set(dashX, 0.06, dashZ);
    helper.updateMatrix();
    dashMesh.setMatrixAt(index, helper.matrix);
  });
  for (const mesh of [carMesh, dashMesh]) {
    mesh.frustumCulled = false;
    root.add(mesh);
  }
}
