import { doubleSided, translucent } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  ribbedRoof: doubleSided({ color: 0xb6b8b7, roughness: 0.6, metalness: 0.15 }),
  /** Clear strip of the roof, above the first rows. */
  tintedSheets: translucent({ color: 0xaebcb4, opacity: 0.62, roughness: 0.35 }),
  greyCladding: doubleSided({ color: 0x9aa0a6, roughness: 0.55, metalness: 0.2 }),
  skyPaint: doubleSided({ color: 0x56a8dc, roughness: 0.6 }),
  rampConcrete: doubleSided({ color: 0x8d8a82, roughness: 0.9 }),
});
