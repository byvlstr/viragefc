import { evenPositions, pointAbove, profileCurve, sweepAlongCurve } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

const BAY_COUNT = 72;
/** Number of parts along the shell, from the front edge down to the ground. */
const SHELL_PARTS = 26;
const NODES_PER_RIB = 15;

const COLOR = {
  rib: 0xc9975c,
  darkWood: 0xb5834c,
  lightWood: 0xc08f57,
  ring: 0xe9eaec,
  rod: 0xf0f0f0,
  post: 0xd5d7da,
};

/** Waves of the roof edge around the stadium. `turn` goes from 0 to 1. */
const wave = (turn) =>
  Math.cos(turn * Math.PI * 4 + 0.55) * 2.1 + Math.sin(turn * Math.PI * 6) * 1.1;

/** Undulating shell of cushions and membrane on a lattice of wood and radial steel. */
export function buildRoof({ bowl, root, materials }) {
  const { curve } = bowl;
  const kit = new RoofKit({ curve, root, materials });
  const { steel } = kit;
  const standTop = bowl.tiers[2].topHeight;

  /** Cross-section of the shell, lowered by `inset` for the structure underneath. */
  const shellProfile = (turn, inset = 0) => {
    const rise = wave(turn);
    const lift = Math.max(0, rise) * 1.1;
    const points = [
      [6.5, standTop + 5.2 + rise * 0.6],
      [20, standTop + 9.2 + rise],
      [36, standTop + 11.3 + rise],
      [48, standTop + 10 + rise],
      [56, standTop + 4 + rise * 0.8],
      [59.5, standTop - 6],
      [57.5, standTop - 16],
      [53.5, 5.5 + lift],
    ];
    return profileCurve(points.map(([offset, height]) => [offset, height - inset * 0.9]));
  };

  const positions = evenPositions(curve, 40, BAY_COUNT * 4);
  /** Part of the shell, inflated between the ribs. */
  const shell = (firstPart, lastPart) =>
    sweepAlongCurve(curve, positions, (t, turn, index) => {
      const profile = shellProfile(turn);
      const swell = Math.abs(Math.sin(((index + 1) / 4) * Math.PI));
      const points = [];
      for (let part = firstPart; part <= lastPart; part++) {
        const fraction = part / SHELL_PARTS;
        const point = profile.getPoint(fraction);
        const isFacade = fraction > 0.6;
        points.push([
          point.x + swell * (isFacade ? 0.55 : 0),
          point.y + swell * (isFacade ? 0 : 0.9),
        ]);
      }
      return points;
    });
  kit.addSurface(shell(0, 3), materials.polycarbonate, { castShadow: false });
  kit.addSurface(shell(3, 15), materials.membrane);
  kit.addSurface(shell(15, SHELL_PARTS), materials.etfe, { castShadow: false });

  // Lattice.
  const perimeter = curve.perimeter(40);
  const positionOfBay = (bay) => curve.fromArcLength((bay / BAY_COUNT) * perimeter, 40);
  const nodes = Array.from({ length: BAY_COUNT }, (_, bay) => {
    const profile = shellProfile(bay / BAY_COUNT, 1.7);
    return Array.from({ length: NODES_PER_RIB }, (unused, row) => {
      const point = profile.getPoint(row / (NODES_PER_RIB - 1));
      return pointAbove(curve, positionOfBay(bay), point.x - (row > 9 ? 1.6 : 0), point.y);
    });
  });
  nodes.forEach((rib, bay) => {
    const nextRib = nodes[(bay + 1) % BAY_COUNT];
    for (let row = 0; row < NODES_PER_RIB - 1; row++) {
      const wood = row % 2 ? COLOR.lightWood : COLOR.darkWood;
      steel.add(rib[row], rib[row + 1], 0.26, 0.5, COLOR.rib);
      steel.add(rib[row], nextRib[row + 1], 0.2, 0.32, wood);
      steel.add(nextRib[row], rib[row + 1], 0.2, 0.32, wood);
      if (row % 3 === 0) steel.add(rib[row], nextRib[row], 0.16, 0.16, COLOR.ring);
    }
    if (bay % 2 === 0) {
      const profile = shellProfile(bay / BAY_COUNT);
      for (let row = 1; row < 9; row += 2) {
        const point = profile.getPoint(row / (NODES_PER_RIB - 1));
        const hook = pointAbove(curve, positionOfBay(bay), point.x, point.y);
        steel.add(rib[row], hook, 0.1, 0.1, COLOR.rod);
      }
    }
    const foot = rib[NODES_PER_RIB - 1];
    const ground = [foot[0] * 0.985, 0, foot[2] * 0.985];
    steel.add(foot, ground, 0.55, 0.55, COLOR.post);

    const hangLamp = ([x, y, z]) => kit.addLamp([x, y - 0.7, z]);
    hangLamp(rib[2]);
    if (bay % 2) hangLamp(rib[3]);
  });

  const frontEdge = sweepAlongCurve(curve, positions, (t, turn) => {
    const { x, y } = shellProfile(turn).getPoint(0);
    return [
      [x - 0.2, y - 1.6],
      [x - 0.2, y + 0.4],
      [x + 0.5, y + 0.4],
    ];
  });
  kit.addSurface(frontEdge, materials.roofEdge);
  kit.finish({ lampWidth: 2.6 });
}
