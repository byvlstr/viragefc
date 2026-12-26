import { evenPositions, sweepAlongCurve } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside: an oval grey roof in four parts. Two wings rise
 * towards white arches above the long sides; two flat parts cover the ends, whose stands have a
 * single tier and stay open at the back. The stadium sits inside the embankment of an older one.
 * Drawn in metres from the centre spot.
 */
/** Outer edge of the roof: a squarish oval. */
const OVAL = { x: 125, z: 106, power: 2.35 };
const EDGE_HEIGHT = 38;
const ARCH = { z: 45.5, rise: 11, truss: 4.6 };
/** The flat parts start behind the goals. */
const END_FRONT = 60;

const COLOR = { white: 0xeef0f0, grey: 0xa7acaf, red: 0xb03a38, dark: 0x4a4e52 };

/** Half width of the oval on one axis, at a distance from the other one. */
const across = (own, other, distance) =>
  own * Math.max(0, 1 - (Math.abs(distance) / other) ** OVAL.power) ** (1 / OVAL.power);
const ovalZ = (x) => across(OVAL.z, OVAL.x, x);
const ovalX = (z) => across(OVAL.x, OVAL.z, z);
const ARCH_HALF = ovalX(ARCH.z);
const archHeight = (x) => EDGE_HEIGHT + ARCH.rise * (1 - (x / ARCH_HALF) ** 2);

/** Offset at which a position of the curve meets the oval, made larger by `extra` metres. */
function ovalOffset(curve, t, extra = 0) {
  let [low, high] = [0, 140];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    const [x, z] = curve.pointAt(t, middle);
    const size =
      (Math.abs(x) / (OVAL.x + extra)) ** OVAL.power +
      (Math.abs(z) / (OVAL.z + extra)) ** OVAL.power;
    if (size < 1) low = middle;
    else high = middle;
  }
  return low;
}

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  for (const side of [-1, 1]) {
    addWing(kit, side);
    addArch(kit, side);
    addEnd(kit, side);
  }
  addRing(kit);
  addLounges(kit);
  addConcourse(kit);
  addBase(kit);
  addEmbankment(kit);
  kit.finish({ lampWidth: 1.4 });
}

/** Point of a wing: `u` along the arch (-1 to 1), `v` from the arch to the outer edge. */
function wingPoint(side, u, v, lift = 0) {
  const x = u * ARCH_HALF;
  const outer = Math.max(ARCH.z, ovalZ(x));
  // Slightly domed.
  const height = mix(archHeight(x), EDGE_HEIGHT, v ** 1.25);
  return [x, height + lift, side * mix(ARCH.z, outer, v)];
}

function addWing(kit, side) {
  const { materials, steel } = kit;
  const surface = (lift) => (u, v) => wingPoint(side, u * 2 - 1, v, lift);
  kit.addGrid(materials.greyMembrane, surface(0.5), {
    columns: 61,
    rows: 13,
    receiveShadow: false,
  });
  kit.addGrid(materials.roofInside, surface(0), { columns: 61, rows: 13, castShadow: false });
  // Curved strip of metal mesh between the arch and the pitch.
  const strip = (u, v) => {
    const x = (u * 2 - 1) * (ARCH_HALF - 6);
    return [x, archHeight(x) - 0.4 - v * 2.6, side * (ARCH.z - v * 5)];
  };
  kit.addGrid(materials.metalMesh, strip, { columns: 61, castShadow: false });

  // Frames under the membrane.
  const count = 26;
  const parts = 6;
  for (let i = 1; i < count; i++) {
    const u = (i / count) * 2 - 1;
    const next = Math.min(0.999, ((i + 1) / count) * 2 - 1);
    const color = i % 4 === 0 ? COLOR.red : COLOR.grey;
    for (let k = 0; k < parts; k++) {
      const [from, to] = [k / parts, (k + 1) / parts];
      steel.add(
        wingPoint(side, u, from, -0.4),
        wingPoint(side, u, to, -0.4),
        0.26,
        0.4,
        COLOR.grey,
      );
      steel.add(wingPoint(side, u, from, -2.2), wingPoint(side, u, to, -2.2), 0.24, 0.24, color);
      const [start, end] = k % 2 ? [-0.4, -2.2] : [-2.2, -0.4];
      steel.add(
        wingPoint(side, u, from, start),
        wingPoint(side, u, to, end),
        0.14,
        0.14,
        COLOR.grey,
      );
      steel.add(
        wingPoint(side, u, from, -0.4),
        wingPoint(side, next, from, -0.4),
        0.2,
        0.2,
        COLOR.grey,
      );
    }
    // Floodlights behind the arch.
    if (Math.abs(u) > 0.62) continue;
    for (const share of [0, 0.5]) kit.addLamp(wingPoint(side, mix(u, next, share), 0.05, -2.8));
  }
}

