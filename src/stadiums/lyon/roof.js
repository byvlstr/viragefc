import { evenPositions, geometryFrom } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From photos: glazed front edge, large smooth white roof with radial joints, faceted canopy
 * hanging over the forecourt, brown-red trusses. Offsets are in metres behind the front line.
 */
const FRONT = 13;
const GLASS_BACK = 26;
const ROOF_BACK = 73.5;
const TRUSS_COUNT = 64;

const COLOR = {
  joint: 0x9aa0a8,
  canopyEdge: 0x33373c,
  post: 0xeef0f2,
  canopyTruss: 0x5b4743,
  frontTruss: 0xaeb4b8,
  backTruss: 0x6a4a44,
  strut: 0x8d9196,
  mullion: 0xc9ced3,
  concreteFin: 0xb9bbbc,
};

/** Corners of the canopy on one half of the stadium: position, offset, drop below the roof. */
const CANOPY_CORNERS = [
  [0.5, 97, 3.4],
  [1.02, 104, 9.6],
  [1.5, 106, 12.4],
  [1.98, 104, 9.6],
  [2.5, 99, 4.4],
  [3.02, 104, 9.6],
  [3.5, 106, 12.4],
  [3.98, 104, 9.6],
];

const wrap = (t) => ((t % 8) + 8) % 8;

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const standTop = bowl.tiers[2].topHeight;
  const roofHeight = (offset) => standTop + 11.5 - (offset - FRONT) * 0.055;
  const at = (t, offset, height) => kit.at(wrap(t), offset, height);
  const context = { kit, curve: bowl.curve, materials, standTop, roofHeight, at };

  addRoofSurfaces(context);
  addCanopy(context);
  addTrusses(context);
  addFacade(context);
  kit.finish({ lampWidth: 2.6 });
}

function addRoofSurfaces({ kit, curve, materials, roofHeight, at }) {
  const positions = evenPositions(curve, 60, TRUSS_COUNT * 4);
  const layer = (offsets, lift = 0) => offsets.map((offset) => [offset, roofHeight(offset) + lift]);
  const roofOffsets = [GLASS_BACK, 34, 42, 50, 58, 66, ROOF_BACK];

  kit.addSweep(positions, layer([FRONT, 17, 21.5, GLASS_BACK]), materials.polycarbonate, {
    castShadow: false,
  });
  kit.addSweep(positions, layer(roofOffsets, -0.1), materials.brownUnderside);
  kit.addSweep(positions, layer(roofOffsets, 0.55), materials.whiteRoof, {
    castShadow: false,
    receiveShadow: false,
  });
  for (const t of [1.2, 1.8, 3.2, 3.8, 5.2, 5.8, 7.2, 7.8]) {
    const front = at(t, GLASS_BACK, roofHeight(GLASS_BACK) + 0.7);
    const back = at(t, 73.4, roofHeight(73.4) + 0.7);
    kit.steel.add(front, back, 0.5, 0.35, COLOR.joint);
  }

  const frontHeight = roofHeight(FRONT);
  const frontEdge = [
    [FRONT - 0.4, frontHeight - 1.1],
    [FRONT - 0.4, frontHeight + 0.5],
    [FRONT + 0.3, frontHeight + 0.5],
  ];
  const jointHeight = roofHeight(GLASS_BACK);
  const glassJoint = [
    [GLASS_BACK - 0.4, jointHeight - 0.2],
    [GLASS_BACK - 0.4, jointHeight + 0.65],
    [GLASS_BACK + 0.2, jointHeight + 0.6],
  ];
  kit.addSweep(positions, frontEdge, materials.roofEdge);
  kit.addSweep(positions, glassJoint, materials.steel, { castShadow: false });
}

