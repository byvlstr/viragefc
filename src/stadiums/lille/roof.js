import { geometryFrom, gridIndices, smoothProfile } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { convexOffsets, standOutline, sweepOutline } from '../../roofs/stand-outline.js';

/*
 * From photos: a rounded skin of glass tubes all around, two fixed roofs over the long stands and
 * their corners, two 200 m white trusses along the pitch, and at each end a fixed panel with the
 * movable one parked above it. The roof is drawn open.
 */
const COLOR = {
  truss: 0xe8eaec,
  tube: 0xdfe6ec,
  post: 0x9aa0a6,
};
/** Half width of the opening: the long trusses stand there. */
const TRUSS_Z = 38;
/** The end panels start here, on both sides of the centre spot. */
const OPENING_X = 47;
const TRUSS_BAYS = 40;
const TUBE_RINGS = 22;

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const stands = standOutline(bowl.stadium, { count: 360, smoothing: 14 });
  const outline = { ...stands, backOffset: convexOffsets(stands) };
  const eaves = Math.max(...outline.topHeight) + 3.6;
  const shape = { outline, eaves, edge: roofEdge(kit.curve, outline) };

  addSkin(kit, shape);
  addFixedRoofs(kit, shape);
  addLongTrusses(kit, shape);
  addEndPanels(kit, shape);
  kit.finish();
  return { surroundingsOffset: Math.min(...outline.backOffset) + 6 };
}

/** Outer edge of the flat part of the roof, as [x, z] points. */
const roofEdge = (curve, { positions, backOffset }) =>
  positions.map((t, index) => curve.pointAt(t, backOffset[index] + 1.5));

/** Double-curved facade: it bulges, then folds over the edge of the roof. */
function addSkin(kit, { outline, eaves }) {
  const { materials, steel } = kit;
  const { positions, backOffset, count } = outline;
  const profiles = positions.map((t, index) => {
    const back = backOffset[index];
    const points = [
      [back + 1.5, eaves + 1.6],
      [back + 5, eaves + 0.6],
      [back + 8.2, eaves - 3.4],
      [back + 9.6, eaves * 0.62],
      [back + 9, eaves * 0.36],
      [back + 7, 4.4],
    ];
    return smoothProfile(points, TUBE_RINGS);
  });
  kit.addSurface(
    sweepOutline(outline, (index) => profiles[index]),
    materials.glassSkin,
    {
      castShadow: false,
    },
  );
  const inner = sweepOutline(outline, (index) =>
    profiles[index].map(([offset, height]) => [offset - 1.2, height - 0.4]),
  );
  kit.addSurface(inner, materials.darkGlass);
  const base = sweepOutline(outline, (index) => [
    [backOffset[index] + 5.6, 0],
    [backOffset[index] + 5.6, 4.6],
  ]);
  kit.addSurface(base, materials.darkGlass);

  const point = (index, row) => {
    const [offset, height] = profiles[index % count][row];
    return kit.at(positions[index % count], offset + 0.12, height);
  };
  for (let row = 1; row <= TUBE_RINGS; row++) {
    for (let index = 0; index < count; index += 3) {
      steel.add(point(index, row), point(index + 3, row), 0.16, 0.16, COLOR.tube);
    }
  }
  for (let index = 0; index < count; index += 6) {
    for (let row = 0; row < TUBE_RINGS; row += 2) {
      steel.add(point(index, row), point(index, row + 2), 0.12, 0.2, COLOR.tube);
    }
    const foot = backOffset[index] + 6.4;
    const t = positions[index];
    steel.add(kit.at(t, foot, 0), kit.at(t, foot, 5), 0.5, 0.5, COLOR.post);
  }
  addMainEntrance(kit, profiles, positions);
}

/** Large oval of dark glass on the Sud side. */
function addMainEntrance(kit, profiles, positions) {
  const middle = 6.5;
  const halfWidth = 0.72;
  const inside = positions.flatMap((t, index) => (Math.abs(t - middle) < halfWidth ? [index] : []));
  const rows = 9;
  const points = [];
  for (const index of inside) {
    const across = (positions[index] - middle) / halfWidth;
    const opening = Math.pow(Math.max(0, 1 - across ** 4), 0.5);
    const bottom = 0.98;
    const top = bottom - 0.56 * opening;
    for (let row = 0; row < rows; row++) {
      const along = (bottom + ((top - bottom) * row) / (rows - 1)) * TUBE_RINGS;
      const low = Math.min(TUBE_RINGS - 1, Math.floor(along));
      const [from, to] = [profiles[index][low], profiles[index][low + 1]];
      const share = along - low;
      const offset = from[0] + (to[0] - from[0]) * share + 0.5;
      const height = from[1] + (to[1] - from[1]) * share;
      points.push(...kit.at(positions[index], offset, height));
    }
  }
  const geometry = geometryFrom({
    positions: points,
    indices: gridIndices(inside.length, rows),
  });
  kit.addSurface(geometry, kit.materials.darkGlass, { castShadow: false });
}

/** Height of the slightly domed roof above a ground point. */
const domeHeight = (eaves, x, z) => eaves + 1.6 + 3.2 * (1 - Math.min(1, (z / 92) ** 2));

