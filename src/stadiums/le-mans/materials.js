import { doubleSided, translucent } from '../../engine/material-types.js';
import { panelTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  tealGlass: translucent({
    color: 0xb4dbd8,
    opacity: 0.55,
    roughness: 0.15,
    metalness: 0.05,
    emissive: 0xe4fffb,
    emissiveIntensity: 0.05,
  }),
  ribbedShell: doubleSided({
    color: 0xe3e5e7,
    map: panelTexture(),
    roughness: 0.5,
    envMapIntensity: 0.8,
  }),
  goldPanel: doubleSided({ color: 0xf0b81c, roughness: 0.65 }),
  amberPanel: doubleSided({ color: 0xe4682a, roughness: 0.65 }),
});
