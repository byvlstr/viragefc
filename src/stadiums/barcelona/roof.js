import * as THREE from 'three';
import { evenPositions, sweepAlongCurve, TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From five pictures of the project: a wide ring of solar panels, a folded canvas that rises to an
 * oval opening hung from cables, and three open terraces with white edges above red and blue slats.
 * Heights in metres; offsets are counted from the back of the upper tier.
 */
const COLOR = {
  white: 0xeceae6,
  cable: 0x54474a,
  walkway: 0x7a5a58,
  strut: 0xcfc6c2,
  column: 0xd9d1bd,
  post: 0x35598a,
  red: 0xc4152f,
  purple: 0x5b1f5e,
  blue: 0x2a2c8c,
};

/** Terraces, from the lowest: height of the floor and how far its white edge goes. */
const TERRACES = [
  { floor: 11.5, edge: 13.4 },
  { floor: 21.8, edge: 14.4 },
  { floor: 32.1, edge: 15.6 },
];
/** Depth of the slats under each terrace. */
const SOFFIT = { inner: 5, drop: 7.6 };
/** Roof ring: from its outer edge to where the canvas starts. */
const RING = { outer: 16.4, inner: -7, outerRise: 3.6, innerRise: 6.2 };
/** Oval opening: a low ring that carries the screens and a smaller one at the top of the canvas. */
const LOW_OVAL = { halfLength: 66, halfWidth: 51, height: 45.5 };
const TOP_OVAL = { halfLength: 58, halfWidth: 44, height: 63 };
const FOLDS = 64;

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const [, second, third] = bowl.tiers;
  const back = third.backOffset;
  const eaves = third.topHeight;
  addTerraces(kit, back);
  addUpperFacade(kit, back, eaves);
  addRoofRing(kit, back, eaves);
  addCanvas(kit, back, eaves);
  addOvalRings(kit, back, eaves);
  addBoxRing(kit, second);
  addScreenPanels(kit);
  kit.finish({ lampWidth: 1.4 });
  return { surroundingsOffset: back - 6, screens: [] };
}

function addTerraces(kit, back) {
  const { curve, materials, concrete } = kit;
  const around = evenPositions(curve, back, 200);
  const slats = evenPositions(curve, back, 340);
  const columns = evenPositions(curve, back, 44);
  const addRing = (profile, material) =>
    kit.addSurface(
      sweepAlongCurve(curve, around, () => profile),
      material,
    );

  TERRACES.forEach(({ floor, edge }, level) => {
    const [inner, outer] = [back + SOFFIT.inner, back + edge];
    const low = floor - SOFFIT.drop;
    addRing(
      [
        [back - 3, floor],
        [outer, floor],
      ],
      materials.terraceFloor,
    );
    addRing(
      [
        [inner, low],
        [mix(inner, outer, 0.45), mix(low, floor, 0.33)],
        [outer - 0.3, floor - 1.1],
      ],
      materials.paleSoffit,
    );
    addRing(
      [
        [outer - 0.4, floor - 1.3],
        [outer + 0.5, floor - 1],
        [outer + 0.5, floor + 0.5],
        [outer, floor + 0.5],
        [outer, floor],
      ],
      materials.roofEdge,
    );
    addRing(
      [
        [outer + 0.1, floor + 0.5],
        [outer + 0.1, floor + 1.25],
      ],
      materials.polycarbonate,
    );

    // Coloured slats: long red, purple and blue passages, bluer on the upper terraces.
    slats.forEach((t, i) => {
      const wave = Math.sin(i * 0.11 + level * 1.7) + 0.5 * Math.sin(i * 0.37 + level);
      const hue = wave + level * 0.45;
      let color = COLOR.red;
      if (hue > 1.05) color = COLOR.blue;
      else if (hue > 0.55) color = COLOR.purple;
      const at = (offset, y) => kit.at(t, offset, y - 0.16);
      const middle = at(mix(inner, outer, 0.45), mix(low, floor, 0.33));
      concrete.add(at(inner, low), middle, 1.15, 0.2, color);
      concrete.add(middle, at(outer - 0.5, floor - 1.15), 1.35, 0.2, color);
    });

    // Columns and dark recess below the slats.
    const ground = level ? TERRACES[level - 1].floor : 0;
    const depth = level ? 1 : 4.4;
    for (const t of columns) {
      const foot = back + (level ? 7.4 : 9);
      const top = mix(low, floor, 0.3);
      concrete.add(kit.at(t, foot, ground), kit.at(t, foot, top), 1.1, depth, COLOR.column);
    }
    addRing(
      [
        [back + 0.4, ground],
        [back + 0.4, low + 0.2],
        [inner + 0.2, low],
      ],
      level ? materials.redPanel : materials.darkWall,
    );
  });
}

