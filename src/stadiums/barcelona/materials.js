import { doubleSided, translucent } from '../../engine/material-types.js';

/** Materials that only this stadium uses. */
export const createMaterials = () => ({
  /** Clear folded canvas in the middle of the roof. */
  foldedCanvas: translucent({
    color: 0xf3f1ee,
    opacity: 0.74,
    roughness: 0.6,
    flatShading: true,
    emissive: 0xfff6ee,
    userData: { glow: { jour: 0.12, soir: 0.1, nuit: 0.07 } },
  }),
  solarRing: doubleSided({ color: 0x33435f, roughness: 0.35, metalness: 0.35 }),
  blueEdge: doubleSided({ color: 0x1f4a7c, roughness: 0.55 }),
  terraceFloor: doubleSided({ color: 0xa8a49b, roughness: 0.9, envMapIntensity: 0.5 }),
  paleSoffit: doubleSided({ color: 0xe6dfcf, roughness: 0.8, envMapIntensity: 0.6 }),
});
