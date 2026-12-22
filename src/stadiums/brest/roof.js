import * as THREE from 'three';
import { geometryFrom, gridIndices, TexturedMesh } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside. Three straight roofs of three different ages,
 * drawn in metres from the centre spot; the Atlantique stand is an open scaffolding.
 */
const COLOR = {
  beam: 0x8f9499,
  darkBeam: 0x3c3e42,
  mast: 0xc4c8cb,
  pole: 0xd4d7d9,
  scaffold: 0xa4aab0,
  slat: 0xe9e8e2,
  parapet: 0xe6e7e6,
};

/** Tall masts in the corners: [x, z]. */
const MASTS = [
  [61, -45],
  [59, 44],
  [-66, 47],
  [-70, -46],
];

/** Where the slanted floodlight poles stand along the Pen Huel stand. */
const POLES = [-41, -22.5, -4, 14.5, 33];

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addPenHuelRoof(kit);
  addFoucauldRoof(kit);
  addFoucauldBoxes(kit);
  addQuimperRoof(kit);
  addScaffolding(kit, bowl);
  for (const [x, z] of MASTS) addMast(kit, x, z);
  for (const x of POLES) addPole(kit, x);
  addCornerCabin(kit);
  addNeighbours(kit);
  kit.finish({ lampWidth: 1.1 });
}

const mix = (a, b, share) => a + (b - a) * share;

/** Surface through a grid of points: `pointAt(u, v)` with u and v from 0 to 1. */
function addGrid(kit, material, pointAt, { columns = 2, rows = 2, ...options } = {}) {
  const positions = [];
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      positions.push(...pointAt(i / (columns - 1), j / (rows - 1)));
    }
  }
  const geometry = geometryFrom({ positions, indices: gridIndices(columns, rows) });
  return kit.addSurface(geometry, material, options);
}

function addBox(kit, material, [width, height, depth], [x, y, z]) {
  const box = kit.addSurface(new THREE.BoxGeometry(width, height, depth), material);
  box.position.set(x, y, z);
}

/** Main stand of 2010: smooth white roof, translucent gables, red wall towards the street. */
function addPenHuelRoof(kit) {
  const { materials, steel } = kit;
  const front = { left: -56, right: 56, z: -41.2, y: 21.6 };
  const back = { left: -56, right: 47.5, z: -71.4, y: 18.9 };
  const at = (u, v, lift = 0) => [
    mix(mix(front.left, back.left, v), mix(front.right, back.right, v), u),
    mix(front.y, back.y, v) + lift,
    mix(front.z, back.z, v),
  ];
  addGrid(kit, materials.whiteRoof, (u, v) => at(u, v, 0.55), { receiveShadow: false });
  addGrid(kit, materials.greyDeck, at, { castShadow: false });
  addGrid(kit, materials.roofEdge, (u, v) => at(u, -0.003, -1 + v * 1.6), { castShadow: false });

  // The gables stop above the ground and lean back under the roof.
  for (const u of [0, 1]) {
    const gable = (share, v) => {
      const [x, top, z] = at(u, share, 0.5);
      return [x, mix(mix(6.6, 3.4, share), top, v), z];
    };
    addGrid(kit, materials.cladding, gable);
    for (let i = 0; i <= 8; i++) {
      steel.add(gable(i / 8, 0), gable(i / 8, 1), 0.14, 0.3, COLOR.beam);
    }
  }
  const wall = (low, high) => (u, v) => {
    const [x, , z] = at(u, 1);
    return [x, mix(low, high, v), z];
  };
  addGrid(kit, materials.redPanel, wall(0, 6.2));
  addGrid(kit, materials.cladding, wall(6.2, back.y + 0.5));

  const frames = 14;
  for (let i = 0; i <= frames; i++) {
    const u = 0.004 + (i / frames) * 0.992;
    steel.add(at(u, 0.01, -0.35), at(u, 1, -0.7), 0.35, 0.9, COLOR.beam);
    const [x, y, z] = at(u, 0.97);
    steel.add([x, 0, z], [x, y, z], 0.4, 0.4, COLOR.beam);
  }
  for (const v of [0.2, 0.4, 0.6, 0.8]) {
    steel.add(at(0, v, -0.15), at(1, v, -0.15), 0.18, 0.28, COLOR.beam);
  }
}

