import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the Honneur stand. Three flat grey roofs, and a white one
 * over the Honneur stand that turns both corners. Drawn in metres from the centre spot.
 */
const COLOR = {
  blueBeam: 0x2f6fae,
  beam: 0x6f747a,
  frame: 0xb4b7ba,
  mast: 0xc9cdd0,
  step: 0x9a9c9e,
};

/** Half length of the white roof, and where it meets the roofs behind the goals. */
const WHITE_HALF_LENGTH = 87;
const JOINT = 38.4;
const WHITE_HEIGHT = 21.4;
/** Slim masts in the two open corners: [x, z]. */
const MASTS = [
  [-66, -46],
  [66, -46],
];

/** `along` follows the stand, `away` goes to its back. */
const VITOUX = (along, away, y) => [along, y, -away];
const SEINE = (along, away, y) => [-away, y, along];
const CHAMPAGNE = (along, away, y) => [away, y, along];

const mix = (from, to, share) => from + (to - from) * share;

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addGreyRoof(kit, {
    axes: VITOUX,
    span: [-61, 61],
    front: 43.5,
    back: 70.5,
    frontHeight: 24.6,
    backHeight: 22.4,
    beamCount: 14,
  });
  const behindGoal = { span: [-39, JOINT], frontHeight: 21.6, backHeight: 20.8, beamCount: 10 };
  addGreyRoof(kit, { axes: SEINE, front: 62.5, back: 86.6, ...behindGoal });
  addGreyRoof(kit, { axes: CHAMPAGNE, front: 62, back: 82.6, ...behindGoal });
  addWhiteRoof(kit);
  addHonneurFacade(kit);
  addHospitality(kit);
  addFootbridge(kit);
  for (const [x, z] of MASTS) addMast(kit, x, z);
  kit.finish({ lampWidth: 1.2 });
}

/** Flat roof on concrete frames; the back of the stand is open between them. */
function addGreyRoof(kit, settings) {
  const { axes, span, front, back, frontHeight, backHeight, beamCount } = settings;
  const { materials, steel, concrete } = kit;
  const at = (u, v, lift = 0) =>
    axes(mix(...span, u), mix(front, back, v), mix(frontHeight, backHeight, v) + lift);
  kit.addGrid(materials.greyDeck, (u, v) => at(u, v, 0.5), { receiveShadow: false });
  kit.addGrid(materials.greyDeck, at, { castShadow: false });
  const edge = { castShadow: false };
  kit.addGrid(materials.roofEdge, (u, v) => at(u, -0.003, -0.4 + v), edge);
  for (const u of [0, 1]) {
    kit.addGrid(materials.roofEdge, (v, lift) => at(u, v, -0.4 + lift), edge);
  }

  // White band under the roof, dark recess behind the frames.
  const wall = (offset, low, high) => (u, v) => axes(mix(...span, u), offset, mix(low, high, v));
  kit.addGrid(materials.cladding, wall(back - 0.6, backHeight - 5, backHeight));
  kit.addGrid(materials.darkWall, wall(back - 1.6, 0, backHeight - 4.8));
  for (let i = 0; i <= beamCount; i++) {
    const u = 0.004 + (i / beamCount) * 0.992;
    steel.add(at(u, 0.01, -0.3), at(u, 0.55, -0.7), 0.3, 0.6, COLOR.blueBeam);
    steel.add(at(u, 0.55, -0.7), at(u, 1, -1), 0.4, 1.3, COLOR.blueBeam);
    const along = mix(...span, u);
    concrete.add(axes(along, back + 0.2, 0), axes(along, back + 0.2, backHeight), 0.7, 1.4);
    concrete.add(axes(along, back + 0.2, 9), axes(along, back - 4, 0), 0.6, 0.9);
    if (i < beamCount) kit.addLamp(at(u + 0.5 / beamCount, 0.02, -0.5));
  }
  for (const v of [0.2, 0.4, 0.6, 0.8]) {
    steel.add(at(0, v, -0.2), at(1, v, -0.2), 0.18, 0.3, COLOR.beam);
  }
}

/** Front edge: an arc that comes closest to the pitch in the middle, then the corners. */
function whiteFront(x) {
  const distance = Math.abs(x);
  if (distance > 61) return JOINT;
  if (distance > 52) return mix(46.5, JOINT, (distance - 52) / 9);
  return 39.5 + 7 * (distance / 52) ** 2.2;
}

/** Back edge: almost straight, then rounded down to the roofs behind the goals. */
function whiteBack(x) {
  const share = Math.min(1, Math.abs(x) / WHITE_HALF_LENGTH);
  return JOINT + 34.6 * (1 - share ** 3.4) ** (1 / 2.1);
}

