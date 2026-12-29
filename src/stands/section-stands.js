import { Color } from 'three';
import { TIER_PASS_LENGTH } from '../engine/boards.js';
import { QuadMesh, scaleU, sweepAlongCurve } from '../engine/geometry.js';
import { addMesh, addStairs, addTread, addWall, TINT } from './parts.js';
import { polygonalStand } from './polygonal-stand.js';

const AISLE_HALF_WIDTH = 0.55;
const BOX_LENGTH = 7;
/** Typical length of a side when the four stands are separate, in metres. */
const LONG_SIDE = 118;
const SHORT_SIDE = 90;
/** Distance between two points along the front of a polygonal stand, in metres. */
const SPAN_STEP = 6;

/** A cutout with a floor crosses the stand; the others are entrances between two rows. */
const isTunnel = (cutout) => cutout.floorHeight !== undefined && !cutout.isLounge;

/**
 * Concrete of the stadiums described by sections.
 * Returns the meshes that can be touched to pick a seat.
 */
export function buildSectionStands(bowl, root, materials) {
  const { stadium, curve } = bowl;
  const { sections } = stadium;
  const touchable = [];

  const add = (geometry, material, castShadow = false) => {
    const mesh = addMesh(root, geometry, material, { castShadow });
    if (material === materials.fascia || material === materials.boxes) touchable.push(mesh);
    return mesh;
  };
  /** Sweeps a profile along the front of a section, except in front of the openings. */
  const sweep = (section, offset, profile, material, { castShadow, openings } = {}) => {
    for (const positions of openSpans(section, curve, offset, openings)) {
      const geometry = sweepAlongCurve(curve, positions, () => profile, { closed: false });
      if (material === materials.boxes) {
        const length = curve.isSplit ? LONG_SIDE : curve.perimeter(offset);
        const fullCount = Math.max(1, Math.ceil(length / spanStep(curve)));
        const share = (positions.length - 1) / fullCount;
        scaleU(geometry, Math.max(1, Math.round((length / BOX_LENGTH) * share)));
      }
      add(geometry, material, castShadow);
    }
  };

  for (const section of sections) {
    const geometry = section.isPolygonal
      ? polygonalStand(section, curve, {
          frontColor: materials.pitchWall.color.toArray(),
          isCovered: sections.some(({ tier }) => tier > section.tier),
          aisleColor: stadium.aisleColor && new Color(stadium.aisleColor).toArray(),
        })
      : regularStand(section, stadium);
    touchable.push(addMesh(root, geometry, materials.concrete, { castShadow: section.tier > 0 }));

    for (const cutout of section.cutouts) {
      if (cutout.isLounge) addLounge(section, cutout, curve, root, materials);
    }
    if (section.tier === 0) {
      addFrontWall(section, stadium, materials, sweep);
    } else if (!section.continuesPrevious) {
      addBalcony(section, sections, materials, sweep);
    }
    if (section.hasBoxesBelow) addBoxesBelow(section, sections, curve, materials, sweep);
    if (section.hasLedBand) {
      for (const positions of openSpans(section, curve, section.offset)) {
        const band = ledBand(section, curve, positions);
        const mesh = addMesh(root, band, materials.led);
        mesh.receiveShadow = false;
        touchable.push(mesh);
      }
    }
  }

  addOuterWalls(sections, materials[stadium.facadeMaterial ?? 'wall'], sweep);
  return touchable;
}

const spanStep = (curve) => (curve.isSplit ? 6 : 1.6);

/** Positions along the front of a section, split where an opening interrupts it. */
function openSpans(section, curve, offset, openings = []) {
  if (section.frontSpans) {
    return section.frontSpans.map(([from, to]) => {
      const steps = Math.max(1, Math.ceil((to - from) / SPAN_STEP));
      return Array.from({ length: steps + 1 }, (_, i) =>
        section.toT(from + ((to - from) * i) / steps),
      );
    });
  }

  const isRing = section.start === undefined;
  const perimeter = curve.perimeter(offset);
  const start = isRing ? 0 : curve.arcLength(section.start, offset);
  const width = isRing ? perimeter : curve.arcLength(section.end, offset) - start;
  const holes = [];
  for (const { t, halfWidth } of openings) {
    const centre = curve.arcLength(t, offset) - start;
    for (const middle of [centre - perimeter, centre, centre + perimeter]) {
      holes.push([middle - halfWidth, middle + halfWidth]);
    }
  }
  holes.sort((a, b) => a[0] - b[0]);

  const toT = (distance) => {
    if (isRing) return curve.fromArcLength(distance, offset);
    const t = section.start + ((section.end - section.start) * distance) / width;
    return Math.min(section.end - 1e-6, t);
  };
  const spans = [];
  const addSpan = (from, to) => {
    if (to - from < 0.05) return;
    const steps = Math.max(1, Math.ceil((to - from) / spanStep(curve)));
    spans.push(Array.from({ length: steps + 1 }, (_, i) => toT(from + ((to - from) * i) / steps)));
  };
  let cursor = 0;
  for (const [from, to] of holes) {
    if (to < cursor || from > width) continue;
    addSpan(cursor, Math.min(from, width));
    cursor = Math.max(cursor, to);
  }
  addSpan(cursor, width);
  return spans;
}

