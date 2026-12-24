import * as THREE from 'three';
import { evenPositions, pointAbove, sweepAlongCurve } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { standOutline, sweepOutline } from '../../roofs/stand-outline.js';

/*
 * From an aerial picture and a view of the inside: a ring of stretched canvas between radial
 * trusses, flat over the main stand, hanging from an outer truss, and four leaning floodlight
 * frames. Offsets are in metres behind the first row.
 */
const BAY_COUNT = 48;
const SAMPLES_PER_BAY = 8;
const INNER = 6;
const OUTER = 37;
const RING = 41.5;
const FACADE = 36.6;
const ROOF_HEIGHT = 21.6;
const FACADE_TOP = 19;
/** Half length of the flat roof and of the main building behind it, along the pitch. */
const FLAT_HALF_LENGTH = 34;
/** Curve position of the four floodlight frames. */
const FRAMES = [1.36, 3.62, 5.36, 7.62];

const COLOR = {
  steel: 0xe9eaec,
  truss: 0xcfd2d4,
  underside: 0xb9b6ae,
  ring: 0x8d9296,
  mast: 0xeef0f1,
  column: 0xa7a9ac,
};

const isOverMainStand = ([x, , z]) => z > 0 && Math.abs(x) < FLAT_HALF_LENGTH;

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const bays = evenPositions(bowl.curve, 24, BAY_COUNT);
  addCanvas(kit);
  addTrusses(kit, bays);
  addOuterRing(kit, bays);
  addFacade(kit);
  addRearWall(kit, bowl.stadium, bays);
  addMainBuilding(kit);
  addNorthBuilding(kit);
  addEntranceBoxes(kit, bowl.stadium.sections[0]);
  for (const t of FRAMES) addFloodlightFrame(kit, t);
  kit.finish({ lampWidth: 1.7 });
}

/** Canvas inflated between the trusses, in three folds from front to back. */
function addCanvas(kit) {
  const { curve, materials } = kit;
  const positions = evenPositions(curve, 24, BAY_COUNT * SAMPLES_PER_BAY);
  const steps = 18;
  const canvas = sweepAlongCurve(curve, positions, (t, turn, index) => {
    const isFlat = isOverMainStand(pointAbove(curve, t, 24, 0));
    const across = Math.sin(((index % SAMPLES_PER_BAY) / SAMPLES_PER_BAY) * Math.PI);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const share = i / steps;
      const fold = 0.62 + 0.38 * Math.abs(Math.sin(share * Math.PI * 3));
      const swell = isFlat ? 0.35 : 0.3 + Math.sqrt(across) * fold * 2;
      return [INNER + (OUTER - INNER) * share, ROOF_HEIGHT + swell];
    });
  });
  kit.addSurface(canvas, materials.stretchedCanvas);
  const lip = [
    [INNER, ROOF_HEIGHT - 0.5],
    [INNER - 0.35, ROOF_HEIGHT - 0.1],
    [INNER, ROOF_HEIGHT + 0.4],
  ];
  kit.addSweep(positions, lip, materials.roofEdge, { castShadow: false });
}

/** Radial trusses, deeper towards the back, standing on columns behind the last row. */
function addTrusses(kit, bays) {
  const { steel } = kit;
  const nodeCount = 8;
  bays.forEach((t, bay) => {
    const next = bays[(bay + 1) % bays.length];
    const top = (share) => kit.at(t, INNER + (OUTER - INNER) * share, ROOF_HEIGHT);
    const depth = (share) => 0.5 + share * 1.9;
    const bottom = (share) =>
      kit.at(t, INNER + (OUTER - INNER) * share, ROOF_HEIGHT - depth(share));
    for (let i = 0; i < nodeCount; i++) {
      const [from, to] = [i / nodeCount, (i + 1) / nodeCount];
      steel.add(top(from), top(to), 0.3, 0.3, COLOR.truss);
      steel.add(bottom(from), bottom(to), 0.28, 0.28, COLOR.underside);
      steel.add(i % 2 ? top(from) : bottom(from), i % 2 ? bottom(to) : top(to), 0.13, 0.13);
    }
    for (const offset of [INNER, 16, 26, OUTER]) {
      const height = ROOF_HEIGHT - 0.15;
      steel.add(kit.at(t, offset, height), kit.at(next, offset, height), 0.2, 0.26, COLOR.truss);
    }
    steel.add(kit.at(t, 33.6, 12), kit.at(t, 33.6, ROOF_HEIGHT - 2), 0.45, 0.45, COLOR.column);
    kit.addLamp(kit.at(t, INNER + 1.5, ROOF_HEIGHT - 1.1));

    // Small masts and stays above the canvas.
    const peak = kit.at(t, OUTER - 1, ROOF_HEIGHT + 3.4);
    steel.add(kit.at(t, OUTER - 1, ROOF_HEIGHT), peak, 0.16, 0.16, COLOR.mast);
    steel.add(peak, kit.at(t, RING, ROOF_HEIGHT), 0.12, 0.12, COLOR.mast);
    steel.add(peak, kit.at(t, 21, ROOF_HEIGHT + 0.5), 0.07, 0.07, COLOR.mast);
  });
}

