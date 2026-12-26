import { doubleSided, translucent } from '../../engine/material-types.js';
import { mosaicTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  ribbedMetal: doubleSided({ color: 0x9b979a, roughness: 0.6, metalness: 0.2 }),
  brightMetal: doubleSided({ color: 0xc9ccd0, roughness: 0.3, metalness: 0.55 }),
  /** Panels under the roof. */
  paleSoffit: doubleSided({
    color: 0xa39f98,
    roughness: 0.8,
    emissive: 0xfff6e8,
    emissiveIntensity: 0.05,
  }),
  greyPanels: doubleSided({
    color: 0xffffff,
    map: mosaicTexture(),
    roughness: 0.55,
    metalness: 0.15,
  }),
  roofGlass: translucent({
    color: 0x9fc0c8,
    opacity: 0.38,
    roughness: 0.1,
    metalness: 0.2,
    depthWrite: false,
  }),
  greenGlass: translucent({ color: 0x4f8486, opacity: 0.6, roughness: 0.12, metalness: 0.3 }),
});
