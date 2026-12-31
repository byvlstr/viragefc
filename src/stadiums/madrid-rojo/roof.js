import { evenPositions, scaleU, sweepAlongCurve, TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * A wheel lying on the stands: a double ring of steel outside, a double ring of cables inside, and
 * 96 folds of white canvas in between. Its engineers give 286 x 248 m, 57 m between the rings and
 * 45 to 57 m above the pitch; the rest comes from pictures. Metres everywhere.
 */
const FOLDS = 96;
const TAU = Math.PI * 2;
/** Centre of the roof: the Oeste stand is deeper than the others. */
const CENTRE_Z = 4;

/** Ovals seen from above: half of their length and width, and how square they are. */
const EDGE = { halfLength: 143, halfWidth: 124, exponent: 2.3 };
const CREASE = { halfLength: 131.5, halfWidth: 113.5, exponent: 2.3 };
const SOFFIT = { halfLength: 126, halfWidth: 108, exponent: 2.3 };
const INNER = { halfLength: 74.5, halfWidth: 55.5, exponent: 2.05 };
/** The outer ring is higher along the touchlines. */
const CREASE_HEIGHT = { ends: 49.6, sides: 55 };
const EDGE_DROP = 9;
/** Distance between the two steel rings, and height of the two cable rings. */
const CREASE_FOLD = 1.6;
const DRUM = { low: 44.6, high: 51 };

/**
 * 360° screen on the inner ring, installed in 2025: 404 m around at the top, 417 m at the bottom,
 * 4.4 m high. It shows the match in the middle of each side, and adverts in between.
 */
const RIBBON = { low: 45.4, high: 49.8, lowReach: 1.1, highReach: -1 };
const PANES = 52;
const MATCH_PANES = 3;
/** Adverts of the led texture for one pane. */
const ADVERT_SHARE = 1 / 6;

const COLOR = { cable: 0x7f8286, steel: 0xe8e8e6, slot: 0x8d8a85, column: 0xc9c6bf };

/** Point of an oval, `reach` metres outside it. */
function ovalPoint({ halfLength, halfWidth, exponent }, angle, height, reach = 0) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const bend = (value) => Math.sign(value) * Math.abs(value) ** (2 / exponent);
  return [(halfLength + reach) * bend(cos), height, CENTRE_Z + (halfWidth + reach) * bend(sin)];
}

const creaseHeight = (angle) => mix(CREASE_HEIGHT.ends, CREASE_HEIGHT.sides, Math.sin(angle) ** 2);

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addCanvas(kit);
  addDrum(kit);
  addRibbon(kit);
  addBoxGlass(kit, bowl);
  addRingEnds(kit, bowl);
  addFacade(kit, bowl);
  kit.finish({ lampWidth: 1.6 });
}

/**
 * Cables cross each other: one goes from the upper steel ring to the lower cable ring, the next one
 * the other way round. The canvas is folded at both ends and flat half-way.
 */
