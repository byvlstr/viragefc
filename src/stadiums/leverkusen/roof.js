import * as THREE from 'three';
import { offsetAtRadius } from '../../bowl/deck-alignment.js';
import { evenPositions, sweepAlongCurve, TexturedMesh } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside: a round roof of clear sheets, 217 m wide, held
 * by a ring of triangles on slanted white columns; red stairs and walkways below, and a curved
 * hotel behind the Süd stand. The roof is drawn around the centre spot, in metres and angles.
 */
const TAU = Math.PI * 2;
const RADIUS = 104;
const RING_RADIUS = 108.5;
/** Rounded opening above the pitch, and the round cable ring in its middle. */
const OPENING = { halfLength: 51, halfWidth: 35, exponent: 3.2 };
const CABLE_RING = { radius: 29, height: 35.5 };
/** Height of the roof at its edge and at the opening. */
const EDGE_HEIGHT = 26;
const OPENING_HEIGHT = 33.5;
const RING_TOP = 37;

const WALKWAY_WIDTH = 3.6;

const TRUSS_COUNT = 36;
const COLUMN_COUNT = 16;
/** The hotel follows the ring, from the Ouest corner to the middle of the Süd side. */
const HOTEL = { from: Math.PI - 0.32, to: Math.PI + 0.78, inner: 101, outer: 115, height: 21 };

const COLOR = {
  ring: 0xf0f2f3,
  truss: 0xd3d7da,
  thin: 0xb7bdc2,
  dark: 0x33363a,
  red: 0xc4141c,
  parapet: 0xeef0f1,
};

const polar = (angle, radius, height) => [
  Math.cos(angle) * radius,
  height,
  Math.sin(angle) * radius,
];

function openingRadius(angle) {
  const { halfLength, halfWidth, exponent } = OPENING;
  const x = Math.abs(Math.cos(angle)) / halfLength;
  const z = Math.abs(Math.sin(angle)) / halfWidth;
  return (x ** exponent + z ** exponent) ** (-1 / exponent);
}

/** Point of the roof: `share` goes from the opening (0) to the edge (1). */
function roofPoint(angle, share, drop = 0) {
  const inner = openingRadius(angle);
  const height = OPENING_HEIGHT + (EDGE_HEIGHT - OPENING_HEIGHT) * share ** 1.35;
  return polar(angle, inner + (RADIUS - inner) * share, height - drop);
}

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addSheets(kit);
  addTrusses(kit);
  addCableRing(kit);
  addOuterRing(kit);
  addWalkways(kit);
  addLounges(kit);
  addHotel(kit);
  kit.finish({ lampWidth: 1.3 });
}

function addSheets(kit) {
  const { materials, steel } = kit;
  kit.addGrid(materials.clearSheets, (u, v) => roofPoint(u * TAU, v), {
    columns: 181,
    rows: 9,
    castShadow: false,
    receiveShadow: false,
  });
  // Frame of the sheets: thin radial bars, then rings.
  const bars = TRUSS_COUNT * 2;
  for (let i = 0; i < bars; i++) {
    const angle = (i / bars) * TAU;
    for (let k = 0; k < 6; k++) {
      steel.add(roofPoint(angle, k / 6), roofPoint(angle, (k + 1) / 6), 0.14, 0.2, COLOR.thin);
    }
    const next = ((i + 1) / bars) * TAU;
    for (let k = 1; k < 10; k++) {
      steel.add(roofPoint(angle, k / 10), roofPoint(next, k / 10), 0.1, 0.16, COLOR.thin);
    }
    steel.add(roofPoint(angle, 0), roofPoint(next, 0), 0.5, 0.6, COLOR.dark);
    steel.add(roofPoint(angle, 1), roofPoint(next, 1), 0.4, 0.5, COLOR.ring);
  }
}

