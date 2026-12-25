import * as THREE from 'three';
import { evenPositions, sweepAlongCurve } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { standOutline } from '../../roofs/stand-outline.js';

/*
 * From an aerial picture and a view of the inside: a roof like a saddle, high above the long sides
 * and low in the corners, hung with fans of cables from twelve leaning masts. Four masts of each
 * long side stand on round towers wrapped in ramps.
 */

/** Height of the roof around the stadium: East, corner, South, corner… */
const HEIGHTS = [42, 40, 44, 40, 42, 33, 30, 33];
/** The outer edge follows the last rows, this far behind them, and never comes closer. */
const EDGE_GAP = 5.4;
const MIN_EDGE = 43;
const INNER_EDGE = 3;
/** Width of the clear strip above the first rows. */
const CLEAR_STRIP = 11;
/** The roof falls slightly towards its outer edge. */
const FALL = 1.6;

const RIB_COUNT = 76;
const COLOR = {
  steel: 0x34373b,
  rib: 0xe3e5e6,
  mast: 0x8b9096,
  cable: 0x5a5f66,
  frame: 0xc4c7ca,
};

/** Masts: position around the stadium, base (on a ramp tower or on the ground), cables. */
const RAMP_MASTS = [0.04, 0.34, 0.66, 0.96, 4.04, 4.34, 4.66, 4.96];
const GROUND_MASTS = [2.22, 2.78, 6.22, 6.78];
const MAST_TOP = 64;
const TOWER = { radius: 9.4, levels: 5, storey: 3.3 };

/** Value of the list at a position of the curve, without any break. */
function heightAt(t) {
  const position = (((t - 0.5) % 8) + 8) % 8;
  const index = Math.floor(position);
  const share = (1 - Math.cos((position - index) * Math.PI)) / 2;
  return mix(HEIGHTS[index], HEIGHTS[(index + 1) % 8], share);
}

/** Shape of the roof. `share` goes from its inner edge (0) to the outer one (1). */
function createShape(stadium) {
  const { curve, positions, backOffset, count } = standOutline(stadium, { smoothing: 8 });
  const measureOffset = 20;
  const perimeter = curve.perimeter(measureOffset);
  const edges = positions.map((_, i) => Math.max(MIN_EDGE, backOffset[i] + EDGE_GAP));
  const edgeAt = (t) => {
    const position = (curve.arcLength(t, measureOffset) / perimeter) * count;
    const index = Math.floor(position);
    return mix(edges[index % count], edges[(index + 1) % count], position - index);
  };
  return {
    edgeAt,
    heightAt: (t, share) => heightAt(t) - share * FALL,
    offsetAt: (t, share) => mix(INNER_EDGE, edgeAt(t), share),
    clearShare: (t) => CLEAR_STRIP / (edgeAt(t) - INNER_EDGE),
  };
}

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const shape = createShape(bowl.stadium);
  kit.shape = shape;
  const at = (t, share, lift = 0) =>
    kit.at(t, shape.offsetAt(t, share), shape.heightAt(t, share) + lift);
  addSheets(kit);
  addRibs(kit, at);
  addCatwalk(kit, at);
  addFacade(kit);
  addLounges(kit);
  for (const t of RAMP_MASTS) addTower(kit, t);
  for (const t of RAMP_MASTS) addMast(kit, at, t, 21);
  for (const t of GROUND_MASTS) addMast(kit, at, t, 3);
  kit.finish({ lampWidth: 1.3 });
}

function addSheets(kit) {
  const { curve, materials, shape } = kit;
  const positions = evenPositions(curve, 26, 300);
  const strip = (from, to, lift) => (t) =>
    [from(t), to(t)].map((share) => [shape.offsetAt(t, share), shape.heightAt(t, share) + lift]);
  const [start, end] = [() => 0, () => 1];
  const add = (profile, material, options) =>
    kit.addSurface(sweepAlongCurve(curve, positions, profile), material, options);
  add(strip(start, shape.clearShare, 0.3), materials.tintedSheets, { castShadow: false });
  add(strip(shape.clearShare, end, 0.6), materials.ribbedRoof);
  add(strip(shape.clearShare, end, 0), materials.soffit, { castShadow: false });
  // Thick edges, inside and outside.
  const edge = (share, low, high) => (t) =>
    [low, high].map((lift) => [shape.offsetAt(t, share), shape.heightAt(t, share) + lift]);
  add(edge(0, -0.5, 0.5), materials.greyDeck);
  add(edge(1, -0.9, 0.7), materials.ribbedRoof);
}

