import { Color, DoubleSide } from 'three';
import { doubleSided, solid, translucent, unlit } from './material-types.js';
import {
  arcadeFacadeTexture,
  groundGrain,
  hospitalityBoxTexture,
  membraneTexture,
  panelTexture,
  plainFacadeTexture,
  tileTexture,
} from './textures.js';

const DEFAULT_APRON_COLOR = 0x34363a;
const DEFAULT_WALL_COLOR = 0x8f9296;

/**
 * Materials shared by several stadiums; those of a single one are in its own folder. Lights change
 * with the time of day (see lighting.js).
 */
export function createMaterials() {
  const grain = groundGrain();
  const boxes = hospitalityBoxTexture();

  return {
    // Stands
    concrete: doubleSided({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.55 }),
    wall: doubleSided({ color: DEFAULT_WALL_COLOR, roughness: 0.85, envMapIntensity: 0.6 }),
    darkWall: doubleSided({ color: 0x24262a, roughness: 0.9, envMapIntensity: 0.3 }),
    /** Low wall around the pitch and front edge of the tiers, painted in the club colours. */
    pitchWall: doubleSided({ color: 0xffffff, roughness: 0.7 }),
    fascia: doubleSided({ color: 0xd9dbde, roughness: 0.6 }),
    soffit: doubleSided({ color: 0x5b5e62, roughness: 0.9, envMapIntensity: 0.35 }),
    boxes: doubleSided({
      map: boxes,
      emissiveMap: boxes,
      emissive: 0xffffff,
      emissiveIntensity: 0.3,
      roughness: 0.15,
    }),
    blackPanel: solid({ color: 0x1c1e22, roughness: 0.6 }),
    dugoutHood: translucent({ color: 0xbfd3df, opacity: 0.35, roughness: 0.1 }),

    // Ground
    apron: solid({ color: DEFAULT_APRON_COLOR, roughness: 0.95, map: grain }),
    land: solid({ color: 0x5d6b46, roughness: 1 }),
    podium: doubleSided({ color: 0xa3a29d, roughness: 0.95 }),
    asphalt: doubleSided({ color: 0x54575b, roughness: 0.95 }),
    paving: doubleSided({ color: 0x9c9a94, roughness: 0.95 }),
    meadow: doubleSided({ color: 0x66793f, roughness: 1 }),
    trainingGrass: solid({ color: 0x4f8a35, roughness: 1 }),

    // Steel, concrete and stone
    steel: doubleSided({ color: 0xb9bdc2, roughness: 0.35, metalness: 0.8 }),
    yellowSteel: doubleSided({
      color: 0xf2c200,
      roughness: 0.5,
      emissive: 0xffb800,
      emissiveIntensity: 0,
    }),
    beams: solid({ roughness: 0.6, metalness: 0.05, envMapIntensity: 0.8 }),
    concreteBeams: solid({ roughness: 0.85, envMapIntensity: 0.7 }),
    concreteShell: doubleSided({ color: 0xcfcec8, roughness: 0.85, envMapIntensity: 0.7 }),
    concreteUnderside: doubleSided({
      color: 0xbdb6c2,
      roughness: 0.9,
      envMapIntensity: 0.6,
      emissive: 0xf4f2ff,
      emissiveIntensity: 0.09,
    }),
    stoneTower: solid({ color: 0xcfc6b6, roughness: 0.85, envMapIntensity: 0.6 }),

    // Glass and clear sheets
    glass: translucent({
      color: 0xcfe0ea,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
    }),
    darkGlass: translucent({ color: 0x27333f, opacity: 0.82, roughness: 0.12, metalness: 0.35 }),
    litGlass: doubleSided({
      color: 0xb9c6c8,
      map: panelTexture(),
      roughness: 0.25,
      envMapIntensity: 0.9,
      emissive: 0xe8f4f0,
      emissiveIntensity: 0,
    }),
    glassSkin: translucent({
      color: 0xb9c8d6,
      opacity: 0.55,
      roughness: 0.2,
      metalness: 0.35,
      emissive: 0xe8f0ff,
      emissiveIntensity: 0,
    }),
    polycarbonate: translucent({
      color: 0xdfeaf2,
      opacity: 0.3,
      roughness: 0.12,
      metalness: 0.05,
      depthWrite: false,
    }),
    clearSheets: translucent({
      color: 0xf1f4f6,
      opacity: 0.66,
      roughness: 0.35,
      emissive: 0xf4f8ff,
      emissiveIntensity: 0.05,
    }),
    etfe: translucent({
      color: 0xd3dfe6,
      opacity: 0.62,
      roughness: 0.18,
      metalness: 0.02,
      emissive: 0xe6f2ff,
      emissiveIntensity: 0.05,
    }),

    // Roofs, from above
    whiteRoof: doubleSided({ color: 0xd9dee4, roughness: 0.55, envMapIntensity: 0.8 }),
    beigeRoof: doubleSided({ color: 0xbdb6a8, roughness: 0.85, envMapIntensity: 0.6 }),
    blackRoof: doubleSided({ color: 0x2b2c2f, roughness: 0.9, envMapIntensity: 0.5 }),
    greyDeck: doubleSided({ color: 0x8f9499, roughness: 0.85, envMapIntensity: 0.5 }),
    roofTile: doubleSided({
      color: 0xc9654c,
      map: tileTexture(),
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    cushionRoof: doubleSided({ color: 0xe3e9ee, roughness: 0.42, envMapIntensity: 0.8 }),
    solarPanel: solid({ color: 0x1b3f86, roughness: 0.25, metalness: 0.4 }),
    roofEdge: doubleSided({ color: 0xf4f5f6, roughness: 0.5 }),

    // Roofs, from below
    membrane: doubleSided({
      color: 0xc6c6c2,
      map: membraneTexture(12, 0.5),
      roughness: 0.75,
      emissive: 0xffffff,
      emissiveIntensity: 0.1,
      envMapIntensity: 0.7,
    }),
    roofLining: doubleSided({
      color: 0xeadfe0,
      roughness: 0.85,
      envMapIntensity: 0.6,
      emissive: 0xfff8e8,
      emissiveIntensity: 0.1,
    }),
    brownUnderside: doubleSided({ color: 0x6b5c55, roughness: 0.9, envMapIntensity: 0.45 }),

    // Walls
    cladding: doubleSided({
      color: 0xe4e8ea,
      roughness: 0.4,
      envMapIntensity: 0.8,
      emissive: 0xf4f8ff,
      emissiveIntensity: 0.04,
    }),
    redPanel: solid({ color: 0xc8142a, roughness: 0.7 }),
    cushionFacade: doubleSided({
      color: 0xeef1f4,
      roughness: 0.38,
      envMapIntensity: 0.9,
      emissive: 0xf4f7ff,
      emissiveIntensity: 0,
    }),
    facade: doubleSided({
      color: 0xf0dcc4,
      map: arcadeFacadeTexture({ isLit: false }),
      emissiveMap: arcadeFacadeTexture({ isLit: true }),
      emissive: 0xffd9a0,
      emissiveIntensity: 0,
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    plainFacade: doubleSided({
      color: 0xeeebe4,
      map: plainFacadeTexture({ isLit: false }),
      emissiveMap: plainFacadeTexture({ isLit: true }),
      emissive: 0xffd9a0,
      emissiveIntensity: 0,
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    darkRecess: doubleSided({ color: 0x2a211a, roughness: 0.9 }),

    // Lights
    lamp: unlit({ color: 0xffffff }),
    redNeon: unlit({ color: 0xff1a22, side: DoubleSide }),
    ceilingSlit: unlit({ color: 0xdfe8f2 }),
  };
}

/** Colours that depend on the stadium. */
export function applyStadiumColors(materials, stadium) {
  materials.apron.color.set(stadium.apronColor ?? DEFAULT_APRON_COLOR);
  materials.wall.color.set(stadium.wallColor ?? DEFAULT_WALL_COLOR);
  const frontColor = darkestColor(stadium.accent, stadium.accentAlt);
  materials.pitchWall.color.copy(frontColor);
  materials.fascia.color.copy(frontColor);
}

function darkestColor(...colors) {
  const luminance = ({ r, g, b }) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return colors
    .map((color) => new Color(color))
    .reduce((darkest, color) => (luminance(color) < luminance(darkest) ? color : darkest));
}
