/**
 * Bowl curves.
 *
 * Every stand follows a closed curve around the pitch. A position on it is described by:
 *  - `t` in [0, 8): 0–1 top side, 1–2 corner, 2–3 right side, 3–4 corner, 4–5 bottom side,
 *    5–6 corner, 6–7 left side, 7–8 corner. The middle of side `s` is therefore `s * 2 + 0.5`.
 *  - `offset`: distance in metres behind the front line.
 *
 * World units are metres: x runs along the pitch, z across it, y up.
 *
 * Every curve exposes the same interface:
 *  - pointAt(t, offset)            -> [x, z, normalX, normalZ]
 *  - arcLength(t, offset)          -> metres travelled from t = 0
 *  - fromArcLength(length, offset) -> t
 *  - perimeter(offset)             -> metres
 *  - nearest(x, z)                 -> t of the closest normal (table-based curves only)
 *  - halfSpan: half the width of a side, in units of t
 *  - isSplit: true when the four stands are separate
 */
const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;
const SEGMENTS = 8;

const wrap = (value, size) => ((value % size) + size) % size;

/** Straight sides joined by circular corners. Offsets keep the corner centres. */
export function roundedRectangle({ halfLength, halfWidth }) {
  const cornerStart = { 1: -HALF_PI, 3: 0, 5: HALF_PI, 7: 2 * HALF_PI };

  const pointAt = (position, offset) => {
    const t = wrap(position, SEGMENTS);
    const segment = Math.floor(t);
    const fraction = t - segment;
    switch (segment) {
      case 0:
        return [-halfLength + 2 * halfLength * fraction, -halfWidth - offset, 0, -1];
      case 2:
        return [halfLength + offset, -halfWidth + 2 * halfWidth * fraction, 1, 0];
      case 4:
        return [halfLength - 2 * halfLength * fraction, halfWidth + offset, 0, 1];
      case 6:
        return [-halfLength - offset, halfWidth - 2 * halfWidth * fraction, -1, 0];
      default: {
        const centreX = segment === 1 || segment === 3 ? halfLength : -halfLength;
        const centreZ = segment === 1 || segment === 7 ? -halfWidth : halfWidth;
        const angle = cornerStart[segment] + fraction * HALF_PI;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return [centreX + offset * cos, centreZ + offset * sin, cos, sin];
      }
    }
  };

  const segmentLength = (segment, offset) => {
    if (segment % 2) return HALF_PI * offset;
    return segment % 4 ? 2 * halfWidth : 2 * halfLength;
  };

  const perimeter = (offset) => {
    let length = 0;
    for (let segment = 0; segment < SEGMENTS; segment++) length += segmentLength(segment, offset);
    return length;
  };

  const arcLength = (position, offset) => {
    const t = wrap(position, SEGMENTS);
    const segment = Math.floor(t);
    let length = 0;
    for (let i = 0; i < segment; i++) length += segmentLength(i, offset);
    return length + (t - segment) * segmentLength(segment, offset);
  };

  const fromArcLength = (length, offset) => {
    let remaining = wrap(length, perimeter(offset));
    for (let segment = 0; segment < SEGMENTS; segment++) {
      const current = segmentLength(segment, offset);
      if (remaining <= current) return segment + remaining / current;
      remaining -= current;
    }
    return 0;
  };

  return { pointAt, arcLength, fromArcLength, perimeter, halfSpan: 1, isSplit: false };
}

/**
 * Superellipse |x/a|^n + |z/b|^n = 1 with exact parallel offsets.
 * `landmarks` are eight [x, z] points: side middle, side limit, side middle, … clockwise from the
 * top. They pin t = 0.5, 1.5, 2.5…
 */
export function superellipse({ halfLength, halfWidth, exponent, landmarks, reach = 60 }) {
  const count = 6000;
  const table = createTable(count);
  let previousAngle = null;
  for (let i = 0; i <= count; i++) {
    const polar = -Math.PI + (i / count) * TAU;
    const cos = Math.cos(polar);
    const sin = Math.sin(polar);
    const radius = Math.pow(
      Math.pow(Math.abs(cos / halfLength), exponent) +
        Math.pow(Math.abs(sin / halfWidth), exponent),
      -1 / exponent,
    );
    table.x[i] = radius * cos;
    table.z[i] = radius * sin;
    const gradientX =
      (Math.sign(cos) * Math.pow(Math.abs(table.x[i]) / halfLength, exponent - 1)) / halfLength;
    const gradientZ =
      (Math.sign(sin) * Math.pow(Math.abs(table.z[i]) / halfWidth, exponent - 1)) / halfWidth;
    let angle = Math.atan2(gradientZ, gradientX);
    if (previousAngle !== null) {
      while (angle < previousAngle - 1e-6 - Math.PI) angle += TAU;
      while (angle > previousAngle + Math.PI) angle -= TAU;
      angle = Math.max(angle, previousAngle);
      table.length[i] =
        table.length[i - 1] + Math.hypot(table.x[i] - table.x[i - 1], table.z[i] - table.z[i - 1]);
    }
    table.angle[i] = angle;
    previousAngle = angle;
  }
  return curveFromTable(table, count, landmarks, reach);
}

