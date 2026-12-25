import { TexturedMesh } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and two views of the inside: four separate roofs, three of them hung from
 * a long lattice beam. Drawn in metres from the centre spot.
 */
const COLOR = {
  steel: 0x8b97a3,
  pale: 0xb9c0c6,
  white: 0xe6e8ea,
  brown: 0x6d5b52,
  red: 0xc4121f,
};

const mix = (from, to, share) => from + (to - from) * share;
/** `along` follows the stand, `away` goes to its back. */
const TOP = (along, away, y) => [along, y, -away];
const RIGHT = (along, away, y) => [away, y, along];
const BOTTOM = (along, away, y) => [along, y, away];
const LEFT = (along, away, y) => [-away, y, along];

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addDalglishRoof(kit);
  addKopRoof(kit);
  addMainRoof(kit);
  addAnfieldRoadRoof(kit);
  addMainLounges(kit);
  addCorners(kit);
  addFacades(kit);
  kit.finish({ lampWidth: 1.2 });
}

/** Roof slab between two offsets: `heights` at its front and at its back. */
function addSlab(kit, { axes, span, depth, heights, top, under, thickness = 0.7 }) {
  const at = (u, v, lift = 0) => axes(mix(...span, u), mix(...depth, v), mix(...heights, v) + lift);
  kit.addGrid(top, (u, v) => at(u, v, thickness), { receiveShadow: false });
  if (under) kit.addGrid(under, (u, v) => at(u, v), { castShadow: false });
  return at;
}

/** Vertical band along a stand. */
function addBand(kit, material, axes, span, away, low, high) {
  kit.addGrid(material, (u, v) => axes(mix(...span, u), away, mix(low, high, v)), {
    castShadow: false,
  });
}

/** Lattice beam made of two frames: `topAt(share)` gives the height of its upper bars. */
function addLatticeBeam({ steel }, { axes, span, away, width, low, topAt, parts, size = 0.55 }) {
  const point = (i, side, isTop) => {
    const share = i / parts;
    return axes(mix(...span, share), away + (side * width) / 2, isTop ? topAt(share) : low);
  };
  for (let i = 0; i < parts; i++) {
    for (const side of [-1, 1]) {
      steel.add(point(i, side, true), point(i + 1, side, true), size, size, COLOR.steel);
      steel.add(point(i, side, false), point(i + 1, side, false), size, size, COLOR.steel);
      steel.add(
        point(i, side, i % 2 === 0),
        point(i + 1, side, i % 2 === 1),
        size * 0.5,
        size * 0.5,
        COLOR.steel,
      );
      steel.add(point(i, side, true), point(i, side, false), size * 0.45, size * 0.45, COLOR.steel);
    }
    steel.add(point(i, -1, true), point(i, 1, true), size * 0.45, size * 0.45, COLOR.steel);
    steel.add(point(i, -1, true), point(i + 1, 1, true), 0.2, 0.2, COLOR.steel);
  }
}

/** Light triangles that lie on the roofs of the Dalglish and Kop stands. */
function addRoofTrusses({ steel }, at, { count, parts, height }) {
  for (let i = 0; i <= count; i++) {
    const u = i / count;
    for (let k = 0; k < parts; k++) {
      const [from, to] = [k / parts, (k + 1) / parts];
      steel.add(at(u, from, height), at(u, to, height), 0.2, 0.2, COLOR.pale);
      steel.add(at(u, from, k % 2 ? height : 0.7), at(u, to, k % 2 ? 0.7 : height), 0.13);
      if (i < count && k % 2 === 0) {
        steel.add(at(u, from, height), at(u + 1 / count, to, 0.8), 0.12, 0.12, COLOR.pale);
      }
    }
  }
}

function addLampRow(kit, at, share, count) {
  for (let i = 0; i < count; i++) kit.addLamp(at((i + 0.5) / count, share, -0.5));
}

