import * as THREE from 'three';
import { TexturedMesh } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * Drawn from the architects' aerial view and an older picture, in metres from the centre spot: a
 * flat beige roof held by leaning masts on three sides, wrapped in a translucent skin, and the much
 * taller Sud stand with its white roof and its panels cut from aircraft.
 */
const COLOR = {
  mast: 0x7d6a58,
  tie: 0x5d5148,
  truss: 0x8d8f91,
  white: 0xeceeef,
  concrete: 0xc6c6c3,
  frame: 0xb9bdc0,
};

const mix = (from, to, share) => from + (to - from) * share;

/** Low roof, clockwise from the Sud-Ouest corner to the Sud-Est one: [x, z] of both edges. */
const LOW_ROOF = [
  { inner: [-63.5, 43.5], outer: [-69.5, 76] },
  { inner: [-63.5, 43.5], outer: [-97, 48] },
  { inner: [-63.5, -43.5], outer: [-97, -48] },
  { inner: [-63.5, -43.5], outer: [-68, -77] },
  { inner: [63.5, -43.5], outer: [68, -77] },
  { inner: [63.5, -43.5], outer: [97, -48] },
  { inner: [63.5, 43.5], outer: [97, 48] },
  { inner: [63.5, 43.5], outer: [69.5, 76] },
];
const LOW_ROOF_HEIGHT = { inner: 24.4, outer: 22.6 };
/** Masts of each part of the low roof, corners included. */
const MASTS = [4, 12, 4, 16, 4, 12, 4];

/** Skin around the passages: a rounded rectangle, open on the Sud side. */
const SKIN = { halfLength: 109, back: -89, front: 74, radius: 44, bottom: 6.4, top: 17.6 };

/** Sud stand. */
const HALF_LENGTH = 68;
const SUD = { roofFront: 49, roofBack: 93, frontHeight: 35.4, backHeight: 37, wall: 90 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addLowRoof(kit);
  addSkin(kit);
  addSudBuilding(kit);
  addSudRoof(kit);
  addFuselagePanels(kit);
  addStairTower(kit);
  kit.finish({ lampWidth: 1.3 });
}

function lowRoofPoint(part, u, v, lift = 0) {
  const [from, to] = [LOW_ROOF[part], LOW_ROOF[part + 1]];
  const edge = (name, axis) => mix(from[name][axis], to[name][axis], u);
  return [
    mix(edge('inner', 0), edge('outer', 0), v),
    mix(LOW_ROOF_HEIGHT.inner, LOW_ROOF_HEIGHT.outer, v) + lift,
    mix(edge('inner', 1), edge('outer', 1), v),
  ];
}

function addLowRoof(kit) {
  const { materials, steel } = kit;
  const tanRoof = materials.beigeRoof.clone();
  tanRoof.color.set(0xa3937c);
  MASTS.forEach((count, part) => {
    const at = (u, v, lift) => lowRoofPoint(part, u, v, lift);
    kit.addGrid(tanRoof, (u, v) => at(u, v, 0.7), { receiveShadow: false });
    kit.addGrid(materials.greyDeck, (u, v) => at(u, v), { castShadow: false });
    for (const v of [0, 1]) {
      kit.addGrid(tanRoof, (u, lift) => at(u, v, -0.5 + lift * 1.3), {
        castShadow: false,
      });
    }

    const isCorner = count === 4;
    for (const v of [0.02, 0.2, 0.4, 0.6, 0.8]) {
      steel.add(at(0, v, -0.4), at(1, v, -0.4), 0.2, 0.5, COLOR.truss);
    }
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      steel.add(at(u, 0.02, -0.4), at(u, 0.98, -0.8), 0.3, 1, COLOR.truss);
      if (!isCorner) {
        kit.addLamp(at(u - 0.2 / count, 0.012, -0.6));
        kit.addLamp(at(u + 0.2 / count, 0.012, -0.6));
      }
      addLeaningMast(kit, at, u, isCorner ? 0 : 0.45 / count);
    }
  });
}

/** Wide mast leaning outwards, with two ties that open towards the pitch. */
function addLeaningMast({ steel }, at, u, spread) {
  const foot = at(u, 0.97, -7);
  const top = at(u, 1.05, 8.6);
  steel.add(foot, top, 0.75, 1.5, COLOR.mast);
  for (const shift of spread ? [-spread, spread] : [0]) {
    steel.add(top, at(u + shift, 0.52, 0.7), 0.2, 0.26, COLOR.tie);
  }
  steel.add(top, at(u, 0.8, 0.7), 0.18, 0.22, COLOR.tie);
}