/** A pole rises from the first rows, leans over the touchline and passes in front of the roof. */
function addPole(kit, x) {
  const foot = [x, 0.5, -42.6];
  const top = [x - 1.6, 31.5, -37.6];
  kit.steel.add(foot, top, 0.42, 0.42, COLOR.pole);
  for (let row = 0; row < 3; row++) {
    const y = top[1] - 0.4 + row * 0.95;
    kit.steel.add([top[0] - 1.4, y - 0.3, top[2]], [top[0] + 1.4, y - 0.3, top[2]], 0.15);
    for (const shift of [-0.75, 0.75]) kit.addLamp([top[0] + shift, y, top[2] + 0.2]);
  }
}

/** Stand of 1982: wide brick-red roof, deep orange band, walls of white slats at both ends. */
function addFoucauldRoof(kit) {
  const { materials, steel } = kit;
  const half = 55.5;
  const front = { z: 43.4, y: 25.2 };
  const back = { z: 73, y: 22.6 };
  const at = (u, v, lift = 0) => [
    mix(-half, half, u),
    mix(front.y, back.y, v) + lift,
    mix(front.z, back.z, v),
  ];
  addGrid(kit, materials.brickRoof, (u, v) => at(u, v, 0.6), { receiveShadow: false });
  addGrid(kit, materials.brownUnderside, at, { castShadow: false });
  addGrid(kit, materials.orangeBand, (u, v) => at(u, -0.002, -1.7 + v * 2.4));
  addGrid(kit, materials.roofEdge, (u, v) => at(u, 0.012, -2.5 + v * 0.9), { castShadow: false });
  for (const u of [0, 1]) {
    addGrid(kit, materials.orangeBand, (share, v) => at(u, share, -1.3 + v * 2));
  }
  addGrid(kit, materials.wall, (u, v) => [mix(-half, half, u), v * back.y, back.z - 0.8]);

  // End walls: dark, with vertical slats; their front edge leans towards the pitch.
  for (const side of [-1, 1]) {
    const x = side * 54.4;
    const wall = (share, v) => {
      const z = mix(mix(60, 50.5, v), back.z - 0.8, share);
      const roof = mix(front.y, back.y, (z - front.z) / (back.z - front.z));
      return [x, mix(6.5, roof, v), z];
    };
    addGrid(kit, materials.darkWall, wall, { columns: 3, rows: 6 });
    for (let i = 0; i <= 13; i++) {
      const [, low, z] = wall(i / 13, 0);
      const [, high, zTop] = wall(i / 13, 1);
      steel.add([x + side * 0.2, low, z], [x + side * 0.2, high, zTop], 0.75, 0.3, COLOR.slat);
    }
  }
  const frames = 12;
  for (let i = 0; i <= frames; i++) {
    const u = 0.01 + (i / frames) * 0.98;
    steel.add(at(u, 0.02, -0.6), at(u, 1, -0.9), 0.4, 1.3, COLOR.darkBeam);
    const [x, y, z] = at(u, 0.97);
    steel.add([x, 0, z], [x, y, z], 0.6, 0.6, COLOR.beam);
  }
  // Groups of floodlights on the edge of the roof.
  for (const u of [0.1, 0.23, 0.36, 0.5, 0.64, 0.77, 0.9]) {
    for (let i = -3; i <= 3; i++) kit.addLamp(at(u + i * 0.0125, 0.004, 1));
  }
}

/** Open boxes at the foot of the stand, behind white parapets, with a glazed wall at the back. */
function addFoucauldBoxes(kit) {
  const { materials, steel } = kit;
  const [front, back] = [40.3, 43.9];
  const floor = 1.25;
  const groups = [
    [-50, -30.5],
    [-28, -7],
    [7, 28],
    [30.5, 50],
  ];
  for (const [start, end] of groups) {
    const along = (u) => mix(start, end, u);
    addGrid(kit, materials.wall, (u, v) => [along(u), floor, mix(front, back, v)]);
    addGrid(kit, materials.boxes, (u, v) => [along(u), mix(floor, 4.3, v), back]).geometry =
      glazing(start, end, floor, 4.3, back);
    addGrid(kit, materials.roofEdge, (u, v) => [along(u), v * (floor + 0.95), front]);
    const boxes = Math.round((end - start) / 4);
    for (let i = 0; i <= boxes; i++) {
      const x = along(i / boxes);
      steel.add([x, floor + 0.45, front], [x, floor + 0.45, back], 0.14, 0.95, COLOR.parapet);
      if (i === boxes) continue;
      const middle = along((i + 0.5) / boxes);
      addBox(kit, materials.blackPanel, [2.2, 0.75, 0.7], [middle, floor + 0.4, front + 1.5]);
    }
  }
}

