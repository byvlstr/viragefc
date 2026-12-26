import * as THREE from 'three';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { convexOffsets, standOutline, sweepOutline } from '../../roofs/stand-outline.js';

/*
 * From an aerial picture and two views of the inside: a ring of steel around the stadium, white
 * vaults of membrane between radial cables, then a ring of metal slats around the opening. Cables
 * go on above the pitch to a video cube that also stores the folded inner roof.
 */
const BAYS = 44;
const STEPS = 6;
const COUNT = BAYS * STEPS;
/** Offsets of the opening and of the back of the slats. */
const OPENING = 1;
const SLATS = 13;
const HEIGHT = { opening: 38.6, slats: 40.4, edge: 41.6 };
const VAULT_RISE = 2.4;
const RING_WIDTH = 7.5;
/** Tall masts on the inner edge, which hold the upper cables. */
const MAST = 9;
const CUBE = { half: 5.2, low: 25.4, high: 31.8, clothTop: 37.4, capHalf: 6.8, capHeight: 2.6 };

const COLOR = { white: 0xe6e8ea, dark: 0x3c3f43, grey: 0x8f959a, concrete: 0xb9bab6 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const outline = standOutline(bowl.stadium, { count: COUNT, smoothing: 10 });
  const convex = convexOffsets(outline);
  const edge = convex.map((_, i) => {
    let sum = 0;
    for (let k = -8; k <= 8; k++) sum += convex[(i + k + COUNT) % COUNT];
    return sum / 17 + 9;
  });
  const shape = { outline, edge };
  addSheets(kit, shape);
  addFrames(kit, shape);
  addCables(kit, shape);
  addCube(kit);
  addFacade(kit, shape);
  addTowers(kit);
  kit.finish({ lampWidth: 1 });
}

const add = (kit, { outline }, profileAt, material, options) =>
  kit.addSurface(sweepOutline(outline, profileAt), material, options);

/** Point of the membrane: `share` goes from the slats to the outer ring. */
function vaultPoint(edge, index, share, lift = 0) {
  const inBay = (index % STEPS) / STEPS;
  // Flat where the membrane meets the outer ring.
  const swell = Math.min(1, share * 4 + 0.15, (1 - share) * 5);
  const bulge = Math.sin(inBay * Math.PI) * Math.sin((swell * Math.PI) / 2);
  return [
    mix(SLATS, edge[index] - RING_WIDTH, share),
    mix(HEIGHT.slats, HEIGHT.edge, share) + bulge * VAULT_RISE + lift,
  ];
}

function addSheets(kit, shape) {
  const { materials } = kit;
  const { edge } = shape;
  const isTop = { receiveShadow: false };
  const shares = [0, 0.08, 0.2, 0.4, 0.6, 0.8, 0.9, 1];
  add(
    kit,
    shape,
    (i) => shares.map((share) => vaultPoint(edge, i, share)),
    materials.vaults,
    isTop,
  );
  add(
    kit,
    shape,
    (i) => [
      [edge[i] - RING_WIDTH - 0.4, HEIGHT.edge + 0.6],
      [edge[i], HEIGHT.edge + 0.2],
      [edge[i], HEIGHT.edge - 2.2],
      [edge[i] - RING_WIDTH, HEIGHT.edge - 1.6],
      [edge[i] - RING_WIDTH - 0.4, HEIGHT.edge + 0.6],
    ],
    materials.greyRing,
    isTop,
  );
  // Slats: narrow strips along the opening, with light between them.
  const strips = 15;
  for (let k = 0; k < strips; k++) {
    const point = (share, lift) => [
      mix(OPENING, SLATS, share),
      mix(HEIGHT.opening, HEIGHT.slats, share) + lift,
    ];
    add(
      kit,
      shape,
      () => [point(k / strips, 0), point((k + 0.62) / strips, 0.12)],
      materials.slats,
      isTop,
    );
  }
}

