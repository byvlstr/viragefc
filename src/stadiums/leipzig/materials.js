import { doubleSided } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  greyMembrane: doubleSided({ color: 0xb4b7ba, roughness: 0.75, envMapIntensity: 0.7 }),
  roofInside: doubleSided({ color: 0x8b948c, roughness: 0.8, envMapIntensity: 0.6 }),
  metalMesh: doubleSided({ color: 0x9ba0a3, roughness: 0.5, metalness: 0.4 }),
  ribbedWall: doubleSided({ color: 0x9a9fa3, roughness: 0.6, metalness: 0.25 }),
});
