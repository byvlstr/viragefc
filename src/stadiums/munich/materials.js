import { doubleSided, solid } from '../../engine/material-types.js';
import { membraneTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  hill: solid({ color: 0x49612f, roughness: 1 }),
  textileCeiling: doubleSided({
    color: 0x7b7f78,
    map: membraneTexture(1, 0.5),
    roughness: 0.9,
    envMapIntensity: 0.6,
    emissive: 0xe8ece4,
    emissiveIntensity: 0.018,
  }),
});