/** Pale ribs on the roof, and dark rafters below. */
function addRibs({ curve, steel, shape }, at) {
  for (const t of evenPositions(curve, 26, RIB_COUNT)) {
    const middle = shape.clearShare(t);
    steel.add(at(t, 0, 0.6), at(t, 1, 0.95), 0.32, 0.4, COLOR.rib);
    steel.add(at(t, 0, -0.2), at(t, middle, -0.5), 0.3, 0.7, COLOR.steel);
    steel.add(at(t, middle, -0.6), at(t, 0.97, -0.6), 0.45, 1.3, COLOR.steel);
  }
}

/** Ring girder above the clear strip, and the catwalk of the floodlights under it. */
function addCatwalk(kit, at) {
  const { curve, steel, shape } = kit;
  const count = 120;
  const positions = evenPositions(curve, 14, count);
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % count];
    const [here, there] = [shape.clearShare(t), shape.clearShare(next)];
    steel.add(at(t, here, 1.6), at(next, there, 1.6), 0.4, 0.4, COLOR.frame);
    steel.add(at(t, here, 0.6), at(next, there, 1.6), 0.16, 0.16, COLOR.frame);
    steel.add(at(t, here, 0.6), at(t, here, 1.6), 0.16, 0.16, COLOR.frame);

    const walk = 0.5;
    const [a, b] = [here * walk, there * walk];
    for (const drop of [-2.2, -3.6]) {
      steel.add(at(t, a, drop), at(next, b, drop), 0.22, 0.22, COLOR.steel);
    }
    const [from, to] = index % 2 ? [-2.2, -3.6] : [-3.6, -2.2];
    steel.add(at(t, a, from), at(next, b, to), 0.12, 0.12, COLOR.steel);
    if (index % 4 === 0) steel.add(at(t, a, 0), at(t, a, -3.6), 0.16, 0.16, COLOR.steel);
    for (const share of [0, 0.5]) {
      const [p, q] = [at(t, a, -3.9), at(next, b, -3.9)];
      kit.addLamp(p.map((value, axis) => mix(value, q[axis], share)));
    }
  });
}

/** From the ground up: concrete, glass, grey cladding, and louvres under the roof. */
function addFacade(kit) {
  const { curve, materials, steel, shape } = kit;
  const positions = evenPositions(curve, 44, 280);
  const topAt = (t) => shape.heightAt(t, 1) - 0.6;
  const wallAt = (t) => shape.edgeAt(t) - 2.4;
  const band = (low, high, out) => (t) => [
    [wallAt(t) + out, low(t)],
    [wallAt(t) + out, high(t)],
  ];
  const level = (height) => () => height;
  const louvre = (t) => mix(17, topAt(t), 0.45);
  const add = (profile, material) =>
    kit.addSurface(sweepAlongCurve(curve, positions, profile), material);
  add(band(level(0), level(5), 0), materials.rampConcrete);
  add(band(level(5), level(10), -0.3), materials.darkGlass);
  add(band(level(5), topAt, -0.8), materials.darkWall);
  add(band(level(10), louvre, 0), materials.greyCladding);
  add(band(louvre, topAt, -0.2), materials.darkGlass);
  const posts = evenPositions(curve, 44, 96);
  posts.forEach((t, index) => {
    const next = posts[(index + 1) % posts.length];
    const point = (position, height, out = 0.1) => kit.at(position, wallAt(position) + out, height);
    steel.add(point(t, 5), point(t, topAt(t)), 0.3, 0.4, COLOR.frame);
    for (const height of [10, 12.4, 14.8]) {
      steel.add(point(t, height), point(next, height), 0.12, 0.1, COLOR.mast);
    }
    steel.add(point(t, louvre(t)), point(next, louvre(next)), 0.4, 0.4, COLOR.frame);
  });
}

