import { evenPositions, QuadMesh, scaleU, sweepAlongCurve } from '../engine/geometry.js';
import { addMesh, addStairs, addTread, addWall, TINT } from './parts.js';

const AISLE_HALF_WIDTH = 0.6;
const VOMITORY_HALF_WIDTH = 1.35;
const VOMITORY_ROWS = 4;

/**
 * Concrete of the stadiums traced as an SVG plan: three continuous rings.
 * Returns the meshes that can be touched to pick a seat.
 */
export function buildTracedStands(bowl, root, materials) {
  const { curve, tiers } = bowl;
  const touchable = tiers.map((tier) => {
    const steps = addMesh(root, tierGeometry(curve, tier), materials.concrete, {
      castShadow: tier.index > 0,
    });
    addTierTrim(curve, tier, root, materials);
    return steps;
  });
  addWallsBetweenTiers(curve, tiers, root, materials);
  return touchable;
}

/** Cuts the ring into narrow cells, with a limit on each side of every aisle and entrance. */
function cutIntoCells(curve, tier) {
  const { aisles, gaps, vomitories, midOffset, length, stepCount, firstRow, lastRow } = tier;
  const limits = new Set();
  const wrap = (distance) => +(((distance % length) + length) % length).toFixed(3);
  for (let i = 0; i < stepCount; i++) limits.add(+((i * length) / stepCount).toFixed(3));
  const addBothSides = (positions, halfWidth) => {
    for (const t of positions) {
      const centre = curve.arcLength(t, midOffset);
      limits.add(wrap(centre - halfWidth));
      limits.add(wrap(centre + halfWidth));
    }
  };
  addBothSides(aisles, AISLE_HALF_WIDTH);
  addBothSides(gaps, AISLE_HALF_WIDTH);
  addBothSides(vomitories, VOMITORY_HALF_WIDTH);

  const isNear = (positions, t, halfWidth) => {
    const distance = curve.arcLength(t, midOffset);
    return positions.some((other) => {
      const gap = Math.abs(curve.arcLength(other, midOffset) - distance);
      return Math.min(gap, length - gap) < halfWidth;
    });
  };

  const sorted = [...limits].sort((a, b) => a - b);
  const cells = [];
  sorted.forEach((start, index) => {
    const isLast = index === sorted.length - 1;
    const end = isLast ? length : sorted[index + 1];
    if (end - start < 0.02) return;
    const middle = (start + end) / 2;
    const t = curve.fromArcLength(middle, midOffset);
    const step = Math.min(stepCount - 1, Math.floor((middle / length) * stepCount));
    cells.push({
      start: curve.fromArcLength(start, midOffset),
      end: isLast ? 0 : curve.fromArcLength(end, midOffset),
      firstRow: firstRow[step],
      lastRow: lastRow[step],
      isAisle: isNear([...aisles, ...gaps], t, AISLE_HALF_WIDTH),
      hasVomitory: isNear(vomitories, t, VOMITORY_HALF_WIDTH),
    });
  });
  return cells;
}

