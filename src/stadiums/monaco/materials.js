import { doubleSided, solid, unlit } from '../../engine/material-types.js';
import { groundGrain, louvreTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export function createMaterials() {
  const grain = groundGrain();
  return {
    runningTrack: solid({ color: 0x742822, roughness: 0.95, map: grain }),
    sand: solid({ color: 0xc9a678, roughness: 1, map: grain }),
    landingMat: solid({ color: 0x1f62b0, roughness: 0.8 }),
    terracottaBand: doubleSided({ color: 0xc4695a, roughness: 0.8, envMapIntensity: 0.6 }),
    ochreEdge: doubleSided({ color: 0xd8bd98, roughness: 0.85, envMapIntensity: 0.6 }),
    louvre: doubleSided({
      color: 0xc7ab86,
      map: louvreTexture(),
      roughness: 0.55,
      metalness: 0.15,
      envMapIntensity: 0.7,
      emissive: 0xffd9a8,
      userData: { glow: { jour: 0.03, soir: 0.12, nuit: 0.17 } },
    }),
    whiteArch: solid({
      color: 0xf7f7f5,
      roughness: 0.5,
      emissive: 0xffffff,
      userData: { glow: { jour: 0.05, soir: 0.22, nuit: 0.5 } },
    }),
    plainWhite: unlit({}),
  };
}
