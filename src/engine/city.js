import * as THREE from 'three';
import { addMesh } from '../stands/parts.js';
import { TexturedMesh } from './geometry.js';

/**
 * Dense district on a loose grid: light buildings with tiled or flat planted roofs.
 * `clearance` is the half size of the area left free for the stadium; `isFree(x, z)` can keep other
 * places empty, `storeys` the lowest and the
 * highest number of floors, `facade` the name of the material of the walls.
 */
export function addCity({
  clearance,
  roofColor,
  storeys = [3, 9],
  facade = 'facade',
  isFree = () => true,
  root,
  materials,
  random,
}) {
  const [clearX, clearZ] = clearance;
  const facades = new TexturedMesh();
  const roofs = new TexturedMesh();
  for (let column = -8; column <= 8; column++) {
    for (let row = -7; row <= 7; row++) {
      const x = column * 46 + (random() - 0.5) * 9;
      const z = row * 44 + (random() - 0.5) * 9;
      if (Math.abs(x) < clearX && Math.abs(z) < clearZ) continue;
      if (!isFree(x, z)) continue;
      if (random() < 0.1) continue;
      addBuilding({ facades, roofs, x, z, storeys, random });
    }
  }
  const roofMaterial = roofColor === undefined ? materials.roofTile : materials.roofTile.clone();
  if (roofColor !== undefined) roofMaterial.color = new THREE.Color(roofColor);
  addMesh(root, facades.toGeometry(), materials[facade]);
  addMesh(root, roofs.toGeometry(), roofMaterial);
}

function addBuilding({ facades, roofs, x, z, storeys: [lowest, highest], random }) {
  const halfWidth = (24 + random() * 12) / 2;
  const halfDepth = (20 + random() * 13) / 2;
  const storeyHeight = 5;
  const height = (lowest + Math.floor(random() * (highest - lowest + 1))) * storeyHeight;
  const isPitched = random() < 0.6;
  const top = height + (isPitched ? 5 : 0.4);
  const inset = isPitched ? 0.02 : 0.9;

  const corners = [
    [x - halfWidth, z - halfDepth],
    [x + halfWidth, z - halfDepth],
    [x + halfWidth, z + halfDepth],
    [x - halfWidth, z + halfDepth],
  ];
  const at = ([cornerX, cornerZ], level) => [cornerX, level, cornerZ];
  const shrunk = corners.map(([cornerX, cornerZ]) => [
    x + (cornerX - x) * inset,
    z + (cornerZ - z) * inset,
  ]);
  const uvs = (width, tall) => [
    [0, 0],
    [width, 0],
    [width, tall],
    [0, tall],
  ];
  for (let i = 0; i < 4; i++) {
    const from = corners[i];
    const to = corners[(i + 1) % 4];
    const windows = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 8);
    facades.quad(
      at(from, 0),
      at(to, 0),
      at(to, height),
      at(from, height),
      ...uvs(windows, height / storeyHeight),
    );
  }
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    roofs.quad(
      at(corners[i], height),
      at(corners[next], height),
      at(shrunk[next], top),
      at(shrunk[i], top),
      ...uvs(14, 8),
    );
  }
  roofs.quad(...shrunk.map((corner) => at(corner, top)), ...uvs(14, 12));
}