/** Glass of the boxes, behind their two rows. */
function addLounges(kit) {
  const positions = evenPositions(kit.curve, 38.8, 260);
  const glass = [
    [38.8, 20],
    [38.8, 23.4],
  ];
  const geometry = sweepAlongCurve(kit.curve, positions, () => glass);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 80);
  kit.addSurface(geometry, kit.materials.boxes, { castShadow: false });
  const ceiling = [
    [35.4, 23.6],
    [41.4, 23.6],
  ];
  kit.addSweep(positions, ceiling, kit.materials.soffit, { castShadow: false });
}

/** Foot of a mast, and the direction in which it leans: away from the pitch. */
function footOf({ curve, shape }, t) {
  const [x, z, normalX, normalZ] = curve.pointAt(t, shape.edgeAt(t) + TOWER.radius + 0.6);
  return { x, z, normalX, normalZ };
}

/** Round tower: a drum of ramps with sky blue bands, and a concrete core. */
function addTower(kit, t) {
  const { materials } = kit;
  const { x, z } = footOf(kit, t);
  const addDrum = (radius, low, high, material, topRadius = radius) => {
    const drum = new THREE.CylinderGeometry(topRadius, radius, high - low, 40);
    kit.addSurface(drum, material).position.set(x, (low + high) / 2, z);
  };
  const { radius, levels, storey } = TOWER;
  addDrum(radius - 1.2, 0, levels * storey, materials.darkWall);
  for (let level = 0; level < levels; level++) {
    const floor = level * storey + 1.2;
    addDrum(radius, floor, floor + 0.5, materials.rampConcrete);
    addDrum(radius + 0.05, floor + 0.5, floor + 1.5, materials.skyPaint);
  }
  addDrum(radius, levels * storey, levels * storey + 0.7, materials.rampConcrete);
  addDrum(4.2, levels * storey, 19.4, materials.concreteShell);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const from = [x + Math.cos(angle) * 4, 19.4, z + Math.sin(angle) * 4];
    kit.steel.add(from, [x, 24, z], 0.2, 0.2, COLOR.mast);
  }
}

/** Leaning mast, its fan of cables to the ring girder, and two stays to the ground. */
function addMast(kit, at, t, footHeight) {
  const { steel, curve, materials, shape } = kit;
  const { x, z, normalX, normalZ } = footOf(kit, t);
  const lean = 13;
  const foot = new THREE.Vector3(x, footHeight, z);
  const top = new THREE.Vector3(x + normalX * lean, MAST_TOP, z + normalZ * lean);
  const middle = foot.clone().lerp(top, 0.5);
  // Cigar shape: two cones that meet in the middle.
  for (const [from, to, radii] of [
    [foot, middle, [0.65, 0.38]],
    [middle, top, [0.33, 0.65]],
  ]) {
    const [upper, lower] = radii;
    const direction = to.clone().sub(from);
    const cone = new THREE.CylinderGeometry(upper, lower, direction.length(), 12);
    const mesh = kit.addSurface(cone, materials.steel);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  }
  if (footHeight < 10) {
    const plinth = new THREE.CylinderGeometry(1.4, 3.6, footHeight, 20);
    kit.addSurface(plinth, materials.concreteShell).position.set(x, footHeight / 2, z);
  }

  const head = top.toArray();
  const reach = 26;
  const centre = curve.arcLength(t, 14);
  for (const shift of [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]) {
    const end = curve.fromArcLength(centre + shift * reach, 14);
    steel.add(head, at(end, shape.clearShare(end), 1.6), 0.13, 0.13, COLOR.cable);
  }
  for (const side of [-1, 1]) {
    const [out, across] = [21, side * 9];
    const anchor = [x + normalX * out - normalZ * across, 0, z + normalZ * out + normalX * across];
    steel.add(head, anchor, 0.18, 0.18, COLOR.cable);
  }
}
