import { doubleSided, solid } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  stretchedCanvas: doubleSided({
    color: 0xe9e6df,
    roughness: 0.75,
    envMapIntensity: 0.7,
    emissive: 0xfff6e6,
    emissiveIntensity: 0.1,
  }),
  plumCladding: doubleSided({ color: 0x4a2b3c, roughness: 0.7, envMapIntensity: 0.6 }),
  river: solid({ color: 0x47605a, roughness: 0.12, metalness: 0.25 }),
});
