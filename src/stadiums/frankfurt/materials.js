import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  /** White membrane: bright from above, warm from below. */
  vaults: doubleSided({
    color: 0xe9e8e2,
    roughness: 0.6,
    emissive: 0xfff4e0,
    emissiveIntensity: 0.14,
  }),
  slats: doubleSided({ color: 0xa4a7aa, roughness: 0.5, metalness: 0.3 }),
  greyRing: doubleSided({ color: 0xa7adb2, roughness: 0.6, metalness: 0.1 }),
  /** Folded cloth around the top of the video cube. */
  brownCloth: doubleSided({ color: 0x5a5048, roughness: 0.9 }),
});
