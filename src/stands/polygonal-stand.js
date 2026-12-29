import { QuadMesh } from '../engine/geometry.js';
import { addStairs, addTread, addWall, TINT } from './parts.js';

const AISLE_HALF_WIDTH = 0.55;
/** Two blocks closer than this share their steps, in metres. */
const BLOCK_REACH = 0.7;

const contains = (intervals, along) => intervals.some(([from, to]) => along > from && along < to);

/**
 * A stand made of straight rows whose number changes along the way.
 * Its outer walls go down to the ground, or to `section.wallsFrom` metres.
 * Also records in `section.frontSpans` where the first row exists.
 * `frontColor`: wall around the pitch, [r, g, b]; `isCovered`: another tier hides the last row;
 * `aisleColor`: painted steps, [r, g, b].
 */
export function polygonalStand(section, curve, { frontColor, isCovered, aisleColor }) {
  const { rowCount, rowDepth, offset, backOffset, baseHeight, rowIntervals, heightAt } = section;
  const mesh = new QuadMesh();
  const cells = cutIntoCells(section);
  section.frontSpans = frontSpans(cells);

  const pointAt = (along, rowOffset) => curve.pointAt(section.toT(along), rowOffset);
  const wallsFrom = section.wallsFrom ?? 0;
  const floor = section.tier ? baseHeight - 1.1 : 0;
  const frontWallColor = section.tier ? TINT.shadow : frontColor;
  const isCut = (cell, row) =>
    cell.cutouts.some((cutout) => row >= cutout.fromRow && row < cutout.toRow);
  /** Height of a cell at a row, or null where there is no stand. */
  const cellHeight = (cell, row) => {
    if (cell.firstRow < 0 || row < cell.firstRow || row > cell.lastRow + 1) return null;
    const cutout = cell.cutouts.find((c) => row >= c.fromRow && row < c.toRow);
    if (cutout) return heightAt(cutout.fromRow) - 0.02;
    return heightAt(Math.min(row, cell.lastRow + 1));
  };
  const neighbour = (index) =>
    section.isRing ? cells[(index + cells.length) % cells.length] : cells[index];

  cells.forEach((cell, cellIndex) => {
    if (cell.firstRow < 0) return;
    const sides = [neighbour(cellIndex + 1), neighbour(cellIndex - 1)];
    const lastRow = cell.lastRow + 1;
    for (let row = cell.firstRow; row <= lastRow; row++) {
      const height = cellHeight(cell, row);
      const isFirst = row === cell.firstRow;
      const isLast = row === lastRow;
      let previousHeight = cell.firstRow && !section.tier ? 0 : floor;
      if (!isFirst) previousHeight = cellHeight(cell, row - 1);

      const front = offset + row * rowDepth;
      let back = front + rowDepth;
      if (isLast) {
        const reachesBack = cell.lastRow === rowCount - 1;
        back = reachesBack ? Math.max(backOffset, front + 0.02) : front + 0.9;
      }
      const frontA = pointAt(cell.start, front);
      const frontB = pointAt(cell.end, front);
      const backA = pointAt(cell.start, back);
      const backB = pointAt(cell.end, back);
      const facing = [frontA[2], frontA[3]];
      const cut = isCut(cell, row);
      const isOverDoorway = !cut && cell.cutouts.some((cutout) => row === cutout.toRow);

      if (!cut && !isLast && isAisle(cell, row, rowIntervals)) {
        const middle = (front + back) / 2;
        addStairs(mesh, {
          frontA,
          frontB,
          middleA: pointAt(cell.start, middle),
          middleB: pointAt(cell.end, middle),
          backA,
          backB,
          height,
          nextHeight: cellHeight(cell, row + 1),
          facing,
          color: aisleColor,
        });
      } else {
        // Painted aisles: also the gaps between two blocks that are too wide for stairs.
        const isGap = aisleColor && !isLast && !contains(rowIntervals[row], cell.middle);
        const treadColor = isGap ? aisleColor : TINT.step;
        const color = cut ? TINT.opening : treadColor;
        addTread(mesh, { frontA, frontB, backA, backB, height, color });
      }

      if (Math.abs(height - previousHeight) > 0.01) {
        const sign = height > previousHeight ? -1 : 1;
        const isGap =
          aisleColor && !contains(rowIntervals[Math.min(row, rowCount - 1)], cell.middle);
        const riserColor = isGap ? aisleColor : TINT.riser;
        const plainColor = isFirst ? frontWallColor : riserColor;
        const parapet = isFirst && cell.firstRow ? 0.8 : 0;
        addWall(mesh, {
          from: frontA,
          to: frontB,
          low: Math.min(height, previousHeight),
          high: Math.max(height, previousHeight) + parapet,
          normal: [sign * facing[0], 0, sign * facing[1]],
          color: isOverDoorway ? TINT.doorway : plainColor,
        });
      }

      if (isLast) {
        addWall(mesh, {
          from: backA,
          to: backB,
          low: wallsFrom,
          high: height + 1,
          normal: [facing[0], 0, facing[1]],
          color: isCovered ? TINT.shadow : TINT.gable,
        });
      }

      // Side walls, where the neighbour is lower or missing.
      sides.forEach((other, sideIndex) => {
        const [from, to, sign] = sideIndex ? [frontA, backA, -1] : [frontB, backB, 1];
        const otherHeight = other ? cellHeight(other, row) : null;
        const isMissing = otherHeight === null;
        if (!isMissing && otherHeight >= height - 0.05) return;
        let parapet = 0;
        if (isMissing) parapet = 1;
        else if (!cut && isCut(other, row)) parapet = 0.75;
        addWall(mesh, {
          from,
          to,
          low: isMissing ? wallsFrom : otherHeight,
          high: height + parapet,
          normal: [-from[3] * sign, 0, from[2] * sign],
          color: isMissing ? TINT.standEnd : TINT.sideWall,
        });
      });
    }
  });
  return mesh.toGeometry();
}

