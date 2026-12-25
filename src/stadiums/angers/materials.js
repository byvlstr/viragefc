import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  /** Dark metal mesh that wraps the two newest stands. */
  blackMesh: doubleSided({ color: 0x1b1c1f, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.6 }),
  flatRoof: doubleSided({ color: 0x5a5753, roughness: 0.95, envMapIntensity: 0.4 }),
  waveRoof: doubleSided({ color: 0x4c5360, roughness: 0.6, metalness: 0.2 }),
});
