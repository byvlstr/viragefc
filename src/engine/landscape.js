import * as THREE from 'three';
import { addMesh } from '../stands/parts.js';
import { addCity } from './city.js';
import { evenPositions, sweepAlongCurve } from './geometry.js';
import { createRandom } from './random.js';

/** Rings of hills on the horizon: [distance, height], in metres. */
export const hills = {
  plain: { ridges: [[650, 24]], hasValley: false },
  valley: {
    ridges: [
      [430, 95],
      [620, 170],
    ],
    hasValley: true,
  },
};

const DEFAULT_RIDGE_COLORS = [0x5f7350, 0x7f8d86];

/**
 * Everything outside the stadium: ground, trees, hills, distant buildings.
 *
 * `offset` is where the stadium ends, in metres behind the front line. Options come from
 * `stadium.landscape`; the seed keeps the scenery identical from one visit to the next.
 */
export function buildLandscape({ stadium, curve, offset, root, materials }) {
  const {
    ridges = hills.plain,
    ridgeColors = DEFAULT_RIDGE_COLORS,
    seed = 23,
    city,
    trees = {},
    podiumWidth = city ? 300 : 48,
  } = stadium.landscape ?? {};
  const random = createRandom(seed);

  addGround({ stadium, curve, offset, root, materials, podiumWidth });
  addTrees({
    curve,
    root,
    random,
    count: trees.count ?? 900,
    start: offset + (trees.clearance ?? (city ? 66 : 54)),
    spread: trees.spread ?? 330,
    isFree: trees.isFree,
  });
  addRidges(root, ridges, ridgeColors);
  addDistantBuildings(root, random);
  if (city) addCity({ ...city, root, materials, random });
}

function addGround({ stadium, curve, offset, root, materials, podiumWidth }) {
  const land = new THREE.CircleGeometry(800, 64).rotateX(-Math.PI / 2);
  addMesh(root, land, materials.land).position.y = -0.35;
  const profile = [
    [offset, -0.05],
    [offset + podiumWidth, -0.05],
    [offset + podiumWidth + 2, -0.4],
  ];
  const podium = sweepAlongCurve(curve, evenPositions(curve, 60, 160), () => profile);
  addMesh(root, podium, stadium.usesAsphaltPodium ? materials.asphalt : materials.podium);
}

/** Slightly lumpy ball, so that the trees do not look identical. */
function foliageGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const bump = 1 + (Math.sin(x * 9) + Math.sin(y * 11 + z * 7)) * 0.09;
    position.setXYZ(i, x * bump, y * bump, z * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** `isFree(x, z)` keeps the trees away from what surrounds the stadium. */
function addTrees({ curve, root, random, count, start, spread, isFree = () => true }) {
  const foliage = new THREE.InstancedMesh(
    foliageGeometry(),
    new THREE.MeshLambertMaterial(),
    count,
  );
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1, 5),
    new THREE.MeshLambertMaterial({ color: 0x5b4636 }),
    count,
  );
  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = random() * 8;
    const [x, z] = curve.pointAt(t, start + Math.pow(random(), 1.6) * spread);
    const size = (2.2 + random() * 3.2) * (isFree(x, z) ? 1 : 1e-4);
    const trunkWidth = Math.min(1, size);
    helper.position.set(x, size * 1.55, z);
    helper.scale.set(size, size * (1 + random() * 0.5), size);
    helper.rotation.y = random() * 6;
    helper.updateMatrix();
    foliage.setMatrixAt(i, helper.matrix);
    color.setHSL(0.25 + random() * 0.07, 0.28 + random() * 0.14, 0.17 + random() * 0.1);
    foliage.setColorAt(i, color);
    helper.position.y = size * 0.4;
    helper.scale.set(trunkWidth, size * 1.2, trunkWidth);
    helper.updateMatrix();
    trunks.setMatrixAt(i, helper.matrix);
  }
  root.add(foliage, trunks);
}

function addRidges(root, { ridges, hasValley }, colors) {
  ridges.forEach(([radius, height], index) => {
    const geometry = new THREE.CylinderGeometry(radius, radius * 0.86, 1, 180, 8, true);
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const angle = Math.atan2(position.getZ(i), position.getX(i));
      const relief =
        0.55 +
        0.25 * Math.sin(angle * 3 + index * 2) +
        0.14 * Math.sin(angle * 7 + 1 + index) +
        0.07 * Math.sin(angle * 19) +
        0.04 * Math.sin(angle * 41);
      const valley = hasValley ? 0.45 + 0.55 * Math.pow(Math.abs(Math.cos(angle + 0.3)), 0.7) : 1;
      const level = position.getY(i) + 0.5;
      position.setY(i, level * height * relief * valley - 2);
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({
      color: colors[index],
      side: THREE.DoubleSide,
    });
    root.add(new THREE.Mesh(geometry, material));
  });
}

function addDistantBuildings(root, random) {
  const count = 70;
  const buildings = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial(),
    count,
  );
  const helper = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const angle = random() * 6.283;
    const distance = 300 + random() * 230;
    const height = 9 + random() * 20;
    helper.rotation.y = random() * 3;
    helper.position.set(Math.cos(angle) * distance, height / 2, Math.sin(angle) * distance);
    helper.scale.set(14 + random() * 22, height, 12 + random() * 16);
    helper.updateMatrix();
    buildings.setMatrixAt(i, helper.matrix);
    color.setHSL(0.08 + random() * 0.05, 0.1 + random() * 0.2, 0.6 + random() * 0.22);
    buildings.setColorAt(i, color);
  }
  root.add(buildings);
}
