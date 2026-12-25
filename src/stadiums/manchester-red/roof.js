import { evenPositions, sweepAlongCurve } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { standOutline } from '../../roofs/stand-outline.js';

/*
 * From an aerial picture and a view of the inside: pale ribbed roofs carried from above by white
 * tubular lattices, very high in the North and low in the South, with two pairs of grey stair
 * towers at the northern corners.
 */
const INNER_EDGE = 1.6;
/** Height of the white front edge: North, corner, East, corner, South… */
const FRONT_HEIGHTS = [38, 37.4, 36.6, 33, 29.6, 33, 36.6, 37.4];
/** The roof passes above the last rows, and beyond them. */
const HEADROOM = 6.8;
const EDGE_GAP = 4.6;
const MIN_EDGE = 36;

/** White lattices above the roof: height by side, and distance between two of them. */
const LATTICE_HEIGHTS = [6.4, 5, 7.4, 4.4, 2.6, 4.4, 7.4, 5];
const LATTICE_COUNT = 76;
const COLOR = { white: 0xf0f1f1, dark: 0x3b332f, frame: 0xc3c7ca };
const TOWER_CORNERS = [1.5, 7.5];

/** Value of a list of eight at a position of the curve, without any break. */
function around(list, t) {
  const position = (((t - 0.5) % 8) + 8) % 8;
  const index = Math.floor(position);
  const share = (1 - Math.cos((position - index) * Math.PI)) / 2;
  return mix(list[index], list[(index + 1) % 8], share);
}

/** Shape of the roof, measured on the stands. `share` goes from the pitch (0) outwards (1). */
function createShape(stadium) {
  const outline = standOutline(stadium, { count: 360, smoothing: 10 });
  const { curve, positions, backOffset, topHeight, count } = outline;
  const measureOffset = 20;
  const perimeter = curve.perimeter(measureOffset);
  const at = (values) => (t) => {
    const position = (curve.arcLength(t, measureOffset) / perimeter) * count;
    const index = Math.floor(position);
    return mix(values[index % count], values[(index + 1) % count], position - index);
  };
  const edgeAt = at(positions.map((_, i) => Math.max(MIN_EDGE, backOffset[i] + EDGE_GAP)));
  const backHeight = at(positions.map((_, i) => topHeight[i] + HEADROOM));
  return {
    edgeAt,
    offsetAt: (t, share) => mix(INNER_EDGE, edgeAt(t), share),
    heightAt: (t, share) => {
      const front = around(FRONT_HEIGHTS, t);
      // The roof first rises, then becomes flat.
      const rise = Math.sin((Math.min(1, share * 1.15) * Math.PI) / 2);
      return front + (Math.max(front - 1.4, backHeight(t)) - front) * rise;
    },
  };
}

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const shape = createShape(bowl.stadium);
  kit.shape = shape;
  const at = (t, share, lift = 0) =>
    kit.at(t, shape.offsetAt(t, share), shape.heightAt(t, share) + lift);
  addSheets(kit);
  addBeams(kit, at);
  addLattices(kit, at);
  addWalls(kit);
  for (const t of TOWER_CORNERS) addStairTowers(kit, t);
  kit.finish({ lampWidth: 1 });
}

function addSheets(kit) {
  const { curve, materials, shape } = kit;
  const positions = evenPositions(curve, 26, 340);
  const add = (shares, lift, material, options) => {
    const profile = (t) =>
      shares.map((share) => [shape.offsetAt(t, share), shape.heightAt(t, share) + lift]);
    kit.addSurface(sweepAlongCurve(curve, positions, profile), material, options);
  };
  const steps = (from, to) => Array.from({ length: 7 }, (_, i) => mix(from, to, i / 6));
  add(steps(0, 0.72), 0.4, materials.paleRoof, { castShadow: false });
  add(steps(0.72, 1), 0.4, materials.opaqueRoof);
  for (const [share, low, high] of [
    [0, -1, 1.1],
    [1, -1, 0.8],
  ]) {
    const edge = (t) =>
      [low, high].map((lift) => [shape.offsetAt(t, share), shape.heightAt(t, share) + lift]);
    kit.addSurface(sweepAlongCurve(curve, positions, edge), materials.roofEdge);
  }
}

/** Dark beams and purlins under the sheets, and the floodlights behind the front edge. */
function addBeams({ curve, steel, ...kit }, at) {
  const count = 88;
  const positions = evenPositions(curve, 22, count);
  const shares = [0.02, 0.14, 0.27, 0.41, 0.56, 0.72, 0.88, 0.99];
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % count];
    shares.forEach((share, i) => {
      steel.add(at(t, share, 0), at(next, share, 0), 0.16, 0.3, COLOR.dark);
      if (i) steel.add(at(t, shares[i - 1], -0.2), at(t, share, -0.2), 0.34, 0.8, COLOR.dark);
    });
    kit.lamps.push(at(t, 0.04, -1.5));
  });
}

/** Tubular lattices above the roof, from the front edge to the outside, and bars between them. */
function addLattices({ curve, steel }, at) {
  const positions = evenPositions(curve, 26, LATTICE_COUNT);
  const bays = 7;
  const top = (t, share) =>
    at(
      t,
      share,
      1 + around(LATTICE_HEIGHTS, t) * Math.sin(Math.PI * Math.min(1, share * 0.86 + 0.06)),
    );
  const low = (t, share) => at(t, share, 0.9);
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % LATTICE_COUNT];
    const along = curve.arcLength(t, 26);
    const [left, right] = [-1.3, 1.3].map((shift) => curve.fromArcLength(along + shift, 26));
    for (let i = 0; i < bays; i++) {
      const [from, middle, to] = [i / bays, (i + 0.5) / bays, (i + 1) / bays];
      for (const side of [left, right]) {
        steel.add(low(side, from), low(side, to), 0.24, 0.24, COLOR.white);
        steel.add(low(side, from), top(t, middle), 0.18, 0.18, COLOR.white);
        steel.add(top(t, middle), low(side, to), 0.18, 0.18, COLOR.white);
      }
      if (i) steel.add(top(t, middle - 1 / bays), top(t, middle), 0.36, 0.36, COLOR.white);
    }
    for (const share of [0.5 / bays, 3.5 / bays, 6.5 / bays]) {
      steel.add(top(t, share), top(next, share), 0.2, 0.2, COLOR.white);
    }
  });
}