/** White arch above the edge of a wing: a tube, and a smaller one that it carries. */
function addArch({ steel }, side) {
  const count = 34;
  const at = (i, lift, shift) => {
    const x = mix(-ARCH_HALF, ARCH_HALF, i / count);
    const share = 1 - (x / ARCH_HALF) ** 2;
    return [x, archHeight(x) + 0.8 + lift * share ** 0.7, side * (ARCH.z + shift * share)];
  };
  const [top, low] = [ARCH.truss, 0];
  for (let i = 0; i < count; i++) {
    steel.add(at(i, top, 1.4), at(i + 1, top, 1.4), 0.95, 0.95, COLOR.white);
    for (const shift of [-0.6, 3.4]) {
      steel.add(at(i, low, shift), at(i + 1, low, shift), 0.5, 0.5, COLOR.white);
      steel.add(at(i, low, shift), at(i, top, 1.4), 0.26, 0.26, COLOR.white);
      steel.add(at(i, top, 1.4), at(i + 1, low, shift), 0.2, 0.2, COLOR.white);
    }
  }
}

/** Flat roof of an end, between the two arches, with its lattices and floodlights. */
function addEnd(kit, side) {
  const { materials, steel } = kit;
  const reach = ARCH.z - 1;
  const at = (across01, v, lift) => {
    const z = mix(-reach, reach, across01);
    return [side * mix(END_FRONT, ovalX(z), v), EDGE_HEIGHT + lift, z];
  };
  kit.addGrid(materials.greyMembrane, (u, v) => at(u, v, 0.5), {
    columns: 25,
    receiveShadow: false,
  });
  kit.addGrid(materials.roofInside, (u, v) => at(u, v, 0), { columns: 25, castShadow: false });
  kit.addGrid(materials.greyMembrane, (u, v) => at(u, 0, mix(-0.6, 1, v)));
  const count = 14;
  const parts = 8;
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    for (let k = 0; k < parts; k++) {
      const [from, to] = [k / parts, (k + 1) / parts];
      steel.add(at(u, from, -0.4), at(u, to, -0.4), 0.24, 0.3, COLOR.grey);
      steel.add(at(u, from, -3), at(u, to, -3), 0.24, 0.24, i % 4 ? COLOR.grey : COLOR.red);
      const [start, end] = k % 2 ? [-0.4, -3] : [-3, -0.4];
      steel.add(at(u, from, start), at(u, to, end), 0.16, 0.16, COLOR.grey);
    }
    if (i === count) continue;
    const next = (i + 1) / count;
    for (const share of [0, 0.35, 0.7]) {
      steel.add(at(u, share, -3), at(next, share, -3), 0.2, 0.2, COLOR.grey);
    }
    for (const share of [0.2, 0.7]) kit.addLamp(at(mix(u, next, share), 0.02, -3.4));
  }
  // Bars that close the height between the flat roof and the arches.
  for (const end of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const [x, next] = [i, i + 1].map((k) => mix(END_FRONT, ARCH_HALF - 1, k / 9));
      const low = [side * x, EDGE_HEIGHT + 0.6, end * reach];
      steel.add(low, [side * x, archHeight(x) - 0.2, end * ARCH.z], 0.24, 0.24, COLOR.white);
      steel.add(low, [side * next, archHeight(next) - 0.2, end * ARCH.z], 0.18, 0.18, COLOR.white);
    }
  }
}

/** White lattice around the outer edge, and the columns that carry it. */
function addRing(kit) {
  const { curve, steel } = kit;
  const count = 112;
  const positions = evenPositions(curve, 56, count);
  const offsets = positions.map((t) => ovalOffset(curve, t));
  const at = (index, out, y) => {
    const i = index % count;
    return kit.at(positions[i], offsets[i] + out, y);
  };
  for (let i = 0; i < count; i++) {
    for (const [out, y, size] of [
      [0.4, EDGE_HEIGHT + 0.6, 0.6],
      [0.4, EDGE_HEIGHT - 3, 0.4],
    ]) {
      steel.add(at(i, out, y), at(i + 1, out, y), size, size, COLOR.white);
    }
    const [from, to] = i % 2 ? [0.6, -3] : [-3, 0.6];
    steel.add(
      at(i, 0.4, EDGE_HEIGHT + from),
      at(i + 1, 0.4, EDGE_HEIGHT + to),
      0.22,
      0.22,
      COLOR.white,
    );
    if (i % 2 === 0)
      steel.add(at(i, -3, BASE.height), at(i, -0.4, EDGE_HEIGHT - 3), 0.5, 0.5, COLOR.grey);
  }
}

