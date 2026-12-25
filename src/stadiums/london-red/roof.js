import { evenPositions, sweepAlongCurve, TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside: an oval roof of metal and clear sheets, held by
 * two arched white trusses along the pitch and two lower ones behind the goals. Below, a wall of
 * green glass and red panels, wider than the roof.
 */
/** Half axes of the outer edge of the roof. */
const OVAL = { x: 129, z: 110 };
const ROOF = { inner: 0.6, innerHeight: 41, outerHeight: 44.4 };
/** Clear sheets between these shares of the width of the roof. */
const CLEAR = [0.16, 0.62];
const LONG_TRUSS = { away: 44.4, height: 15, base: 43.2, width: 5, bays: 26 };
const END_TRUSS = { away: 65, height: 5.6, base: 43.2, width: 3.6, bays: 14 };
/** The glass wall at the bottom, and the terrace on top of it. */
const SHELL = { out: 3.4, height: 15.4 };
const RECESS = 9;

const COLOR = { white: 0xf1f2f2, dark: 0x3a3d42, frame: 0xc9cdd0 };

/** Offset at which a position of the curve meets the oval. */
function ovalOffset(curve, t) {
  const [x, z, normalX, normalZ] = curve.pointAt(t, 0);
  const a = (normalX / OVAL.x) ** 2 + (normalZ / OVAL.z) ** 2;
  const b = (x * normalX) / OVAL.x ** 2 + (z * normalZ) / OVAL.z ** 2;
  const c = (x / OVAL.x) ** 2 + (z / OVAL.z) ** 2 - 1;
  return (-b + Math.sqrt(b * b - a * c)) / a;
}

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addSheets(kit);
  addUnderside(kit);
  addTrusses(kit);
  addRingTruss(kit);
  addWalls(kit);
  addLounges(kit);
  kit.finish({ lampWidth: 1.2 });
}

const roofPoint = (curve, t, share, lift = 0) => [
  mix(ROOF.inner, ovalOffset(curve, t), share),
  mix(ROOF.innerHeight, ROOF.outerHeight, share) + lift,
];

function addSheets(kit) {
  const { curve, materials } = kit;
  const positions = evenPositions(curve, 30, 300);
  const add = (from, to, lift, material, options) =>
    kit.addSurface(
      sweepAlongCurve(curve, positions, (t) =>
        [from, to].map((share) => roofPoint(curve, t, share, lift)),
      ),
      material,
      options,
    );
  const [start, end] = CLEAR;
  const isUnder = { castShadow: false };
  for (const [from, to] of [
    [0, start],
    [end, 1],
  ]) {
    add(from, to, 0.8, materials.metalRoof);
    add(from, to, 0, materials.warmSoffit, isUnder);
  }
  add(start, end, 0.5, materials.ribbedSheets, isUnder);
  for (const share of [0, 1]) {
    const edge = (t) => [-0.4, 1].map((lift) => roofPoint(curve, t, share, lift));
    kit.addSurface(sweepAlongCurve(curve, positions, edge), materials.metalRoof);
  }
}

/** Dark grid under the clear sheets, and the floodlights along the opening. */
function addUnderside(kit) {
  const { curve, steel } = kit;
  const count = 96;
  const positions = evenPositions(curve, 20, count);
  const at = (t, share, lift) => kit.at(t, ...roofPoint(curve, t, share, lift));
  const shares = Array.from({ length: 7 }, (_, i) => mix(...CLEAR, i / 6));
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % count];
    steel.add(at(t, CLEAR[0], 0.1), at(t, CLEAR[1], 0.1), 0.18, 0.5, COLOR.dark);
    shares.forEach((share, i) => {
      const size = i % 6 ? 0.14 : 0.5;
      steel.add(at(t, share, 0.1), at(next, share, 0.1), size, size, COLOR.dark);
    });
    kit.addLamp(at(t, 0.02, -0.7));
  });
}