function addCanvas(kit) {
  const { materials, steel } = kit;
  const angleOf = (fold) => (fold / FOLDS) * TAU;
  const sign = (fold) => (fold % 2 ? -1 : 1);
  const crease = (fold) => {
    const angle = angleOf(fold);
    return ovalPoint(CREASE, angle, creaseHeight(angle) + sign(fold) * CREASE_FOLD);
  };
  const inner = (fold) =>
    ovalPoint(INNER, angleOf(fold), fold % 2 ? DRUM.high : DRUM.low, fold % 2 ? 0.6 : 2);
  const edge = (fold) => {
    const angle = angleOf(fold);
    return ovalPoint(EDGE, angle, creaseHeight(angle) - EDGE_DROP);
  };
  const surface = (from, to, rows) =>
    kit.addGrid(
      materials.foldedRoof,
      (u, v) => {
        const fold = Math.round(u * FOLDS);
        const [a, b] = [from(fold), to(fold)];
        return a.map((value, axis) => mix(value, b[axis], v));
      },
      { columns: FOLDS + 1, rows, receiveShadow: false },
    );
  surface(crease, inner, 5);
  surface(crease, edge, 3);

  for (let fold = 0; fold < FOLDS; fold++) {
    const [outside, inside] = [crease(fold), inner(fold)];
    steel.add([outside[0], outside[1] - 0.25, outside[2]], inside, 0.24, 0.24, COLOR.cable);
    steel.add(crease(fold), crease(fold + 1), 0.35, 0.35, COLOR.steel);
  }

  // Underside of the overhang, and the red line at the foot of the roof.
  const options = { columns: FOLDS + 1, castShadow: false };
  const below = (angle, oval, drop, reach) =>
    ovalPoint(oval, angle, creaseHeight(angle) - drop, reach);
  const between = (from, to) => (u, v) => {
    const [a, b] = [from(u * TAU), to(u * TAU)];
    return a.map((value, axis) => mix(value, b[axis], v));
  };
  kit.addGrid(
    materials.foldedRoof,
    between(
      (angle) => below(angle, EDGE, EDGE_DROP + 0.7),
      (angle) => below(angle, SOFFIT, 4.4),
    ),
    options,
  );
  kit.addGrid(
    materials.redPaint,
    between(
      (angle) => below(angle, EDGE, EDGE_DROP - 0.05, 0.12),
      (angle) => below(angle, EDGE, EDGE_DROP + 0.7, 0),
    ),
    options,
  );
}

/** Inner ring: a slatted white drum between the two rings of cables, with the floodlights below. */
function addDrum(kit) {
  const { materials, steel } = kit;
  const band = (material, [lowReach, low], [highReach, high]) =>
    kit.addGrid(
      material,
      (u, v) => ovalPoint(INNER, u * TAU, mix(low, high, v), mix(lowReach, highReach, v)),
      { columns: 161, castShadow: false },
    );
  band(materials.foldedRoof, [2, DRUM.low], [-0.2, DRUM.high]);
  band(materials.foldedRoof, [-0.6, DRUM.low - 0.4], [2.2, DRUM.low - 0.1]);
  band(materials.foldedRoof, [-1.6, DRUM.high], [0.8, DRUM.high + 0.2]);
  const slats = 320;
  for (let i = 0; i < slats; i++) {
    const angle = (i / slats) * TAU;
    steel.add(
      ovalPoint(INNER, angle, DRUM.low, 2.3),
      ovalPoint(INNER, angle, DRUM.high, 0.2),
      0.12,
      0.4,
      COLOR.steel,
    );
    if (i % 4 === 0) kit.addLamp(ovalPoint(INNER, angle, DRUM.low - 0.7, 1.4));
  }
}

function addRibbon(kit) {
  const { materials } = kit;
  const [match, adverts] = [new TexturedMesh(), new TexturedMesh()];
  // Panes have the same length: the angle of the oval would make them narrower at the corners.
  const angles = evenAngles(PANES);
  const perSide = PANES / 4;
  for (let pane = 0; pane < PANES; pane++) {
    // The middle of the first side is in the middle of a pane.
    const [from, to] = [angles(pane - 0.5), angles(pane + 0.5)];
    const place = (pane + Math.floor(MATCH_PANES / 2)) % perSide;
    const isMatch = place < MATCH_PANES;
    const advert = place - MATCH_PANES;
    const [start, end] = isMatch ? [0, 1] : [advert * ADVERT_SHARE, (advert + 1) * ADVERT_SHARE];
    const low = (angle) => ovalPoint(INNER, angle, RIBBON.low, RIBBON.lowReach);
    const high = (angle) => ovalPoint(INNER, angle, RIBBON.high, RIBBON.highReach);
    (isMatch ? match : adverts).quad(
      low(from),
      low(to),
      high(to),
      high(from),
      [start, 0],
      [end, 0],
      [end, 1],
      [start, 1],
    );
  }
  const flat = { castShadow: false, receiveShadow: false };
  kit.addSurface(match.toGeometry(), materials.screen, flat);
  kit.addSurface(adverts.toGeometry(), materials.led, flat);
}