/** Between the last terrace and the roof: blue boxes, posts, and daylight above the last rows. */
function addUpperFacade(kit, back, eaves) {
  const { curve, materials, steel } = kit;
  const { floor } = TERRACES[2];
  const perimeter = curve.perimeter(back);
  const boxes = 14;
  for (let i = 0; i < boxes; i++) {
    const [from, to] = [(i + 0.08) / boxes, (i + 0.86) / boxes];
    const at = (u, offset, y) =>
      kit.at(curve.fromArcLength(mix(from, to, u) * perimeter, back), back + offset, y);
    const [low, high] = [floor, floor + 4.6];
    const options = { columns: 12 };
    kit.addGrid(materials.blueEdge, (u, v) => at(u, 8.4, mix(low, high, v)), options);
    kit.addGrid(materials.blueEdge, (u, v) => at(u, mix(1, 8.4, v), high), options);
    for (const u of [0, 1]) {
      kit.addGrid(materials.blueEdge, (share, v) => at(u, mix(1, 8.4, share), mix(low, high, v)));
    }
  }
  for (const t of evenPositions(curve, back, 60)) {
    steel.add(kit.at(t, back, eaves), kit.at(t, back + 0.6, eaves + 4.6), 0.5, 0.5, COLOR.post);
  }
}

/** Flat ring of solar panels with a deep blue edge. */
function addRoofRing(kit, back, eaves) {
  const { curve, materials, steel } = kit;
  const around = evenPositions(curve, back, 200);
  const [outer, inner] = [back + RING.outer, back + RING.inner];
  const [low, high] = [eaves + RING.outerRise, eaves + RING.innerRise];
  kit.addSweep(
    around,
    [
      [outer - 0.6, low + 0.9],
      [inner, high + 0.6],
    ],
    materials.solarRing,
  );
  // Pale underside above the last rows, blue outside.
  kit.addSweep(
    around,
    [
      [inner, high + 0.6],
      [inner, high - 0.7],
      [back + 1, mix(low, high, 0.6) - 1],
    ],
    materials.paleSoffit,
  );
  kit.addSweep(
    around,
    [
      [back + 1, mix(low, high, 0.6) - 1],
      [outer - 3, low - 1.3],
      [outer, low - 0.6],
      [outer - 0.6, low + 0.9],
    ],
    materials.blueEdge,
  );
  // Joints between the panels.
  for (const t of evenPositions(curve, back, 72)) {
    steel.add(
      kit.at(t, outer - 0.8, low + 0.95),
      kit.at(t, inner, high + 0.65),
      0.14,
      0.08,
      0x8896ad,
    );
  }
}

/** Point of an oval, in the direction of a position of the seat curve. */
function ovalPoint({ halfLength, halfWidth, height }, angle, factor = 1) {
  return [Math.cos(angle) * halfLength * factor, height, Math.sin(angle) * halfWidth * factor];
}

/** Canvas folds: `fold` counts them around the roof, `v` goes from the solar ring to the opening. */
function canvasPoint({ curve }, back, eaves, fold, v) {
  const angle = (fold / FOLDS) * Math.PI * 2;
  const offset = back + RING.inner;
  const t = positionAtAngle(curve, angle, offset);
  const [x, z] = curve.pointAt(t, offset);
  const [topX, topY, topZ] = ovalPoint(TOP_OVAL, angle);
  const low = eaves + RING.innerRise;
  // The canvas gets steeper towards the opening.
  const rise = v ** 1.45;
  return [mix(x, topX, v), mix(low, topY, rise), mix(z, topZ, v)];
}

/** Position of the curve seen from the centre spot in the direction of a point of the oval. */
function positionAtAngle(curve, angle, offset) {
  const [x, , z] = ovalPoint(TOP_OVAL, angle, 1);
  const wanted = Math.atan2(z, x);
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < 480; i++) {
    const t = (i / 480) * 8;
    const [pointX, pointZ] = curve.pointAt(t, offset);
    const difference = Math.abs(
      Math.atan2(
        Math.sin(Math.atan2(pointZ, pointX) - wanted),
        Math.cos(Math.atan2(pointZ, pointX) - wanted),
      ),
    );
    if (difference < bestDistance) [best, bestDistance] = [t, difference];
  }
  return best;
}

