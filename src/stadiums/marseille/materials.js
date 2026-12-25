import { doubleSided } from '../../engine/material-types.js';
import { panelTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  roofCushion: doubleSided({ color: 0xe6ebf2, roughness: 0.4, envMapIntensity: 0.9 }),
  facadeBand: doubleSided({
    color: 0xeceae4,
    map: panelTexture(),
    roughness: 0.6,
    envMapIntensity: 0.7,
  }),
});