function addWhiteRoof(kit) {
  const { materials, steel } = kit;
  const xAt = (u) => mix(-WHITE_HALF_LENGTH, WHITE_HALF_LENGTH, 0.5 - Math.cos(u * Math.PI) / 2);
  const height = (z) => WHITE_HEIGHT - Math.max(0, z - 40) * 0.035;
  const at = (x, share, lift = 0) => {
    const z = mix(whiteFront(x), Math.max(whiteFront(x) + 0.01, whiteBack(x)), share);
    return [x, height(z) + lift, z];
  };
  const fine = { columns: 101, rows: 6 };
  kit.addGrid(materials.whiteRoof, (u, v) => at(xAt(u), v, 0.6), {
    ...fine,
    receiveShadow: false,
  });
  kit.addGrid(materials.brownUnderside, (u, v) => at(xAt(u), v), { ...fine, castShadow: false });
  const edge = { columns: 101, castShadow: false };
  for (const share of [0, 1]) {
    kit.addGrid(materials.roofEdge, (u, v) => at(xAt(u), share, -0.3 + v), edge);
  }

  const beams = 24;
  for (let i = 0; i <= beams; i++) {
    const x = mix(-80, 80, i / beams);
    steel.add(at(x, 0.01, -0.35), at(x, 0.5, -0.8), 0.32, 0.7, COLOR.blueBeam);
    steel.add(at(x, 0.5, -0.8), at(x, 0.9, -1.1), 0.4, 1.4, COLOR.blueBeam);
  }
  for (const share of [0.15, 0.35, 0.55, 0.75]) {
    for (let i = 0; i < 40; i++) {
      const [from, to] = [mix(-80, 80, i / 40), mix(-80, 80, (i + 1) / 40)];
      steel.add(at(from, share, -0.2), at(to, share, -0.2), 0.16, 0.26, COLOR.beam);
    }
  }
  // A continuous row of small floodlights stands on the edge of the roof.
  for (let i = 0; i <= 56; i++) kit.addLamp(at(mix(-54, 54, i / 56), 0.012, 1.1));
}

/** Smooth pale wall with tall doorways and stairs, and a glazed gap under the roof. */
function addHonneurFacade(kit) {
  const { materials, concrete } = kit;
  const xAt = (u) => mix(-WHITE_HALF_LENGTH, WHITE_HALF_LENGTH, 0.5 - Math.cos(u * Math.PI) / 2);
  const wall = (inset, low, high) => (u, v) => {
    const x = xAt(u);
    return [x * (1 - inset / 110), mix(low, high, v), whiteBack(x) - inset];
  };
  const fine = { columns: 121 };
  kit.addGrid(materials.cladding, wall(0.8, 0, 15.2), fine);
  kit.addGrid(materials.darkGlass, wall(1.6, 15, 20.6), fine);

  for (const x of [-79, -66, -50, -34, -18, 28, 44, 58, 70, 80]) {
    const z = whiteBack(x) - 0.6;
    const slope = whiteBack(x + 0.5) - whiteBack(x - 0.5);
    const turn = -Math.atan(slope);
    kit.addBox(materials.blackPanel, [5.4, 6, 0.5], [x, 6.4, z]).rotation.y = turn;
    const [outX, outZ] = [Math.sin(turn), Math.cos(turn)];
    concrete.add([x, 3.2, z], [x + outX * 8, 0.1, z + outZ * 8], 4.2, 0.5, COLOR.step);
  }
}

/** Glazed boxes above the upper tier, darker offices on both sides, and the players' tunnel. */
function addHospitality(kit) {
  const { materials, concrete } = kit;
  const z = 66.6;
  const [floor, ceiling] = [15.4, 19.4];
  const glass = kit.addGrid(materials.boxes, (u, v) => [
    mix(-31, 31, u),
    mix(floor, ceiling, v),
    z,
  ]);
  glass.geometry.setAttribute('uv', glass.geometry.attributes.position.clone());
  const { uv } = glass.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) + 31) / 7, (uv.getY(i) - floor) / (ceiling - floor));
  }
  for (const side of [-1, 1]) {
    kit.addBox(materials.darkGlass, [19, 2.6, 2.4], [side * 41, 17.4, z]);
    kit.addBox(materials.cladding, [19.4, 0.8, 2.8], [side * 41, 15.8, z]);
  }
  kit.addGrid(materials.wall, (u, v) => [mix(-52, 52, u), mix(13, ceiling + 1.4, v), z + 1.4]);
  kit.addBox(materials.wall, [62.6, 0.4, 2.6], [0, floor, z - 1]);

  kit.addBox(materials.blackPanel, [2.6, 2.2, 0.3], [0, 1.1, 41.4]);
  for (const x of [-1.6, 1.6]) concrete.add([x, 0, 41.2], [x, 2.5, 41.2], 0.5, 0.5);
  concrete.add([-1.85, 2.5, 41.2], [1.85, 2.5, 41.2], 0.5, 0.5);
}

/** White canopy over the main entrance, with a covered footbridge and its stairs. */
function addFootbridge(kit) {
  const { materials, steel, concrete } = kit;
  const [x, start, end] = [8, 72, 104];
  kit.addBox(materials.cladding, [30, 0.7, 9], [x, 9, start + 4.5]);
  kit.addBox(materials.greyDeck, [6.4, 0.5, end - start], [x, 5, (start + end) / 2]);
  kit.addBox(materials.roofEdge, [7.4, 0.4, end - start], [x, 8.4, (start + end) / 2]);
  concrete.add([x, 5, end], [x, 0.1, end + 11], 6.4, 0.6, COLOR.step);
  for (let z = start + 6; z <= end; z += 6.5) {
    for (const shift of [-3, 3]) steel.add([x + shift, 0, z], [x + shift, 8.3, z], 0.3);
  }
  for (const shift of [-13, 13])
    steel.add([x + shift, 0, start + 8], [x + shift, 8.7, start + 8], 0.4);
}

function addMast(kit, x, z) {
  const height = 38;
  const distance = Math.hypot(x, z);
  const [sideX, sideZ] = [-z / distance, x / distance];
  kit.steel.add([x, 0, z], [x, height, z], 0.8, 0.8, COLOR.mast);
  for (let row = 0; row < 4; row++) {
    const y = height - 0.5 + row * 1.2;
    const end = (sign) => [x + sideX * 2.6 * sign, y - 0.5, z + sideZ * 2.6 * sign];
    kit.steel.add(end(-1), end(1), 0.22, 0.2, COLOR.mast);
    for (const shift of [-1.8, 0, 1.8]) kit.addLamp([x + sideX * shift, y, z + sideZ * shift]);
  }
}