/** Function that gives the angle after `share` of `count` equal steps around the inner oval. */
function evenAngles(count) {
  const steps = 2880;
  const lengths = [0];
  let previous = ovalPoint(INNER, 0, 0);
  for (let i = 1; i <= steps; i++) {
    const point = ovalPoint(INNER, (i / steps) * TAU, 0);
    lengths.push(lengths[i - 1] + Math.hypot(point[0] - previous[0], point[2] - previous[2]));
    previous = point;
  }
  return (step) => {
    const wanted = (((step / count) % 1) + 1) % 1;
    const index = lengths.findIndex((length) => length >= wanted * lengths[steps]);
    return (index / steps) * TAU;
  };
}

/** Lit windows of the boxes, behind their two rows of seats. */
function addBoxGlass(kit, bowl) {
  const [, , balcony, upper] = bowl.stadium.sections;
  const offset = balcony.backOffset + 0.4;
  const positions = evenPositions(kit.curve, offset, 220);
  const low = balcony.heightAt(balcony.rowCount);
  const profile = [
    [offset, low],
    [offset, upper.baseHeight - 0.9],
  ];
  const glass = sweepAlongCurve(kit.curve, positions, () => profile);
  scaleU(glass, Math.round(kit.curve.perimeter(offset) / 7));
  kit.addSurface(glass, kit.materials.boxes, { castShadow: false });
}

/** Ends of the upper ring, on both sides of the Oeste stand: [last t, first t]. */
function ringEnds(ring) {
  const spans = ring.frontSpans;
  let widest = 1;
  const gapBefore = (i) => spans[i][0] - spans[i - 1][1];
  for (let i = 2; i < spans.length; i++) if (gapBefore(i) > gapBefore(widest)) widest = i;
  return [ring.toT(spans[widest - 1][1]), ring.toT(spans[widest][0])];
}

/** Both ends of the upper Oeste stand. */
function oesteEnds(stand) {
  const spans = stand.frontSpans;
  return [stand.toT(spans[0][0]), stand.toT(spans[spans.length - 1][1])];
}

/** Next to each screen, a concrete wall climbs from the balcony to a tower; plain walls opposite. */
function addRingEnds(kit, bowl) {
  const [, , , ring, oeste] = bowl.stadium.sections;
  const { concrete, materials } = kit;
  const front = ring.offset - 0.3;
  const low = ring.baseHeight - 1.4;
  const wall = (t, back, heightAt) =>
    kit.addGrid(
      materials.paleConcrete,
      (u, v) => {
        const offset = mix(front, back, u);
        return kit.at(t, offset, mix(low, heightAt(offset), v));
      },
      { columns: 12 },
    );
  ringEnds(ring).forEach((end, i) => {
    const t = end + (i ? -0.012 : 0.012);
    wall(t, 53, (offset) => mix(ring.baseHeight + 1, 45.4, (offset - front) / (53 - front)));
    concrete.add(kit.at(t, front, low + 2), kit.at(t, 53, 45.4), 1.1, 0.7, COLOR.column);
    concrete.add(kit.at(t, 54, 0), kit.at(t, 54, 46.6), 3, 1.6, COLOR.column);
  });
  oesteEnds(oeste).forEach((end, i) => {
    const t = end + (i ? 0.012 : -0.012);
    wall(t, 56, (offset) => oeste.heightAt((offset - oeste.offset) / oeste.rowDepth) + 1.2);
  });
}

/** Back of the Oeste stand, which stands out from the oval: [x, z], then its height. */
const OESTE_WALL = [
  [87, 99],
  [62, 113.6],
  [-62, 113.6],
  [-87, 99],
];
const WALL = { offset: 60, high: 40.4, oesteHigh: 44, cornerHigh: 29 };
const SLOT = { length: 2.4, spacing: 5.2, rise: 3.1 };

