/** Turns a flat [x0, z0, x1, z1, …] list into [[x0, z0], [x1, z1], …]. */
export function pairs(flat) {
  const points = [];
  for (let i = 0; i < flat.length; i += 2) points.push([flat[i], flat[i + 1]]);
  return points;
}

export function isInside(polygon, x, y) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses = a[1] > y !== b[1] > y;
    if (crosses && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** Intervals of an [along, offset] polygon crossed by the line `offset = value`. */
export function intervalsAtOffset(polygon, value) {
  const crossings = [];
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (a[1] > value !== b[1] > value) {
      crossings.push(a[0] + ((b[0] - a[0]) * (value - a[1])) / (b[1] - a[1]));
    }
  }
  crossings.sort((a, b) => a - b);
  const intervals = [];
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    intervals.push([crossings[i], crossings[i + 1]]);
  }
  return intervals;
}

const cross = (origin, a, b) =>
  (a[0] - origin[0]) * (b[1] - origin[1]) - (a[1] - origin[1]) * (b[0] - origin[0]);

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function convexHull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const halfHull = (list) => {
    const hull = [];
    for (const point of list) {
      while (hull.length > 1 && cross(hull[hull.length - 2], hull[hull.length - 1], point) <= 0) {
        hull.pop();
      }
      hull.push(point);
    }
    hull.pop();
    return hull;
  };
  return [...halfHull(sorted), ...halfHull([...sorted].reverse())];
}

/** Douglas–Peucker simplification of an open line. */
function simplifyLine(line, tolerance) {
  if (line.length < 3) return line;
  const first = line[0];
  const last = line[line.length - 1];
  const length = distance(first, last) || 1;
  let farthest = 0;
  let maximum = 0;
  line.forEach((point, index) => {
    const deviation = Math.abs(cross(first, last, point)) / length;
    if (deviation > maximum) {
      maximum = deviation;
      farthest = index;
    }
  });
  if (maximum < tolerance) return [first, last];
  return [
    ...simplifyLine(line.slice(0, farthest + 1), tolerance).slice(0, -1),
    ...simplifyLine(line.slice(farthest), tolerance),
  ];
}

/** Simplifies a closed outline and drops vertices closer than `minimumEdge`. */
export function simplifyOutline(outline, tolerance = 0.3, minimumEdge = 0.4) {
  let opposite = 0;
  let maximum = 0;
  outline.forEach((point, index) => {
    const reach = distance(point, outline[0]);
    if (reach > maximum) {
      maximum = reach;
      opposite = index;
    }
  });
  const simplified = [
    ...simplifyLine(outline.slice(0, opposite + 1), tolerance).slice(0, -1),
    ...simplifyLine([...outline.slice(opposite), outline[0]], tolerance).slice(0, -1),
  ];
  return simplified.filter((point, index) => {
    const previous = simplified[(index + simplified.length - 1) % simplified.length];
    return distance(point, previous) > minimumEdge;
  });
}