/**
 * Walls from the ground to the roof, by part of the stadium: [from, to, bands], a band being
 * [material, share of the height].
 */
const WALLS = [
  // North: slate with red parts.
  [
    -0.42,
    1.42,
    [
      ['brick', 0.08],
      ['slate', 0.5],
      ['redCladding', 0.66],
      ['paleCladding', 1],
    ],
  ],
  // Corner and East: glass under slate.
  [
    1.42,
    3.2,
    [
      ['brick', 0.08],
      ['greenGlass', 0.56],
      ['slate', 0.76],
      ['paleCladding', 1],
    ],
  ],
  // South: low, brick.
  [
    3.2,
    5.8,
    [
      ['brick', 0.42],
      ['paleCladding', 1],
    ],
  ],
  [
    5.8,
    7.58,
    [
      ['brick', 0.08],
      ['greenGlass', 0.4],
      ['slate', 0.76],
      ['paleCladding', 1],
    ],
  ],
];

function addWalls(kit) {
  const { curve, materials, steel, shape } = kit;
  const wallAt = (t) => shape.edgeAt(t) - 1.8;
  const topAt = (t) => shape.heightAt(t, 1) - 0.4;
  const measure = 40;
  const perimeter = curve.perimeter(measure);
  for (const [from, to, bands] of WALLS) {
    const start = curve.arcLength((from + 8) % 8, measure);
    const length = (curve.arcLength(to, measure) - start + perimeter) % perimeter;
    const steps = Math.ceil(length / 2.4);
    const positions = Array.from({ length: steps + 1 }, (_, i) =>
      curve.fromArcLength((start + (length * i) / steps) % perimeter, measure),
    );
    let bottom = 0;
    for (const [name, top] of bands) {
      const [low, high] = [bottom, top];
      const profile = (t) => [low, high].map((share) => [wallAt(t), topAt(t) * share]);
      const geometry = sweepAlongCurve(curve, positions, profile, { closed: false });
      kit.addSurface(geometry, materials[name]);
      bottom = top;
    }
    const inside = (t) => [0, 1].map((share) => [wallAt(t) - 0.6, topAt(t) * share]);
    kit.addSurface(
      sweepAlongCurve(curve, positions, inside, { closed: false }),
      materials.darkWall,
      { castShadow: false },
    );
  }
  for (const t of evenPositions(curve, measure, 104)) {
    const [foot, head] = [0, topAt(t)].map((y) => kit.at(t, wallAt(t) + 0.1, y));
    steel.add(foot, head, 0.24, 0.3, COLOR.frame);
  }

  // Slate and red piers along the North stand.
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 13.4;
    const t = curve.nearest(x, -100);
    const [, z] = curve.pointAt(t, wallAt(t) + 1.6);
    const height = topAt(t);
    const isRed = i % 3 === 0;
    kit.addBox(materials.slate, [4.6, height * 0.56, 4], [x, height * 0.28, z]);
    const top = isRed ? materials.redCladding : materials.paleCladding;
    kit.addBox(top, [4.6, height * 0.2, 4], [x, height * 0.66, z]);
  }
}

/** Two grey blades with a slanted top, on both sides of a glass staircase. */
function addStairTowers(kit, t) {
  const { curve, materials, shape } = kit;
  const measure = 50;
  const centre = curve.arcLength(t, measure);
  const out = shape.edgeAt(t);
  const roof = shape.heightAt(t, 1);
  const at = (shift, away, y) =>
    kit.at(curve.fromArcLength(centre + shift, measure), out + away, y);
  for (const side of [-1, 1]) {
    const [near, far] = [side * 2.4, side * 9];
    const height = (shift, away) => roof + 2 + (away > 0 ? 3 : 0) + (shift === near ? 7 : 0);
    const corners = [
      [near, -3],
      [far, -3],
      [far, 5],
      [near, 5],
    ];
    corners.forEach(([shift, away], i) => {
      const [nextShift, nextAway] = corners[(i + 1) % 4];
      kit.addGrid(materials.paleCladding, (u, v) => {
        const [a, b] = [mix(shift, nextShift, u), mix(away, nextAway, u)];
        return at(a, b, v * mix(height(shift, away), height(nextShift, nextAway), u));
      });
    });
    kit.addGrid(materials.paleCladding, (u, v) => {
      const [a, b] = [mix(near, far, u), mix(-3, 5, v)];
      const inner = mix(height(near, -3), height(near, 5), v);
      return at(a, b, mix(inner, mix(height(far, -3), height(far, 5), v), u));
    });
  }
  kit.addGrid(materials.greenGlass, (u, v) => at(mix(-2.6, 2.6, u), 3.4, v * (roof - 1)));
  for (let floor = 1; floor < 9; floor++) {
    const y = (floor / 9) * (roof - 1);
    kit.steel.add(at(-2.4, 3.5, y), at(2.4, 3.5, y), 0.3, 0.3, COLOR.frame);
  }
}