/** Pale walls with rows of narrow slots, and red doors at the foot of the stands. */
function addFacade(kit, bowl) {
  const { curve, materials } = kit;
  const [, , , ring] = bowl.stadium.sections;
  const [from, to] = ringEnds(ring);

  // Behind the lower tiers, where nothing stands above them.
  kit.addSweep(
    evenPositions(curve, 40, 160),
    [
      [40, 0],
      [40, 27.4],
    ],
    materials.paleConcrete,
  );

  // Around the ring: from one end to the other, by the Este side.
  const length = curve.perimeter(WALL.offset);
  const start = curve.arcLength(to, WALL.offset);
  const width = curve.arcLength(from, WALL.offset) - start + length;
  addWall(kit, WALL.high, width, (distance, height, reach) =>
    kit.at(
      curve.fromArcLength((start + distance) % length, WALL.offset),
      WALL.offset + reach,
      height,
    ),
  );

  const corner = (t) => {
    const [x, , z] = kit.at(t, WALL.offset, 0);
    return [x, z];
  };
  const line = [corner(from), ...OESTE_WALL, corner(to)];
  const edges = line.slice(1).map(([x, z], i) => {
    const [fromX, fromZ] = line[i];
    const size = Math.hypot(x - fromX, z - fromZ);
    return { x: fromX, z: fromZ, size, along: [(x - fromX) / size, (z - fromZ) / size] };
  });
  edges.forEach(({ x, z, size, along }, i) => {
    const at = (distance, height, reach) => [
      x + along[0] * distance - along[1] * -reach,
      height,
      z + along[1] * distance - along[0] * reach,
    ];
    // The corners stay low: the sky shows between the ring and the Oeste stand.
    const isCorner = i === 0 || i === edges.length - 1;
    addWall(kit, isCorner ? WALL.cornerHigh : WALL.oesteHigh, size, at);
    if (size > 100) addOesteFront(kit, size, at);
  });
}

/** `at(distance, height, reach)`: point of the wall, `reach` metres in front of it. */
function addWall(kit, high, width, at) {
  const { materials, steel } = kit;
  const columns = Math.max(2, Math.ceil(width / 3));
  kit.addGrid(materials.paleConcrete, (u, v) => at(u * width, v * high, 0), { columns });
  const count = Math.floor(width / SLOT.spacing);
  for (let row = 0; 6 + row * SLOT.rise < high - 2; row++) {
    const height = 6 + row * SLOT.rise;
    for (let i = 0; i < count; i++) {
      const middle = (i + (row % 2 ? 0.75 : 0.25)) * SLOT.spacing;
      steel.add(
        at(middle - SLOT.length / 2, height, 0.02),
        at(middle + SLOT.length / 2, height, 0.02),
        0.12,
        0.3,
        COLOR.slot,
      );
    }
  }
  const doors = Math.floor(width / 15);
  for (let i = 0; i < doors; i++) {
    const middle = ((i + 0.5) / doors) * width;
    kit.addGrid(materials.redPaint, (u, v) => at(middle + (u - 0.5) * 5, v * 3.4, 0.2));
  }
}

/** Long open gallery under the roof, above a plain blue band. */
function addOesteFront(kit, width, at) {
  const { materials } = kit;
  const panel = (material, [left, right], [low, high], reach) =>
    kit.addGrid(material, (u, v) => at(width * mix(left, right, u), mix(low, high, v), reach));
  panel(materials.darkWall, [0.08, 0.92], [37, 41.4], 0.25);
  panel(materials.blueBand, [0.08, 0.92], [32, 36.4], 0.4);
  for (let i = 0; i <= 16; i++) {
    const distance = width * mix(0.08, 0.92, i / 16);
    kit.concrete.add(at(distance, 37, 0.4), at(distance, 41.4, 0.4), 0.6, 0.4, COLOR.column);
  }
}
