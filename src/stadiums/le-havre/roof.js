import {
  evenPositions,
  smoothProfile,
  sweepAlongCurve,
  TexturedMesh,
} from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside: a round blue skin that wraps the stands, a ring
 * of clear ribbed sheets on dark lattice girders, and a wave above the Ouest stand.
 */

/** Cross-section of the skin, from its underside to the sheets: [offset, height]. */
const SKIN = [
  [29.6, 4],
  [34.4, 4.4],
  [38.4, 7.6],
  [40.2, 13],
  [39.2, 18.8],
  [35.2, 23],
  [29, 25.2],
  [21.4, 25.9],
];
/** Inside: it carries on above the last rows. */
const LINING = [
  [27.8, 15.6],
  [28, 19.4],
  [26.8, 22.4],
  [24.4, 24.4],
  [21.4, 25.2],
];
const SHEETS = { inner: 0.6, outer: 21.6, innerHeight: 26.4, outerHeight: 25.8 };
const GIRDER_DEPTH = 1.7;

/** The roof rises in the middle of the Ouest stand (t = 4.5). */
const WAVE = { middle: 4.5, reach: 0.62, height: 5 };
/** Heights between which the wave grows from nothing to its full height. */
const WAVE_FROM = 17;
const WAVE_TO = 25;

const GIRDER_COUNT = 60;
const COLOR = { girder: 0x23262b, brace: 0x3a3e45, seam: 0x6d97ff, catwalk: 0x4a4e55 };

function waveAt(t, height = WAVE_TO) {
  const distance = Math.min(1, Math.abs(t - WAVE.middle) / WAVE.reach);
  const share = Math.min(1, Math.max(0, (height - WAVE_FROM) / (WAVE_TO - WAVE_FROM)));
  return WAVE.height * Math.cos((distance * Math.PI) / 2) ** 2 * share;
}

const lifted = (profile) => (t) =>
  profile.map(([offset, height]) => [offset, height + waveAt(t, height)]);

function sheetHeight(t, offset) {
  const share = (offset - SHEETS.inner) / (SHEETS.outer - SHEETS.inner);
  return mix(SHEETS.innerHeight, SHEETS.outerHeight, share) + waveAt(t);
}

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addSkin(kit);
  addSheets(kit);
  addGirders(kit);
  addGroundFloor(kit);
  addLounges(kit);
  kit.finish({ lampWidth: 1.2 });
}

function addSkin(kit) {
  const { curve, materials, steel } = kit;
  const around = evenPositions(curve, 34, 320);
  const skin = smoothProfile(SKIN, 26);
  kit.addSurface(sweepAlongCurve(curve, around, lifted(skin)), materials.blueSkin);
  const lining = lifted(smoothProfile(LINING, 12));
  kit.addSurface(sweepAlongCurve(curve, around, lining), materials.blueLining, {
    castShadow: false,
  });

  // Joints between the strips of the skin.
  for (const t of evenPositions(curve, 38, 52)) {
    const line = lifted(skin)(t);
    for (let k = 0; k < line.length - 1; k++) {
      const [from, to] = [line[k], line[k + 1]];
      steel.add(kit.at(t, ...from), kit.at(t, ...to), 0.14, 0.1, COLOR.seam);
    }
  }
}

function addSheets(kit) {
  const { curve, materials } = kit;
  const around = evenPositions(curve, 12, 320);
  const sheet = (t) =>
    [SHEETS.inner, SHEETS.outer].map((offset) => [offset, sheetHeight(t, offset)]);
  kit.addSurface(sweepAlongCurve(curve, around, sheet), materials.ribbedSheets, {
    castShadow: false,
    receiveShadow: false,
  });

  // Solar panels above both ends.
  for (const start of [2.14, 6.14]) {
    const positions = Array.from({ length: 24 }, (_, i) => start + (i / 23) * 0.72);
    const panels = (t) => [11, 21].map((offset) => [offset, sheetHeight(t, offset) + 0.2]);
    const geometry = sweepAlongCurve(curve, positions, panels, { closed: false });
    kit.addSurface(geometry, materials.darkSolar);
  }
}

