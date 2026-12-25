import { doubleSided } from '../../engine/material-types.js';
import { diamondTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  facetedCanopy: doubleSided({
    color: 0xcfd7e2,
    map: diamondTexture(),
    roughness: 0.45,
    envMapIntensity: 0.85,
    flatShading: true,
  }),
});
