import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { convexOffsets, standOutline, sweepOutline } from '../../roofs/stand-outline.js';

/*
 * From an aerial picture and a view of the inside: an oval roof of grey metal with a glass ring
 * around the opening, carried by a ring of cables and white struts. Outside, a skin of grey and
 * white panels that rises in the South above a tall glass front with two columns like trees.
 */
const COUNT = 288;
/** Profile of the roof: [share between the ring and the outer edge, height]. */
const RING = { height: 39.6, cables: 35.2 };
const TOP = [
  [0, 0],
  [0.35, 2.2],
  [0.7, 3.4],
  [0.94, 3.2],
];
const OPENING = { offset: 2.5, height: 38, glass: 14, southGlass: 22 };
const EDGE_HEIGHT = 41;
/** Position of the middle of the South stand. */
const SOUTH = 2.5;
const COLOR = { white: 0xe9ebec, grey: 0x9a9da2, seam: 0x4c4b4a, frame: 0x3f5558, lamp: 0xdfe2e4 };

const smooth = (value) => {
  const share = Math.min(1, Math.max(0, value));
  return share * share * (3 - 2 * share);
};
/** 0 in the middle of the South stand, 4 on the other side. */
const awayFromSouth = (t) => Math.abs(((t - SOUTH + 12) % 8) - 4);

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const shape = createShape(bowl.stadium);
  addSheets(kit, shape);
  addRibs(kit, shape);
  addCableRing(kit, shape);
  addSkin(kit, shape);
  addTrees(kit, shape);
  kit.finish({ lampWidth: 1.1 });
}

/** Offsets of the parts of the roof, for each position of the outline. */
function createShape(stadium) {
  const outline = standOutline(stadium, { count: COUNT, smoothing: 10 });
  const convex = convexOffsets(outline);
  // Rounded a second time, so that the oval has no corner left.
  const reach = 9;
  const edge = convex.map((_, i) => {
    let sum = 0;
    for (let k = -reach; k <= reach; k++) sum += convex[(i + k + COUNT) % COUNT];
    return sum / (2 * reach + 1) + 7;
  });
  const ring = outline.positions.map((t) => {
    const isSouth = 1 - smooth((awayFromSouth(t) - 0.4) / 1.2);
    return OPENING.offset + mix(OPENING.glass, OPENING.southGlass, isSouth);
  });
  /** Bottom of the panels: high above the glass front, low elsewhere. */
  const panelBottom = outline.positions.map((t) =>
    mix(32, 8, smooth((awayFromSouth(t) - 0.5) / 1.3)),
  );
  return { outline, edge, ring, panelBottom };
}

const roofProfile = ({ ring, edge }, index, lift = 0) =>
  TOP.map(([share, rise]) => [mix(ring[index], edge[index], share), RING.height + rise + lift]);

function addSheets(kit, shape) {
  const { materials } = kit;
  const { outline, ring, edge } = shape;
  const add = (profileAt, material, options) =>
    kit.addSurface(sweepOutline(outline, profileAt), material, options);
  const isUnder = { castShadow: false };
  const isTop = { receiveShadow: false };
  add((i) => roofProfile(shape, i, 0.8), materials.ribbedMetal, isTop);
  add((i) => roofProfile(shape, i), materials.paleSoffit, isUnder);
  // Rounded edge of bright metal.
  add(
    (i) => [
      [mix(ring[i], edge[i], 0.94), RING.height + 4],
      [edge[i] - 1.2, RING.height + 3.6],
      [edge[i] + 0.8, RING.height + 2.4],
      [edge[i] + 1.4, EDGE_HEIGHT - 1],
    ],
    materials.brightMetal,
    isTop,
  );
  add(
    (i) => [
      [OPENING.offset, OPENING.height],
      [ring[i], RING.height + 0.4],
    ],
    materials.roofGlass,
    isUnder,
  );
  add(
    (i) => [
      [ring[i], RING.height - 0.6],
      [ring[i], RING.height + 1.1],
    ],
    materials.brightMetal,
  );
}

/** Seams of the metal roof, seen from both sides, and the white grid of the glass ring. */
function addRibs(kit, shape) {
  const { steel } = kit;
  const { outline, ring } = shape;
  const { positions } = outline;
  const at = (i, [offset, y]) => kit.at(positions[i % COUNT], offset, y);
  for (let i = 0; i < COUNT; i += 6) {
    const above = roofProfile(shape, i, 1);
    const below = roofProfile(shape, i, -0.2);
    for (let k = 0; k + 1 < TOP.length; k++) {
      steel.add(at(i, above[k]), at(i, above[k + 1]), 0.5, 0.35, COLOR.grey);
      steel.add(at(i, below[k]), at(i, below[k + 1]), 0.3, 0.3, COLOR.seam);
      const next = roofProfile(shape, (i + 6) % COUNT, -0.2);
      if (k) steel.add(at(i, below[k]), at(i + 6, next[k]), 0.22, 0.22, COLOR.seam);
    }
  }
  const glassPoint = (i, share, lift = 0.1) =>
    at(i, [
      mix(OPENING.offset, ring[i % COUNT], share),
      mix(OPENING.height, RING.height + 0.4, share) + lift,
    ]);
  for (let i = 0; i < COUNT; i += 3) {
    steel.add(glassPoint(i, 0), glassPoint(i, 1), 0.2, 0.34, COLOR.white);
    for (const share of [0, 0.2, 0.4, 0.6, 0.8]) {
      const size = share ? 0.14 : 0.7;
      steel.add(glassPoint(i, share), glassPoint(i + 3, share), size, size, COLOR.white);
    }
  }
}