/** Lattice trusses under the sheets, joined by three rings; the darkest one carries the lights. */
function addTrusses(kit) {
  const { steel } = kit;
  const parts = 8;
  const depth = (share) => 0.6 + Math.sin(Math.min(1, share * 1.1) * Math.PI) * 2.2;
  for (let i = 0; i < TRUSS_COUNT; i++) {
    const angle = (i / TRUSS_COUNT) * TAU;
    const next = ((i + 1) / TRUSS_COUNT) * TAU;
    const low = (share) => roofPoint(angle, share, depth(share));
    for (let k = 0; k < parts; k++) {
      const [from, to] = [k / parts, (k + 1) / parts];
      steel.add(low(from), low(to), 0.24, 0.24, COLOR.truss);
      steel.add(
        k % 2 ? roofPoint(angle, from) : low(from),
        k % 2 ? low(to) : roofPoint(angle, to),
        0.12,
        0.12,
        COLOR.truss,
      );
    }
    for (const [share, color] of [
      [0.25, COLOR.dark],
      [0.5, COLOR.truss],
      [0.75, COLOR.truss],
    ]) {
      const drop = depth(share);
      const steps = 2;
      for (let k = 0; k < steps; k++) {
        const at = (shift, lift) =>
          roofPoint(angle + ((next - angle) * shift) / steps, share, drop - lift);
        steel.add(at(k, 0), at(k + 1, 0), 0.3, 0.3, color);
        steel.add(at(k, 0), at(k + 0.5, 1.6), 0.12, 0.12, color);
        steel.add(at(k + 0.5, 1.6), at(k + 1, 0), 0.12, 0.12, color);
      }
    }
    for (const shift of [0.15, 0.38, 0.62, 0.85]) {
      kit.addLamp(roofPoint(angle + (next - angle) * shift, 0.25, depth(0.25) + 0.5));
    }
  }
}

/** Round ring above the centre circle, held by cables. */
function addCableRing(kit) {
  const { steel } = kit;
  const { radius, height } = CABLE_RING;
  const count = TRUSS_COUNT * 2;
  for (let i = 0; i < count; i++) {
    const [angle, next] = [(i / count) * TAU, ((i + 1) / count) * TAU];
    for (const lift of [0, 1.1]) {
      steel.add(polar(angle, radius, height + lift), polar(next, radius, height + lift), 0.3);
    }
    if (i % 2) continue;
    steel.add(polar(angle, radius, height), polar(angle, radius, height + 1.1), 0.2);
    steel.add(polar(angle, radius, height), roofPoint(angle, 0), 0.09, 0.09, COLOR.dark);
  }
}

/** Ring of triangles around the roof, on pairs of slanted columns. */
function addOuterRing(kit) {
  const { steel, concrete } = kit;
  const count = COLUMN_COUNT * 3;
  const low = (i) => polar((i / count) * TAU, RADIUS + 1, EDGE_HEIGHT - 0.6);
  const high = (i) => polar(((i + 0.5) / count) * TAU, RING_RADIUS, RING_TOP);
  for (let i = 0; i < count; i++) {
    steel.add(low(i), low(i + 1), 0.9, 0.9, COLOR.ring);
    steel.add(high(i), high(i + 1), 1, 1, COLOR.ring);
    steel.add(low(i), high(i), 0.55, 0.55, COLOR.ring);
    steel.add(high(i), low(i + 1), 0.55, 0.55, COLOR.ring);
    // Stays from the top of the ring to the roof.
    const angle = ((i + 0.5) / count) * TAU;
    steel.add(high(i), roofPoint(angle, 0.55), 0.1, 0.1, COLOR.thin);
  }
  for (let i = 0; i < COLUMN_COUNT; i++) {
    const angle = ((i + 0.5) / COLUMN_COUNT) * TAU;
    if (angle > HOTEL.from - 0.1 && angle < HOTEL.to + 0.1) continue;
    const foot = polar(angle, 101.5, 0);
    for (const shift of [-1.5, 1.5]) {
      const top = polar(angle + (shift / count) * TAU, RADIUS + 1, EDGE_HEIGHT - 1);
      steel.add(foot, top, 0.95, 0.95, COLOR.ring);
    }
    concrete.add([foot[0], 0, foot[2]], [foot[0], 1.4, foot[2]], 2.2, 2.2, COLOR.parapet);
  }
}