function addDalglishRoof(kit) {
  const { materials, steel } = kit;
  const span = [-63, 63];
  const base = { axes: TOP, span };
  const total = { depth: [43, 83], heights: [28.6, 29.6] };
  const heightAt = (away) => mix(...total.heights, (away - 43) / 40);
  addSlab(kit, {
    ...base,
    depth: [43, 48],
    heights: [heightAt(43), heightAt(48)],
    top: materials.beigeRoof,
    under: materials.brownUnderside,
  });
  addSlab(kit, {
    ...base,
    depth: [48, 57],
    heights: [heightAt(48), heightAt(57)],
    top: materials.clearSheets,
  });
  addSlab(kit, {
    ...base,
    depth: [57, 83],
    heights: [heightAt(57), heightAt(83)],
    top: materials.whiteRoof,
    under: materials.brownUnderside,
  });
  const at = (u, v, lift = 0) =>
    TOP(mix(...span, u), mix(...total.depth, v), mix(...total.heights, v) + lift);
  addRoofTrusses(kit, at, { count: 18, parts: 10, height: 2.4 });
  for (let i = 0; i <= 36; i++) {
    const u = i / 36;
    steel.add(at(u, 0.12, 0.2), at(u, 0.36, 0.2), 0.16, 0.3, COLOR.brown);
  }
  for (const share of [0.12, 0.2, 0.28, 0.36]) {
    steel.add(at(0, share, 0.2), at(1, share, 0.2), 0.16, 0.3, COLOR.brown);
  }
  addLatticeBeam(kit, {
    axes: TOP,
    span,
    away: 67,
    width: 3.6,
    low: 30.4,
    topAt: () => 34.4,
    parts: 26,
  });
  addBand(kit, materials.roofEdge, TOP, span, 42.9, 27.9, 29.6);
  addBand(kit, materials.roofEdge, TOP, span, 83.1, 24.4, 31);
  addLampRow(kit, at, 0.42, 26);

  // White ends: a deep edge, a pylon and glass below.
  for (const side of [-1, 1]) {
    const x = side * 63.2;
    kit.addBox(materials.roofEdge, [0.8, 2.6, 40.6], [x, 28.9, -63]);
    kit.addBox(materials.roofEdge, [2.6, 34, 5], [x + side * 0.6, 17, -67]);
    kit.addGrid(materials.polycarbonate, (u, v) => [x, mix(13, 27.8, v), -mix(52, 83, u)]);
    for (let i = 0; i <= 8; i++) {
      const z = -mix(52, 83, i / 8);
      steel.add([x, 13, z], [x, 27.8, z], 0.16, 0.2, COLOR.pale);
    }
    kit.addBox(materials.cladding, [0.8, 13, 26], [x, 6.5, -70]);
  }
}

/** The beam of the Kop is an arch above the front third of the roof. */
function addKopRoof(kit) {
  const { materials, steel, concrete } = kit;
  const span = [-61, 61];
  const heights = [25.4, 27.4];
  const [front, back] = [66, 113];
  const heightAt = (away) => mix(...heights, (away - front) / (back - front));
  const slab = (from, to, top, under) =>
    addSlab(kit, {
      axes: RIGHT,
      span,
      depth: [from, to],
      heights: [heightAt(from), heightAt(to)],
      top,
      under,
    });
  slab(front, 80, materials.beigeRoof, materials.brownUnderside);
  slab(80, back, materials.whiteRoof, materials.brownUnderside);
  const at = (u, v, lift = 0) =>
    RIGHT(mix(...span, u), mix(front, back, v), mix(...heights, v) + lift);
  addRoofTrusses(kit, at, { count: 16, parts: 10, height: 2 });
  for (let i = 0; i < 16; i++) {
    const [from, to] = [mix(...span, (i + 0.2) / 16), mix(...span, (i + 0.8) / 16)];
    kit.addGrid(
      materials.darkRecess,
      (u, v) => RIGHT(mix(from, to, u), mix(95, 98, v), heightAt(96) + 0.8),
      { castShadow: false },
    );
  }
  addLatticeBeam(kit, {
    axes: RIGHT,
    span: [-64, 64],
    away: 81,
    width: 4,
    low: 28,
    topAt: (share) => 31 + 4.4 * Math.sin(share * Math.PI) ** 0.7,
    parts: 26,
    size: 0.65,
  });
  // The beam stands on a lattice tower at each end.
  for (const side of [-1, 1]) {
    for (const [dx, dz] of [
      [-2, 0],
      [2, 0],
      [-2, 3.4],
      [2, 3.4],
    ]) {
      const z = side * (62.4 + dz);
      steel.add([81 + dx, 0, z], [81 + dx, 31, z], 0.6, 0.6, COLOR.steel);
    }
    for (let k = 0; k < 7; k++) {
      const [low, high] = [k * 4.4, (k + 1) * 4.4];
      const [from, to] = k % 2 ? [62.4, 65.8] : [65.8, 62.4];
      for (const dx of [-2, 2]) {
        steel.add([81 + dx, low, side * from], [81 + dx, high, side * to], 0.28, 0.28, COLOR.steel);
      }
    }
    kit.addBox(materials.cladding, [30, 27, 0.8], [98, 13.5, side * 60.6]);
    kit.addGrid(materials.polycarbonate, (u, v) => [mix(68, 83, u), mix(12, 25.4, v), side * 60.6]);
  }
  addBand(kit, materials.roofEdge, RIGHT, span, front - 0.1, 24.4, 26.6);
  addBand(kit, materials.redPanel, RIGHT, [-52, 52], front - 0.2, 22.9, 24.3);
  for (const z of [-52, -26, 0, 26, 52]) concrete.add([66, 23, z], [66, 25, z], 0.3);
  addLampRow(kit, at, 0.2, 26);

  // Deep white edge at the back, over the brick front.
  addBand(kit, materials.roofEdge, RIGHT, span, back + 0.1, 19.6, 28.4);
  for (let i = 0; i <= 14; i++) {
    const z = mix(...span, i / 14);
    steel.add([back + 0.2, 19.6, z], [back + 0.2, 28.4, z], 0.5, 0.3, COLOR.white);
  }
}