/** Folded canopy: every bay is a fan of triangles around a raised or lowered centre point. */
function addCanopy({ kit, materials, roofHeight, at }) {
  const corners = [
    ...CANOPY_CORNERS,
    ...CANOPY_CORNERS.map(([t, offset, drop]) => [t + 4, offset, drop]),
  ];
  const top = [];
  const underside = [];
  const uvs = [];
  const addTriangle = (a, b, c) => {
    const turn = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
    for (const [x, y, z] of turn < 0 ? [a, b, c] : [a, c, b]) {
      top.push(x, y, z);
      underside.push(x, y - 0.8, z);
      uvs.push((x * 0.92 + z * 0.39) / 7, (z * 0.92 - x * 0.39) / 7);
    }
  };

  const innerHeight = roofHeight(ROOF_BACK) + 0.5;
  const outerPoints = corners.map(([t, offset, drop]) => at(t, offset, roofHeight(73) - drop));
  corners.forEach(([start, , drop], bay) => {
    const next = (bay + 1) % corners.length;
    const end = bay + 1 < corners.length ? corners[next][0] : corners[0][0] + 8;
    const from = outerPoints[bay];
    const to = outerPoints[next];

    const ground = at((start + end) / 2, 86 + (bay % 2) * 3, 0);
    const lift = bay % 2 ? 3.4 : -1.4;
    const centre = [ground[0], innerHeight - (drop + corners[next][2]) * 0.14 + lift, ground[2]];
    const steps = 18;
    let previous = at(start, ROOF_BACK, innerHeight);
    addTriangle(previous, from, centre);
    for (let i = 1; i <= steps; i++) {
      const point = at(start + ((end - start) * i) / steps, ROOF_BACK, innerHeight);
      addTriangle(previous, point, centre);
      previous = point;
    }
    addTriangle(previous, to, centre);
    const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
    addTriangle(from, middle, centre);
    addTriangle(middle, to, centre);
    kit.steel.add(from, to, 0.5, 0.9, COLOR.canopyEdge);

    // Slender leaning posts, in pairs at the corners.
    const posts = [
      [from, -0.035],
      [from, 0.035],
      [middle, 0],
    ];
    for (const [head, spread] of posts) {
      const angle = Math.atan2(head[2], head[0]) + spread;
      const radius = Math.hypot(head[0], head[2]) - (spread ? 5 : 9);
      kit.steel.add(
        [Math.cos(angle) * radius, 0, Math.sin(angle) * radius],
        [head[0] * 0.985, head[1] - 0.5, head[2] * 0.985],
        0.55,
        0.55,
        COLOR.post,
      );
    }
    for (let i = 0; i < 5; i++) {
      const fraction = (i + 0.5) / 5;
      const tip = from.map((value, axis) => value + (to[axis] - value) * fraction);
      kit.steel.add(
        at(start + (end - start) * fraction, ROOF_BACK, innerHeight - 1.6),
        [tip[0] * 0.99, tip[1] - 1, tip[2] * 0.99],
        0.35,
        0.6,
        COLOR.canopyTruss,
      );
    }
  });

  kit.addSurface(geometryFrom({ positions: top, uvs }), materials.facetedCanopy, {
    receiveShadow: false,
  });
  kit.addSurface(geometryFrom({ positions: underside, uvs }), materials.brownUnderside, {
    castShadow: false,
  });
}

function addTrusses({ kit, curve, standTop, roofHeight, at }) {
  const { steel } = kit;
  const offsets = [FRONT, 19.5, 26, 34, 42, 50, 58, 66, 73];
  const depth = (offset) => 1 + ((offset - FRONT) / 60) * 3.4;
  evenPositions(curve, 60, TRUSS_COUNT).forEach((t, index) => {
    const topChord = (offset) => at(t, offset, roofHeight(offset) - 0.25);
    const bottomChord = (offset) => at(t, offset, roofHeight(offset) - depth(offset));
    for (let k = 0; k < offsets.length - 1; k++) {
      const from = offsets[k];
      const to = offsets[k + 1];
      const color = k < 2 ? COLOR.frontTruss : COLOR.backTruss;
      steel.add(topChord(from), topChord(to), 0.32, 0.32, color);
      steel.add(bottomChord(from), bottomChord(to), 0.34, 0.34, color);
      steel.add(topChord(from), bottomChord(from), 0.18, 0.18, color);
      steel.add(bottomChord(from), topChord(to), 0.2, 0.2, color);
    }
    steel.add(at(t, 72.4, standTop - 0.5), at(t, 73, roofHeight(73)), 0.6, 0.6, COLOR.strut);
    kit.addLamp(at(t, 17, roofHeight(17) - 1.5));
    if (index % 2) kit.addLamp(at(t, 24, roofHeight(24) - 1.9));
  });

  // Rings linking the trusses.
  const positions = evenPositions(curve, 60, TRUSS_COUNT * 2);
  for (const offset of [FRONT, 17, 21.5, 26, 38, 50, 62]) {
    const isFront = offset < 27;
    const width = isFront ? 0.16 : 0.24;
    const height = roofHeight(offset) - (isFront ? 0.05 : 0.35);
    const color = isFront ? COLOR.frontTruss : COLOR.backTruss;
    positions.forEach((t, i) => {
      const next = positions[(i + 1) % positions.length];
      steel.add(at(t, offset, height), at(next, offset, height), width, width, color);
    });
  }
}

/** Curtain walls in the middle of the sides, fanned concrete fins towards the corners. */
function addFacade({ kit, materials, standTop, at }) {
  const { steel } = kit;
  for (let side = 0; side < 4; side++) {
    const centre = side * 2 + 0.5;
    const halfSpan = side % 2 ? 0.36 : 0.3;
    const mullions = Array.from(
      { length: 25 },
      (_, i) => centre - halfSpan + (2 * halfSpan * i) / 24,
    );
    const glazing = [
      [73.7, 1],
      [73.7, 19],
    ];
    kit.addSweep(mullions.map(wrap), glazing, materials.darkGlass, {
      closed: false,
      castShadow: false,
    });
    for (const t of mullions) {
      steel.add(at(t, 73.8, 1), at(t, 73.8, 19), 0.14, 0.14, COLOR.mullion);
    }
    for (let height = 4; height < 19; height += 3) {
      for (let i = 0; i < 24; i++) {
        const from = at(mullions[i], 73.8, height);
        const to = at(mullions[i + 1], 73.8, height);
        steel.add(from, to, 0.14, 0.14, COLOR.mullion);
      }
    }
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const t = centre + direction * (halfSpan + 0.07 + i * 0.055);
        const foot = at(t, 74, 2);
        const head = at(t + direction * (0.02 + i * 0.012), 83, standTop - 2 - i * 0.4);
        steel.add(foot, head, 1.1, 0.55, COLOR.concreteFin);
      }
    }
  }
}
