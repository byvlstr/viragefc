import { sweepAlongCurve, TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and two views of the inside: four roofs of different ages. In the West, a
 * blue arch that rises towards the pitch, held by a mast at each end; in the East, white trusses
 * above a flat roof; in the North and South, low roofs that turn around both corners, hung from
 * curved tubes. `away` is a distance from the halfway line for the long stands, and from the first
 * row for the others.
 */
const COLOR = {
  blue: 0x1f5fc4,
  deepBlue: 0x173f8c,
  white: 0xf0f1f1,
  rust: 0x8a5038,
  dark: 0x3a3e45,
  hole: 0xdfe3e6,
};

const WEST = {
  half: 71,
  back: 83.4,
  backHeight: 37.4,
  /** Front edge: an arch, both in height and seen from above. */
  frontAt: (x) => 42.6 + 9 * (x / 71) ** 2,
  heightAt: (x) => 42.6 - 7.4 * (x / 71) ** 2,
  girder: { away: 56, low: 31.4, high: 34.6 },
  mast: { x: 74.4, away: 58, height: 52 },
};
const EAST = { half: 70, front: 46, back: 82.6, frontHeight: 37.4, backHeight: 38.4 };

/**
 * Roofs behind the goals, from one corner to the other: `from` and `to` are metres along the ring,
 * measured MEASURE metres behind the first row like the blocks.
 */
const MEASURE = 12;
const ENDS = [
  { from: 98.4, to: 213.6, front: 7.5, back: 33.4, frontHeight: 25.4, backHeight: 27 },
  { from: 329.4, to: 444.6, front: 5, back: 25.4, frontHeight: 20.6, backHeight: 22 },
];

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addWestRoof(kit);
  addEastRoof(kit);
  for (const end of ENDS) addEndRoof(kit, end);
  addLounges(kit);
  addFacades(kit);
  addHotels(kit);
  kit.finish({ lampWidth: 1 });
}

/** Point of the West roof: `v` goes from the pitch (0) to the back (1). */
function westPoint(x, v, lift = 0) {
  const { back, backHeight, frontAt, heightAt } = WEST;
  // The roof is slightly rounded between its two edges.
  const bulge = 2.2 * Math.sin(v * Math.PI);
  return [x, mix(heightAt(x), backHeight, v) + bulge + lift, -mix(frontAt(x), back, v)];
}

function addWestRoof(kit) {
  const { materials, steel } = kit;
  const { half, girder } = WEST;
  const alongAt = (u) => mix(-half, half, u);
  const grid = { columns: 33, rows: 9 };
  const sheets = (from, to, lift, material, options) =>
    kit.addGrid(material, (u, v) => westPoint(alongAt(u), mix(from, to, v), lift), {
      ...grid,
      ...options,
    });
  sheets(0, 0.72, 0.5, materials.greySheets, { castShadow: false });
  sheets(0.72, 1, 0.5, materials.whiteRoof, { receiveShadow: false });
  sheets(0.42, 1, -1, materials.darkSoffit, { castShadow: false });

  // Ribs with round holes, purlins and the blue tube of the front edge.
  const ribs = 22;
  for (let i = 0; i <= ribs; i++) {
    const x = alongAt(i / ribs);
    for (let k = 0; k < 8; k++) {
      const [from, to] = [k / 8, (k + 1) / 8];
      steel.add(westPoint(x, from, -0.3), westPoint(x, to, -0.3), 0.3, 1.2, COLOR.blue);
      steel.add(westPoint(x, from, 0.75), westPoint(x, to, 0.75), 0.5, 0.3, COLOR.white);
      if (k > 3) continue;
      for (const share of [0.3, 0.7]) {
        const [px, y, z] = westPoint(x, mix(from, to, share), -0.35);
        steel.add([px - 0.2, y, z], [px + 0.2, y, z], 0.62, 0.62, COLOR.hole);
      }
    }
    if (i === ribs) continue;
    const next = alongAt((i + 1) / ribs);
    steel.add(westPoint(x, 0, -0.2), westPoint(next, 0, -0.2), 1.1, 1.1, COLOR.blue);
    for (let k = 1; k < 8; k++) {
      steel.add(westPoint(x, k / 14, 0.2), westPoint(next, k / 14, 0.2), 0.14, 0.2, COLOR.white);
    }
  }

  // Straight lattice girder under the roof, which carries the floodlights.
  const bays = 44;
  const at = (i, away, y) => [mix(-half - 3, half + 3, i / bays), y, -away];
  for (let i = 0; i < bays; i++) {
    for (const away of [girder.away, girder.away + 3.4]) {
      for (const y of [girder.low, girder.high]) {
        steel.add(at(i, away, y), at(i + 1, away, y), 0.42, 0.42, COLOR.deepBlue);
      }
      const [start, end] = i % 2 ? [girder.low, girder.high] : [girder.high, girder.low];
      steel.add(at(i, away, start), at(i + 1, away, end), 0.24, 0.24, COLOR.blue);
    }
    steel.add(at(i, girder.away, girder.low), at(i, girder.away + 3.4, girder.low), 0.24);
    if (i % 2 === 0) kit.addLamp(at(i + 0.5, girder.away - 0.5, girder.low + 0.3));
  }
  // Struts in a V from the girder up to the ribs.
  for (let i = 1; i < ribs; i += 2) {
    const x = alongAt(i / ribs);
    const foot = [x, girder.high, -girder.away - 1.7];
    for (const shift of [-1, 1]) {
      const target = westPoint(alongAt((i + shift) / ribs), 0.16, -0.8);
      steel.add(foot, target, 0.36, 0.36, COLOR.blue);
    }
  }

  for (const side of [-1, 1]) addWestEnd(kit, side);
}

