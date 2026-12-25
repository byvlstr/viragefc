/** Value between two others: `from` when `share` is 0, `to` when it is 1. */
export const mix = (from, to, share) => from + (to - from) * share;
