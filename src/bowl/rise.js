/** Height gained after `row` rows: stands get steeper towards the back. */
export const parabolicRise = (slope, curvature) => (row) => slope * row + curvature * row * row;