/** Cuts a section into narrow cells, with a limit at every aisle, cutout and block edge. */
function cutIntoCells(section, curve) {
  const { midOffset } = section;
  const isRing = section.start === undefined;
  const perimeter = curve.perimeter(midOffset);
  const origin = isRing ? 0 : curve.arcLength(section.start, midOffset);
  const width = isRing ? perimeter : curve.arcLength(section.end, midOffset) - origin;

  const distanceTo = (t) => {
    const distance = curve.arcLength(t, midOffset) - origin;
    return isRing ? ((distance % perimeter) + perimeter) % perimeter : distance;
  };
  const limits = new Set([0, width]);
  const addLimit = (distance) => {
    const wrapped = isRing ? ((distance % width) + width) % width : distance;
    limits.add(+Math.min(width, Math.max(0, wrapped)).toFixed(3));
  };
  const steps = Math.ceil(width / (curve.isSplit ? 4 : 1.1));
  for (let i = 1; i < steps; i++) addLimit((i * width) / steps);
  const aisles = section.aisles.map((aisle) => ({ ...aisle, distance: distanceTo(aisle.t) }));
  for (const { distance } of aisles) {
    addLimit(distance - AISLE_HALF_WIDTH);
    addLimit(distance + AISLE_HALF_WIDTH);
  }
  const cutouts = section.cutouts.map((cutout) => ({
    ...cutout,
    distance: distanceTo(cutout.t),
  }));
  for (const { distance, halfWidth } of cutouts) {
    addLimit(distance - halfWidth);
    addLimit(distance + halfWidth);
  }
  const blocks = section.blocks.map((block) => {
    const start = distanceTo(block.start);
    return { start, end: start + block.width, fromRow: block.fromRow };
  });
  for (const { start, end } of blocks) {
    addLimit(start);
    addLimit(end);
  }

  const isNear = (a, b, reach) => {
    const gap = Math.abs(a - b);
    return (isRing ? Math.min(gap, width - gap) : gap) < reach;
  };
  const toT = (distance) =>
    isRing
      ? curve.fromArcLength(distance, midOffset)
      : section.start + (section.end - section.start) * Math.min(0.999999, distance / width);

  const sorted = [...limits].sort((a, b) => a - b);
  const cells = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end - start < 0.02) continue;
    const middle = (start + end) / 2;
    const covering = blocks.filter(
      (block) =>
        (middle >= block.start && middle < block.end) || (isRing && middle + width < block.end),
    );
    cells.push({
      start: toT(start),
      end: toT(end),
      fromRow: covering.length ? Math.min(...covering.map((block) => block.fromRow)) : 0,
      aisles: aisles.filter((aisle) => isNear(middle, aisle.distance, AISLE_HALF_WIDTH)),
      cutouts: cutouts.filter((cutout) => isNear(middle, cutout.distance, cutout.halfWidth)),
    });
  }
  return cells;
}

const covers = (item, row) => row >= item.fromRow && row < item.toRow;