/** Point of the skin outline: `u` goes from the Sud-Ouest end to the Sud-Est end. */
function skinPoint(u, inset = 0) {
  const { back, front, radius } = SKIN;
  const halfLength = SKIN.halfLength - inset;
  const r = radius - inset;
  const [centreX, centreZ] = [halfLength - r, back + inset + r];
  const side = front - centreZ;
  const arc = (Math.PI / 2) * r;
  let distance = u * (2 * side + 2 * arc + 2 * centreX);
  if (distance < side) return [-halfLength, front - distance];
  distance -= side;
  if (distance < arc) {
    const angle = distance / r;
    return [-centreX - Math.cos(angle) * r, centreZ - Math.sin(angle) * r];
  }
  distance -= arc;
  if (distance < 2 * centreX) return [-centreX + distance, centreZ - r];
  distance -= 2 * centreX;
  if (distance < arc) {
    const angle = distance / r;
    return [centreX + Math.sin(angle) * r, centreZ - Math.cos(angle) * r];
  }
  return [halfLength, centreZ + distance - arc];
}

/** Closest point of the outer edge of the low roof, seen from the skin. */
function lowRoofEdge([x, z]) {
  let best = null;
  for (let part = 0; part < MASTS.length; part++) {
    const [from, to] = [LOW_ROOF[part].outer, LOW_ROOF[part + 1].outer];
    const [edgeX, edgeZ] = [to[0] - from[0], to[1] - from[1]];
    const along = ((x - from[0]) * edgeX + (z - from[1]) * edgeZ) / (edgeX ** 2 + edgeZ ** 2);
    const share = Math.min(1, Math.max(0, along));
    const point = [from[0] + edgeX * share, from[1] + edgeZ * share];
    const distance = Math.hypot(x - point[0], z - point[1]);
    if (!best || distance < best.distance) best = { point, distance };
  }
  return best.point;
}

/** The skin opens like a wave above the entrances. */
const skinBottom = (u) =>
  SKIN.bottom + 3.4 * Math.max(0, Math.sin(u * Math.PI * 7 + 0.6)) ** 2 * (u > 0.3 ? 1 : 0);

function addSkin(kit) {
  const { materials, steel, concrete } = kit;
  const fine = { columns: 181 };
  const low = LOW_ROOF_HEIGHT.outer - 1.2;
  kit.addGrid(
    materials.clearSheets,
    (u, v) => {
      const [x, z] = skinPoint(u);
      return [x, mix(skinBottom(u), SKIN.top, v), z];
    },
    fine,
  );
  // Roof of the passages: glazed near the skin, white near the stands, wider on the Ouest side.
  const cover = (from, to) => (u, v) => {
    const [x, z] = skinPoint(u);
    const [edgeX, edgeZ] = lowRoofEdge([x, z]);
    const isWest = Math.min(1, Math.max(0, (0.46 - u) * 14));
    const joint = mix(0.12, 0.62, isWest);
    const share = mix(from ?? joint, to ?? joint, v);
    const drop = share ** 1.6;
    return [mix(edgeX, x, share), mix(low, SKIN.top, drop), mix(edgeZ, z, share)];
  };
  kit.addGrid(materials.roofEdge, cover(0, null), { ...fine, rows: 5 });
  kit.addGrid(materials.glassSkin, cover(null, 1), { ...fine, rows: 5, castShadow: false });

  // Floor of the upper passage, wall of the ground floor, and frame of the skin.
  const floor = (u, v) => {
    const [x, z] = skinPoint(u, 1);
    const [edgeX, edgeZ] = lowRoofEdge([x, z]);
    return [mix(edgeX, x, v), 6, mix(edgeZ, z, v)];
  };
  kit.addGrid(materials.greyDeck, floor, fine);
  const groundWall = (u, v) => {
    const [x, z] = skinPoint(u, 7);
    return [x, v * 6, z];
  };
  kit.addGrid(materials.darkWall, groundWall, fine);
  const posts = 84;
  for (let i = 0; i <= posts; i++) {
    const u = i / posts;
    const [x, z] = skinPoint(u, 0.4);
    const [edgeX, edgeZ] = lowRoofEdge([x, z]);
    steel.add([x, skinBottom(u), z], [x, SKIN.top, z], 0.16, 0.3, COLOR.frame);
    steel.add([x, SKIN.top + 0.1, z], [mix(x, edgeX, 0.38), 19.2, mix(z, edgeZ, 0.38)], 0.14);
    if (i % 3 === 0) concrete.add([x, 0, z], [x, 6, z], 0.6, 0.6, COLOR.concrete);
    if (i === posts) continue;
    const [nextX, nextZ] = skinPoint((i + 1) / posts);
    steel.add([x, SKIN.top, z], [nextX, SKIN.top, nextZ], 0.5, 0.6, COLOR.white);
  }
}

