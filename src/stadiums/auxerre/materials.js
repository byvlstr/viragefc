import { doubleSided, solid } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  strawRoof: doubleSided({ color: 0xc9ad76, roughness: 0.9, envMapIntensity: 0.55 }),
  blueCladding: doubleSided({ color: 0x9fb4d2, roughness: 0.7, envMapIntensity: 0.6 }),
  tealBand: doubleSided({ color: 0x6fb2c6, roughness: 0.8, envMapIntensity: 0.6 }),
  clayCourt: solid({ color: 0xb06a4a, roughness: 1 }),
});