function regularStand(section, stadium) {
  const { curve, hasOpenCorners } = stadium;
  const { rowCount, rowDepth, offset, backOffset, baseHeight, heightAt } = section;
  const isRing = section.start === undefined;
  const mesh = new QuadMesh();
  const cells = cutIntoCells(section, curve);

  const isCut = (cell, row) => cell.cutouts.some((cutout) => covers(cutout, row));
  const cellHeight = (cell, row) => {
    const cutout = cell.cutouts.find((candidate) => covers(candidate, row));
    if (cutout) {
      return cutout.floorHeight === undefined
        ? heightAt(cutout.fromRow) - 0.02
        : cutout.floorHeight + 0.03;
    }
    if (row < cell.fromRow) return hasOpenCorners ? 0.05 : baseHeight - 0.02;
    return heightAt(Math.min(row, rowCount));
  };

  cells.forEach((cell, cellIndex) => {
    const nextCell = cells[cellIndex + 1] ?? (isRing ? cells[0] : null);
    for (let row = 0; row <= rowCount; row++) {
      const height = cellHeight(cell, row);
      const previousHeight = row ? cellHeight(cell, row - 1) : height;
      const front = offset + row * rowDepth;
      const back = row === rowCount ? Math.max(backOffset, front + 0.01) : front + rowDepth;
      const frontA = curve.pointAt(cell.start, front);
      const frontB = curve.pointAt(cell.end, front);
      const backA = curve.pointAt(cell.start, back);
      const backB = curve.pointAt(cell.end, back);
      const facing = [(frontA[2] + frontB[2]) / 2, (frontA[3] + frontB[3]) / 2];
      const cut = isCut(cell, row);
      const isOverDoorway = !cut && cell.cutouts.some((cutout) => row === cutout.toRow);
      const hasStairs =
        !cut &&
        row >= cell.fromRow &&
        row < rowCount &&
        cell.aisles.some((aisle) => covers(aisle, row));

      if (hasStairs) {
        const middle = (front + back) / 2;
        addStairs(mesh, {
          frontA,
          frontB,
          middleA: curve.pointAt(cell.start, middle),
          middleB: curve.pointAt(cell.end, middle),
          backA,
          backB,
          height,
          nextHeight: cellHeight(cell, row + 1),
          facing,
        });
      } else {
        const color = cut ? TINT.opening : TINT.step;
        addTread(mesh, { frontA, frontB, backA, backB, height, color });
      }

      if (Math.abs(height - previousHeight) > 0.01) {
        const sign = height > previousHeight ? -1 : 1;
        addWall(mesh, {
          from: frontA,
          to: frontB,
          low: Math.min(height, previousHeight),
          high: Math.max(height, previousHeight),
          normal: [sign * facing[0], 0, sign * facing[1]],
          color: isOverDoorway ? TINT.doorway : TINT.riser,
        });
      }

      if (nextCell) {
        const nextHeight = cellHeight(nextCell, row);
        if (Math.abs(nextHeight - height) > 0.05) {
          const sign = nextHeight > height ? -1 : 1;
          const parapet = cut !== isCut(nextCell, row) ? 0.75 : 0;
          addWall(mesh, {
            from: frontB,
            to: backB,
            low: Math.min(height, nextHeight),
            high: Math.max(height, nextHeight) + parapet,
            normal: [-frontB[3] * sign, 0, frontB[2] * sign],
            color: TINT.sideWall,
          });
        }
      }

      if (!isRing && (cellIndex === 0 || !nextCell)) {
        const [from, to, sign] = cellIndex ? [frontB, backB, 1] : [frontA, backA, -1];
        addWall(mesh, {
          from,
          to,
          low: 0,
          high: height + 1,
          normal: [-from[3] * sign, 0, from[2] * sign],
          color: TINT.gable,
        });
      }
    }

    // Far end of a tunnel that crosses the whole tier.
    if (cell.cutouts.some((cutout) => isTunnel(cutout) && cutout.toRow >= rowCount)) {
      const from = curve.pointAt(cell.start, backOffset);
      const to = curve.pointAt(cell.end, backOffset);
      addWall(mesh, {
        from,
        to,
        low: 0,
        high: heightAt(rowCount) + 0.1,
        normal: [-from[2], 0, -from[3]],
        color: TINT.tunnelEnd,
      });
    }
  });
  return mesh.toGeometry();
}

/** Glazed lounge that replaces a few rows. */
function addLounge(section, cutout, curve, root, materials) {
  const { backOffset, midOffset, heightAt, rowCount } = section;
  const perimeter = curve.perimeter(backOffset);
  const centre = curve.arcLength(cutout.t, backOffset);
  const widening = (perimeter / curve.perimeter(midOffset)) * 0.93;
  const reach = cutout.halfWidth * widening;
  const offset = backOffset - 0.3;
  const positions = Array.from({ length: 41 }, (_, i) =>
    curve.fromArcLength(centre + (i / 20 - 1) * reach + perimeter, offset),
  );
  const profile = [
    [offset, cutout.floorHeight],
    [offset, heightAt(rowCount)],
  ];
  const geometry = sweepAlongCurve(curve, positions, () => profile, { closed: false });
  addMesh(root, scaleU(geometry, 13), materials.boxes);
}

