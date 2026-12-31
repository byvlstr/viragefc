import { doubleSided, translucent } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  /** White canvas: daylight goes through it, and floodlights make it glow at night. */
  foldedRoof: translucent({
    color: 0xf5f4f0,
    opacity: 0.95,
    roughness: 0.65,
    flatShading: true,
    emissive: 0xfff8ee,
    userData: { glow: { jour: 0.16, soir: 0.14, nuit: 0.1 } },
  }),
  paleConcrete: doubleSided({ color: 0xd9d6cf, roughness: 0.85, envMapIntensity: 0.6 }),
  blueBand: doubleSided({ color: 0x1e2c5e, roughness: 0.5 }),
  redPaint: doubleSided({ color: 0xb0202c, roughness: 0.6 }),
});