/** Round building at the foot of the stands, with a terrace up to the last rows (`inner`). */
const BASE = { out: 4, height: 14.2, inner: 27.6 };

function addBase(kit) {
  const { curve, materials, steel } = kit;
  const positions = evenPositions(curve, 60, 280);
  const add = (points, material, options) => {
    const profile = (t) => {
      const edge = ovalOffset(curve, t, BASE.out);
      return points.map(([out, y]) => [out === null ? BASE.inner : edge + out, y]);
    };
    kit.addSurface(sweepAlongCurve(curve, positions, profile), material, options);
  };
  const { height } = BASE;
  const wall = (low, high) => [
    [0, low],
    [0, high],
  ];
  add(wall(0, 3), materials.darkWall);
  add(wall(3, height), materials.ribbedWall);
  add(
    [
      [0.2, height + 1],
      [0.2, height],
      [null, height],
    ],
    materials.asphalt,
  );
  for (const y of [3, 6.6, 10.4, height]) {
    const line = evenPositions(curve, 60, 120);
    line.forEach((t, index) => {
      const next = line[(index + 1) % line.length];
      const point = (position) => kit.at(position, ovalOffset(curve, position, BASE.out) + 0.1, y);
      steel.add(point(t), point(next), 0.24, 0.24, COLOR.dark);
    });
  }
}

/** Grass bank of the old stadium, crossed by narrow bridges towards the terrace. */
function addEmbankment(kit) {
  const { curve, materials, concrete } = kit;
  const positions = evenPositions(curve, 80, 220);
  const bank = [
    [11, 0],
    [19, 9],
    [26, 9],
    [48, -0.2],
  ];
  const profile = (t) => {
    const edge = ovalOffset(curve, t, BASE.out);
    return bank.map(([out, y]) => [edge + out, y]);
  };
  kit.addSurface(sweepAlongCurve(curve, positions, profile), materials.meadow, {
    castShadow: false,
  });
  for (const t of evenPositions(curve, 80, 20)) {
    const edge = ovalOffset(curve, t, BASE.out);
    concrete.add(kit.at(t, edge - 0.5, BASE.height), kit.at(t, edge + 21, 9.2), 3, 0.5, 0xb9b8b2);
    concrete.add(kit.at(t, edge + 21, 9.2), kit.at(t, edge + 47, 0.1), 3, 0.4, 0xa9a8a2);
  }
}

/** Both ends of the lounges, along the pitch. */
const LOUNGES = [-47.4, 44.2];

/**
 * Lounges of Sektor A: a glass front above the first tier, a terrace with three rows of seats on
 * top of it, and a second glass front behind them.
 */
function addLounges(kit) {
  const { curve, materials, steel } = kit;
  const frontRow = curve.pointAt(0.5, 0)[1];
  const positionAt = (share) => curve.nearest(mix(...LOUNGES, share), frontRow - 24);
  const positions = Array.from({ length: 41 }, (_, i) => positionAt(i / 40));
  const add = (profile, material) => {
    const geometry = sweepAlongCurve(curve, positions, () => profile, { closed: false });
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 18);
    kit.addSurface(geometry, material, { castShadow: false });
  };
  const front = [
    [23.6, 10.4],
    [23.6, 13.7],
  ];
  const back = [
    [27.6, 14.6],
    [27.6, 17.2],
  ];
  add(front, materials.boxes);
  add(back, materials.boxes);
  // Mullions between the lounges, and walls between the groups of seats on the terrace.
  for (let i = 0; i <= 18; i++) {
    const t = positionAt(i / 18);
    steel.add(kit.at(t, 23.5, 10.4), kit.at(t, 23.5, 13.7), 0.22, 0.3, COLOR.dark);
    if (i % 3 === 0) steel.add(kit.at(t, 23.8, 15.3), kit.at(t, 27.6, 16.3), 0.2, 1.5, COLOR.white);
  }
}

/** Dark concourse behind the last row of the lower tier, under the upper one or open to the ends. */
function addConcourse(kit) {
  const { curve, materials } = kit;
  const back = [
    [31.4, BASE.height],
    [31.4, 16.8],
  ];
  kit.addSweep(evenPositions(curve, 31, 220), back, materials.darkWall, { castShadow: false });
}