/** Half length of the flat part of the Main roof; beyond, it goes down to the ends. */
const MAIN_ROOF = { flat: 58, half: 79, front: 47, joint: 63, back: 103, drop: 7.5 };

function mainRoofPoint(x, away, lift = 0) {
  const { flat, half, front, joint, back, drop } = MAIN_ROOF;
  const outside = Math.max(0, Math.abs(x) - flat) / (half - flat);
  const ridge = 44.4;
  const slope =
    away < joint
      ? mix(42, ridge, (away - front) / (joint - front))
      : mix(ridge, 42.6, (away - joint) / (back - joint));
  return [x, slope - drop * outside * (away < joint ? 1 : 0.45) + lift, away];
}

function addMainRoof(kit) {
  const { materials, steel } = kit;
  const { flat, half, front, joint, back } = MAIN_ROOF;
  const limits = [-half, -flat, flat, half];
  /** The front corners are cut: the end parts start farther back. */
  const frontAt = (x) => front + 5 * (Math.max(0, Math.abs(x) - flat) / (half - flat));
  for (let part = 0; part < 3; part++) {
    const [from, to] = [limits[part], limits[part + 1]];
    const clear = (u, v) => {
      const x = mix(from, to, u);
      return mainRoofPoint(x, mix(frontAt(x), joint, v), 0.5);
    };
    const solid = (lift) => (u, v) => mainRoofPoint(mix(from, to, u), mix(joint, back, v), lift);
    kit.addGrid(materials.polycarbonate, clear, { castShadow: false });
    kit.addGrid(materials.whiteRoof, solid(0.7), { receiveShadow: false });
    kit.addGrid(materials.cladding, solid(-0.6), { castShadow: false });
    kit.addGrid(
      materials.roofEdge,
      (u, v) => {
        const x = mix(from, to, u);
        return mainRoofPoint(x, frontAt(x), mix(-0.6, 0.9, v));
      },
      { castShadow: false },
    );
    // Deep white beam between the clear part and the solid part.
    kit.addGrid(materials.cladding, (u, v) =>
      mainRoofPoint(mix(from, to, u), joint, mix(-3.4, 0.7, v)),
    );
  }
  const ribs = 24;
  for (let i = 0; i <= ribs; i++) {
    const x = mix(-half, half, i / ribs);
    steel.add(
      mainRoofPoint(x, frontAt(x), -0.1),
      mainRoofPoint(x, joint, -0.9),
      0.45,
      1.2,
      COLOR.steel,
    );
    if (i === ribs) continue;
    const next = mix(-half, half, (i + 1) / ribs);
    for (let k = 1; k < 8; k++) {
      const share = k / 8;
      steel.add(
        mainRoofPoint(x, mix(frontAt(x), joint, share), 0.3),
        mainRoofPoint(next, mix(frontAt(next), joint, share), 0.3),
        0.12,
        0.16,
        COLOR.pale,
      );
    }
    kit.addLamp(mainRoofPoint((x + next) / 2, joint + 0.6, -3.7));
  }

  // The big beam: an arch with slanted ends, on two lattice legs.
  addLatticeBeam(kit, {
    axes: BOTTOM,
    span: [-66, 66],
    away: 66.5,
    width: 5,
    low: 45.6,
    topAt: (share) => 51 + 3 * Math.sin(share * Math.PI),
    parts: 26,
    size: 0.85,
  });
  for (const side of [-1, 1]) {
    for (const shift of [-2.5, 2.5]) {
      const z = 66.5 + shift;
      const foot = [side * 80.5, 24, z];
      steel.add([side * 66, 51, z], foot, 0.85, 0.85, COLOR.steel);
      steel.add([side * 66, 45.6, z], foot, 0.7, 0.7, COLOR.steel);
      steel.add(foot, [side * 80.5, 0, z], 1, 1, COLOR.steel);
    }
    for (let k = 0; k < 6; k++) {
      const swing = k % 2 ? 2.5 : -2.5;
      steel.add(
        [side * 80.5, k * 4, 66.5 + swing],
        [side * 80.5, k * 4 + 4, 66.5 - swing],
        0.4,
        0.4,
        COLOR.steel,
      );
    }
  }

  // Ends: white walls, with glass near the pitch.
  for (const side of [-1, 1]) {
    const x = side * 78.6;
    const top = (z) => mainRoofPoint(x, z, -0.4)[1];
    kit.addGrid(materials.cladding, (u, v) => {
      const z = mix(66, back, u);
      return [x, mix(0, top(z), v), z];
    });
    kit.addGrid(materials.polycarbonate, (u, v) => {
      const z = mix(53, 66, u);
      return [x, mix(17, top(z), v), z];
    });
    for (let i = 0; i <= 5; i++) {
      const z = mix(53, 66, i / 5);
      steel.add([x, 17, z], [x, top(z), z], 0.18, 0.25, COLOR.pale);
    }
  }
}

