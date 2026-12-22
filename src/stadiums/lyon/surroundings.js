import { evenPositions, sweepAlongCurve } from '../../engine/geometry.js';
import { addMesh } from '../../stands/parts.js';

const wrap = (t) => (t + 8) % 8;

/** Raised forecourt, planted islands and grass car parks laid out in arcs. */
export function buildSurroundings({ bowl, root, materials }) {
  const { curve } = bowl;
  const edge = bowl.stadium.tiers[2].backOffset;
  const ring = evenPositions(curve, 90, 220);
  const add = (profile, material, positions) => {
    const geometry = sweepAlongCurve(curve, positions ?? ring, () => profile, {
      closed: !positions,
    });
    addMesh(root, geometry, material);
  };

  const parapet = [
    [edge + 34, 0],
    [edge + 34, 1],
    [edge + 34.5, 1],
    [edge + 34.5, -0.3],
  ];
  const meadow = [
    [edge + 48, -0.03],
    [edge + 110, -0.03],
  ];
  add(parapet, materials.podium);
  add(meadow, materials.meadow);
  for (let i = 0; i < 7; i++) {
    const lane = [
      [edge + 52 + i * 8, -0.01],
      [edge + 55 + i * 8, -0.01],
    ];
    add(lane, materials.asphalt);
  }

  const planter = [
    [edge + 24, 0.02],
    [edge + 24, 0.45],
    [edge + 31, 0.45],
    [edge + 31, 0.02],
  ];
  for (let i = 0; i < 20; i++) {
    const t = (i + 0.5) * 0.4;
    const isInFrontOfEntrance = Math.abs(((t + 0.5) % 2) - 1) < 0.22;
    if (isInFrontOfEntrance) continue;
    const positions = Array.from({ length: 9 }, (_, k) => wrap(t - 0.11 + k * 0.0275));
    add(planter, materials.meadow, positions);
  }
}