function addFrames(kit, { outline, edge }) {
  const { steel, curve } = kit;
  const { positions } = outline;
  const at = (i, [offset, y]) => kit.at(positions[i % COUNT], offset, y);
  const slat = (share, lift = 0) => [
    mix(OPENING, SLATS, share),
    mix(HEIGHT.opening, HEIGHT.slats, share) + lift,
  ];
  for (let i = 0; i < COUNT; i += STEPS) {
    const next = (i + STEPS) % COUNT;
    steel.add(at(i, slat(0, -0.3)), at(i, slat(1, -0.3)), 0.28, 0.6, COLOR.dark);
    // Lattice beam under the opening, with the floodlights.
    const [low, high] = [
      [OPENING + 0.8, HEIGHT.opening - 2],
      [OPENING + 0.8, HEIGHT.opening - 0.2],
    ];
    for (const point of [low, high])
      steel.add(at(i, point), at(next, point), 0.34, 0.34, COLOR.dark);
    steel.add(at(i, low), at(next, high), 0.18, 0.18, COLOR.dark);
    steel.add(at(i, low), at(i, high), 0.2, 0.2, COLOR.dark);
    steel.add(at(i, slat(1, -0.4)), at(next, slat(1, -0.4)), 0.4, 0.4, COLOR.dark);
    const along = curve.arcLength(positions[i], OPENING);
    for (const shift of [1.4, 3.6]) {
      kit.addLamp(kit.at(curve.fromArcLength(along + shift, OPENING), OPENING + 0.4, low[1] - 0.4));
    }

    // Radial cables between the vaults, light arches under them, posts above the last rows.
    const inner = vaultPoint(edge, i, 0, 0.15);
    const outer = vaultPoint(edge, i, 1, 0.15);
    steel.add(at(i, inner), at(i, outer), 0.3, 0.3, COLOR.white);
    for (const share of [0.25, 0.5, 0.75]) {
      for (let k = 0; k < STEPS; k++) {
        const [from, to] = [vaultPoint(edge, i + k, share, -0.15), i + k + 1];
        steel.add(
          at(i + k, from),
          at(to, vaultPoint(edge, to % COUNT, share, -0.15)),
          0.14,
          0.14,
          COLOR.grey,
        );
      }
    }
    steel.add(
      at(i, [edge[i] - RING_WIDTH - 1, 20]),
      at(i, [edge[i] - RING_WIDTH, HEIGHT.edge - 1.4]),
      0.5,
      0.5,
      COLOR.grey,
    );
  }
}

/** Two layers of cables from the inner ring to the cube, held up by thin masts. */
function addCables(kit, { outline }) {
  const { steel } = kit;
  const { positions } = outline;
  const cube = ([x, , z], half, y) => {
    const reach = half / Math.max(Math.abs(x), Math.abs(z));
    return [x * reach, y, z * reach];
  };
  for (let i = 0; i < COUNT; i += STEPS) {
    const t = positions[i];
    const next = positions[(i + STEPS) % COUNT];
    const foot = kit.at(t, OPENING + 1, HEIGHT.opening);
    const top = kit.at(t, OPENING + 1, HEIGHT.opening + MAST);
    steel.add(foot, top, 0.34, 0.34, COLOR.white);
    steel.add(top, kit.at(next, OPENING + 1, HEIGHT.opening + MAST), 0.1, 0.1, COLOR.grey);
    steel.add(top, kit.at(t, SLATS + 12, HEIGHT.slats + 1.2), 0.1, 0.1, COLOR.grey);
    steel.add(foot, cube(foot, CUBE.half, CUBE.clothTop - 1), 0.12, 0.12, COLOR.grey);
    steel.add(top, cube(top, CUBE.half, CUBE.clothTop + 0.6), 0.1, 0.1, COLOR.grey);
  }
}