function addCanvas(kit, back, eaves) {
  const { materials, steel } = kit;
  const rows = 8;
  // Ridges at whole numbers of folds, valleys half-way.
  const edges = Array.from({ length: FOLDS * 2 + 1 }, (_, i) =>
    Array.from({ length: rows }, (__, j) => {
      const v = j / (rows - 1);
      const [x, y, z] = canvasPoint(kit, back, eaves, i / 2, v);
      const depth = i % 2 ? 3.8 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.06)) : 0;
      return [x, y - depth, z];
    }),
  );
  kit.addGrid(
    materials.foldedCanvas,
    (u, v) => edges[Math.round(u * FOLDS * 2)][Math.round(v * (rows - 1))],
    { columns: FOLDS * 2 + 1, rows, castShadow: false, receiveShadow: false },
  );

  // Cables: one above each ridge, and one below that holds the low oval.
  for (let i = 0; i < FOLDS; i++) {
    const angle = (i / FOLDS) * Math.PI * 2;
    const ridge = edges[i * 2];
    for (let j = 0; j < rows - 1; j++) steel.add(ridge[j], ridge[j + 1], 0.12, 0.12, COLOR.cable);
    const [x, y, z] = ridge[0];
    const low = ovalPoint(LOW_OVAL, angle);
    steel.add([x, y - 1.6, z], low, 0.14, 0.14, COLOR.cable);
    for (const share of [0.35, 0.7]) {
      const foot = [mix(x, low[0], share), mix(y - 1.6, low[1], share), mix(z, low[2], share)];
      const j = Math.round(share * (rows - 1) * 0.86);
      steel.add(foot, ridge[j], 0.07, 0.07, COLOR.cable);
    }
  }
}

/** Low walkway ring, white ring of the opening, and the slanted struts in between. */
function addOvalRings(kit) {
  const { steel, materials } = kit;
  const parts = 128;
  const at = (oval, i, lift = 0, factor = 1) => {
    const [x, y, z] = ovalPoint(oval, (i / parts) * Math.PI * 2, factor);
    return [x, y + lift, z];
  };
  for (let i = 0; i < parts; i++) {
    for (const [lift, factor, size] of [
      [0, 1, 0.8],
      [0.2, 0.965, 0.5],
      [-1.5, 0.985, 0.35],
      [1.3, 0.965, 0.1],
      [1.3, 1, 0.1],
    ]) {
      steel.add(
        at(LOW_OVAL, i, lift, factor),
        at(LOW_OVAL, i + 1, lift, factor),
        size,
        size,
        COLOR.walkway,
      );
    }
    if (i % 4 === 0) {
      steel.add(at(LOW_OVAL, i, 0.2, 0.98), at(TOP_OVAL, i, -0.6), 0.55, 1.1, COLOR.strut);
    }
    if (i % 2 === 0) kit.addLamp(at(LOW_OVAL, i + 0.5, -0.5, 1.01));
  }
  const ringPoint = (i, factor, lift) => at(TOP_OVAL, i * parts, lift, factor);
  const options = { columns: parts + 1, receiveShadow: false };
  kit.addGrid(materials.roofEdge, (u, v) => ringPoint(u, mix(1.03, 0.95, v), 0.5), options);
  kit.addGrid(materials.roofEdge, (u, v) => ringPoint(u, 0.95, mix(0.5, -1.4, v)), options);
  kit.addGrid(materials.roofEdge, (u, v) => ringPoint(u, mix(1.03, 0.95, v), -1.4), options);
}

/** Two storeys of glazed boxes between the second and the third tier. */
function addBoxRing(kit, second) {
  const { curve, materials, steel } = kit;
  const offset = second.backOffset - 0.2;
  const [low, high] = [second.topHeight + 0.4, 30.5];
  const count = 150;
  const positions = evenPositions(curve, offset, count);
  const glass = new TexturedMesh();
  positions.forEach((t, i) => {
    const next = positions[(i + 1) % count];
    const u = (i % 3) / 3;
    glass.quad(
      kit.at(t, offset, low),
      kit.at(next, offset, low),
      kit.at(next, offset, high),
      kit.at(t, offset, high),
      [u, 0],
      [u + 1 / 3, 0],
      [u + 1 / 3, 1],
      [u, 1],
    );
    if (i % 3 === 0) {
      steel.add(kit.at(t, offset - 0.2, low), kit.at(t, offset - 0.2, high), 0.35, 0.4, 0x2c2430);
    }
  });
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
}

/** Three large screens hung inside the low oval, leaning towards the pitch. */
function addScreenPanels(kit) {
  const { materials } = kit;
  const [width, height] = [26, 9];
  for (const angle of [0, Math.PI, -Math.PI / 2]) {
    const [x, y, z] = ovalPoint(LOW_OVAL, angle, 0.93);
    const group = new THREE.Group();
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(width, height), materials.screen);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.8, height + 1.4, 0.7),
      materials.blackPanel,
    );
    frame.position.set(0, 0.3, -0.4);
    group.add(picture, frame);
    group.position.set(x, y + height / 2 - 1, z);
    group.lookAt(0, y + height / 2 - 1 - Math.hypot(x, z) * 0.28, 0);
    kit.root.add(group);
  }
}
