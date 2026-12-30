import { scaleU, sweepAlongCurve } from '../../engine/geometry.js';
import { mix } from '../../engine/mix.js';

/*
 * What gives the stands their look, from a picture taken high in the Oeste stand: lit boxes
 * between the tiers, and white portals in the upper ones. Offsets are in metres behind the first
 * row.
 */
const BOX_LENGTH = 7;
const STRIP = { height: 1.6, depth: 1.1 };
/** Gaps of the upper decks of the plan, on both sides of the Este top: [x, z] of an edge. */
const GAP = [76, -98];

export function addStandDetails(kit, bowl) {
  const [, middle, upper, esteTop] = bowl.stadium.sections;
  for (const section of [middle, upper]) addBoxesUnder(kit, section);
  addBoxesBelow(kit, upper, esteTop);
  for (const section of [middle, upper]) addPortals(kit, section);
}

const rowHeight = (section, offset) =>
  section.heightAt(Math.max(0, (offset - section.offset) / section.rowDepth));

/** The same lit windows as in the other stadiums, one box every BOX_LENGTH metres. */
function addBoxes(kit, positions, { offset, low, high, length }) {
  const profile = [
    [offset, low],
    [offset, high],
  ];
  const geometry = sweepAlongCurve(kit.curve, positions, () => profile, { closed: false });
  scaleU(geometry, Math.max(1, Math.round(length / BOX_LENGTH)));
  kit.addSurface(geometry, kit.materials.boxes, { castShadow: false });
}

/** A strip of boxes right under the front edge of a balcony, above the heads of the tier below. */
function addBoxesUnder(kit, section) {
  const offset = section.offset + 0.35;
  const high = section.baseHeight - 1;
  const low = high - STRIP.height;
  for (const [from, to] of section.frontSpans) {
    const steps = Math.max(2, Math.ceil((to - from) / 3));
    const positions = Array.from({ length: steps + 1 }, (_, i) =>
      section.toT(mix(from, to, i / steps)),
    );
    addBoxes(kit, positions, { offset, low, high, length: to - from });
    // Floor and back of the boxes, seen from the rows behind them.
    const shell = [
      [offset - 0.1, low],
      [offset + STRIP.depth, low],
      [offset + STRIP.depth, high],
    ];
    kit.addSweep(positions, shell, kit.materials.darkWall, { closed: false, castShadow: false });
  }
}

/** Boxes between the 500s and the balcony on top of the Este stand. */
function addBoxesBelow(kit, below, top) {
  const offset = top.offset + 2.4;
  const low = rowHeight(below, offset) - 0.2;
  const high = top.baseHeight - 0.9;
  for (const [from, to] of top.frontSpans) {
    const steps = 30;
    const positions = Array.from({ length: steps + 1 }, (_, i) =>
      top.toT(mix(from, to, i / steps)),
    );
    addBoxes(kit, positions, { offset, low, high, length: to - from });
  }
}

/** White walls around each entrance, taller on the side of the rows above. */
function addPortals(kit, section) {
  const { materials } = kit;
  const { offset, rowDepth } = section;
  // Not in the gaps, where nobody sits.
  const gaps = [-1, 1].map((side) => kit.curve.nearest(side * GAP[0], GAP[1]));
  for (const { along, halfWidth, fromRow, toRow } of section.cutouts) {
    if (gaps.some((t) => Math.abs(section.toT(along) - t) < 0.12)) continue;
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