/**
 * Any convex outline, given clockwise as seen from above. Corners become arcs once offset.
 * See `superellipse` for `landmarks`. `margin` is how far in front of the outline a point may be:
 * keep it small when the outline has sharp corners.
 */
export function convexOutline({ points, landmarks, reach = 60, margin }) {
  const size = points.length;
  const x = [];
  const z = [];
  const angle = [];
  const push = (pointX, pointZ, normalAngle) => {
    x.push(pointX);
    z.push(pointZ);
    angle.push(normalAngle);
  };
  const edgeNormal = (index) => {
    const from = points[index % size];
    const to = points[(index + 1) % size];
    return Math.atan2(-(to[0] - from[0]), to[1] - from[1]);
  };

  let previous = edgeNormal(size - 1);
  for (let i = 0; i < size; i++) {
    const from = points[i];
    const to = points[(i + 1) % size];
    let next = edgeNormal(i);
    while (next < previous - 1e-6) next += TAU;
    // Turn on the spot at the vertex…
    const turnSteps = Math.max(1, Math.ceil((next - previous) / 0.03));
    for (let step = 0; step <= turnSteps; step++) {
      push(from[0], from[1], previous + ((next - previous) * step) / turnSteps);
    }
    previous = next;
    // …then walk along the edge.
    const edgeSteps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.25);
    for (let step = 1; step < edgeSteps; step++) {
      push(
        from[0] + ((to[0] - from[0]) * step) / edgeSteps,
        from[1] + ((to[1] - from[1]) * step) / edgeSteps,
        previous,
      );
    }
  }
  push(x[0], z[0], angle[0] + TAU);

  const count = x.length - 1;
  const length = new Float64Array(count + 1);
  for (let i = 1; i <= count; i++) {
    length[i] = length[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
  }
  return curveFromTable({ x, z, angle, length }, count, landmarks, reach, margin);
}

/** Four straight, separate stands with open corners. `t` is interpolated across the gaps. */
export function splitStands({ halfLength, halfWidth }) {
  const alongPitch = { front: halfWidth, halfSpan: halfLength };
  const acrossPitch = { front: halfLength, halfSpan: halfWidth };
  return separateStands([alongPitch, acrossPitch, alongPitch, acrossPitch]);
}

/**
 * Same as `splitStands`, for stands of different lengths. For each side, clockwise from the top:
 * `front`, distance from the centre spot to the first row, and `halfSpan`, half of its length.
 */
export function separateStands(sides) {
  const cornerLength = 12;
  const segmentLength = (segment) => (segment % 2 ? cornerLength : 2 * sides[segment / 2].halfSpan);
  const total = 4 * cornerLength + sides.reduce((sum, side) => sum + 2 * side.halfSpan, 0);

  const straightPoint = (t, offset) => {
    const segment = Math.floor(t);
    const { front, halfSpan } = sides[segment / 2];
    const along = 2 * halfSpan * (t - segment);
    switch (segment) {
      case 0:
        return [-halfSpan + along, -front - offset, 0, -1];
      case 2:
        return [front + offset, -halfSpan + along, 1, 0];
      case 4:
        return [halfSpan - along, front + offset, 0, 1];
      default:
        return [-front - offset, halfSpan - along, -1, 0];
    }
  };

  const pointAt = (position, offset) => {
    const t = wrap(position, SEGMENTS);
    const segment = Math.floor(t);
    const fraction = t - segment;
    if (segment % 2 === 0) return straightPoint(t, offset);
    const from = straightPoint(segment - 1 + 0.99999, offset);
    const to = straightPoint((segment + 1) % SEGMENTS, offset);
    const cos = Math.cos((fraction * Math.PI) / 2);
    const sin = Math.sin((fraction * Math.PI) / 2);
    return [
      from[0] + (to[0] - from[0]) * fraction,
      from[1] + (to[1] - from[1]) * fraction,
      from[2] * cos + to[2] * sin,
      from[3] * cos + to[3] * sin,
    ];
  };

  const arcLength = (position) => {
    const t = wrap(position, SEGMENTS);
    const segment = Math.floor(t);
    let length = 0;
    for (let i = 0; i < segment; i++) length += segmentLength(i);
    return length + (t - segment) * segmentLength(segment);
  };

  const fromArcLength = (length) => {
    let remaining = wrap(length, total);
    for (let segment = 0; segment < SEGMENTS; segment++) {
      const current = segmentLength(segment);
      if (remaining < current) return segment + remaining / current;
      remaining -= current;
    }
    return 0;
  };

  return {
    pointAt,
    arcLength,
    fromArcLength,
    perimeter: () => total,
    halfSpan: 0.5,
    isSplit: true,
  };
}

