import { pointAbove, scaleU, smoothProfile } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { addRibs, standOutline, sweepOutline } from '../../roofs/stand-outline.js';

const TAU = Math.PI * 2;
/** Points along the cross-section; the first ones are glazed, the others perforated. */
const PROFILE_PARTS = 30;
const GLAZED_PARTS = 7;
const MULLION_COUNT = 148;
const BEAM_COUNT = 74;

/** From a photo: wavy shell of perforated grey concrete, dark glass around the opening. */
export function buildRoof({ bowl, root, materials }) {
  const { curve, stadium } = bowl;
  const kit = new RoofKit({ curve, root, materials });
  const { steel } = kit;
  const outline = standOutline(stadium, { count: 296, smoothing: 17 });
  const { count, positions, backOffset } = outline;

  const profiles = positions.map((t, index) => {
    const angle = (index / count) * TAU;
    const back = backOffset[index];
    const top =
      outline.topHeight[index] + 1.8 * Math.sin(angle * 3 + 0.8) + 1.2 * Math.sin(angle * 5 + 2);
    const points = [
      [-2.5, top + 5.6],
      [back * 0.28, top + 7.9],
      [back * 0.66, top + 8.6],
      [back + 1.5, top + 6],
      [back + 6.4, top - 0.5],
      [back + 8.4, top * 0.5],
      [back + 7, 3.6],
    ];
    return smoothProfile(points, PROFILE_PARTS);
  });
  const glazed = (index) => profiles[index].slice(0, GLAZED_PARTS + 1);
  const lowered = (profile, drop) => profile.map(([offset, height]) => [offset, height - drop]);

  const lattice = sweepOutline(outline, (index) => profiles[index].slice(GLAZED_PARTS));
  scaleU(lattice, MULLION_COUNT);
  const { uv } = lattice.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 17);
  kit.addSurface(lattice, materials.lattice);

  const glass = sweepOutline(outline, (index) => lowered(glazed(index), 0.12));
  kit.addSurface(glass, materials.darkGlass, { castShadow: false });
  const mullion = { width: 0.14, height: 0.14, color: 0x5b636c };
  addRibs(steel, outline, glazed, { count: MULLION_COUNT, ...mullion });
  for (const row of [1, 3, 5, 7]) {
    for (let index = 0; index < count; index++) {
      const next = (index + 1) % count;
      const from = pointAbove(curve, positions[index], ...profiles[index][row]);
      const to = pointAbove(curve, positions[next], ...profiles[next][row]);
      steel.add(from, to, mullion.width, mullion.height, mullion.color);
    }
  }
  addRibs(steel, outline, (index) => lowered(profiles[index], 1), {
    count: BEAM_COUNT,
    stride: 2,
    width: 0.3,
    height: 0.9,
    color: 0xb9bdc1,
  });

  const frontEdge = sweepOutline(outline, (index) => {
    const [offset, height] = profiles[index][0];
    return [
      [offset + 0.1, height - 0.7],
      [offset - 0.35, height - 0.5],
      [offset - 0.35, height + 0.35],
      [offset + 0.2, height + 0.4],
    ];
  });
  kit.addSurface(frontEdge, materials.steel, { castShadow: false });

  // Recessed glazed base.
  const base = sweepOutline(outline, (index) => [
    [backOffset[index] + 6, 0],
    [backOffset[index] + 6, 4.2],
  ]);
  kit.addSurface(base, materials.darkGlass);
  const post = (index) => [
    [backOffset[index] + 6.1, 0],
    [backOffset[index] + 6.1, 4.4],
  ];
  addRibs(steel, outline, post, {
    count: MULLION_COUNT,
    width: 0.22,
    height: 0.22,
    color: 0x8a9096,
  });

  for (let i = 0; i < BEAM_COUNT; i++) {
    const index = Math.round((i * count) / BEAM_COUNT) % count;
    kit.addLamp(kit.at(positions[index], -1.3, profiles[index][0][1] - 1));
  }
  kit.finish();
  return { surroundingsOffset: Math.min(...backOffset) };
}