function tierGeometry(curve, tier) {
  const { baseHeight, rowCount, rowDepth, offset, backOffset, vomitoryRow, heightAt } = tier;
  const mesh = new QuadMesh();
  const cells = cutIntoCells(curve, tier);

  const isOpening = (cell, row) =>
    cell.hasVomitory && row >= vomitoryRow && row < vomitoryRow + VOMITORY_ROWS;
  const cellHeight = (cell, row) => {
    if (cell.lastRow < 0) return baseHeight;
    if (row < cell.firstRow) return baseHeight - 0.02;
    if (isOpening(cell, row)) return heightAt(vomitoryRow) - 0.02;
    return heightAt(Math.min(row, cell.lastRow + 1));
  };

  const wallColor = (cell, row) => {
    if (row <= cell.firstRow) return TINT.shadow;
    const isOverDoorway = cell.hasVomitory && row === vomitoryRow + VOMITORY_ROWS;
    return isOverDoorway ? TINT.doorway : TINT.riser;
  };

  cells.forEach((cell, cellIndex) => {
    const nextCell = cells[(cellIndex + 1) % cells.length];
    for (let row = 0; row <= rowCount; row++) {
      const height = cellHeight(cell, row);
      const previousHeight = row ? cellHeight(cell, row - 1) : baseHeight - 0.6;
      const front = offset + row * rowDepth;
      const back = row === rowCount ? Math.max(backOffset, front + 0.01) : front + rowDepth;
      const frontA = curve.pointAt(cell.start, front);
      const frontB = curve.pointAt(cell.end, front);
      const backA = curve.pointAt(cell.start, back);
      const backB = curve.pointAt(cell.end, back);
      const facing = [(frontA[2] + frontB[2]) / 2, (frontA[3] + frontB[3]) / 2];
      const opening = isOpening(cell, row);
      const isUsed = row >= cell.firstRow && row <= cell.lastRow && row < rowCount;

      if (cell.isAisle && !opening && isUsed) {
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
        const treadColor = cell.isAisle ? TINT.aisle : TINT.step;
        const usedColor = opening ? TINT.opening : treadColor;
        const color = row < cell.firstRow ? TINT.shadow : usedColor;
        addTread(mesh, { frontA, frontB, backA, backB, height, color });
      }

      if (height > previousHeight + 0.01) {
        addWall(mesh, {
          from: frontA,
          to: frontB,
          low: previousHeight,
          high: height,
          normal: [-facing[0], 0, -facing[1]],
          color: wallColor(cell, row),
        });
      }

      const nextHeight = cellHeight(nextCell, row);
      if (Math.abs(nextHeight - height) > 0.05) {
        const parapet = opening !== isOpening(nextCell, row) ? 0.75 : 0;
        addWall(mesh, {
          from: frontB,
          to: backB,
          low: Math.min(height, nextHeight),
          high: Math.max(height, nextHeight) + parapet,
          normal: [-frontB[3], 0, frontB[2]],
          color: TINT.sideWall,
        });
      }
    }
  });
  return mesh.toGeometry();
}

/** Front wall of the lower tier; fascia, glass, handrail and underside of the others. */
function addTierTrim(curve, tier, root, materials) {
  const { offset, backOffset, baseHeight, topHeight } = tier;
  const positions = evenPositions(curve, offset, 260);
  const add = (profile, material, options) =>
    addMesh(
      root,
      sweepAlongCurve(curve, positions, () => profile),
      material,
      options,
    );

  if (tier.index === 0) {
    const wall = [
      [offset - 0.12, 0],
      [offset - 0.12, baseHeight + 0.75],
      [offset, baseHeight + 0.75],
      [offset, baseHeight - 0.4],
    ];
    add(wall, materials.pitchWall);
    return;
  }
  const fascia = [
    [offset + 1.2, baseHeight - 1.5],
    [offset - 0.25, baseHeight - 1.05],
    [offset - 0.25, baseHeight + 0.12],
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
  const underside = [
    [backOffset, baseHeight - 2.2 + (topHeight - baseHeight) * 0.82],
    [offset + 1.2, baseHeight - 1.5],
  ];
  add(fascia, materials.fascia, { castShadow: true });
  add(glass, materials.glass);
  add(handrail, materials.steel);
  add(underside, materials.soffit);
}

function addWallsBetweenTiers(curve, [lower, middle, upper], root, materials) {
  const positions = evenPositions(curve, 30, 260);
  const add = (profile, material, options) =>
    addMesh(
      root,
      sweepAlongCurve(curve, positions, () => profile),
      material,
      options,
    );

  const behindLower = [
    [lower.backOffset, 0],
    [lower.backOffset, middle.baseHeight + 1.2],
  ];
  const boxes = [
    [middle.backOffset - 0.05, middle.topHeight],
    [middle.backOffset - 0.05, upper.baseHeight - 1.35],
  ];
  const outerWall = [
    [upper.backOffset, upper.topHeight - 0.1],
    [upper.backOffset, upper.topHeight + 1.6],
    [upper.backOffset + 0.4, upper.topHeight + 1.6],
    [upper.backOffset + 0.4, 0],
  ];
  add(behindLower, materials.darkWall);
  const boxLength = 7;
  const boxCount = Math.round(curve.perimeter(middle.backOffset) / boxLength);
  scaleU(add(boxes, materials.boxes).geometry, boxCount);
  add(outerWall, materials.wall, { castShadow: true });
}