/** End of the West stand: glass wall in a blue frame, mast and its stays. */
function addWestEnd(kit, side) {
  const { materials, steel } = kit;
  const { half, mast, back } = WEST;
  const x = side * half;
  const topAt = (away) => {
    const v = (away - WEST.frontAt(x)) / (back - WEST.frontAt(x));
    return westPoint(x, v, -0.6)[1];
  };
  kit.addGrid(
    materials.polycarbonate,
    (u, v) => {
      const away = mix(56, back, u);
      return [x, mix(23, topAt(away), v), -away];
    },
    { columns: 9, castShadow: false },
  );
  const posts = 10;
  for (let i = 0; i <= posts; i++) {
    const away = mix(56, back, i / posts);
    steel.add([x, 23, -away], [x, topAt(away), -away], 0.22, 0.3, COLOR.blue);
  }
  for (const y of [23, 26.4, 29.8, 33.2]) {
    steel.add([x, y, -56], [x, y, -back], 0.16, 0.2, COLOR.blue);
  }
  kit.addGrid(materials.yellowBrick, (u, v) => [x, v * 23, -mix(68, back, u)]);

  const top = [side * mast.x, mast.height, -mast.away];
  steel.add([top[0], 0, top[2]], top, 1.5, 1.5, COLOR.blue);
  const corner = westPoint(x, 1, 0.8);
  const middle = westPoint(side * (half - 16), 0.62, 0.8);
  const rear = westPoint(side * (half - 20), 1, 0.8);
  for (const target of [corner, middle, rear]) steel.add(top, target, 0.75, 0.75, COLOR.white);
  steel.add(corner, middle, 0.5, 0.5, COLOR.white);
  steel.add(top, westPoint(x, 0.06, 0.6), 0.5, 0.5, COLOR.blue);
}

