import { doubleSided } from '../../engine/material-types.js';
import { panelTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  redPolycarbonate: doubleSided({
    color: 0xb04a50,
    map: panelTexture(),
    roughness: 0.45,
    envMapIntensity: 0.8,
    emissive: 0xff1420,
    userData: { glow: { jour: 0.02, soir: 0.35, nuit: 0.9 } },
  }),
});