/** One picture of the hospitality box texture covers seven metres. */
function glazing(start, end, low, high, z) {
  const repeat = Math.round((end - start) / 7);
  return geometryFrom({
    positions: [start, low, z, start, high, z, end, low, z, end, high, z],
    uvs: [0, 0, 0, 1, repeat, 0, repeat, 1],
    indices: gridIndices(2, 2),
  });
}

/** Low white roof over the middle of the smallest stand. */
function addQuimperRoof(kit) {
  const { materials, steel } = kit;
  const [start, end] = [-34.5, 21.5];
  const front = { x: -59.4, y: 7.3 };
  const back = { x: -67.6, y: 6.7 };
  const at = (u, v, lift = 0) => [
    mix(front.x, back.x, v),
    mix(front.y, back.y, v) + lift,
    mix(start, end, u),
  ];
  addGrid(kit, materials.whiteRoof, (u, v) => at(u, v, 0.3), { receiveShadow: false });
  addGrid(kit, materials.darkWall, at, { castShadow: false });
  addGrid(kit, materials.roofEdge, (u, v) => at(u, -0.01, -0.35 + v * 0.75), {
    castShadow: false,
  });
  addGrid(kit, materials.darkWall, (u, v) => [back.x + 0.3, v * back.y, mix(start, end, u)]);
  for (let i = 0; i <= 10; i++) {
    const u = 0.01 + i * 0.098;
    steel.add(at(u, 0, -0.2), at(u, 1, -0.2), 0.16, 0.3, COLOR.darkBeam);
    const [x, y, z] = at(u, 0.96);
    steel.add([x, 0, z], [x, y, z], 0.2, 0.2, COLOR.darkBeam);
  }
}

/** Scaffolding, stairs guards and railings of the open stand. */
function addScaffolding(kit, bowl) {
  const { steel } = kit;
  const section = bowl.stadium.sections.find(({ side }) => side === 1);
  const bar = (from, to, width = 0.09) => steel.add(from, to, width, width, COLOR.scaffold);

  // The back of each block, in world metres: the stand is deeper on the Pen Huel side.
  const rows = bowl.stadium.plan
    .filter(([name]) => name.startsWith('Q'))
    .map(([, [front, from, back, , , to]]) => ({ front, from, to, back: back + 1.3 }));
  const point = (z, x, height) => [x, height, z];
  for (const { front, from, to, back } of rows) {
    const top = section.heightAt((back - 1.3 - front) / section.rowDepth);
    const bays = Math.max(1, Math.round((to - from) / 2.5));
    const levels = [0.3, top * 0.33, top * 0.66, top];
    for (let i = 0; i < bays; i++) {
      const [a, b] = [mix(from, to, i / bays), mix(from, to, (i + 1) / bays)];
      for (const depth of [0, 1.8]) {
        bar(point(a, back + depth, 0), point(a, back + depth, top + (depth ? 0 : 2.1)), 0.11);
        for (const level of levels)
          bar(point(a, back + depth, level), point(b, back + depth, level));
      }
      const [low, high] = i % 2 ? [levels[2], levels[1]] : [levels[1], levels[2]];
      bar(point(a, back + 1.8, low), point(b, back + 1.8, high));
      bar(point(a, back + 1.8, levels[0]), point(b, back + 1.8, levels[1]));
      for (const lift of [1.1, 1.6, 2.1])
        bar(point(a, back, top + lift), point(b, back, top + lift));
    }
  }

  // Railings around the entrances.
  const rail = ([along, offset], height) => kit.at(section.toT(along), offset, height);
  for (const { along, halfWidth, fromRow, toRow } of section.cutouts) {
    const offsetOf = (row) => section.offset + row * section.rowDepth;
    const [front, back] = [offsetOf(fromRow), offsetOf(toRow)];
    const floor = section.heightAt(toRow);
    const corners = [
      [along - halfWidth, front],
      [along - halfWidth, back],
      [along + halfWidth, back],
      [along + halfWidth, front],
    ];
    for (let i = 0; i < 3; i++) {
      for (const lift of [0.35, 0.7, 1.05]) {
        bar(rail(corners[i], floor + lift), rail(corners[i + 1], floor + lift), 0.06);
      }
    }
    for (const corner of corners) {
      bar(rail(corner, floor - 1.3), rail(corner, floor + 1.05), 0.08);
    }
  }
}