/** Glazed lounges behind the two balconies, and the wall that closes the stand. */
function addSudBuilding(kit) {
  const { materials, steel } = kit;
  const width = HALF_LENGTH * 2;
  const glass = new TexturedMesh();
  const bays = 17;
  for (const [z, low, high] of [
    [80.6, 25, 27.4],
    [83.2, 29.2, 32.6],
  ]) {
    glass.quad(
      [-HALF_LENGTH, low, z],
      [HALF_LENGTH, low, z],
      [HALF_LENGTH, high, z],
      [-HALF_LENGTH, high, z],
      [0, 0],
      [bays, 0],
      [bays, 1],
      [0, 1],
    );
    kit.addBox(materials.wall, [width, high - low, 0.4], [0, (low + high) / 2, z + 0.4]);
    for (let i = 0; i <= bays * 2; i++) {
      const x = mix(-HALF_LENGTH, HALF_LENGTH, i / (bays * 2));
      steel.add([x, low, z - 0.2], [x, high, z - 0.2], i % 2 ? 0.2 : 0.7, 0.5, COLOR.concrete);
    }
  }
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
  kit.addBox(materials.wall, [width, 2.4, 1], [0, 33.8, 83.6]);

  // Five glazed floors at the back.
  const depth = SUD.wall - 76;
  kit.addBox(materials.darkGlass, [width - 2, 34, 0.4], [0, 17.5, SUD.wall - 0.6]);
  for (let floor = 0; floor <= 5; floor++) {
    const y = floor * 6.7 + 0.4;
    kit.addBox(materials.wall, [width, 0.7, depth], [0, y, 76 + depth / 2]);
  }

  // Glazed ends, under the roof.
  for (const side of [-1, 1]) {
    const x = side * HALF_LENGTH;
    const at = (u, v) => {
      const z = mix(62, SUD.wall, u);
      const top = mix(SUD.frontHeight, SUD.backHeight, (z - SUD.roofFront) / 44) - 0.6;
      return [x, mix(21.4, top, v), z];
    };
    kit.addGrid(materials.polycarbonate, at);
    for (let i = 0; i <= 10; i++) steel.add(at(i / 10, 0), at(i / 10, 1), 0.14, 0.2, COLOR.white);
    for (let i = 0; i <= 7; i++) steel.add(at(0, i / 7), at(1, i / 7), 0.12, 0.16, COLOR.white);
    kit.addBox(materials.wall, [0.8, 21.4, SUD.wall - 76], [x, 10.7, (SUD.wall + 76) / 2]);
  }
}

/** White roof with a clear front strip, hung from a row of masts at the back. */
function addSudRoof(kit) {
  const { materials, steel } = kit;
  const half = HALF_LENGTH + 4;
  const { roofFront, roofBack, frontHeight, backHeight } = SUD;
  const at = (x, z, lift = 0) => [
    x,
    mix(frontHeight, backHeight, (z - roofFront) / (roofBack - roofFront)) + lift,
    z,
  ];
  const surface = (from, to, lift) => (u, v) => at(mix(-half, half, u), mix(from, to, v), lift);
  const strip = roofFront + 10;
  kit.addGrid(materials.whiteRoof, surface(strip, roofBack, 0.6), { receiveShadow: false });
  kit.addGrid(materials.cladding, surface(strip, roofBack, 0), { castShadow: false });
  kit.addGrid(materials.polycarbonate, surface(roofFront, strip, 0.5), { castShadow: false });
  for (let z = roofFront; z <= strip; z += 1.25) {
    steel.add(at(-half, z, 0.45), at(half, z, 0.45), 0.35, 0.12, COLOR.white);
  }
  for (const x of [-half, half]) {
    steel.add(at(x, roofFront, 0.2), at(x, roofBack, 0.2), 0.4, 1, COLOR.white);
  }

  // Lattice under the front edge.
  const parts = 56;
  for (let i = 0; i < parts; i++) {
    const [x, next] = [mix(-half, half, i / parts), mix(-half, half, (i + 1) / parts)];
    const z = roofFront + 0.4;
    steel.add(at(x, z, 0.2), at(next, z, 0.2), 0.3, 0.3, COLOR.white);
    steel.add(at(x, z, -1.5), at(next, z, -1.5), 0.25, 0.25, COLOR.white);
    steel.add(at(x, z, i % 2 ? 0.2 : -1.5), at(next, z, i % 2 ? -1.5 : 0.2), 0.14, 0.14);
    kit.addLamp(at((x + next) / 2, roofFront + 0.9, -1.9));
  }

  const frames = 14;
  const mastZ = 84;
  for (let i = 0; i < frames; i++) {
    const x = mix(-half + 3, half - 3, i / (frames - 1));
    steel.add(at(x, roofFront, -0.4), at(x, roofBack, -0.7), 0.35, 1, COLOR.white);
    const top = at(x, mastZ, 10.5);
    steel.add(at(x, mastZ), top, 0.8, 0.8, COLOR.white);
    steel.add(top, at(x, 58, 0.6), 0.32, 0.4, COLOR.white);
    for (const shift of [-3.6, 3.6]) {
      steel.add(top, at(x + shift, 71, 0.6), 0.18, 0.18, COLOR.white);
      steel.add(top, at(x + shift * 0.4, roofBack - 0.5, 0.6), 0.2, 0.2, COLOR.white);
    }
  }
}

