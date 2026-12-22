import { convexHull } from '../bowl/polygons.js';
import { pointAbove, scaleU, sweepAlongCurve } from '../engine/geometry.js';

const average = (values) => values.reduce((sum, value) => sum + value) / values.length;
const maximum = (values) => Math.max(...values);

/**
 * Outline of the top of the stands, measured on the real rows and smoothed. A roof drawn from it
 * always follows the bowl, whatever its shape.
 *
 * Returns, for `count` positions around the curve: `backOffset` and `topHeight` of the last row.
 */
export function standOutline(stadium, { count = 240, smoothing = 9 } = {}) {
  const { curve, sections } = stadium;
  const measureOffset = 20;
  const perimeter = curve.perimeter(measureOffset);
  const positions = Array.from({ length: count }, (_, i) =>
    curve.fromArcLength((i * perimeter) / count, measureOffset),
  );
  const backOffset = new Float32Array(count);
  const topHeight = new Float32Array(count);
  positions.forEach((t, index) => {
    for (const section of sections) {
      const along = curve.arcLength(t, section.referenceOffset);
      section.rowIntervals.forEach((intervals, row) => {
        if (!intervals.some(([from, to]) => along > from - 1.5 && along < to + 1.5)) return;
        const back = section.offset + (row + 1) * section.rowDepth;
        backOffset[index] = Math.max(backOffset[index], back);
        topHeight[index] = Math.max(topHeight[index], section.heightAt(row + 1));
      });
    }
  });

  const filter = (values, combine) =>
    values.map((_, i) => {
      const around = [];
      for (let k = -smoothing; k <= smoothing; k++) around.push(values[(i + k + count) % count]);
      return combine(around);
    });
  const smooth = (values) => filter(filter(filter(values, maximum), average), average);
  return {
    curve,
    count,
    positions,
    backOffset: smooth(backOffset),
    topHeight: smooth(topHeight),
  };
}

/**
 * The same outline without any hollow: distance from the front row to the smallest convex shape
 * around the stands. For roofs and facades that do not follow the stands closely.
 */
export function convexOffsets({ curve, positions, backOffset }) {
  const hull = convexHull(positions.map((t, i) => curve.pointAt(t, backOffset[i]).slice(0, 2)));
  return positions.map((t, index) => {
    const [x, z, normalX, normalZ] = curve.pointAt(t, 0);
    let farthest = backOffset[index];
    hull.forEach((from, i) => {
      const to = hull[(i + 1) % hull.length];
      const edgeX = to[0] - from[0];
      const edgeZ = to[1] - from[1];
      const determinant = normalX * edgeZ - normalZ * edgeX;
      if (Math.abs(determinant) < 1e-9) return;
      const along = ((from[0] - x) * edgeZ - (from[1] - z) * edgeX) / determinant;
      const share = ((from[0] - x) * normalZ - (from[1] - z) * normalX) / determinant;
      if (share >= 0 && share <= 1) farthest = Math.max(farthest, along);
    });
    return farthest;
  });
}

/** Surface around the whole bowl. `profileAt(index)` returns [offset, height] points. */
export function sweepOutline(outline, profileAt, uRepeat = 1) {
  const profile = (t, fraction, index) => profileAt(index);
  return scaleU(sweepAlongCurve(outline.curve, outline.positions, profile), uRepeat);
}

/** Radial ribs following a profile. `stride` skips profile points. */
export function addRibs(beams, outline, profileAt, { count, stride = 1, width, height, color }) {
  const { curve, positions } = outline;
  for (let i = 0; i < count; i++) {
    const index = Math.round((i * outline.count) / count) % outline.count;
    const profile = profileAt(index);
    const point = ([offset, y]) => pointAbove(curve, positions[index], offset, y);
    for (let k = 0; k + stride < profile.length; k += stride) {
      beams.add(point(profile[k]), point(profile[k + stride]), width, height, color);
    }
  }
}