/** Narrow cells with a limit at every block edge, aisle and cutout. */
function cutIntoCells({ length, rowIntervals, middleAisles, cutouts }) {
  const limits = new Set([0, length]);
  const addLimit = (along) => {
    if (along > 0 && along < length) limits.add(+along.toFixed(2));
  };
  for (let along = 1.5; along < length; along += 1.5) addLimit(along);
  rowIntervals.forEach((intervals, row) => {
    if (row % 4 === 0) intervals.flat().forEach(addLimit);
  });
  for (const { along } of middleAisles) {
    addLimit(along - AISLE_HALF_WIDTH);
    addLimit(along + AISLE_HALF_WIDTH);
  }
  for (const { along, halfWidth } of cutouts) {
    addLimit(along - halfWidth);
    addLimit(along + halfWidth);
  }
  const sorted = [...limits]
    .sort((a, b) => a - b)
    .filter((limit, i, all) => i === 0 || limit - all[i - 1] > 0.12);

  return sorted.slice(0, -1).map((start, index) => {
    const end = sorted[index + 1];
    const middle = (start + end) / 2;
    const covered = rowIntervals.map((intervals) =>
      intervals.some(([from, to]) => end > from - BLOCK_REACH && start < to + BLOCK_REACH),
    );
    return {
      start,
      end,
      middle,
      firstRow: covered.indexOf(true),
      lastRow: covered.lastIndexOf(true),
      cutouts: cutouts.filter((cutout) => Math.abs(cutout.along - middle) < cutout.halfWidth),
      middleAisles: middleAisles.filter(
        (aisle) => Math.abs(aisle.along - middle) < AISLE_HALF_WIDTH,
      ),
    };
  });
}

/** An aisle inside a block, or the gap between two blocks. */
function isAisle(cell, row, rowIntervals) {
  if (cell.end - cell.start >= 1.45) return false;
  return (
    cell.middleAisles.some((aisle) => row >= aisle.fromRow) ||
    !contains(rowIntervals[row], cell.middle)
  );
}

function frontSpans(cells) {
  const spans = [];
  for (const cell of cells) {
    if (cell.firstRow !== 0) continue;
    const last = spans[spans.length - 1];
    if (last && Math.abs(last[1] - cell.start) < 0.2) last[1] = cell.end;
    else spans.push([cell.start, cell.end]);
  }
  return spans;
}
