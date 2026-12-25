import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  slateCladding: doubleSided({ color: 0x3d4146, roughness: 0.6, envMapIntensity: 0.6 }),
});
