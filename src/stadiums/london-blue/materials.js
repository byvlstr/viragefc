import { doubleSided, translucent } from '../../engine/material-types.js';
import { plainFacadeTexture } from '../../engine/textures.js';

/** Materials that only this stadium uses. */
export function createMaterials() {
  const windows = plainFacadeTexture({ isLit: false });
  return {
    /** Sheets that let the light through, above the seats. */
    creamSheets: doubleSided({
      color: 0xd9d6c8,
      roughness: 0.7,
      emissive: 0xfff6e0,
      emissiveIntensity: 0.12,
    }),
    greySheets: translucent({ color: 0xaeb2b0, opacity: 0.82, roughness: 0.5 }),
    darkSoffit: doubleSided({ color: 0x34383f, roughness: 0.8 }),
    bluePanel: doubleSided({ color: 0x1b4fa8, roughness: 0.5 }),
    yellowBrick: doubleSided({ color: 0xd9bd86, roughness: 0.9 }),
    yellowWindows: doubleSided({ color: 0xe0c48c, map: windows, roughness: 0.85 }),
    redWindows: doubleSided({ color: 0xa85540, map: windows, roughness: 0.85 }),
    greenMetal: doubleSided({ color: 0x9db8a6, roughness: 0.5, metalness: 0.2 }),
  };
}
