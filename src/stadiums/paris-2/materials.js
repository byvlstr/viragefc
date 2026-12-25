import { doubleSided } from '../../engine/material-types.js';
import { latticeTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  lattice: doubleSided({
    color: 0xb4b8bc,
    map: latticeTexture({ isAlphaMap: false }),
    alphaMap: latticeTexture({ isAlphaMap: true }),
    alphaTest: 0.45,
    roughness: 0.85,
    envMapIntensity: 0.7,
    emissive: 0xffffff,
    emissiveIntensity: 0.02,
  }),
});