/** Flat truss around the canvas, held by slim masts down to the ground. */
function addOuterRing(kit, bays) {
  const { steel } = kit;
  const point = (t, offset, drop = 0) => kit.at(t, offset, ROOF_HEIGHT - drop);
  bays.forEach((t, bay) => {
    if (isOverMainStand(point(t, OUTER))) return;
    const next = bays[(bay + 1) % bays.length];
    const middle = (t + (((next - t + 12) % 8) - 4) / 2 + 8) % 8;
    for (const [from, to] of [
      [t, middle],
      [middle, next],
    ]) {
      steel.add(point(from, RING), point(to, RING), 0.42, 0.42, COLOR.ring);
      steel.add(point(from, OUTER + 0.6), point(to, OUTER + 0.6), 0.3, 0.3, COLOR.ring);
      steel.add(point(from, 39.2, 0.2), point(to, 39.2, 0.2), 1.1, 0.12, COLOR.ring);
      steel.add(point(from, OUTER), point(to, RING), 0.16, 0.16, COLOR.steel);
      steel.add(point(from, OUTER), point(from, RING), 0.2, 0.2, COLOR.steel);
    }
    const foot = kit.at(t, RING + 1.6, 0);
    steel.add(foot, point(t, RING), 0.38, 0.38, COLOR.mast);
    steel.add([foot[0], 0, foot[2]], [foot[0], 0.5, foot[2]], 1.4, 1.4, COLOR.mast);
  });
}

/** Tall smooth white wall. */
function addFacade(kit) {
  const { curve, materials } = kit;
  const positions = evenPositions(curve, FACADE, 240);
  const profile = [
    [FACADE, 0.9],
    [FACADE, FACADE_TOP],
    [FACADE - 0.6, FACADE_TOP],
  ];
  kit.addSweep(positions, profile, materials.stretchedCanvas);
  const foot = [
    [FACADE - 0.4, 0],
    [FACADE - 0.4, 1],
  ];
  kit.addSweep(positions, foot, materials.darkWall);
  kit.addSweep(
    positions,
    [
      [FACADE + 0.1, FACADE_TOP - 0.1],
      [FACADE + 0.1, FACADE_TOP + 0.5],
    ],
    materials.greyDeck,
  );
}

/** Dark wall with white pillars behind the last row; the gallery above it is open. */
function addRearWall(kit, stadium, bays) {
  const { curve, materials, concrete } = kit;
  const outline = standOutline(stadium, { count: 240, smoothing: 4 });
  const top = (index) => Math.min(FACADE_TOP - 1.2, outline.topHeight[index] + 4.4);
  const wall = sweepOutline(outline, (index) => {
    const offset = outline.backOffset[index] + 1.1;
    return [
      [offset, outline.topHeight[index] - 0.6],
      [offset, top(index)],
    ];
  });
  kit.addSurface(wall, materials.darkWall);
  const ledge = sweepOutline(outline, (index) => {
    const offset = outline.backOffset[index] + 1;
    return [
      [offset, top(index) - 0.9],
      [offset - 0.35, top(index) - 0.9],
      [offset - 0.35, top(index) + 0.4],
      [offset + 0.4, top(index) + 0.4],
      [FACADE - 0.6, top(index) + 0.4],
    ];
  });
  kit.addSurface(ledge, materials.wall);
  for (let i = 0; i < bays.length; i++) {
    const index = Math.round((i * outline.count) / bays.length) % outline.count;
    const at = (height) =>
      pointAbove(curve, outline.positions[index], outline.backOffset[index] + 0.8, height);
    concrete.add(at(outline.topHeight[index] - 0.5), at(top(index)), 0.9, 0.6, 0xc9cacc);
  }
}

function addBox(kit, material, [width, height, depth], [x, y, z]) {
  const box = kit.addSurface(new THREE.BoxGeometry(width, height, depth), material);
  box.position.set(x, y, z);
}