/** Trusses in a triangle: two chords below, one above that draws an arch, and diagonals. */
function addTruss({ steel }, { height, base, width, bays }, half, place) {
  const arch = (share) => base + 1 + height * (1 - (2 * share - 1) ** 2) ** 0.8;
  const low = (share, side) => place(mix(-half, half, share), (side * width) / 2, base);
  const high = (share) => place(mix(-half, half, share), 0, arch(share));
  for (let i = 0; i < bays; i++) {
    const [from, middle, to] = [i / bays, (i + 0.5) / bays, (i + 1) / bays];
    for (const side of [-1, 1]) {
      steel.add(low(from, side), low(to, side), 0.55, 0.55, COLOR.white);
      steel.add(low(from, side), high(middle), 0.38, 0.38, COLOR.white);
      steel.add(high(middle), low(to, side), 0.38, 0.38, COLOR.white);
    }
    steel.add(low(from, -1), low(from, 1), 0.3, 0.3, COLOR.white);
    if (i) steel.add(high((i - 0.5) / bays), high(middle), 0.9, 0.9, COLOR.white);
  }
  steel.add(low(0, 0), high(0.5 / bays), 0.9, 0.9, COLOR.white);
  steel.add(high(1 - 0.5 / bays), low(1, 0), 0.9, 0.9, COLOR.white);
}

/** Half length of the oval at a distance from one of its axes. */
const halfLengthAt = (away) => OVAL.x * Math.sqrt(1 - (away / OVAL.z) ** 2);
const halfWidthAt = (away) => OVAL.z * Math.sqrt(1 - (away / OVAL.x) ** 2);

function addTrusses(kit) {
  const { steel } = kit;
  const longHalf = halfLengthAt(LONG_TRUSS.away) - 1.5;
  const endHalf = halfWidthAt(END_TRUSS.away) - 1.5;
  for (const side of [-1, 1]) {
    addTruss(kit, LONG_TRUSS, longHalf, (along, across, y) => [
      along,
      y,
      side * LONG_TRUSS.away + across,
    ]);
    addTruss(kit, END_TRUSS, endHalf, (along, across, y) => [
      side * END_TRUSS.away + across,
      y,
      along,
    ]);

    // Small flat trusses from these ones to the edge of the roof.
    for (let i = -7; i <= 7; i++) {
      const x = i * 13;
      const outer = halfWidthAt(Math.abs(x)) - 1;
      if (outer > LONG_TRUSS.away + 6)
        addRafter(steel, (away, y) => [x, y, side * away], LONG_TRUSS.away, outer);
      if (Math.abs(i) > 3) continue;
      const z = i * 12;
      addRafter(steel, (away, y) => [side * away, y, z], END_TRUSS.away, halfLengthAt(z) - 1);
    }
  }
}

function addRafter(steel, place, from, to) {
  const [low, high] = [44.4, 47];
  const bays = Math.max(3, Math.round((to - from) / 5));
  for (let i = 0; i < bays; i++) {
    const [a, b] = [mix(from, to, i / bays), mix(from, to, (i + 1) / bays)];
    steel.add(place(a, low), place(b, low + 0.2), 0.28, 0.28, COLOR.white);
    steel.add(place(a, high), place(b, high), 0.28, 0.28, COLOR.white);
    const [start, end] = i % 2 ? [low, high] : [high, low];
    steel.add(place(a, start), place(b, end), 0.18, 0.18, COLOR.white);
  }
}

/** White lattice all around the outer edge. */
function addRingTruss(kit) {
  const { curve, steel } = kit;
  const count = 110;
  const positions = evenPositions(curve, 50, count);
  const at = (t, out, y) => kit.at(t, ovalOffset(curve, t) + out, y);
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % count];
    for (const [out, y] of [
      [-0.4, 44.8],
      [-4.4, 45.4],
      [-2.2, 48],
    ]) {
      steel.add(at(t, out, y), at(next, out, y), 0.42, 0.42, COLOR.white);
    }
    steel.add(at(t, -0.4, 44.8), at(next, -2.2, 48), 0.22, 0.22, COLOR.white);
    steel.add(at(t, -4.4, 45.4), at(next, -2.2, 48), 0.22, 0.22, COLOR.white);
    steel.add(at(t, -0.4, 44.8), at(t, -2.2, 48), 0.22, 0.22, COLOR.white);
  });
}

