/*
 * Ticket plans leave wide gaps between the rings of blocks. These helpers move the unrolled blocks
 * ({ name, deck, polygon: [[along, offset], …] }) so that the decks touch each other, as they do in
 * reality. Used by the `arrange` option of the levels, see plan-bowl.js.
 */
const STEP = 1;

/** Lowest (`pick` = Math.min) or highest offset of the blocks at each metre of the ring. */
function edgeOf(blocks, length, pick) {
  const count = Math.ceil(length / STEP);
  const values = new Array(count).fill(null);
  const visit = (along, offset) => {
    const index = ((Math.floor(along / STEP) % count) + count) % count;
    values[index] = values[index] === null ? offset : pick(values[index], offset);
  };
  for (const { polygon } of blocks) {
    polygon.forEach((from, i) => {
      const to = polygon[(i + 1) % polygon.length];
      const steps = Math.max(1, Math.ceil((Math.abs(to[0] - from[0]) / STEP) * 2));
      for (let k = 0; k <= steps; k++) {
        const share = k / steps;
        visit(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share);
      }
    });
  }
  if (values.every((value) => value === null)) return () => 0;

  // Gaps take the value of the closest block; the sides of a block hide its real edge, so each
  // metre keeps the most common value around it.
  const nearest = values.map((value, index) => {
    for (let reach = 0; value === null; reach++) {
      value = values[(index + reach) % count] ?? values[(index - reach + count * 2) % count];
    }
    return value;
  });
  const smooth = nearest.map((_, index) => {
    const around = [-2, -1, 0, 1, 2].map((shift) => nearest[(index + shift + count) % count]);
    return around.sort((a, b) => a - b)[2];
  });
  return (along) => smooth[((Math.floor(along / STEP) % count) + count) % count];
}

const shifted = (blocks, shiftAt) =>
  blocks.map((block) => ({
    ...block,
    polygon: block.polygon.map(([along, offset]) => [along, offset + shiftAt(along)]),
  }));

/** Every block starts at the same distance from the first row of the stadium. */
export function alignFront(blocks, offset, length) {
  const front = edgeOf(blocks, length, Math.min);
  return shifted(blocks, (along) => offset - front(along));
}

/** The blocks start `gap` metres behind the last row of the others. */
export function placeBehind(blocks, others, gap, length) {
  const front = edgeOf(blocks, length, Math.min);
  const back = edgeOf(others, length, Math.max);
  return shifted(blocks, (along) => back(along) + gap - front(along));
}

/** Several rings of blocks become one continuous tier: `rings` are listed from front to back. */
export function stackRings(rings, { offset, gap, length }) {
  const [first, ...others] = rings;
  let stacked = alignFront(first, offset, length);
  for (const ring of others) {
    if (ring.length) stacked = [...stacked, ...placeBehind(ring, stacked, gap, length)];
  }
  return stacked;
}

/** Makes blocks shallower or deeper, measured from the first row of the stadium. */
export function scaleDepth(blocks, factor) {
  return blocks.map((block) => ({
    ...block,
    polygon: block.polygon.map(([along, offset]) => [along, offset * factor]),
  }));
}