/** Positions of the ring outside the Süd side, clockwise from the Süd-Ouest corner. */
function openRing(curve, offset) {
  return evenPositions(curve, offset, 240).filter((t) => t < 5.7 || t > 7.3);
}

/** Red walkways with white parapets, stairs, and a dark ground floor. */
function addWalkways(kit) {
  const { curve, materials, steel } = kit;
  const backAt = (t) => Math.min(40.8, offsetAtRadius(curve, t, 100.4));
  const addBand = (points, material) => {
    const profile = (t) => points.map(([offset, y]) => [backAt(t) + offset, y]);
    kit.addSurface(sweepAlongCurve(curve, around, profile, { closed: false }), material);
  };
  // The list starts in the middle of a gap once it is turned round to begin after the Süd side.
  const ring = openRing(curve, 40);
  const start = ring.findIndex((t) => t > 7.3);
  const around = start > 0 ? [...ring.slice(start), ...ring.slice(0, start)] : ring;
  for (const height of [8.6, 14.6]) {
    const deck = [
      [-0.6, height],
      [WALKWAY_WIDTH, height],
    ];
    const parapet = [
      [WALKWAY_WIDTH, height - 0.7],
      [WALKWAY_WIDTH + 0.1, height + 1.2],
      [WALKWAY_WIDTH - 0.2, height + 1.2],
      [WALKWAY_WIDTH - 0.2, height],
    ];
    addBand(deck, materials.redPanel);
    const underside = deck.map(([offset, y]) => [offset, y - 0.5]);
    addBand(underside, materials.greyDeck);
    addBand(parapet, materials.roofEdge);
  }
  const ground = [
    [0.4, 0],
    [0.4, 8],
  ];
  addBand(ground, materials.darkWall);

  // Stair towers: flights that turn back on themselves.
  for (const t of [0.12, 0.9, 1.5, 2.2, 2.8, 3.5, 4.1, 4.9]) {
    const [x, z, normalX, normalZ] = curve.pointAt(t, backAt(t) + WALKWAY_WIDTH + 1.8);
    const at = (side, out, y) => [
      x - normalZ * side + normalX * out,
      y,
      z + normalX * side + normalZ * out,
    ];
    for (let flight = 0; flight < 5; flight++) {
      const [low, high] = [flight * 2.92, (flight + 1) * 2.92];
      const direction = flight % 2 ? 1 : -1;
      const out = flight % 2 ? 1.3 : -1.3;
      steel.add(
        at(-3.4 * direction, out, low),
        at(3.4 * direction, out, high),
        2.4,
        0.3,
        COLOR.red,
      );
      steel.add(
        at(-3.4 * direction, out + 1.3 * Math.sign(out), low + 0.7),
        at(3.4 * direction, out + 1.3 * Math.sign(out), high + 0.7),
        0.15,
        1.3,
        COLOR.parapet,
      );
      steel.add(
        at(3.4 * direction, -2.6, high),
        at(3.4 * direction, 2.6, high),
        1.8,
        0.3,
        COLOR.red,
      );
    }
    for (const side of [-4.4, 4.4])
      steel.add(at(side, 0, 0), at(side, 0, 15.6), 0.4, 3, COLOR.parapet);
  }
}

/**
 * Building of the Süd side, from a picture: a glazed storey above the lower tier, the balcony,
 * two more glazed storeys split by a red band, a grey wall and a white box on the roof.
 */
