/** Repeatable pseudo-random numbers in [0, 1): the scenery is the same at every visit. */
export function createRandom(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}