/** Slim mast with a tall frame of floodlights turned towards the pitch. */
function addMast(kit, x, z) {
  const height = 37;
  const mast = new THREE.CylinderGeometry(0.4, 0.75, height, 14).translate(0, height / 2, 0);
  const color = new THREE.MeshStandardMaterial({ color: COLOR.mast, roughness: 0.6 });
  kit.addSurface(mast, color).position.set(x, 0, z);
  const distance = Math.hypot(x, z);
  const [sideX, sideZ] = [-z / distance, x / distance];
  const at = (shift, y) => [x + sideX * shift, y, z + sideZ * shift];
  for (const shift of [-2.1, 0, 2.1]) {
    kit.steel.add(at(shift, height - 7.5), at(shift, height + 0.6), 0.14, 0.14, COLOR.mast);
  }
  for (let row = 0; row < 5; row++) {
    const y = height - 7 + row * 1.75;
    kit.steel.add(at(-2.4, y - 0.5), at(2.4, y - 0.5), 0.18, 0.18, COLOR.mast);
    for (const shift of [-1.7, 0, 1.7]) kit.addLamp(at(shift, y));
  }
}

/** Small white control room between the Foucauld and Quimper stands. */
function addCornerCabin(kit) {
  const { materials } = kit;
  addBox(kit, materials.wall, [6.4, 5, 5.2], [-62.5, 2.5, 41]);
  addBox(kit, materials.cladding, [7.2, 3, 6], [-62.5, 6.5, 41]);
  addBox(kit, materials.darkGlass, [7.3, 1.2, 5], [-62.5, 6.9, 41]);
  addBox(kit, materials.darkGlass, [6.2, 1.2, 6.1], [-62.5, 6.9, 41]);
}

/** The two apartment blocks that stand right next to the stadium. */
function addNeighbours(kit) {
  const { materials } = kit;
  const walls = new TexturedMesh();
  const tower = { from: [40, -106], to: [67, -89], height: 45 };
  const longBlock = { from: [103, 8], to: [115, 74], height: 15 };
  for (const { from, to, height } of [tower, longBlock]) {
    const corners = [from, [to[0], from[1]], to, [from[0], to[1]]];
    corners.forEach(([x, z], index) => {
      const [nextX, nextZ] = corners[(index + 1) % 4];
      const windows = Math.round(Math.hypot(nextX - x, nextZ - z) / 5);
      const storeys = height / 3.75;
      walls.quad(
        [x, 0, z],
        [nextX, 0, nextZ],
        [nextX, height, nextZ],
        [x, height, z],
        [0, 0],
        [windows, 0],
        [windows, storeys],
        [0, storeys],
      );
    });
  }
  kit.addSurface(walls.toGeometry(), materials.plainFacade);
  addBox(kit, materials.blackRoof, [27.6, 0.8, 17.6], [53.5, 45.2, -97.5]);
  addBox(kit, materials.cladding, [7, 3.4, 6], [54, 47.2, -98]);

  const slate = materials.roofTile.clone();
  slate.color.set(0x75869c);
  const { from, to, height } = longBlock;
  const ridge = (from[0] + to[0]) / 2;
  for (const x of [from[0] - 0.5, to[0] + 0.5]) {
    addGrid(kit, slate, (u, v) => [mix(x, ridge, v), height + v * 4, mix(from[1], to[1], u)]);
  }
}
