import { mix } from '../../engine/mix.js';

/*
 * What gives the stands their look, from a picture taken high in the Oeste stand: a box in the
 * middle of the Este stand, glass between the tiers, white portals in the upper tiers, and two
 * white stair towers on both sides of the Este top. Offsets are in metres behind the first row.
 */
export const VIP_BOX = { halfWidth: 8.6, fromRow: 9 };
const BOX = { front: 6.6, back: 17.4, roof: 10.3 };

/** Stair towers, in the two gaps of the upper decks of the plan: [x, z] of their edges. */
const TOWER_LIMITS = [
  [76, -98],
  [88, -101],
];
const TOWER = { front: 34, back: 62, low: 22.6, high: 50.4, floors: 7 };

const COLOR = { white: 0xeef0f1, rail: 0xc3c8cd };

export function addStandDetails(kit, bowl) {
  const [lower, middle, upper, esteTop] = bowl.stadium.sections;
  addVipBox(kit, lower);
  addGlassBehind(kit, middle, 3);
  addGlassBelow(kit, upper, esteTop);
  for (const section of [middle, upper]) addPortals(kit, section);
  for (const side of [-1, 1]) addTower(kit, side);
}

const rowHeight = (section, offset) =>
  section.heightAt(Math.max(0, (offset - section.offset) / section.rowDepth));

/** White side walls that follow the rows, and a flat roof in front of the second tier. */
function addVipBox(kit, lower) {
  const { curve, materials, steel } = kit;
  const zAt = (offset) => curve.pointAt(0.5, offset)[1];
  const { halfWidth } = VIP_BOX;
  const { front, back, roof } = BOX;
  for (const side of [-1, 1]) {
    const x = side * halfWidth;
    kit.addGrid(
      materials.whiteWall,
      (u, v) => {
        const offset = mix(front, back + 8, u);
        const floor = rowHeight(lower, offset);
        return [x, floor + v * 1.15, zAt(offset)];
      },
      { columns: 9 },
    );
    steel.add(
      [x, rowHeight(lower, front), zAt(front)],
      [x, roof, zAt(front)],
      0.2,
      0.2,
      COLOR.white,
    );
  }
  const depth = Math.abs(zAt(back) - zAt(front));
  const middle = (zAt(front) + zAt(back)) / 2;
  kit.addBox(materials.cladding, [halfWidth * 2 + 0.8, 0.3, depth], [0, roof, middle]);
  kit.addBox(materials.blackPanel, [halfWidth * 2, 0.5, 0.2], [0, roof - 0.35, zAt(front) + 0.1]);
}

/** Lit boxes at the back of a tier, seen under the balcony above. */
function addGlassBehind(kit, section, height) {
  const { curve, materials } = kit;
  const offset = section.backOffset - 0.6;
  const top = section.heightAt(section.rowCount);
  const count = 160;
  const positions = Array.from({ length: count }, (_, i) =>
    curve.fromArcLength((i / count) * curve.perimeter(offset), offset),
  );
  const glass = [
    [offset, top],
    [offset, top + height],
  ];
  kit.addSweep(positions, glass, materials.litGlass, { castShadow: false });
}

/** Between the 500s and the balcony on top of the Este stand: glass, then a white band. */
function addGlassBelow(kit, below, top) {
  const { materials } = kit;
  const offset = top.offset + 2.4;
  const floor = rowHeight(below, offset);
  for (const [from, to] of top.frontSpans) {
    const steps = 30;
    const positions = Array.from({ length: steps + 1 }, (_, i) =>
      top.toT(mix(from, to, i / steps)),
    );
    const strip = (low, high, material) =>
      kit.addSweep(
        positions,
        [
          [offset, low],
          [offset, high],
        ],
        material,
        { closed: false, castShadow: false },
      );
    strip(floor - 0.2, floor + 0.9, materials.whiteWall);
    strip(floor + 0.9, top.baseHeight - 0.9, materials.litGlass);
  }
}