/** Cube above the centre spot: four screens, the cloth, and a white cap. */
function addCube(kit) {
  const { materials } = kit;
  const { half, low, high, clothTop, capHalf, capHeight } = CUBE;
  kit.addBox(materials.blackPanel, [half * 2, high - low, half * 2], [0, (low + high) / 2, 0]);
  const waist = half * 0.76;
  for (let side = 0; side < 4; side++) {
    const angle = (side * Math.PI) / 2;
    const turn = (x, y, z) => [
      x * Math.cos(angle) + z * Math.sin(angle),
      y,
      z * Math.cos(angle) - x * Math.sin(angle),
    ];
    const screen = new THREE.PlaneGeometry(half * 2 - 0.5, high - low - 0.6);
    const mesh = kit.addSurface(screen, materials.screen, { castShadow: false });
    mesh.position.set(...turn(0, (low + high) / 2, half + 0.06));
    mesh.rotation.y = angle;
    kit.addGrid(materials.brownCloth, (u, v) => {
      const reach = mix(waist, half * 0.95, v);
      return turn(mix(-reach, reach, u), mix(high, clothTop, v), reach);
    });
    kit.addGrid(materials.roofEdge, (u, v) => {
      const reach = mix(capHalf, 0.3, v);
      return turn(mix(-reach, reach, u), clothTop + 0.6 + v * capHeight, reach);
    });
    kit.addGrid(materials.roofEdge, (u, v) =>
      turn(mix(-capHalf, capHalf, u), clothTop + v * 0.6, capHalf),
    );
  }
}

/** Concrete pillars around the stands, with panels of pale bars between them. */
function addFacade(kit, { outline, edge }) {
  const { materials, concrete, steel } = kit;
  const { positions } = outline;
  const wall = (i) => edge[i % COUNT] - 7;
  const isUnder = { castShadow: false };
  const shape = { outline };
  add(
    kit,
    shape,
    (i) => [
      [wall(i) - 1.6, 0],
      [wall(i) - 1.2, 21],
    ],
    materials.darkWall,
    isUnder,
  );
  add(
    kit,
    shape,
    (i) => [
      [wall(i) - 1.2, 21],
      [wall(i) + 1.6, 21.4],
      [wall(i) + 1.6, 23],
    ],
    materials.concreteShell,
  );
  const at = (i, out, y) => kit.at(positions[i % COUNT], wall(i) + out, y);
  for (let i = 0; i < COUNT; i += STEPS) {
    concrete.add(at(i, 1.4, 0), at(i, 1.4, 22), 1.1, 1.5, COLOR.concrete);
    concrete.add(at(i, 1.4, 22), at(i, 6, HEIGHT.edge - 2), 0.8, 1, COLOR.concrete);
    for (let k = 1; k < STEPS * 2; k++) {
      const [index, half] = [i + Math.floor(k / 2), k % 2];
      const place = (y) => {
        const [from, to] = [at(index, 0.4, y), at(index + 1, 0.4, y)];
        return half ? from.map((value, axis) => (value + to[axis]) / 2) : from;
      };
      steel.add(place(5), place(17.6), 0.34, 0.2, COLOR.white);
    }
    for (const y of [5, 11.2, 17.6]) {
      for (let k = 0; k < STEPS; k += 2) {
        steel.add(at(i + k, 0.4, y), at(i + k + 2, 0.4, y), 0.24, 0.3, COLOR.white);
      }
    }
  }
}

/** Two slender towers in front of the main stand. */
function addTowers(kit) {
  const { concrete } = kit;
  for (const side of [-1, 1]) {
    const [x, z] = [side * 104, -118];
    kit.addBox(kit.materials.concreteShell, [6.4, 4, 8], [x, 2, z]);
    for (const shift of [-1.6, 1.6]) {
      concrete.add([x + shift, 3, z], [x + shift, 54, z], 1.3, 4.6, COLOR.concrete);
    }
    for (let y = 8; y < 54; y += 7.6) {
      concrete.add([x - 1.6, y, z], [x + 1.6, y, z], 0.8, 3.6, COLOR.concrete);
    }
    kit.addBox(kit.materials.concreteShell, [5.2, 5, 5.4], [x, 55.4, z]);
  }
}