function addEastRoof(kit) {
  const { materials, steel } = kit;
  const { half, front, back, frontHeight, backHeight } = EAST;
  const at = (x, v, lift = 0) => [x, mix(frontHeight, backHeight, v) + lift, mix(front, back, v)];
  const slab = (from, to, lift, material, options) =>
    kit.addGrid(material, (u, v) => at(mix(-half, half, u), mix(from, to, v), lift), options);
  const isUnder = { castShadow: false };
  slab(0, 0.16, 0.5, materials.beigeRoof);
  slab(0.16, 0.34, 0.5, materials.clearSheets, isUnder);
  slab(0.34, 1, 0.5, materials.whiteRoof, { receiveShadow: false });
  slab(0, 0.16, -0.5, materials.darkSoffit, isUnder);
  slab(0.34, 1, -0.5, materials.darkSoffit, isUnder);

  // A white truss above each bay: high in the middle, down to the front edge.
  const trusses = 12;
  const parts = 8;
  const heightAt = (v) => 0.8 + 6.4 * Math.min(1, v / 0.45) * (v > 0.75 ? (1 - v) * 4 : 1);
  for (let i = 0; i <= trusses; i++) {
    const x = mix(-half, half, i / trusses);
    for (let k = 0; k < parts; k++) {
      const [from, to] = [k / parts, (k + 1) / parts];
      steel.add(at(x, from, heightAt(from)), at(x, to, heightAt(to)), 0.5, 0.5, COLOR.white);
      const [start, end] = k % 2 ? [0.6, heightAt(to)] : [heightAt(from), 0.6];
      steel.add(at(x, from, start), at(x, to, end), 0.28, 0.28, COLOR.white);
      steel.add(at(x, from, -0.6), at(x, to, -0.6), 0.3, 0.9, COLOR.dark);
    }
    if (i === trusses) continue;
    const next = mix(-half, half, (i + 1) / trusses);
    for (const v of [0.25, 0.5, 0.75]) {
      steel.add(at(x, v, heightAt(v)), at(next, v, heightAt(v)), 0.3, 0.3, COLOR.white);
    }
    steel.add(at(x, 0.5, heightAt(0.5)), at(next, 0.75, heightAt(0.75)), 0.2, 0.2, COLOR.white);
    for (const share of [0.3, 0.7]) kit.addLamp(at(mix(x, next, share), 0.02, -1));
  }
  const edge = (away, low, high) =>
    kit.addGrid(materials.roofEdge, (u, v) => {
      const x = mix(-half, half, u);
      return [x, at(x, away)[1] + mix(low, high, v), at(x, away)[2]];
    });
  edge(0, -1.2, 1);
  edge(1, -1.4, 1);

  // Ends: pale cladding under the roof, brick below.
  for (const side of [-1, 1]) {
    const x = side * half;
    kit.addGrid(materials.concreteShell, (u, v) => {
      const [, y, z] = at(x, mix(0.3, 1, u), 0.4);
      return [x, mix(24, y, v), z];
    });
    kit.addGrid(materials.yellowBrick, (u, v) => [x, v * 24, mix(56, back, u)]);
  }
}