/** Offices behind the main stand, under a flat roof that sticks out of the ring. */
function addMainBuilding(kit) {
  const { materials, steel } = kit;
  const [front, back] = [82.6, 99];
  const depth = back - front;
  const middle = (front + back) / 2;
  addBox(kit, materials.greyDeck, [80, 0.9, depth + 5], [0.9, ROOF_HEIGHT + 0.3, middle + 1]);
  addBox(kit, materials.whiteRoof, [80.4, 0.3, depth + 5.4], [0.9, ROOF_HEIGHT + 0.85, middle + 1]);
  addBox(kit, materials.darkGlass, [72, ROOF_HEIGHT - 0.4, depth], [0.9, ROOF_HEIGHT / 2, middle]);
  for (let floor = 0; floor <= 5; floor++) {
    addBox(kit, materials.greyDeck, [73, 0.5, depth + 1.4], [0.9, floor * 4.1 + 0.3, middle]);
  }
  for (let i = 0; i <= 12; i++) {
    const x = -35.1 + i * 6;
    steel.add([x, 0, back + 0.8], [x, ROOF_HEIGHT, back + 0.8], 0.4, 0.5, COLOR.column);
  }
  for (const x of [-9, 12]) {
    addBox(kit, materials.cladding, [5, 1.8, 3.4], [x, ROOF_HEIGHT + 1.9, 88]);
  }

  // Presidential boxes between the two halves of the balcony.
  const glass = new THREE.PlaneGeometry(20, 8.4);
  const { uv } = glass.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3);
  kit.addSurface(glass.rotateY(Math.PI), materials.boxes).position.set(0.3, 11.4, 66.2);
  addBox(kit, materials.wall, [20.4, 1.3, 14], [0.3, 6.6, 73]);
  addBox(kit, materials.darkWall, [20.4, 1.4, 14], [0.3, 16.3, 73]);
}

/** Low plum-coloured building along the north side. */
function addNorthBuilding(kit) {
  const { materials } = kit;
  const [x, z] = [-4, -89.5];
  addBox(kit, materials.plumCladding, [128, 8.4, 13], [x, 4.2, z]);
  addBox(kit, materials.greyDeck, [130, 0.7, 14.4], [x, 8.7, z]);
  addBox(kit, materials.cladding, [130, 1.4, 0.4], [x, 9.1, z - 7.2]);
}

/** Yellow surrounds of the entrances. */
function addEntranceBoxes(kit, section) {
  const { steel } = kit;
  for (const { along, halfWidth, fromRow, toRow } of section.cutouts) {
    const t = section.toT(along);
    const front = section.offset + fromRow * section.rowDepth;
    const back = section.offset + toRow * section.rowDepth;
    const floor = section.heightAt(fromRow);
    const top = section.heightAt(toRow) + 0.9;
    const [x, z, normalX, normalZ] = kit.curve.pointAt(t, 0);
    const at = (side, offset, height) => [
      x + normalX * offset - normalZ * side,
      height,
      z + normalZ * offset + normalX * side,
    ];
    const yellow = 0xf0cc00;
    for (const side of [-halfWidth, halfWidth]) {
      const middle = (top + floor) / 2;
      steel.add(at(side, front, middle), at(side, back, middle), 0.14, top - floor, yellow);
    }
    steel.add(at(-halfWidth, back, top - 0.4), at(halfWidth, back, top - 0.4), 0.16, 0.9, yellow);
  }
}

/** Two parallel legs leaning over the pitch, joined at the top by the lamps. */
function addFloodlightFrame(kit, t) {
  const { steel, curve } = kit;
  const [x, z, normalX, normalZ] = curve.pointAt(t, 0);
  const at = (side, offset, height) => [
    x + normalX * offset - normalZ * side,
    height,
    z + normalZ * offset + normalX * side,
  ];
  const foot = { offset: OUTER + 1, height: ROOF_HEIGHT };
  const top = { offset: 13, height: 43 };
  const along = (side, share, lift = 0) =>
    at(
      side,
      foot.offset + (top.offset - foot.offset) * share,
      foot.height + (top.height - foot.height) * share + lift,
    );
  for (const side of [-4.6, 4.6]) {
    steel.add(along(side, 0), along(side, 1), 0.55, 0.55, COLOR.mast);
    steel.add(along(side, 0, 1.6), along(side, 1, 1.6), 0.3, 0.3, COLOR.mast);
    for (let i = 0; i < 12; i++) {
      const lift = i % 2 ? 1.6 : 0;
      steel.add(along(side, i / 12, lift), along(side, (i + 1) / 12, 1.6 - lift), 0.12);
    }
    steel.add(along(side, 0.98), at(side, RING, ROOF_HEIGHT), 0.1, 0.1, COLOR.mast);
  }
  for (const share of [0.86, 0.93, 1]) {
    steel.add(along(-4.6, share), along(4.6, share), 0.3, 0.3, COLOR.mast);
    for (let i = 0; i < 5; i++) kit.addLamp(along(-3.6 + i * 1.8, share, -0.4));
  }
}
