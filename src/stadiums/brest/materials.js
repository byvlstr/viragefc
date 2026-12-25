import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  brickRoof: doubleSided({ color: 0x7d3d38, roughness: 0.8, envMapIntensity: 0.55 }),
  orangeBand: doubleSided({ color: 0xd8532a, roughness: 0.6, envMapIntensity: 0.7 }),
});
