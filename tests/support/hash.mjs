/** Small, fast fingerprint of a list of numbers, rounded to the millimetre. */
export function hashNumbers(numbers) {
  let a = 0x811c9dc5;
  let b = 0x1234567;
  for (const number of numbers) {
    const value = Math.round(number * 1000) | 0;
    a = Math.imul(a ^ value, 0x01000193);
    b = Math.imul(b + value, 0x5bd1e995) ^ (b >>> 13);
  }
  const hex = (value) => (value >>> 0).toString(16).padStart(8, '0');
  return hex(a) + hex(b);
}