/** Glazed gallery behind the middle tier of the Main stand. */
function addMainLounges(kit) {
  const { materials } = kit;
  const glass = new TexturedMesh();
  const z = 80.2;
  glass.quad(
    [-76, 22.4, z],
    [76, 22.4, z],
    [76, 24.6, z],
    [-76, 24.6, z],
    [0, 0],
    [22, 0],
    [22, 1],
    [0, 1],
  );
  kit.addSurface(glass.toGeometry(), materials.boxes, { castShadow: false });
}

/** Anfield Road: a lower front strip, a step, then a large roof that goes down on both sides. */
function addAnfieldRoadRoof(kit) {
  const { materials, steel } = kit;
  const at = addSlab(kit, {
    axes: LEFT,
    span: [-56, 56],
    depth: [64, 80],
    heights: [31.5, 34],
    top: materials.whiteRoof,
    under: materials.cladding,
  });
  addBand(kit, materials.roofEdge, LEFT, [-56, 56], 63.9, 30.6, 32.3);
  addBand(kit, materials.cladding, LEFT, [-54, 54], 80, 34, 38.4);
  addLampRow(kit, at, 0.12, 24);
  for (let i = 0; i <= 14; i++) steel.add(at(i / 14, 0.02, -0.3), at(i / 14, 1, -0.3), 0.35, 0.7);

  const [flat, half] = [42, 63];
  const [front, back] = [80, 121];
  const roof = (along, away, lift = 0) => {
    const outside = Math.max(0, Math.abs(along) - flat) / (half - flat);
    const height = mix(38.4, 41.6, Math.min(1, (away - front) / 26)) - 6 * outside;
    return LEFT(along, away, height + lift);
  };
  const limits = [-half, -flat, flat, half];
  for (let part = 0; part < 3; part++) {
    const [from, to] = [limits[part], limits[part + 1]];
    const surface = (lift) => (u, v) => roof(mix(from, to, u), mix(front, back, v), lift);
    kit.addGrid(materials.whiteRoof, surface(0.6), { rows: 9, receiveShadow: false });
    kit.addGrid(materials.cladding, surface(-0.4), { rows: 9, castShadow: false });
    kit.addGrid(materials.cladding, (u, v) => {
      const [x, height, z] = roof(mix(from, to, u), back);
      return [x, mix(0, height + 0.6, v), z];
    });
  }
  kit.addBox(materials.solarPanel, [2.4, 0.3, 66], [-86, 39.8, 0]);
  for (const side of [-1, 1]) {
    const along = side * half;
    kit.addGrid(
      materials.cladding,
      (u, v) => {
        const [x, height, z] = roof(along, mix(front, back, u));
        return [x, mix(0, height + 0.6, v), z];
      },
      { columns: 9 },
    );
    // Wall between the seats and the end of the front strip.
    kit.addGrid(materials.cladding, (u, v) =>
      LEFT(side * 56, mix(72, 81, u), mix(0, mix(32.6, 34, u), v)),
    );
    kit.addGrid(materials.cladding, (u, v) => LEFT(mix(side * 56, along, u), 80.4, v * 32.6));
  }
}