function createTable(count) {
  return {
    x: new Float64Array(count + 1),
    z: new Float64Array(count + 1),
    angle: new Float64Array(count + 1),
    length: new Float64Array(count + 1),
  };
}

/**
 * Builds the curve interface from sampled points with their normal angle and cumulative length.
 * The length of a parallel curve is `length + offset * turnedAngle`, so offsets stay exact.
 */
function curveFromTable(table, count, landmarks, reach, margin = 6) {
  const baseLength = table.length[count];
  const turnedAngle = table.angle[count] - table.angle[0];

  /** Table index whose normal passes closest to the point. */
  const nearestIndex = (x, z) => {
    let best = 0;
    let bestDistance = 1e9;
    for (let i = 0; i < count; i++) {
      const dx = x - table.x[i];
      const dz = z - table.z[i];
      const cos = Math.cos(table.angle[i]);
      const sin = Math.sin(table.angle[i]);
      const along = dx * cos + dz * sin;
      const across = Math.abs(-dx * sin + dz * cos);
      const inReach = along > -margin && along < reach && Math.hypot(dx, dz) < reach + 2;
      if (inReach && across < bestDistance) {
        bestDistance = across;
        best = i;
      }
    }
    return best;
  };

  const interpolate = (values, index) => {
    const low = Math.min(count - 1, Math.floor(index));
    return values[low] + (values[low + 1] - values[low]) * (index - low);
  };

  const perimeter = (offset) => baseLength + offset * turnedAngle;

  const lengthAtIndex = (index, offset) => {
    const turns = Math.floor(index / count);
    const local = index - turns * count;
    return (
      turns * perimeter(offset) +
      interpolate(table.length, local) +
      offset * (interpolate(table.angle, local) - table.angle[0])
    );
  };

  const indexAtLength = (length, offset) => {
    const total = perimeter(offset);
    const turns = Math.floor(length / total);
    const target = length - turns * total;
    const lengthAt = (i) => table.length[i] + offset * (table.angle[i] - table.angle[0]);
    let low = 0;
    let high = count;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (lengthAt(middle) <= target) low = middle;
      else high = middle;
    }
    const from = lengthAt(low);
    const to = lengthAt(high);
    return turns * count + low + (to > from ? (target - from) / (to - from) : 0);
  };

  // t is linear in metres (measured at a typical mid-stand offset) between two landmarks.
  const landmarkOffset = 20;
  const landmarkIndex = landmarks.map(([x, z]) => nearestIndex(x, z));
  for (let i = 1; i < SEGMENTS; i++) {
    while (landmarkIndex[i] < landmarkIndex[i - 1]) landmarkIndex[i] += count;
  }
  landmarkIndex.push(landmarkIndex[0] + count);
  const landmarkLength = landmarkIndex.map((index) => lengthAtIndex(index, landmarkOffset));

  const indexFromT = (t) => {
    const shifted = wrap(t - 0.5, SEGMENTS);
    const segment = Math.floor(shifted);
    const from = landmarkLength[segment];
    const to = landmarkLength[segment + 1];
    return indexAtLength(from + (to - from) * (shifted - segment), landmarkOffset);
  };

  const tFromIndex = (start) => {
    let index = start;
    while (index < landmarkIndex[0]) index += count;
    while (index >= landmarkIndex[0] + count) index -= count;
    const length = lengthAtIndex(index, landmarkOffset);
    let segment = 0;
    while (segment < SEGMENTS - 1 && length >= landmarkLength[segment + 1]) segment++;
    const from = landmarkLength[segment];
    const to = landmarkLength[segment + 1];
    return wrap(segment + (length - from) / (to - from) + 0.5, SEGMENTS);
  };

  const originIndex = indexFromT(0);
  const originLength = (offset) => lengthAtIndex(originIndex, offset);

  const pointAt = (t, offset) => {
    const index = wrap(indexFromT(wrap(t, SEGMENTS)), count);
    const angle = interpolate(table.angle, index);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [
      interpolate(table.x, index) + offset * cos,
      interpolate(table.z, index) + offset * sin,
      cos,
      sin,
    ];
  };

  const arcLength = (position, offset) => {
    const t = wrap(position, SEGMENTS);
    if (t === 0) return 0;
    return wrap(lengthAtIndex(indexFromT(t), offset) - originLength(offset), perimeter(offset));
  };

  const fromArcLength = (length, offset) =>
    tFromIndex(indexAtLength(wrap(length, perimeter(offset)) + originLength(offset), offset));

  const nearest = (x, z) => tFromIndex(nearestIndex(x, z));

  return { pointAt, arcLength, fromArcLength, perimeter, nearest, halfSpan: 1, isSplit: false };
}