/** Ring of cables under the roof, with the struts and the floodlights that it carries. */
function addCableRing(kit, shape) {
  const { steel, curve } = kit;
  const { outline, ring } = shape;
  const { positions } = outline;
  const at = (i, offset, y) => kit.at(positions[i % COUNT], offset, y);
  const step = 6;
  for (let i = 0; i < COUNT; i += step) {
    const next = (i + step) % COUNT;
    for (const [out, lift] of [
      [0, 0],
      [0.5, 0],
      [0, 0.6],
      [0.5, 0.6],
    ]) {
      steel.add(
        at(i, ring[i] + out, RING.cables + lift),
        at(next, ring[next] + out, RING.cables + lift),
        0.16,
        0.16,
        COLOR.seam,
      );
    }
    const node = at(i, ring[i] + 0.2, RING.cables + 0.3);
    steel.add(at(i, ring[i] - 0.7, RING.cables + 0.3), at(i, ring[i] + 1, RING.cables + 0.3), 1.1);
    steel.add(node, at(i, OPENING.offset + 1, OPENING.height - 0.2), 0.42, 0.42, COLOR.white);
    steel.add(node, at(i, ring[i] + 0.4, RING.height), 0.34, 0.34, COLOR.white);
    const [offset, height] = roofProfile(shape, i, -0.4)[2];
    steel.add(node, at(i, offset, height), 0.16, 0.16, COLOR.white);
    const along = curve.arcLength(positions[i], ring[i]);
    for (const shift of [-1.1, 1.1]) {
      const t = curve.fromArcLength(along + shift, ring[i]);
      kit.addLamp(kit.at(t, ring[i] - 0.8, RING.cables - 0.6));
    }
  }
}

/** Panels, and the glass below them that leans inwards. */
function addSkin(kit, shape) {
  const { materials, steel } = kit;
  const { outline, edge, panelBottom } = shape;
  const { positions } = outline;
  /** Distance from the edge of the roof at a height: the skin is widest near the top. */
  const outAt = (y) => 1.6 - 5 * (1 - Math.min(1, y / 34)) ** 1.5;
  const add = (profileAt, material, options, repeat = 1) =>
    kit.addSurface(sweepOutline(outline, profileAt, repeat), material, options);
  const steps = 6;
  add(
    (i) =>
      Array.from({ length: steps + 1 }, (_, k) => {
        const y = mix(panelBottom[i], EDGE_HEIGHT - 0.6, k / steps);
        return [edge[i] + outAt(y), y];
      }),
    materials.greyPanels,
    {},
    12,
  );
  add(
    (i) => [
      [edge[i] + outAt(panelBottom[i]), panelBottom[i]],
      [edge[i] + outAt(panelBottom[i]) - 1.6, panelBottom[i] + 0.4],
    ],
    materials.brightMetal,
  );
  add(
    (i) =>
      Array.from({ length: steps + 1 }, (_, k) => {
        const y = (panelBottom[i] * k) / steps;
        return [edge[i] + outAt(y) - 0.7, y];
      }),
    materials.greenGlass,
    { castShadow: false },
  );
  // Behind the last rows: a dark wall, then a band of glass up to the roof.
  const wallTop = 37.2;
  add(
    (i) => [
      [edge[i] - 8.4, 0],
      [edge[i] - 6.4, wallTop],
    ],
    materials.darkWall,
    { castShadow: false },
  );
  add(
    (i) => [
      [edge[i] - 6.4, wallTop],
      [edge[i] - 6, RING.height + 2.8],
    ],
    materials.litGlass,
    { castShadow: false },
    60,
  );

  const at = (i, y) => kit.at(positions[i % COUNT], edge[i % COUNT] + outAt(y) - 0.6, y);
  for (let i = 0; i < COUNT; i += 2) {
    const top = panelBottom[i];
    const parts = Math.max(1, Math.round(top / 8));
    for (let k = 0; k < parts; k++) {
      const [low, high] = [(top * k) / parts, (top * (k + 1)) / parts];
      steel.add(at(i, low), at(i, high), 0.24, 0.4, COLOR.frame);
    }
    for (let y = 4; y < top - 1; y += 4) {
      if (y < panelBottom[(i + 2) % COUNT])
        steel.add(at(i, y), at(i + 2, y), 0.2, 0.3, COLOR.frame);
    }
  }
}

/** Two white columns that branch out behind the glass of the South front. */
function addTrees(kit, shape) {
  const { curve, steel } = kit;
  const { outline, edge } = shape;
  const { positions } = outline;
  const measure = 60;
  const middle = curve.arcLength(SOUTH, measure);
  const indexOf = (t) => {
    let best = 0;
    positions.forEach((position, i) => {
      if (Math.abs(position - t) < Math.abs(positions[best] - t)) best = i;
    });
    return best;
  };
  for (const side of [-1, 1]) {
    const centre = middle + side * 19;
    const base = edge[indexOf(curve.fromArcLength(centre, measure))];
    const at = (shift, out, y) =>
      kit.at(curve.fromArcLength(centre + shift, measure), base + out, y);
    for (const shift of [-1.6, -0.5, 0.5, 1.6]) {
      steel.add(at(shift * 0.8, -5.8, 0), at(shift, -5.2, 14), 0.7, 0.7, COLOR.white);
      steel.add(at(shift, -5.2, 14), at(shift * 3.4, -4, 24), 0.6, 0.6, COLOR.white);
      for (const spread of [2.4, 5.4]) {
        steel.add(
          at(shift * 3.4, -4, 24),
          at(shift * spread * 1.5, -3, 33),
          0.45,
          0.45,
          COLOR.white,
        );
      }
    }
  }
}
