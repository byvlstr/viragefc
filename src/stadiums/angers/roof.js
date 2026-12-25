import { TexturedMesh } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { COLOMBIER, COUBERTIN, JEAN_BOUIN, SAINT_LEONARD, STANDS } from './sections.js';

/*
 * From an aerial picture and a view of the inside: two new stands and a corner building in black
 * mesh under flat roofs, the scaffolding of Coubertin, and the wavy metal roof of Jean-Bouin.
 * Drawn in metres from the centre spot.
 */
const COLOR = {
  black: 0x1e1f22,
  steel: 0x33363a,
  grey: 0x9aa0a6,
  white: 0xe2e4e6,
};

/** World point of a stand: `along` from its middle, `away` metres behind its first row. */
const AXES = {
  [JEAN_BOUIN]: (along, away, y) => [along, y, -STANDS[JEAN_BOUIN].front - away],
  [COUBERTIN]: (along, away, y) => [STANDS[COUBERTIN].front + away, y, along],
  [SAINT_LEONARD]: (along, away, y) => [along, y, STANDS[SAINT_LEONARD].front + away],
  [COLOMBIER]: (along, away, y) => [-STANDS[COLOMBIER].front - away, y, along],
};

/** Flat roofs: from and to along the stand, near and far edges, heights at both edges. */
const LEONARD_ROOF = { from: -60.4, to: 60, near: 0.4, far: 25, front: 19.4, back: 18.6 };
const COLOMBIER_ROOF = { from: -44, to: 41, near: 0.4, far: 29, front: 19.4, back: 18.6 };
const COUBERTIN_ROOF = { from: -44, to: 43, near: 5, far: 28.4, front: 19, back: 17.4 };
const WAVES = { half: 55, near: 1.5, far: 26, front: 18, back: 15.6, count: 9, height: 1.5 };

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  for (const [side, roof] of [
    [SAINT_LEONARD, LEONARD_ROOF],
    [COLOMBIER, COLOMBIER_ROOF],
  ]) {
    addFlatRoof(kit, AXES[side], roof, materials.flatRoof, materials.blackPanel);
    addBlackStand(kit, AXES[side], roof);
  }
  addFlatRoof(kit, AXES[COUBERTIN], COUBERTIN_ROOF, materials.greyDeck, materials.darkWall);
  addScaffolding(kit, bowl);
  addWavyRoof(kit);
  addCornerBuilding(kit);
  for (const [side, along, away] of [
    [SAINT_LEONARD, 52, 1],
    [SAINT_LEONARD, -50, 1],
    [COLOMBIER, 0, 1],
    [COUBERTIN, 0, 5.6],
    [JEAN_BOUIN, 44, 2.4],
    [JEAN_BOUIN, -44, 2.4],
  ]) {
    addLightRack(kit, AXES[side], along, away);
  }
  kit.finish({ lampWidth: 0.9 });
}

const heightAt = ({ near, far, front, back }, away) =>
  mix(front, back, (away - near) / (far - near));

function addFlatRoof(kit, axes, roof, top, under) {
  const { steel, materials } = kit;
  const { from, to, near, far } = roof;
  const at = (u, v, lift = 0) => {
    const away = mix(near, far, v);
    return axes(mix(from, to, u), away, heightAt(roof, away) + lift);
  };
  kit.addGrid(top, (u, v) => at(u, v, 0.8), { receiveShadow: false });
  kit.addGrid(under, at, { castShadow: false });
  for (const v of [0, 1]) {
    kit.addGrid(materials.blackMesh, (u, lift) => at(u, v, -0.5 + lift * 1.5));
  }
  for (const u of [0, 1]) {
    kit.addGrid(materials.blackMesh, (share, lift) => at(u, share, -0.5 + lift * 1.5));
  }

  // Lattice girders across the roof, and purlins.
  const frames = Math.round((to - from) / 8);
  for (let i = 0; i <= frames; i++) {
    const u = mix(0.01, 0.99, i / frames);
    const parts = 6;
    steel.add(at(u, 0.02, -0.2), at(u, 0.98, -0.2), 0.25, 0.25, COLOR.steel);
    steel.add(at(u, 0.05, -1.5), at(u, 0.98, -1.5), 0.25, 0.25, COLOR.steel);
    for (let k = 0; k < parts; k++) {
      const [a, b] = [mix(0.04, 0.98, k / parts), mix(0.04, 0.98, (k + 1) / parts)];
      steel.add(
        at(u, a, k % 2 ? -1.5 : -0.2),
        at(u, b, k % 2 ? -0.2 : -1.5),
        0.14,
        0.14,
        COLOR.steel,
      );
    }
  }
  for (const v of [0.03, 0.25, 0.5, 0.75]) {
    steel.add(at(0, v, -0.2), at(1, v, -0.2), 0.2, 0.3, COLOR.steel);
  }
  const lamps = Math.round((to - from) / 4.4);
  for (let i = 0; i < lamps; i++) kit.addLamp(at((i + 0.5) / lamps, 0.05, -0.75));
}

