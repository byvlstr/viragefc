import { evenPositions } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

const PORTAL_COUNT = 50;
/** Front edge of the roof: 17,000 m² are covered. */
const FRONT = 9.2;
const PORTAL_COLOR = 0xc4c3bd;
const RIB_COLOR = 0xb7b6b0;

/** Concrete crown carried by fifty cantilevered portals. */
export function buildRoof({ bowl, root, materials }) {
  const { curve, stadium } = bowl;
  const kit = new RoofKit({ curve, root, materials });
  const upperTier = stadium.sections[2];
  const standTop = upperTier.heightAt(upperTier.rowCount);
  const back = upperTier.backOffset;
  const positions = evenPositions(curve, 30, 400);

  const underside = (offset) => standTop + 4.4 + (back - offset) * 0.05;
  const thickness = (offset) => 0.55 + ((offset - FRONT) / (back - FRONT)) * 1.3;
  const offsets = [FRONT, 14, 19, 24, 29, 34, 39, back + 2.2];
  const frontHeight = underside(FRONT);
  const backHeight = underside(back);

  const topFace = offsets.map((offset) => [offset, underside(offset) + thickness(offset)]);
  const lowerFace = offsets.map((offset) => [offset, underside(offset)]);
  const frontLip = [
    [FRONT + 0.1, frontHeight - 1.5],
    [FRONT - 0.35, frontHeight - 1.35],
    [FRONT - 0.55, frontHeight + 0.3],
    [FRONT, frontHeight + 0.62],
  ];
  const rearGap = [
    [back + 0.3, standTop + 1.4],
    [back + 0.3, backHeight + 0.1],
  ];
  const rearEdge = [
    [back + 2.2, backHeight],
    [back + 2.2, backHeight + 1.9],
  ];
  const noShadow = { castShadow: false };
  kit.addSweep(positions, topFace, materials.concreteShell, { receiveShadow: false });
  kit.addSweep(positions, lowerFace, materials.concreteUnderside, noShadow);
  kit.addSweep(positions, frontLip, materials.concreteShell, noShadow);
  kit.addSweep(positions, rearGap, materials.darkWall, noShadow);
  kit.addSweep(positions, rearEdge, materials.concreteShell, noShadow);

  // Portals: [offset, height, depth], from the ground up and over the roof.
  const portal = [
    [back + 1.2, 0, 2.6],
    [back + 3.6, standTop * 0.3, 2.5],
    [back + 5.2, standTop * 0.62, 2.6],
    [back + 5.6, standTop * 0.9, 2.8],
    [back + 4.3, standTop + 5, 3],
    [back + 0.5, standTop + 7, 2.9],
    [back - 7, standTop + 7.1, 2.2],
    [back - 16, standTop + 7, 1.6],
    [back - 26, standTop + 6.9, 1.1],
  ];
  const perimeter = curve.perimeter(30);
  for (let i = 0; i < PORTAL_COUNT; i++) {
    const t = curve.fromArcLength(((i + 0.5) * perimeter) / PORTAL_COUNT, 30);
    for (let k = 0; k < portal.length - 1; k++) {
      const [fromOffset, fromHeight, fromDepth] = portal[k];
      const [toOffset, toHeight, toDepth] = portal[k + 1];
      const isLeg = k < 4;
      kit.concrete.add(
        kit.at(t, fromOffset, fromHeight),
        kit.at(t, toOffset, toHeight),
        isLeg ? fromDepth : 0.95,
        isLeg ? 1 : (fromDepth + toDepth) / 2,
        PORTAL_COLOR,
      );
    }
    // Rib visible from the stands.
    for (let k = 1; k < offsets.length - 1; k++) {
      kit.concrete.add(
        kit.at(t, offsets[k], underside(offsets[k]) - 0.16),
        kit.at(t, offsets[k + 1], underside(offsets[k + 1]) - 0.16),
        0.55,
        0.4,
        RIB_COLOR,
      );
    }
  }

  for (const t of evenPositions(curve, 9, 130)) {
    kit.addLamp(kit.at(t, FRONT + 0.9, frontHeight - 1.25));
  }
  kit.finish({ lampWidth: 1.5 });
}
