import { doubleSided, translucent } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  /** Inflated blue skin, lit from the inside at night. */
  blueSkin: doubleSided({
    color: 0x0b3fd0,
    roughness: 0.22,
    metalness: 0.1,
    emissive: 0x1450ff,
    userData: { glow: { jour: 0.04, soir: 0.22, nuit: 0.6 } },
  }),
  /** The same skin inside, above the last rows. */
  blueLining: doubleSided({
    color: 0x145a9c,
    roughness: 0.6,
    emissive: 0x1a5fb0,
    userData: { glow: { jour: 0.12, soir: 0.14, nuit: 0.2 } },
  }),
  ribbedSheets: translucent({
    color: 0xaeb6bb,
    opacity: 0.68,
    roughness: 0.4,
    emissive: 0xf4f8ff,
    emissiveIntensity: 0.05,
  }),
  darkSolar: doubleSided({ color: 0x2b303a, roughness: 0.35, metalness: 0.3 }),
});
