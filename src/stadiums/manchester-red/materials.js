import { doubleSided, translucent } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  paleRoof: translucent({ color: 0xc9c7bf, opacity: 0.74, roughness: 0.6 }),
  opaqueRoof: doubleSided({ color: 0xb9b8b1, roughness: 0.7 }),
  slate: doubleSided({ color: 0x5d636b, roughness: 0.7, metalness: 0.1 }),
  paleCladding: doubleSided({ color: 0xa9afb5, roughness: 0.55, metalness: 0.2 }),
  brick: doubleSided({ color: 0x7a4a3f, roughness: 0.9 }),
  redCladding: doubleSided({ color: 0xc01a22, roughness: 0.6 }),
  greenGlass: translucent({ color: 0x3f625b, opacity: 0.86, roughness: 0.14, metalness: 0.3 }),
});
