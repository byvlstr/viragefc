import { doubleSided, translucent } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  metalRoof: doubleSided({ color: 0x9fa3a6, roughness: 0.6, metalness: 0.2 }),
  /** Metal panels under the roof, tinted by the seats. */
  warmSoffit: doubleSided({ color: 0x5b4544, roughness: 0.6, metalness: 0.2 }),
  ribbedSheets: translucent({ color: 0xc4cdd2, opacity: 0.66, roughness: 0.4 }),
  greenGlass: translucent({ color: 0x3d5f59, opacity: 0.86, roughness: 0.14, metalness: 0.3 }),
  redMural: doubleSided({ color: 0xb21f24, roughness: 0.7 }),
});
