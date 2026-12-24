import * as THREE from 'three';
import { evenPositions, sweepAlongCurve } from '../../engine/geometry.js';
import { addMesh } from '../../stands/parts.js';

const CAR_COLORS = [0xf2f3f4, 0x1b1d20, 0x8b9096, 0x2a3f63, 0xb2232b, 0xd6d8da];

/** Oval terraced esplanade, car park, and the hill with its wind turbine. */
export function buildSurroundings({ bowl, root, materials }) {
  addTerraces(bowl.curve, root, materials);
  addCarPark(root, materials);
  addWindTurbineHill(root, materials);
}

function addTerraces(curve, root, materials) {
  const positions = evenPositions(curve, 60, 240);
  const add = (profile, material, castShadow = false) =>
    addMesh(
      root,
      sweepAlongCurve(curve, positions, () => profile),
      material,
      { castShadow },
    );
  const flat = (from, to, height) => [
    [from, height],
    [to, height],
  ];
  const parapet = (offset, width, foot, top, back) => [
    [offset, foot],
    [offset, top],
    [offset + width, top],
    [offset + width, back],
  ];

  add(flat(61, 84, 0.02), materials.paving);
  add(parapet(84, 0.5, 0.02, 1.2, -0.3), materials.podium, true);
  add(flat(84.5, 97, -0.02), materials.asphalt);
  add(parapet(97, 0.4, -0.02, 1, -0.3), materials.podium, true);
  add(flat(97.4, 112, -0.04), materials.paving);
  add(parapet(112, 0.4, -0.04, 0.9, -0.4), materials.podium, true);
  add(flat(112.4, 190, -0.05), materials.asphalt);

  const glazedBase = [
    [62.6, 0],
    [62.6, 4.4],
  ];
  add(glazedBase, materials.darkGlass);
  for (let i = 0; i < 14; i++) {
    const [x, z, normalX, normalZ] = curve.pointAt(2.95 + i * 0.06, 84.2);
    const panel = addMesh(root, new THREE.BoxGeometry(6.5, 2.6, 0.3), materials.roofEdge, {
      castShadow: true,
    });
    panel.position.set(x, 1.5, z);
    panel.rotation.y = Math.atan2(normalX, normalZ);
  }
}

function addCarPark(root, materials) {
  const rows = 8;
  const carsPerRow = 65;
  const count = rows * carsPerRow;
  const cars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.8, 1.3, 4.3).translate(0, 0.65, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
    count,
  );
  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  for (let index = 0; index < count; index++) {
    const row = Math.floor(index / carsPerRow);
    const slot = index % carsPerRow;
    const random = Math.abs(Math.sin(row * 91.7 + slot * 37.3));
    const isEmpty = random > 0.82;
    helper.position.set(-98 + slot * 3.05, -0.03, 212 + row * 7.4 - (row % 2 ? 1.6 : 0));
    helper.scale.setScalar(isEmpty ? 0.0001 : 0.92 + random * 0.12);
    helper.updateMatrix();
    cars.setMatrixAt(index, helper.matrix);
    cars.setColorAt(index, color.set(CAR_COLORS[Math.floor(random * 997) % CAR_COLORS.length]));
  }
  cars.castShadow = true;
  cars.frustumCulled = false;
  root.add(cars);

  const ground = new THREE.PlaneGeometry(212, 70).rotateX(-Math.PI / 2);
  addMesh(root, ground, materials.asphalt).position.set(0, -0.045, 238);
}

function addWindTurbineHill(root, materials) {
  const dome = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const hill = addMesh(root, dome, materials.hill);
  hill.scale.set(150, 42, 95);
  hill.position.set(-330, -2, -190);

  const white = materials.roofEdge;
  const mast = new THREE.CylinderGeometry(1.1, 2.1, 66, 20).translate(0, 33, 0);
  addMesh(root, mast, white).position.set(-318, 38, -180);

  const rotor = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.8, 33, 0.5).translate(0, 16.5, 0), white);
    blade.rotation.z = (i * Math.PI * 2) / 3 + 0.4;
    rotor.add(blade);
  }
  const hub = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 7), white);
  hub.position.z = -2;
  rotor.add(hub);
  rotor.position.set(-318, 104, -175);
  rotor.rotation.y = 0.9;
  root.add(rotor);
}