/** Black facade, glazed lounges behind the last rows and dark side walls. */
function addBlackStand(kit, axes, roof) {
  const { materials, steel } = kit;
  const { from, to, far } = roof;
  const back = far - 0.6;
  const top = heightAt(roof, back) + 0.2;
  const along = (u) => mix(from + 0.4, to - 0.4, u);
  kit.addGrid(materials.blackMesh, (u, v) => axes(along(u), back, mix(4.2, top, v)));
  kit.addGrid(materials.darkGlass, (u, v) => axes(along(u), back - 0.5, v * 4.4));
  for (const u of [0, 1]) {
    kit.addGrid(materials.blackMesh, (share, v) => {
      const away = mix(9.5, back, share);
      return axes(along(u), away, mix(0, heightAt(roof, away), v));
    });
  }
  // Joints of the mesh panels.
  const panels = Math.round((to - from) / 5);
  for (let i = 0; i <= panels; i++) {
    const x = along(i / panels);
    steel.add(axes(x, back + 0.1, 4.2), axes(x, back + 0.1, top), 0.12, 0.12, 0x3c3e43);
  }

  // Lounges: a wide glazed band in the middle, open air on both sides.
  const glass = new TexturedMesh();
  const [start, end] = [mix(from, to, 0.24), mix(from, to, 0.76)];
  const [low, high] = [14.6, 17.4];
  const bays = Math.round((end - start) / 7);
  glass.quad(
    axes(start, back - 1.6, low),
    axes(end, back - 1.6, low),
    axes(end, back - 1.6, high),
    axes(start, back - 1.6, high),
    [0, 0],
    [bays, 0],
    [bays, 1],
    [0, 1],
  );
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
  for (let i = 0; i <= frameCount(from, to); i++) {
    const x = mix(from + 0.8, to - 0.8, i / frameCount(from, to));
    steel.add(axes(x, back - 1.2, 0), axes(x, back - 1.2, top - 0.6), 0.4, 0.4, COLOR.black);
  }
}

const frameCount = (from, to) => Math.round((to - from) / 8);

/** Open scaffolding behind and below Coubertin, with grey cladding under the roof. */
function addScaffolding(kit, bowl) {
  const { steel, materials } = kit;
  const axes = AXES[COUBERTIN];
  const section = bowl.stadium.sections.find(({ side }) => side === COUBERTIN);
  const half = STANDS[COUBERTIN].halfSpan;
  const back = section.backOffset;
  const top = section.heightAt(section.rowCount);
  const bar = (from, to, size = 0.12) => steel.add(from, to, size, size, COLOR.grey);
  const bays = 28;
  for (let i = 0; i <= bays; i++) {
    const x = mix(-half, half, i / bays);
    for (const shift of [0, 1.9]) bar(axes(x, back + shift, 0), axes(x, back + shift, top + 1));
    if (i === bays) continue;
    const next = mix(-half, half, (i + 1) / bays);
    for (const y of [0.4, 2.6, 5, 7.4, 9.8]) {
      bar(axes(x, back + 1.9, y), axes(next, back + 1.9, y));
      bar(axes(x, back, y), axes(x, back + 1.9, y), 0.08);
    }
    const [low, high] = i % 2 ? [0.4, 5] : [5, 0.4];
    bar(axes(x, back + 1.9, low), axes(next, back + 1.9, high), 0.08);
  }
  for (let i = 0; i <= 11; i++) {
    const x = mix(COUBERTIN_ROOF.from + 0.6, COUBERTIN_ROOF.to - 0.6, i / 11);
    steel.add(axes(x, back + 2.2, 0), axes(x, back + 2.2, 17), 0.45, 0.45, COLOR.steel);
  }
  kit.addGrid(materials.blackMesh, (u, v) =>
    axes(mix(-half, half, u), back + 1.4, mix(top + 0.4, 17.2, v)),
  );
  for (const u of [-half - 0.4, half + 0.4]) {
    kit.addGrid(materials.blackMesh, (share, v) => {
      const away = mix(15, back + 1.4, share);
      return axes(u, away, mix(5.4 + (away - 15) * 0.5, heightAt(COUBERTIN_ROOF, away), v));
    });
  }
}