function addFrontWall(section, { curve, hasOpenCorners }, materials, sweep) {
  const { offset, baseHeight, midOffset } = section;
  const openings = section.cutouts.filter(isTunnel);
  if (hasOpenCorners) {
    for (const block of section.blocks) {
      if (block.fromRow === 0) continue;
      const centre = curve.arcLength(block.start, midOffset) + block.width / 2;
      openings.push({
        t: curve.fromArcLength(centre, midOffset),
        halfWidth: block.width / 2,
      });
    }
  }
  const wall = [
    [offset - 0.12, 0],
    [offset - 0.12, baseHeight + 0.75],
    [offset, baseHeight + 0.75],
    [offset, baseHeight - 0.4],
  ];
  sweep(section, offset, wall, materials.pitchWall, { openings });
}

/** Front edge of an upper tier: fascia, glass, handrail, and what closes the gap below. */
function addBalcony(section, sections, materials, sweep) {
  const { offset, baseHeight } = section;
  const fascia = [
    [offset + 0.6, baseHeight - 1.4],
    [offset - 0.22, baseHeight - 1.05],
    [offset - 0.22, baseHeight + 0.12],
    [offset, baseHeight + 0.12],
  ];
  const glass = [
    [offset - 0.1, baseHeight + 0.12],
    [offset - 0.1, baseHeight + 0.95],
  ];
  const handrail = [
    [offset - 0.14, baseHeight + 0.95],
    [offset - 0.14, baseHeight + 1.02],
    [offset - 0.04, baseHeight + 1.02],
  ];
  sweep(section, offset, fascia, materials.fascia, { castShadow: true });
  sweep(section, offset, glass, materials.glass);
  sweep(section, offset, handrail, materials.steel);

  const below = sections.find(
    (other) =>
      other !== section && other.side === section.side && Math.abs(other.backOffset - offset) < 0.5,
  );
  if (!below) return;
  const belowTop = below.heightAt(below.rowCount);
  const gap = baseHeight - 1.3 - belowTop;
  if (gap <= 0.05) return;
  const filling = [
    [offset + 0.02, belowTop - 0.05],
    [offset + 0.02, baseHeight - 1],
  ];
  sweep(section, offset, filling, gap > 1.7 ? materials.boxes : materials.darkWall);
}

/** Glazed boxes under an upper tier that starts behind the last row of the lower one. */
function addBoxesBelow(section, sections, curve, materials, sweep) {
  const { offset, baseHeight, side } = section;
  const lower = sections.find((other) => other.tier === 0);
  const along = curve.arcLength(section.boxesPosition ?? side * 2 + 0.8, lower.referenceOffset);
  const lastRow = lower.rowIntervals.reduce((last, intervals, row) => {
    const isCovered = intervals.some(([from, to]) => along > from - 1 && along < to + 1);
    return isCovered ? row : last;
  }, 0);
  const floor = lower.heightAt(lastRow + 1);
  const front = lower.offset + (lastRow + 1) * lower.rowDepth;
  const deck = [
    [front, floor + 0.05],
    [offset + 0.2, floor + 0.05],
  ];
  const boxes = [
    [offset + 0.1, floor + 0.05],
    [offset + 0.1, baseHeight - 1],
  ];
  sweep(section, offset, deck, materials.wall);
  sweep(section, offset, boxes, materials.boxes);
}

function ledBand(section, curve, positions) {
  const { offset, baseHeight, side } = section;
  const profile = [
    [offset - 0.3, baseHeight - 0.95],
    [offset - 0.3, baseHeight - 0.12],
  ];
  const geometry = sweepAlongCurve(curve, positions, () => profile, { closed: false });
  const splitLength = side % 2 ? SHORT_SIDE : LONG_SIDE;
  let length = curve.isSplit ? splitLength : curve.perimeter(offset);
  // Aligned decks start on their first row almost everywhere: count the length really covered.
  if (section.arrange) length = (positions.length - 1) * SPAN_STEP;
  return scaleU(geometry, Math.max(1, Math.round(length / TIER_PASS_LENGTH)));
}

/** Closes the back of the outermost section of each side. */
function addOuterWalls(sections, material, sweep) {
  const outermost = new Map();
  for (const section of sections) {
    const current = outermost.get(section.side);
    if (!current || current.offset < section.offset) outermost.set(section.side, section);
  }
  for (const section of outermost.values()) {
    if (section.isPolygonal) continue;
    const { backOffset } = section;
    const top = section.heightAt(section.rowCount);
    const wall = [
      [backOffset, top - 0.1],
      [backOffset, top + 1.6],
      [backOffset + 0.4, top + 1.6],
      [backOffset + 0.4, 0],
    ];
    sweep(section, backOffset, wall, material, { castShadow: true });
  }
}
