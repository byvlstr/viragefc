import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  whiteWall: doubleSided({ color: 0xe4e6e8, roughness: 0.75 }),
  steelBands: doubleSided({
    color: 0x8f98a3,
    roughness: 0.36,
    metalness: 0.75,
    envMapIntensity: 1.1,
    flatShading: true,
  }),
  silverRoof: doubleSided({ color: 0x9aa3ad, roughness: 0.5, metalness: 0.35 }),
  bronze: doubleSided({ color: 0x5c4a3c, roughness: 0.5, metalness: 0.4 }),
});