/** Low roof around one end of the pitch, with blue ribs under pale sheets. */
function addEndRoof(kit, end) {
  const { curve, materials, steel } = kit;
  const { front, back, frontHeight, backHeight } = end;
  const steps = 72;
  const positionAt = (share) => curve.fromArcLength(mix(end.from, end.to, share), MEASURE);
  const positions = Array.from({ length: steps + 1 }, (_, i) => positionAt(i / steps));
  const point = (share, lift) => [
    mix(front, back, share),
    mix(frontHeight, backHeight, share) + lift,
  ];
  const sweep = (profile, material, options) =>
    kit.addSurface(
      sweepAlongCurve(curve, positions, () => profile, { closed: false }),
      material,
      options,
    );
  sweep([point(0, 0.5), point(1, 0.5)], materials.beigeRoof, { receiveShadow: false });
  sweep([point(0, 0), point(1, 0)], materials.creamSheets, { castShadow: false });
  sweep([point(0, -0.9), point(0, 0.9)], materials.bluePanel);
  sweep([point(1, 0.7), [back, 0]], materials.yellowBrick, { receiveShadow: false });
  sweep(
    [
      [back - 0.4, 0],
      [back - 0.4, backHeight],
    ],
    materials.yellowBrick,
    { castShadow: false },
  );

  const at = (share, away, lift = 0) => kit.at(positionAt(share), ...point(away, lift));
  // The roof and its wall go on up to the end of the long stands.
  for (const share of [0, 1]) {
    const target = (away) => {
      const [x, y, z] = at(share, away, 0.4);
      const reach = z < 0 ? WEST.half : EAST.half;
      return [Math.sign(x) * reach, y, Math.sign(z) * mix(52, 78, away)];
    };
    const deck = (u, v) => at(share, v, 0.4).map((value, axis) => mix(value, target(v)[axis], u));
    kit.addGrid(materials.beigeRoof, deck, { receiveShadow: false });
    kit.addGrid(materials.yellowBrick, (u, v) => {
      const [x, y, z] = deck(u, 1);
      return [x, y * v, z];
    });
  }
  const ribs = 26;
  for (let i = 0; i <= ribs; i++) {
    const share = i / ribs;
    steel.add(at(share, 0, -0.5), at(share, 1, -0.5), 0.26, 0.9, COLOR.blue);
    for (let k = 0; k < 9; k++) {
      const [x, y, z] = at(share, (k + 0.5) / 9, -0.5);
      const [nextX, , nextZ] = at(share + 0.001, (k + 0.5) / 9, -0.5);
      const length = Math.hypot(nextX - x, nextZ - z);
      const [dx, dz] = [((nextX - x) / length) * 0.17, ((nextZ - z) / length) * 0.17];
      steel.add([x - dx, y, z - dz], [x + dx, y, z + dz], 0.5, 0.5, COLOR.hole);
    }
    if (i === ribs) continue;
    const next = (i + 1) / ribs;
    for (const away of [0.25, 0.5, 0.75]) {
      steel.add(at(share, away, -0.2), at(next, away, -0.2), 0.18, 0.3, COLOR.blue);
    }
    kit.addLamp(at((share + next) / 2, 0.03, -1.2));
  }

  // Curved tubes: from a mast in each corner down to the middle of the roof.
  const tube = (share) => {
    const towards = Math.abs(share - 0.5) * 2;
    return 1.6 + 9.4 * towards ** 2.6;
  };
  const parts = 28;
  const [first, last] = [0.1, 0.9];
  for (let i = 0; i < parts; i++) {
    const [a, b] = [mix(first, last, i / parts), mix(first, last, (i + 1) / parts)];
    for (const away of [0.36, 0.46]) {
      steel.add(at(a, away, tube(a) - 0.6), at(b, away, tube(b) - 0.6), 0.45, 0.45, COLOR.rust);
    }
    if (i % 2) steel.add(at(a, 0.41, 0.5), at(a, 0.41, tube(a) - 0.6), 0.22, 0.22, COLOR.rust);
  }
  for (const share of [first, last]) {
    const top = at(share, 0.41, 10);
    steel.add(at(share, 0.41, 0.4), top, 1, 1, COLOR.blue);
    for (const away of [0.04, 0.96]) steel.add(top, at(share, away, 0.6), 0.4, 0.4, COLOR.rust);
  }
}

/** Glass of the lounges, behind their two rows. */
function addLounges(kit) {
  const glass = new TexturedMesh();
  const pane = (half, away, low, high) => {
    const columns = Math.round(half / 3);
    glass.quad(
      [-half, low, away],
      [half, low, away],
      [half, high, away],
      [-half, high, away],
      [0, 0],
      [columns, 0],
      [columns, 1],
      [0, 1],
    );
  };
  pane(61, -68.3, 16.4, 20.3);
  pane(60, 60.8, 12, 15.9);
  kit.addSurface(glass.toGeometry(), kit.materials.boxes, { castShadow: false });
}