/** Sun screen of the Sud front: 196 curved panels cut from aircraft, with their windows. */
function addFuselagePanels(kit) {
  const [rows, columns] = [4, 49];
  const [width, height] = [2.5, 6];
  const turn = 0.5;
  const shell = new THREE.CylinderGeometry(3, 3, height, 6, 1, true, -0.43, 0.86);
  shell.translate(0, 0, -3);
  const hole = new THREE.CircleGeometry(0.17, 10).scale(1, 1.45, 1);
  const place = new THREE.Object3D();
  const panels = new THREE.InstancedMesh(shell, kit.materials.roofEdge, rows * columns);
  const windows = new THREE.InstancedMesh(
    hole,
    new THREE.MeshStandardMaterial({ color: 0x27313b, roughness: 0.3 }),
    rows * columns * 8,
  );
  let panel = 0;
  let pane = 0;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = mix(-HALF_LENGTH + width / 2, HALF_LENGTH - width / 2, column / (columns - 1));
      place.position.set(x, 8.4 + row * (height + 0.7) + height / 2, SUD.wall + 2.4);
      place.rotation.set(0, turn, 0);
      place.updateMatrix();
      panels.setMatrixAt(panel++, place.matrix);
      const middle = place.position.clone();
      for (let i = 0; i < 8; i++) {
        place.position.set(
          middle.x + Math.sin(turn) * 0.02,
          middle.y - height / 2 + 0.75 * (i + 0.5),
          middle.z + Math.cos(turn) * 0.02,
        );
        place.updateMatrix();
        windows.setMatrixAt(pane++, place.matrix);
      }
    }
  }
  panels.castShadow = true;
  for (const mesh of [panels, windows]) {
    mesh.frustumCulled = false;
    kit.root.add(mesh);
  }
  for (let row = 0; row <= rows; row++) {
    const y = 8.05 + row * (height + 0.7);
    kit.steel.add([-HALF_LENGTH, y, SUD.wall + 1], [HALF_LENGTH, y, SUD.wall + 1], 1.8, 0.2);
  }
}

/** Open white stair tower and its terrace, at the Ouest end of the Sud stand. */
function addStairTower(kit) {
  const { materials, concrete } = kit;
  const [x, z, width, depth] = [-81, 82, 22, 15];
  for (let floor = 0; floor <= 5; floor++) {
    kit.addBox(materials.wall, [width, 0.6, depth], [x, 0.4 + floor * 4.6, z]);
    kit.addBox(materials.roofEdge, [width, 1.1, 0.3], [x, 1.2 + floor * 4.6, z + depth / 2]);
    kit.addBox(materials.roofEdge, [0.3, 1.1, depth], [x - width / 2, 1.2 + floor * 4.6, z]);
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 0, 1]) {
      const [postX, postZ] = [x + (end * (width - 1)) / 2, z + (side * (depth - 1)) / 2];
      concrete.add([postX, 0, postZ], [postX, 23.6, postZ], 0.8, 0.8, COLOR.white);
    }
  }
  kit.addBox(materials.darkWall, [width - 5, 22, depth - 5], [x + 1, 11.4, z]);
}
