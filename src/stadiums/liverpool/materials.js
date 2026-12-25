import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  orangeBrick: doubleSided({ color: 0xb0623c, roughness: 0.9, envMapIntensity: 0.55 }),
});
