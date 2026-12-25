import * as THREE from 'three';
import { TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { STANDS, TENNIS, VAUX, OFFICIELLE, LECLERC } from './sections.js';

/*
 * From an aerial picture and two views of the inside: four separate roofs on dark wooden beams,
 * straw-coloured on three sides and white on the tennis side, between four tall blue masts.
 * Drawn in metres from the centre spot.
 */
const COLOR = {
  wood: 0x3a2a22,
  purlin: 0x5a463a,
  blue: 0x3f74bd,
  white: 0xe4e6e6,
  pale: 0xc3c8cb,
};

/** Corner masts: [x, z]. */
const MASTS = [
  [66, 48],
  [-66, 48],
  [66, -46],
  [-66, -46],
];

/** World point of a stand: `along` from its middle, `away` metres behind its first row. */
const AXES = {
  [TENNIS]: (along, away, y) => [along, y, -STANDS[TENNIS].front - away],
  [VAUX]: (along, away, y) => [STANDS[VAUX].front + away, y, along],
  [OFFICIELLE]: (along, away, y) => [along, y, STANDS[OFFICIELLE].front + away],
  [LECLERC]: (along, away, y) => [-STANDS[LECLERC].front - away, y, along],
};

/**
 * Roofs: half of their length, where they start and stop behind the first row, their heights
 * there, and how much their front corners are cut.
 */
const END_ROOF = { half: 39.6, near: 0.6, far: 23, front: 17.4, back: 15.4, cut: 3.4 };
const MAIN_ROOF = { half: 55, near: 4.4, far: 27, front: 20.6, back: 18.8, cut: 0 };
const TENNIS_ROOF = { half: 53.8, near: 1.2, far: 17.4, front: 12.8, back: 11.2, cut: 0 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const straw = { top: materials.strawRoof, under: materials.brownUnderside };
  for (const side of [VAUX, LECLERC]) {
    addRoof(kit, AXES[side], END_ROOF, { ...straw, band: materials.tealBand, frames: 10 });
    addEndStand(kit, AXES[side]);
  }
  addRoof(kit, AXES[OFFICIELLE], MAIN_ROOF, { ...straw, band: materials.tealBand, frames: 13 });
  addMainStand(kit);
  addRoof(kit, AXES[TENNIS], TENNIS_ROOF, {
    top: materials.whiteRoof,
    under: materials.greyDeck,
    band: materials.roofEdge,
    frames: 13,
  });
  addTennisStand(kit);
  for (const [x, z] of MASTS) addMast(kit, x, z);
  kit.finish({ lampWidth: 0.9 });
}

/** Sheets on wooden beams that get thinner towards the pitch, with a fabric band at the front. */
function addRoof(kit, axes, roof, { top, under, band, frames }) {
  const { steel } = kit;
  const { half, near, far, front, back, cut } = roof;
  const height = (away) => mix(front, back, (away - near) / (far - near));
  const nearAt = (along) => near + Math.max(0, Math.abs(along) - (half - cut));
  const point = (along, share, lift = 0) => {
    const away = mix(nearAt(along), far, share);
    return axes(along, away, height(away) + lift);
  };
  const limits = cut ? [-half, cut - half, half - cut, half] : [-half, half];
  for (let i = 0; i < limits.length - 1; i++) {
    const along = (u) => mix(limits[i], limits[i + 1], u);
    kit.addGrid(top, (u, v) => point(along(u), v, 0.55), { receiveShadow: false });
    kit.addGrid(under, (u, v) => point(along(u), v), { castShadow: false });
    kit.addGrid(band, (u, v) => point(along(u), -0.002, -0.35 + v * 1.4), { castShadow: false });
    kit.addGrid(top, (u, v) => point(along(u), 1, -0.4 + v * 0.95), { castShadow: false });
  }
  for (const end of [-half, half]) {
    kit.addGrid(top, (share, v) => point(end, share, -0.5 + v * 1.05), { castShadow: false });
  }

  for (let i = 0; i <= frames; i++) {
    const along = mix(-half + 0.8, half - 0.8, i / frames);
    const parts = 4;
    for (let k = 0; k < parts; k++) {
      const depth = mix(0.7, 1.7, k / (parts - 1));
      const [from, to] = [k / parts, (k + 1) / parts];
      steel.add(
        point(along, from, -depth / 2),
        point(along, to, -depth / 2),
        0.32,
        depth,
        COLOR.wood,
      );
    }
  }
  for (const share of [0.12, 0.28, 0.44, 0.6, 0.76, 0.92]) {
    steel.add(
      point(-half + 0.3, share, -0.2),
      point(half - 0.3, share, -0.2),
      0.2,
      0.35,
      COLOR.purlin,
    );
  }

  // Small groups of floodlights standing on the front edge.
  for (const share of [-0.86, -0.58, -0.3, 0.3, 0.58, 0.86]) {
    const along = share * (half - cut);
    const at = (shift, lift) => point(along + shift, 0.02, lift);
    for (const shift of [-0.8, 0.8])
      steel.add(at(shift, 0.6), at(shift, 3.2), 0.1, 0.1, COLOR.pale);
    steel.add(at(-1.7, 3.2), at(1.7, 3.2), 0.12, 0.12, COLOR.pale);
    for (const shift of [-1.5, -0.5, 0.5, 1.5]) kit.addLamp(at(shift, 3.6));
  }
}

const roofHeight = ({ near, far, front, back }, away) =>
  mix(front, back, (away - near) / (far - near));

/** Pillars, end walls and blue props of the stands behind the goals. */
function addEndStand(kit, axes) {
  const { materials, steel, concrete } = kit;
  const half = STANDS[VAUX].halfSpan;
  const back = 20.4;
  const under = (away) => roofHeight(END_ROOF, away) - 0.1;
  const slope = (away) => 6.6 + Math.max(0, away - 7) * 0.58;

  // The upper tier stands on pillars; behind them, a dark passage closed at the back.
  for (let i = 0; i <= 9; i++) {
    const along = mix(-half + 0.6, half - 0.6, i / 9);
    concrete.add(axes(along, 8.6, 0), axes(along, 8.6, 6), 0.7, 0.7, COLOR.pale);
    concrete.add(
      axes(along, back + 0.7, 0),
      axes(along, back + 0.7, under(back)),
      0.6,
      0.6,
      COLOR.blue,
    );
  }
  kit.addGrid(materials.darkWall, (u, v) => axes(mix(-half, half, u), 13, v * 6.4));
  kit.addGrid(materials.greyDeck, (u, v) => axes(mix(-half, half, u), mix(7, back, v), 4.8));
  kit.addGrid(materials.blueCladding, (u, v) =>
    axes(mix(-half, half, u), back + 0.3, mix(4.6, under(back), v)),
  );
  // Pale banners between the last row and the roof.
  kit.addGrid(materials.roofEdge, (u, v) =>
    axes(mix(-half + 0.4, half - 0.4, u), back - 0.6, mix(13.8, under(back), v)),
  );

  for (const end of [-half - 0.25, half + 0.25]) {
    kit.addGrid(materials.blueCladding, (share, v) => {
      const away = mix(mix(11.6, 9.4, v), back + 0.3, share);
      return axes(end, away, mix(slope(away), under(away), v));
    });
  }
  for (let i = 0; i < 9; i++) {
    const along = mix(-half + 4, half - 4, i / 8);
    if (Math.abs(along) < 4) continue;
    steel.add(axes(along, 15.4, 10), axes(along, 12.6, under(12.6) - 1), 0.28, 0.28, COLOR.blue);
  }
}

/** Lounges of the main stand, on top of the last rows, and the walls around them. */
function addMainStand(kit) {
  const { materials, steel } = kit;
  const axes = AXES[OFFICIELLE];
  const { half } = MAIN_ROOF;
  const back = 25.4;
  const under = (away) => roofHeight(MAIN_ROOF, away) - 0.1;
  const span = 50.6;

  // Floor and white parapet of the balcony, wall under it, glazing behind it.
  kit.addBox(materials.roofEdge, [span * 2, 0.5, 6], axes(0, 22.1, 13.05));
  kit.addBox(materials.roofEdge, [span * 2, 1.5, 0.25], axes(0, 19, 13.9));
  kit.addGrid(materials.cladding, (u, v) => axes(mix(-half + 1, half - 1, u), 22.4, mix(9, 13, v)));
  const glass = new TexturedMesh();
  const [low, high] = [14.4, 18.4];
  const bays = 15;
  glass.quad(
    axes(-span, 22.8, low),
    axes(span, 22.8, low),
    axes(span, 22.8, high),
    axes(-span, 22.8, high),
    [0, 0],
    [bays, 0],
    [bays, 1],
    [0, 1],
  );
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
  for (let i = 0; i <= bays; i++) {
    const along = mix(-span, span, i / bays);
    steel.add(axes(along, 22.7, low), axes(along, 22.7, high), 0.22, 0.3, COLOR.white);
    // Slanted white props under the balcony.
    if (i % 3 === 0) {
      steel.add(axes(along, 16.6, 7.4), axes(along, 19.6, 13), 0.26, 0.26, COLOR.white);
    }
  }

  // Dark glazed ends and the back wall.
  const wallEnd = 53.4;
  for (const end of [-wallEnd, wallEnd]) {
    const at = (share, v) => {
      const away = mix(14.6, back, share);
      return axes(end, away, mix(6.6 + (away - 14.6) * 0.4, under(away), v));
    };
    kit.addGrid(materials.darkGlass, at);
    for (let i = 0; i <= 5; i++) steel.add(at(i / 5, 0), at(i / 5, 1), 0.18, 0.18, COLOR.wood);
    for (const v of [0.33, 0.66]) steel.add(at(0, v), at(1, v), 0.14, 0.14, COLOR.wood);
  }
  const wall = (from, to) => (u, v) => axes(mix(-wallEnd, wallEnd, u), back, mix(from, to, v));
  kit.addGrid(materials.roofEdge, wall(0, 5));
  kit.addGrid(materials.blueCladding, wall(5, under(back)));
}

/** Old low stand: a long wall of white panels, and thin posts among the seats. */
function addTennisStand(kit) {
  const { materials, steel } = kit;
  const axes = AXES[TENNIS];
  const { half, far } = TENNIS_ROOF;
  const back = far - 0.5;
  const under = (away) => roofHeight(TENNIS_ROOF, away) - 0.1;
  const along = (u) => mix(-half + 0.5, half - 0.5, u);
  kit.addGrid(materials.cladding, (u, v) => axes(along(u), back, v * under(back)));
  for (const end of [0, 1]) {
    kit.addGrid(materials.cladding, (share, v) => {
      const away = mix(5, back, share);
      return axes(along(end), away, mix(1.5 + away * 0.45, under(away), v));
    });
  }
  const bays = 13;
  for (let i = 0; i <= bays; i++) {
    const position = along(i / bays);
    steel.add(
      axes(position, back + 0.1, 0),
      axes(position, back + 0.1, under(back)),
      0.3,
      0.2,
      COLOR.blue,
    );
    steel.add(
      axes(position, 8.6, 4.4),
      axes(position, 8.6, under(8.6) - 0.6),
      0.2,
      0.2,
      COLOR.blue,
    );
  }
}

/** Blue mast with a frame of floodlights turned towards the pitch. */
function addMast(kit, x, z) {
  const height = 38;
  const mast = new THREE.CylinderGeometry(0.42, 0.8, height, 14).translate(0, height / 2, 0);
  const paint = new THREE.MeshStandardMaterial({ color: COLOR.blue, roughness: 0.6 });
  kit.addSurface(mast, paint).position.set(x, 0, z);
  const distance = Math.hypot(x, z);
  const [sideX, sideZ] = [-z / distance, x / distance];
  const at = (shift, y) => [x + sideX * shift, y, z + sideZ * shift];
  kit.steel.add(at(-2.6, height - 0.2), at(2.6, height - 0.2), 1.4, 0.9, COLOR.white);
  for (const shift of [-2.4, 0, 2.4]) {
    kit.steel.add(at(shift, height), at(shift, height + 6.6), 0.14, 0.14, COLOR.pale);
  }
  for (let row = 0; row < 5; row++) {
    const y = height + 1 + row * 1.3;
    kit.steel.add(at(-2.5, y - 0.45), at(2.5, y - 0.45), 0.14, 0.14, COLOR.pale);
    for (const shift of [-1.95, -0.65, 0.65, 1.95]) kit.addLamp(at(shift, y));
  }
}