/** Crescents between the outer edge and the long trusses. */
function addFixedRoofs(kit, { eaves, edge }) {
  const { materials, steel } = kit;
  for (const side of [-1, 1]) {
    const line = edge.filter(([, z]) => z * side > TRUSS_Z).sort((a, b) => a[0] - b[0]);
    const rows = 9;
    const top = [];
    const underside = [];
    for (const [x, z] of line) {
      for (let row = 0; row < rows; row++) {
        const rowZ = side * TRUSS_Z + ((z - side * TRUSS_Z) * row) / (rows - 1);
        const height = domeHeight(eaves, x, rowZ);
        top.push(x, height, rowZ);
        underside.push(x, height - 1.1, rowZ);
      }
    }
    const indices = gridIndices(line.length, rows);
    kit.addSurface(geometryFrom({ positions: top, indices }), materials.beigeRoof, {
      receiveShadow: false,
    });
    kit.addSurface(geometryFrom({ positions: underside, indices }), materials.greyDeck, {
      castShadow: false,
    });

    // Secondary trusses, from the long truss to the back of the stands.
    for (let i = 0; i <= 18; i++) {
      const x = -90 + i * 10;
      const outer = line.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a));
      const length = Math.abs(outer[1]) - TRUSS_Z;
      if (length < 6) continue;
      const parts = 7;
      const at = (part, drop) => {
        const z = side * (TRUSS_Z + (length * part) / parts);
        return [x, domeHeight(eaves, x, z) - drop, z];
      };
      for (let part = 0; part < parts; part++) {
        steel.add(at(part, 1.3), at(part + 1, 1.3), 0.3, 0.3, COLOR.truss);
        steel.add(at(part, 4), at(part + 1, 4), 0.32, 0.32, COLOR.truss);
        const [from, to] = part % 2 ? [1.3, 4] : [4, 1.3];
        steel.add(at(part, from), at(part + 1, to), 0.2, 0.2, COLOR.truss);
      }
    }
  }
}

function addLongTrusses(kit, { eaves, edge }) {
  const { steel } = kit;
  const halfLength = Math.max(...edge.map(([x]) => x)) - 6;
  const low = eaves - 4.6;
  const high = eaves + 5.4;
  const atBay = (bay) => -halfLength + (2 * halfLength * bay) / TRUSS_BAYS;
  for (const side of [-1, 1]) {
    const z = side * TRUSS_Z;
    for (let bay = 0; bay < TRUSS_BAYS; bay++) {
      const from = atBay(bay);
      const to = atBay(bay + 1);
      const [down, up] = bay % 2 ? [from, to] : [to, from];
      steel.add([from, low, z], [to, low, z], 1.3, 1.3, COLOR.truss);
      steel.add([from, high, z], [to, high, z], 1.1, 1.1, COLOR.truss);
      steel.add([down, low, z], [up, high, z], 0.7, 0.7, COLOR.truss);
      if (Math.abs(from) < OPENING_X + 26) {
        kit.addLamp([(from + to) / 2, low - 0.9, z - side * 1.2]);
        kit.addLamp([(from + to) / 2, low - 0.9, z + side * 1.2]);
      }
    }
    for (const end of [-1, 1]) {
      const x = end * (halfLength - 4);
      steel.add([x, 0, z], [x, low, z], 2.2, 2.2, COLOR.post);
    }
  }
}

/** Fixed panel at each end, and the movable one parked half on top of it. */
function addEndPanels(kit, { eaves, edge }) {
  const outerX = Math.max(...edge.map(([x]) => x));
  for (const end of [-1, 1]) {
    addPanel(kit, { end, from: OPENING_X + 13, to: outerX, height: eaves + 1.4, halfWidth: 37 });
    addPanel(kit, {
      end,
      from: OPENING_X,
      to: outerX - 13,
      height: eaves + 5.6,
      halfWidth: TRUSS_Z + 1,
    });
  }
}

function addPanel(kit, { end, from, to, height, halfWidth }) {
  const { materials, steel } = kit;
  const columns = 13;
  const crown = 2.4;
  const at = (x, share, drop = 0) => {
    const z = -halfWidth + 2 * halfWidth * share;
    return [end * x, height + crown * (1 - (z / halfWidth) ** 2) - drop, z];
  };
  const surface = (drop) => {
    const points = [];
    const uvs = [];
    for (let i = 0; i < columns; i++) {
      for (const x of [from, (from + to) / 2, to]) {
        points.push(...at(x, i / (columns - 1), drop));
        uvs.push(i / (columns - 1), (x - from) / (to - from));
      }
    }
    return geometryFrom({ positions: points, uvs, indices: gridIndices(columns, 3) });
  };
  kit.addSurface(surface(0), materials.beigeRoof, { receiveShadow: false });
  kit.addSurface(surface(1.2), materials.greyDeck, { castShadow: false });
  for (let i = 0; i < columns - 1; i++) {
    const start = i / (columns - 1);
    const stop = (i + 1) / (columns - 1);
    for (const x of [from, to]) {
      steel.add(at(x, start, 0.5), at(x, stop, 0.5), 0.5, 1.5, COLOR.truss);
    }
    const [low, high] = i % 2 ? [3.8, 1.2] : [1.2, 3.8];
    for (const x of [from + 1, (from + to) / 2]) {
      steel.add(at(x, start, 3.8), at(x, stop, 3.8), 0.35, 0.35, COLOR.truss);
      steel.add(at(x, start, low), at(x, stop, high), 0.25, 0.25, COLOR.truss);
    }
  }
  for (const share of [0, 1]) {
    steel.add(at(from, share, 0.6), at(to, share, 0.6), 0.6, 1.6, COLOR.truss);
  }
}