function addLounges(kit) {
  const { materials, steel } = kit;
  const [start, end] = [-34, 35.5];
  const middle = (start + end) / 2;
  const width = end - start;
  const back = -89;
  const [lowerFront, upperFront] = [-71.6, -75.6];
  /** Part of the building between two heights, from its front to the back wall. */
  const addStorey = (material, front, low, high) =>
    kit.addBox(
      material,
      [front - back, high - low, width],
      [(front + back) / 2, (low + high) / 2, middle],
    );
  addStorey(materials.wall, lowerFront, 0, 5.3);
  addStorey(materials.redPanel, lowerFront + 0.3, 5.3, 6.6);
  addStorey(materials.wall, lowerFront - 0.5, 6.6, 8.9);
  addStorey(materials.wall, upperFront - 0.5, 8.9, 13.2);
  addStorey(materials.redPanel, upperFront + 0.5, 13.2, 14.3);
  addStorey(materials.wall, upperFront - 0.5, 14.3, 16.6);
  addStorey(materials.greyDeck, upperFront + 0.2, 16.6, 19.2);
  addStorey(materials.roofEdge, upperFront + 0.4, 19.2, 19.5);
  kit.addBox(materials.roofEdge, [7, 4, 24], [upperFront - 4.5, 21.5, middle - 4]);

  const glazing = materials.boxes.clone();
  glazing.color.set(0x7d8790);
  glazing.emissiveIntensity = 0.16;
  const glass = new TexturedMesh();
  const bays = 8;
  for (const [front, low, high] of [
    [lowerFront, 6.6, 8.6],
    [upperFront, 10.2, 13.2],
    [upperFront, 14.3, 16.6],
  ]) {
    const x = front - 0.4;
    glass.quad(
      [x, low, end],
      [x, low, start],
      [x, high, start],
      [x, high, end],
      [0, 0],
      [bays, 0],
      [bays, 1],
      [0, 1],
    );
    // Window frames, with a pillar at the end of each bay.
    for (let i = 0; i <= bays * 5; i++) {
      const z = start + (width * i) / (bays * 5);
      const size = i % 5 ? 0.14 : 0.7;
      steel.add([x + 0.1, low, z], [x + 0.1, high, z], size, 0.3, COLOR.truss);
    }
  }
  kit.addSurface(glass.toGeometry(), glazing, { castShadow: false });
}

/** White curved hotel with rows of tall windows. */
function addHotel(kit) {
  const { materials } = kit;
  const { from, to, inner, outer, height } = HOTEL;
  const steps = 26;
  const rows = 6;
  const angleAt = (i) => from + ((to - from) * i) / steps;
  const wall = (radius) => (u, v) => polar(from + (to - from) * u, radius, v * height);
  const curved = { columns: steps + 1 };
  kit.addGrid(materials.roofEdge, wall(outer), curved);
  kit.addGrid(materials.roofEdge, wall(inner), curved);
  const roof = (u, v) => polar(from + (to - from) * u, inner + (outer - inner) * v, height - 0.6);
  kit.addGrid(materials.greyDeck, roof, curved);
  for (const angle of [from, to]) {
    kit.addGrid(materials.roofEdge, (u, v) =>
      polar(angle, inner + (outer - inner) * u, v * height),
    );
  }

  const windows = new TexturedMesh();
  for (let i = 0; i < steps; i++) {
    for (let row = 0; row < rows; row++) {
      const low = 2.2 + row * 3;
      for (const share of [0.18, 0.62]) {
        const [left, right] = [angleAt(i + share), angleAt(i + share + 0.22)];
        windows.quad(
          polar(left, outer + 0.08, low),
          polar(right, outer + 0.08, low),
          polar(right, outer + 0.08, low + 2.1),
          polar(left, outer + 0.08, low + 2.1),
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        );
      }
    }
  }
  const glazing = new THREE.MeshStandardMaterial({
    color: 0x2b3138,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  kit.addSurface(windows.toGeometry(), glazing, { castShadow: false });
}