/** Metal waves side by side, and the white building at the back of Jean-Bouin. */
function addWavyRoof(kit) {
  const { materials, steel } = kit;
  const axes = AXES[JEAN_BOUIN];
  const { half, far, count, height, near } = WAVES;
  const at = (u, v, lift = 0) => {
    const away = mix(near, far, v);
    const wave = Math.abs(Math.sin(u * count * Math.PI)) ** 0.8 * height;
    return axes(mix(-half, half, u), away, heightAt(WAVES, away) + wave + lift);
  };
  const columns = count * 12 + 1;
  kit.addGrid(materials.waveRoof, (u, v) => at(u, v, 0.35), { columns, receiveShadow: false });
  kit.addGrid(materials.greyDeck, (u, v) => at(u, v), { columns, castShadow: false });
  kit.addGrid(materials.waveRoof, (u, lift) => at(u, 0, -0.35 + lift * 0.75), { columns });
  for (let i = 0; i <= count; i++) {
    const u = mix(0.004, 0.996, i / count);
    steel.add(at(u, 0, -0.4), at(u, 1, -0.5), 0.4, 1, COLOR.steel);
    const [x, y, z] = at(u, 0.62);
    steel.add([x, 0, z], [x, y, z], 0.4, 0.4, COLOR.steel);
  }

  const back = far - 1.4;
  kit.addGrid(materials.cladding, (u, v) => axes(mix(-half + 1, half - 1, u), back, v * 15.4));
  for (const end of [-half + 1, half - 1]) {
    kit.addGrid(materials.cladding, (share, v) => {
      const away = mix(13, back, share);
      return axes(end, away, mix(0, heightAt(WAVES, away) - 0.2, v));
    });
  }
  kit.addBox(materials.cladding, [84, 11, 9], axes(4, far + 4, 5.5));
  kit.addBox(materials.flatRoof, [85, 0.6, 10], axes(4, far + 4, 11.3));
}

/** Offices between Saint-Léonard and Colombier: black mesh, two glazed floors, paler roof. */
function addCornerBuilding(kit) {
  const { materials } = kit;
  const [left, right, near, far] = [-88, -59.4, 40.4, 65];
  const height = 19.2;
  const centre = [(left + right) / 2, (near + far) / 2];
  const size = [right - left, far - near];
  kit.addBox(materials.blackMesh, [size[0], height, size[1]], [centre[0], height / 2, centre[1]]);
  kit.addBox(
    materials.greyDeck,
    [size[0] - 1, 0.3, size[1] - 1],
    [centre[0], height + 0.15, centre[1]],
  );
  const glass = new TexturedMesh();
  for (const [low, high] of [
    [7.6, 9.6],
    [11.6, 13.6],
  ]) {
    glass.quad(
      [left - 0.08, low, near + 3],
      [left - 0.08, low, far - 3],
      [left - 0.08, high, far - 3],
      [left - 0.08, high, near + 3],
      [0, 0],
      [3, 0],
      [3, 1],
      [0, 1],
    );
    glass.quad(
      [left + 3, low, far + 0.08],
      [right - 3, low, far + 0.08],
      [right - 3, high, far + 0.08],
      [left + 3, high, far + 0.08],
      [0, 0],
      [4, 0],
      [4, 1],
      [0, 1],
    );
  }
  // Glazed floors towards the pitch, in the corner between the two stands.
  for (const [low, high] of [
    [6, 9.4],
    [10.8, 14.2],
  ]) {
    glass.quad(
      [-60, low, 40.2],
      [-68, low, 40.2],
      [-68, high, 40.2],
      [-60, high, 40.2],
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    );
  }
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
}

/** Row of floodlights standing on the edge of a roof. */
function addLightRack({ steel, ...kit }, axes, along, away) {
  const y = 21.6;
  const at = (shift, height) => axes(along + shift, away, height);
  steel.add(at(-6.5, y), at(6.5, y), 0.18, 0.18, COLOR.grey);
  steel.add(at(-6.5, y + 0.9), at(6.5, y + 0.9), 0.14, 0.14, COLOR.grey);
  for (const shift of [-6, -2, 2, 6])
    steel.add(at(shift, 18.6), at(shift, y + 0.9), 0.14, 0.14, COLOR.grey);
  for (let i = 0; i < 10; i++) kit.lamps.push(at(mix(-6, 6, i / 9), y + 0.45));
}
