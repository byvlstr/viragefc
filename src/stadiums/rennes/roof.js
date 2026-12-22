import { sweepAlongCurve } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { standOutline } from '../../roofs/stand-outline.js';

const LORIENT = 0;
const VILAINE = 2;
const COLOR = { truss: 0x3b3532, purlin: 0x4a423e, post: 0x55585c };

/**
 * From a photo of the inside: one flat dark roof per stand, held from behind and rising slightly
 * towards the pitch. The two long roofs cover the corners; the end ones slide between them, a
 * little higher. `from` and `to` are measured in t from the middle of the side.
 */
const ROOFS = [
  { side: LORIENT, from: -1.02, to: 1.02, clearance: 5.2, front: 0.3, trusses: 26 },
  { side: 1, from: -0.9, to: 0.93, clearance: 7.4, front: 0.3, trusses: 17 },
  { side: VILAINE, from: -1.02, to: 1.02, clearance: 4.2, front: 0.34, trusses: 26 },
  { side: 3, from: -0.93, to: 0.9, clearance: 7.4, front: 0.3, trusses: 17 },
];
const STEPS = 72;
/** How much the front edge is higher than the back, in metres. */
const RISE = 2.2;

const wrap = (t) => ((t % 8) + 8) % 8;

export function buildRoof({ bowl, root, materials }) {
  const { curve, stadium } = bowl;
  const kit = new RoofKit({ curve, root, materials });
  const outline = standOutline(stadium, { count: 360, smoothing: 4 });
  for (const roof of ROOFS) addStandRoof(kit, outline, roof);
  kit.finish();
  return { surroundingsOffset: Math.min(...outline.backOffset) };
}

/** Values of the outline between two positions. */
function measure({ positions, backOffset, topHeight }, from, to) {
  const length = wrap(to - from);
  const inside = positions.flatMap((t, index) => (wrap(t - from) <= length ? [index] : []));
  return {
    back: Math.max(...inside.map((index) => backOffset[index])),
    top: Math.max(...inside.map((index) => topHeight[index])),
  };
}

function addStandRoof(kit, outline, { side, from, to, clearance, front, trusses }) {
  const { materials, steel, curve } = kit;
  const middle = side * 2 + 0.5;
  const at = (fraction) => middle + from + (to - from) * fraction;
  // The middle of the side decides: the corners may be higher or lower.
  const { back, top } = measure(outline, middle - 0.6, middle + 0.6);
  const frontOffset = back * front;
  const backOffset = back + 1.6;
  const underside = (offset) =>
    top + clearance + ((backOffset - offset) / (backOffset - frontOffset)) * RISE;
  const thickness = (offset) => 0.7 + ((offset - frontOffset) / (backOffset - frontOffset)) * 0.7;

  const positions = Array.from({ length: STEPS + 1 }, (_, i) => wrap(at(i / STEPS)));
  const offsets = Array.from(
    { length: 7 },
    (_, i) => frontOffset + ((backOffset - frontOffset) * i) / 6,
  );
  const open = { closed: false };
  const upper = offsets.map((offset) => [offset, underside(offset) + thickness(offset)]);
  const lower = offsets.map((offset) => [offset, underside(offset)]);
  const frontHeight = underside(frontOffset);
  const backHeight = underside(backOffset);
  const frontEdge = [
    [frontOffset + 0.1, frontHeight - 0.5],
    [frontOffset - 0.3, frontHeight - 0.5],
    [frontOffset - 0.3, frontHeight + 0.85],
    [frontOffset + 0.1, frontHeight + 0.85],
  ];
  kit.addSweep(positions, upper, materials.cladding, { ...open, receiveShadow: false });
  kit.addSweep(positions, lower, materials.brownUnderside, { ...open, castShadow: false });
  kit.addSweep(positions, frontEdge, materials.darkWall, { ...open, castShadow: false });
  addRearFacade(kit, positions, { side, top, backOffset, backHeight });

  // Closed ends.
  for (const t of [positions[0], positions[STEPS]]) {
    for (let k = 0; k < offsets.length - 1; k++) {
      const height = (offset) => underside(offset) + thickness(offset) / 2;
      const start = kit.at(t, offsets[k], height(offsets[k]));
      const end = kit.at(t, offsets[k + 1], height(offsets[k + 1]));
      steel.add(start, end, 0.35, 1.5, COLOR.truss);
    }
  }

  // Trusses under the roof, deeper at the back, with purlins between them.
  const depth = (offset) => 0.9 + ((offset - frontOffset) / (backOffset - frontOffset)) * 2;
  const chord = (t, offset, drop) => kit.at(t, offset, underside(offset) - drop);
  for (let i = 0; i <= trusses; i++) {
    const t = wrap(at((i + 0.02) / (trusses + 0.04)));
    for (let k = 0; k < offsets.length - 1; k++) {
      const start = offsets[k];
      const end = offsets[k + 1];
      const [startDrop, endDrop] = k % 2 ? [0.2, depth(end)] : [depth(start), 0.2];
      steel.add(chord(t, start, 0.2), chord(t, end, 0.2), 0.28, 0.35, COLOR.truss);
      steel.add(chord(t, start, depth(start)), chord(t, end, depth(end)), 0.3, 0.3, COLOR.truss);
      steel.add(chord(t, start, startDrop), chord(t, end, endDrop), 0.2, 0.2, COLOR.truss);
    }
    steel.add(kit.at(t, back + 0.9, 0), kit.at(t, back + 0.9, backHeight), 0.5, 0.5, COLOR.post);
  }
  for (const offset of offsets.slice(1, -1)) {
    for (let i = 0; i < STEPS; i++) {
      const start = chord(positions[i], offset, 0.15);
      const end = chord(positions[i + 1], offset, 0.15);
      steel.add(start, end, 0.18, 0.25, COLOR.purlin);
    }
  }

  // Floodlights along the front edge.
  const length = Math.abs(curve.arcLength(wrap(at(1)), 20) - curve.arcLength(wrap(at(0)), 20));
  const perimeter = curve.perimeter(20);
  const roofLength = side === LORIENT ? perimeter - length : length;
  const lampCount = Math.round(roofLength / 5);
  for (let i = 0; i < lampCount; i++) {
    kit.addLamp(kit.at(wrap(at((i + 0.5) / lampCount)), frontOffset + 0.6, frontHeight - 0.8));
  }
}

/** The Lorient facade is a translucent skin that glows red; the others are plain cladding. */
function addRearFacade(kit, positions, { side, top, backOffset, backHeight }) {
  const { curve, materials } = kit;
  const surface = (profile, material) => {
    const geometry = sweepAlongCurve(curve, positions, () => profile, { closed: false });
    kit.addSurface(geometry, material);
  };
  const isLorient = side === LORIENT;
  const baseHeight = isLorient ? 5 : top * 0.45;
  const base = [
    [backOffset, 0],
    [backOffset, baseHeight],
  ];
  const skin = [
    [backOffset, baseHeight],
    [backOffset, backHeight + 1.4],
  ];
  surface(base, isLorient ? materials.darkGlass : materials.wall);
  surface(skin, isLorient ? materials.redPolycarbonate : materials.cladding);
}