/** White walls around each entrance, taller on the side of the rows above. */
function addPortals(kit, section) {
  const { materials } = kit;
  const { offset, rowDepth } = section;
  // Not next to the towers, which have their own stairs.
  const towers = [-1, 1].map((side) => kit.curve.nearest(side * TOWER_LIMITS[0][0], -98));
  for (const { along, halfWidth, fromRow, toRow } of section.cutouts) {
    if (towers.some((t) => Math.abs(section.toT(along) - t) < 0.12)) continue;
    const floor = section.heightAt(fromRow);
    const lintel = section.heightAt(toRow) + 1.15;
    const front = offset + fromRow * rowDepth;
    const back = offset + toRow * rowDepth;
    const at = (shift, depth, y) => kit.at(section.toT(along + shift), depth, y);
    for (const side of [-1, 1]) {
      const reach = side * (halfWidth + 0.05);
      // Cheek: a slope that starts lower than the lintel.
      kit.addGrid(materials.whiteWall, (u, v) =>
        at(reach, mix(front - 0.5, back + 0.1, u), mix(floor, mix(floor + 1, lintel, u), v)),
      );
      kit.addGrid(materials.whiteWall, (u, v) =>
        at(mix(reach, side * (halfWidth + 0.5), u), back, mix(floor + 1.6, lintel, v)),
      );
    }
    kit.addGrid(materials.whiteWall, (u, v) =>
      at(mix(-halfWidth - 0.5, halfWidth + 0.5, u), back - 0.05, mix(lintel - 1.2, lintel, v)),
    );
  }
}

/** Open floors one above the other, between white columns. */
function addTower(kit, side) {
  const { curve, materials, steel } = kit;
  const { front, back, low, high, floors } = TOWER;
  const limits = TOWER_LIMITS.map(([x, z]) => curve.nearest(side * x, z));
  const [from, to] = [Math.min(...limits), Math.max(...limits)];
  const positions = Array.from({ length: 7 }, (_, i) => mix(from, to, i / 6));
  const sweep = (profile, material, options) =>
    kit.addSweep(positions, profile, material, { closed: false, ...options });
  const step = (high - low) / floors;
  /** Each floor stops further back than the one below, like the rows next to it. */
  const frontOf = (floor) => mix(front, front + 12, floor / floors);

  for (let floor = 0; floor <= floors; floor++) {
    const y = low + floor * step;
    const edge = frontOf(floor);
    sweep(
      [
        [back, y],
        [edge, y],
        [edge, y + (floor < floors ? 1.15 : 0.5)],
        [edge + 0.2, y + (floor < floors ? 1.15 : 0.5)],
        [edge + 0.2, y + 0.3],
        [back, y + 0.3],
      ],
      materials.whiteWall,
    );
    if (floor === floors) continue;
    sweep(
      [
        [edge + 3.4, y + 0.3],
        [edge + 3.4, y + step],
      ],
      materials.darkGlass,
      { castShadow: false },
    );
    for (const t of [from, mix(from, to, 0.5), to]) {
      const next = frontOf(floor + 1) + 0.4;
      steel.add(kit.at(t, next, y), kit.at(t, next, y + step), 0.5, 0.5, COLOR.white);
    }
    // One flight of stairs per floor, turning at each landing.
    const [start, end] = floor % 2 ? [0.2, 0.8] : [0.8, 0.2];
    steel.add(
      kit.at(mix(from, to, start), edge + 1.8, y + 0.3),
      kit.at(mix(from, to, end), edge + 1.8, y + step + 0.2),
      1.4,
      0.3,
      COLOR.rail,
    );
  }
  for (const t of [from, to]) {
    kit.addGrid(materials.whiteWall, (u, v) =>
      kit.at(t, mix(front + 3, back, u), mix(low, mix(low + 6, high, u ** 0.6), v)),
    );
  }
}