/** Plain pale walls that close the lower part of the corners. */
function addCorners(kit) {
  const { materials } = kit;
  const wall = ([fromX, fromZ], [toX, toZ], height) =>
    kit.addGrid(materials.cladding, (u, v) => [mix(fromX, toX, u), v * height, mix(fromZ, toZ, u)]);
  wall([-80.4, 57], [-78.6, 66], 32);
  wall([78.6, 66], [83, 60.6], 25);
  wall([63.2, -57], [68, -60.6], 13);
  wall([-63.2, -62], [-80.4, -56], 15);
}

/** Brick, white cladding and red doors around the stadium. */
function addFacades(kit) {
  const { materials, concrete } = kit;
  // Main stand: brick up to the third floor, white above.
  kit.addBox(materials.orangeBrick, [158, 24, 5], [0, 12, 104.5]);
  kit.addBox(materials.redPanel, [159, 4.6, 5.6], [0, 2.3, 104.8]);
  kit.addBox(materials.cladding, [158, 18, 2.4], [0, 33, 103.2]);
  for (let i = 0; i < 17; i++) {
    const x = mix(-68, 68, i / 16);
    kit.addBox(materials.darkGlass, [3.4, 13, 0.3], [x, 14.5, 107.1]);
  }
  for (const side of [-1, 1]) {
    kit.addBox(materials.orangeBrick, [3.4, 22, 34], [side * 80, 11, 88]);
  }

  // Kop: brick entrance in the middle, white panels on both sides, red doors.
  kit.addBox(materials.orangeBrick, [8, 19.6, 46], [112.6, 9.8, 0]);
  for (const side of [-1, 1]) {
    kit.addBox(materials.roofEdge, [3, 15, 37], [111.4, 12.2, side * 42]);
    kit.addBox(materials.redPanel, [4, 4.7, 37], [111.6, 2.35, side * 42]);
  }
  kit.addBox(materials.redPanel, [0.4, 3.6, 30], [116.8, 2.2, 0]);
  kit.addBox(materials.roofEdge, [0.3, 9, 24], [116.8, 11.4, 0]);

  // Dalglish: brick towers with round windows.
  for (const x of [-52, -14, 26, 58]) {
    const width = x === 58 ? 14 : 16;
    kit.addBox(materials.orangeBrick, [width, 19, 8], [x, 9.5, -87]);
    for (let floor = 0; floor < 4; floor++) {
      const y = 4 + floor * 4;
      concrete.add([x, y, -91.1], [x, y, -91.4], 1.7, 1.7, 0x2b3036);
    }
  }
  kit.addBox(materials.cladding, [126, 24.4, 0.6], [0, 12.2, -82.8]);
  kit.addBox(materials.redPanel, [100, 3.4, 1.4], [0, 1.7, -83.6]);
}