/** Backs of the two long stands. */
function addFacades(kit) {
  const { materials, steel } = kit;
  // West: a tall wall, then a lower part with a rounded front and long windows.
  kit.addBox(materials.yellowBrick, [142, 37, 1.2], [0, 18.5, -84]);
  const depthAt = (u) => 88 + 13 * Math.sin(u * Math.PI) ** 0.6;
  const curved = (low, high, out, material) =>
    kit.addGrid(material, (u, v) => [mix(-62, 62, u), mix(low, high, v), -depthAt(u) - out], {
      columns: 41,
    });
  curved(0, 20, 0, materials.yellowBrick);
  curved(20, 21.2, 0.4, materials.roofEdge);
  curved(4.4, 5.4, 0.3, materials.roofEdge);
  kit.addGrid(materials.greyDeck, (u, v) => [mix(-62, 62, u), 20.2, -mix(84, depthAt(u), v)], {
    columns: 41,
  });
  for (let i = 0; i < 12; i++) {
    const u = mix(0.14, 0.86, i / 11);
    const [x, z] = [mix(-62, 62, u), -depthAt(u) - 0.3];
    steel.add([x, 7.4, z], [x, 17.6, z], 3.4, 0.4, i % 3 === 1 ? 0x1d6f63 : COLOR.deepBlue);
  }
  kit.addBox(materials.whiteRoof, [40, 5, 9], [0, 22.6, -91]);

  // East: brick, with a band of windows.
  kit.addBox(materials.yellowBrick, [140, 24, 1.2], [0, 12, 83.4]);
  kit.addBox(materials.concreteShell, [140, 14, 1], [0, 31, 83.2]);
  kit.addBox(materials.darkGlass, [120, 2.6, 0.4], [0, 19, 84.2]);
}

/** Buildings against the South stand: terraces in the corner, and two hotels. */
const HOTELS = [
  // x, z, width, depth, height, material
  [-99, 4, 20, 26, 29, 'yellowWindows'],
  [-105, 34, 24, 24, 34, 'redWindows'],
  [-97, 60, 22, 22, 28, 'redWindows'],
];

function addHotels(kit) {
  const { materials } = kit;
  for (const [x, z, width, depth, height, material] of HOTELS) {
    const walls = new TexturedMesh();
    const corners = [
      [x - width / 2, z - depth / 2],
      [x + width / 2, z - depth / 2],
      [x + width / 2, z + depth / 2],
      [x - width / 2, z + depth / 2],
    ];
    corners.forEach(([fromX, fromZ], i) => {
      const [toX, toZ] = corners[(i + 1) % 4];
      const repeat = [
        Math.round(Math.hypot(toX - fromX, toZ - fromZ) / 6),
        Math.round(height / 3.2),
      ];
      walls.quad(
        [fromX, 0, fromZ],
        [toX, 0, toZ],
        [toX, height, toZ],
        [fromX, height, fromZ],
        [0, 0],
        [repeat[0], 0],
        repeat,
        [0, repeat[1]],
      );
    });
    kit.addSurface(walls.toGeometry(), materials[material]);
    kit.addBox(materials.greyDeck, [width + 0.8, 0.8, depth + 0.8], [x, height + 0.3, z]);
    // Rounded green roof on top.
    kit.addGrid(
      materials.greenMetal,
      (u, v) => [
        x + mix(-0.3, 0.3, u) * width,
        height + 0.6 + 4.6 * Math.sin(v * Math.PI) ** 0.5,
        z + mix(-0.26, 0.26, v) * depth,
      ],
      { rows: 13 },
    );
    for (const side of [-1, 1]) {
      kit.addBox(
        materials.yellowBrick,
        [0.4, 3.6, depth * 0.5],
        [x + side * 0.3 * width, height + 2, z],
      );
    }
  }

  // Terraces with white railings, one step back at each floor.
  const { curve } = kit;
  const centre = curve.arcLength(7.32, 30);
  const positions = Array.from({ length: 19 }, (_, i) =>
    curve.fromArcLength(centre + mix(-27, 27, i / 18), 30),
  );
  for (let floor = 0; floor < 5; floor++) {
    const out = 41 - floor * 2;
    const base = floor * 3.8;
    const add = (profile, material) =>
      kit.addSweep(positions, profile, material, { closed: false });
    add(
      [
        [out, base],
        [out, base + 3.8],
        [25, base + 3.8],
      ],
      materials.yellowBrick,
    );
    add(
      [
        [out + 0.15, base + 1.1],
        [out + 0.15, base + 2.9],
      ],
      materials.darkGlass,
    );
    add(
      [
        [out + 1.3, base + 3.6],
        [out + 1.3, base + 4.9],
      ],
      materials.roofEdge,
    );
    add(
      [
        [out, base + 3.7],
        [out + 1.3, base + 3.7],
      ],
      materials.roofEdge,
    );
  }
}