/** Glass wall with red panels, terrace, and set back above it the glass up to the roof. */
function addWalls(kit) {
  const { curve, materials, steel } = kit;
  const positions = evenPositions(curve, 60, 300);
  const add = (profile, material, options) =>
    kit.addSurface(
      sweepAlongCurve(curve, positions, (t) =>
        profile.map(([out, y]) => [ovalOffset(curve, t) + out, y]),
      ),
      material,
      options,
    );
  const { out, height } = SHELL;
  const glass = [
    [out - 1.6, 1.6],
    [out, height],
  ];
  const base = [
    [out - 1.4, 0],
    [out - 1.4, 1.8],
  ];
  const terrace = [
    [out + 0.3, height + 0.9],
    [out + 0.3, height],
    [-RECESS, height + 0.4],
  ];
  const upper = [
    [-RECESS + 0.6, height],
    [-RECESS + 0.6, ROOF.outerHeight - 0.6],
  ];
  add(base, materials.concreteShell);
  add(glass, materials.greenGlass);
  add(
    glass.map(([offset, y]) => [offset - 1.2, y]),
    materials.darkWall,
    { castShadow: false },
  );
  add(terrace, materials.beigeRoof);
  add(upper, materials.glassSkin);

  const posts = evenPositions(curve, 60, 132);
  const at = (t, shift, y) => kit.at(t, ovalOffset(curve, t) + shift, y);
  posts.forEach((t, index) => {
    const next = posts[(index + 1) % posts.length];
    steel.add(at(t, out - 1.5, 1.8), at(t, out + 0.1, height), 0.2, 0.3, COLOR.frame);
    steel.add(at(t, -RECESS + 0.7, height), at(t, -RECESS + 0.7, 43.8), 0.2, 0.3, COLOR.white);
    for (const y of [5, 8.4, 11.8]) {
      const shift = out - 1.5 + ((y - 1.6) / 13.8) * 1.6;
      steel.add(at(t, shift, y), at(next, shift, y), 0.16, 0.16, COLOR.frame);
    }
  });

  // Eight plain red panels, and the white legs of the trusses above them.
  const panels = new TexturedMesh();
  const corners = [
    [halfLengthAt(LONG_TRUSS.away), LONG_TRUSS.away],
    [END_TRUSS.away, halfWidthAt(END_TRUSS.away)],
  ];
  for (const [cornerX, cornerZ] of corners) {
    for (const [signX, signZ] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const t = curve.nearest(signX * cornerX, signZ * cornerZ);
      const centre = curve.arcLength(t, 60);
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const [a, b] = [i, i + 1].map((k) =>
          curve.fromArcLength(centre + (k / steps - 0.5) * 34, 60),
        );
        panels.quad(
          at(a, out - 1.2, 2.4),
          at(b, out - 1.2, 2.4),
          at(b, out + 0.35, height + 2.4),
          at(a, out + 0.35, height + 2.4),
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        );
      }
      for (const shift of [-3.4, 0, 3.4]) {
        const foot = curve.fromArcLength(centre + shift, 60);
        steel.add(at(foot, -5, height), at(t, -2, 43.6), 0.9, 0.9, COLOR.white);
      }
    }
  }
  kit.addSurface(panels.toGeometry(), materials.redMural);
}

/** Glass of the boxes, behind their two rows. */
function addLounges(kit) {
  const positions = evenPositions(kit.curve, 35.6, 260);
  const glass = [
    [35.6, 17.4],
    [35.6, 20.9],
  ];
  const geometry = sweepAlongCurve(kit.curve, positions, () => glass);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 90);
  kit.addSurface(geometry, kit.materials.boxes, { castShadow: false });
  const ceiling = [
    [33.6, 21.1],
    [39, 21.1],
  ];
  kit.addSweep(positions, ceiling, kit.materials.soffit, { castShadow: false });
  // Red band in front of the upper tier.
  const band = [
    [33, 20.8],
    [33, 22.4],
  ];
  kit.addSweep(positions, band, kit.materials.redMural);
}