/** Lattice girders towards the pitch, purlins, crossed braces, and the catwalk of the lights. */
function addGirders(kit) {
  const { curve, steel } = kit;
  const positions = evenPositions(curve, 12, GIRDER_COUNT);
  const stops = [0, 0.2, 0.4, 0.6, 0.8, 1];
  positions.forEach((t, index) => {
    const next = positions[(index + 1) % GIRDER_COUNT];
    const at = (position, share, drop) => {
      const offset = mix(SHEETS.inner, SHEETS.outer, share);
      return kit.at(position, offset, sheetHeight(position, offset) - drop);
    };
    for (let k = 0; k < stops.length - 1; k++) {
      const [from, to] = [stops[k], stops[k + 1]];
      steel.add(at(t, from, 0.25), at(t, to, 0.25), 0.26, 0.3, COLOR.girder);
      steel.add(at(t, from, GIRDER_DEPTH), at(t, to, GIRDER_DEPTH), 0.26, 0.26, COLOR.girder);
      const [low, high] = k % 2 ? [GIRDER_DEPTH, 0.25] : [0.25, GIRDER_DEPTH];
      steel.add(at(t, from, low), at(t, to, high), 0.14, 0.14, COLOR.girder);
      if (index % 2) continue;
      steel.add(at(t, from, 0.3), at(next, to, 0.3), 0.08, 0.08, COLOR.brace);
      steel.add(at(next, from, 0.3), at(t, to, 0.3), 0.08, 0.08, COLOR.brace);
    }
    for (const share of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
      const size = share === 0 ? 0.45 : 0.16;
      steel.add(at(t, share, 0.15), at(next, share, 0.15), size, size, COLOR.girder);
    }
    steel.add(at(t, 0, GIRDER_DEPTH), at(next, 0, GIRDER_DEPTH), 0.24, 0.24, COLOR.girder);
    steel.add(at(t, 0, 0.25), at(t, 0, GIRDER_DEPTH), 0.2, 0.2, COLOR.girder);

    steel.add(at(t, 0.42, 2.3), at(next, 0.42, 2.3), 0.9, 0.16, COLOR.catwalk);
    for (const share of [0.2, 0.5, 0.8]) {
      const [a, b] = [at(t, 0.42, 2.7), at(next, 0.42, 2.7)];
      kit.addLamp(a.map((value, axis) => mix(value, b[axis], share)));
    }
  });
}

/** Dark glass under the skin, and the black boxes of the gates. */
function addGroundFloor(kit) {
  const { curve, materials } = kit;
  const around = evenPositions(curve, 30, 160);
  const glass = [
    [30, 0],
    [30, 4.3],
  ];
  kit.addSweep(around, glass, materials.darkGlass);
  const wall = glass.map(([offset, height]) => [offset - 1, height]);
  kit.addSweep(around, wall, materials.darkWall, { castShadow: false });
  for (const t of [0.2, 0.8, 2.25, 2.75, 4.2, 4.8, 6.25, 6.75]) {
    const [x, z, normalX] = curve.pointAt(t, 36.4);
    const isAcross = Math.abs(normalX) > 0.7;
    const size = isAcross ? [9, 4.2, 12] : [12, 4.2, 9];
    kit.addBox(materials.blackPanel, size, [x, 2.1, z]);
  }
}

/** Glazed lounges behind each small tier of the Ouest stand. */
function addLounges(kit) {
  const { materials, curve } = kit;
  const half = 49.6;
  const front = curve.pointAt(WAVE.middle, 0)[1];
  const glass = new TexturedMesh();
  for (const [offset, low, high] of [
    [14, 6.7, 8.2],
    [20.1, 10.9, 13.3],
    [27.3, 17, 19.6],
  ]) {
    const z = front + offset;
    glass.quad(
      [half, low, z],
      [-half, low, z],
      [-half, high, z],
      [half, high, z],
      [0, 0],
      [14, 0],
      [14, 1],
      [0, 1],
    );
  }
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
}
