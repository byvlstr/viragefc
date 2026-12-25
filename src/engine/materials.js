import * as THREE from 'three';
import {
  arcadeFacadeTexture,
  diamondTexture,
  grainTexture,
  hospitalityBoxTexture,
  latticeTexture,
  louvreTexture,
  membraneTexture,
  panelTexture,
  plainFacadeTexture,
  tileTexture,
} from './textures.js';

const DEFAULT_APRON_COLOR = 0x34363a;
const DEFAULT_WALL_COLOR = 0x8f9296;

const solid = (options) => new THREE.MeshStandardMaterial(options);
const doubleSided = (options) => solid({ side: THREE.DoubleSide, ...options });
const translucent = (options) => doubleSided({ transparent: true, ...options });
const unlit = (options) => new THREE.MeshBasicMaterial(options);

/** Every material shared by the stadiums. Lights change with the time of day (see lighting.js). */
export function createMaterials() {
  const grain = grainTexture();
  grain.repeat.set(60, 60);
  const boxes = hospitalityBoxTexture();

  return {
    // Stands
    concrete: doubleSided({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.55 }),
    wall: doubleSided({ color: DEFAULT_WALL_COLOR, roughness: 0.85, envMapIntensity: 0.6 }),
    darkWall: doubleSided({ color: 0x24262a, roughness: 0.9, envMapIntensity: 0.3 }),
    fascia: doubleSided({ color: 0xd9dbde, roughness: 0.6 }),
    glass: translucent({
      color: 0xcfe0ea,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
    }),
    steel: doubleSided({ color: 0xb9bdc2, roughness: 0.35, metalness: 0.8 }),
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
    hill: solid({ color: 0x49612f, roughness: 1 }),
    runningTrack: solid({ color: 0x742822, roughness: 0.95, map: grain }),
    sand: solid({ color: 0xc9a678, roughness: 1, map: grain }),
    landingMat: solid({ color: 0x1f62b0, roughness: 0.8 }),

    // Roofs, shared
    beams: solid({ roughness: 0.6, metalness: 0.05, envMapIntensity: 0.8 }),
    concreteBeams: solid({ roughness: 0.85, envMapIntensity: 0.7 }),
    lamp: unlit({ color: 0xffffff }),
    roofEdge: doubleSided({ color: 0xf4f5f6, roughness: 0.5 }),
    polycarbonate: translucent({
      color: 0xdfeaf2,
      opacity: 0.3,
      roughness: 0.12,
      metalness: 0.05,
      depthWrite: false,
    }),
    membrane: doubleSided({
      color: 0xc6c6c2,
      map: membraneTexture(12, 0.5),
      roughness: 0.75,
      emissive: 0xffffff,
      emissiveIntensity: 0.1,
      envMapIntensity: 0.7,
    }),
    darkGlass: translucent({ color: 0x27333f, opacity: 0.82, roughness: 0.12, metalness: 0.35 }),
    darkRecess: doubleSided({ color: 0x2a211a, roughness: 0.9 }),
    stoneTower: solid({ color: 0xcfc6b6, roughness: 0.85, envMapIntensity: 0.6 }),

    // Lyon
    whiteRoof: doubleSided({ color: 0xd9dee4, roughness: 0.55, envMapIntensity: 0.8 }),
    brownUnderside: doubleSided({ color: 0x6b5c55, roughness: 0.9, envMapIntensity: 0.45 }),
    facetedCanopy: doubleSided({
      color: 0xcfd7e2,
      map: diamondTexture(),
      roughness: 0.45,
      envMapIntensity: 0.85,
      flatShading: true,
    }),

    // Nice
    etfe: translucent({
      color: 0xd3dfe6,
      opacity: 0.62,
      roughness: 0.18,
      metalness: 0.02,
      emissive: 0xe6f2ff,
      emissiveIntensity: 0.05,
    }),

    // Paris
    concreteShell: doubleSided({ color: 0xcfcec8, roughness: 0.85, envMapIntensity: 0.7 }),
    concreteUnderside: doubleSided({
      color: 0xbdb6c2,
      roughness: 0.9,
      envMapIntensity: 0.6,
      emissive: 0xf4f2ff,
      emissiveIntensity: 0.09,
    }),

    // Lens
    cladding: doubleSided({
      color: 0xe4e8ea,
      roughness: 0.4,
      envMapIntensity: 0.8,
      emissive: 0xf4f8ff,
      emissiveIntensity: 0.04,
    }),

    // Marseille
    roofLining: doubleSided({
      color: 0xeadfe0,
      roughness: 0.85,
      envMapIntensity: 0.6,
      emissive: 0xfff8e8,
      emissiveIntensity: 0.1,
    }),
    roofCushion: doubleSided({ color: 0xe6ebf2, roughness: 0.4, envMapIntensity: 0.9 }),
    facadeBand: doubleSided({
      color: 0xeceae4,
      map: panelTexture(),
      roughness: 0.6,
      envMapIntensity: 0.7,
    }),

    // Munich
    cushionFacade: doubleSided({
      color: 0xeef1f4,
      roughness: 0.38,
      envMapIntensity: 0.9,
      emissive: 0xf4f7ff,
      emissiveIntensity: 0,
    }),
    cushionRoof: doubleSided({ color: 0xe3e9ee, roughness: 0.42, envMapIntensity: 0.8 }),
    textileCeiling: doubleSided({
      color: 0x7b7f78,
      map: membraneTexture(1, 0.5),
      roughness: 0.9,
      envMapIntensity: 0.6,
      emissive: 0xe8ece4,
      emissiveIntensity: 0.018,
    }),
    ceilingSlit: unlit({ color: 0xdfe8f2 }),
    redNeon: unlit({ color: 0xff1a22, side: THREE.DoubleSide }),
    redPanel: solid({ color: 0xc8142a, roughness: 0.7 }),

    // Paris 2
    lattice: doubleSided({
      color: 0xb4b8bc,
      map: latticeTexture({ isAlphaMap: false }),
      alphaMap: latticeTexture({ isAlphaMap: true }),
      alphaTest: 0.45,
      roughness: 0.85,
      envMapIntensity: 0.7,
      emissive: 0xffffff,
      emissiveIntensity: 0.02,
    }),

    // Rennes
    redPolycarbonate: doubleSided({
      color: 0xb04a50,
      map: panelTexture(),
      roughness: 0.45,
      envMapIntensity: 0.8,
      emissive: 0xff1420,
      emissiveIntensity: 0,
    }),

    // Lille
    glassSkin: translucent({
      color: 0xb9c8d6,
      opacity: 0.55,
      roughness: 0.2,
      metalness: 0.35,
      emissive: 0xe8f0ff,
      emissiveIntensity: 0,
    }),
    beigeRoof: doubleSided({ color: 0xbdb6a8, roughness: 0.85, envMapIntensity: 0.6 }),
    greyDeck: doubleSided({ color: 0x8f9499, roughness: 0.85, envMapIntensity: 0.5 }),

    // Lorient
    blackRoof: doubleSided({ color: 0x2b2c2f, roughness: 0.9, envMapIntensity: 0.5 }),
    solarPanel: solid({ color: 0x1b3f86, roughness: 0.25, metalness: 0.4 }),
    blueNeon: unlit({ color: 0x2f5cff, side: THREE.DoubleSide }),

    // Brest
    brickRoof: doubleSided({ color: 0x7d3d38, roughness: 0.8, envMapIntensity: 0.55 }),
    orangeBand: doubleSided({ color: 0xd8532a, roughness: 0.6, envMapIntensity: 0.7 }),

    plainFacade: doubleSided({
      color: 0xeeebe4,
      map: plainFacadeTexture({ isLit: false }),
      emissiveMap: plainFacadeTexture({ isLit: true }),
      emissive: 0xffd9a0,
      emissiveIntensity: 0,
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),

    // Toulouse
    stretchedCanvas: doubleSided({
      color: 0xe9e6df,
      roughness: 0.75,
      envMapIntensity: 0.7,
      emissive: 0xfff6e6,
      emissiveIntensity: 0.1,
    }),
    plumCladding: doubleSided({ color: 0x4a2b3c, roughness: 0.7, envMapIntensity: 0.6 }),
    yellowPanel: doubleSided({ color: 0xe8c400, roughness: 0.6 }),
    river: solid({ color: 0x47605a, roughness: 0.12, metalness: 0.25 }),
    trainingGrass: solid({ color: 0x4f8a35, roughness: 1 }),

    // Le Mans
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

    // Madrid
    steelBands: doubleSided({
      color: 0x8f98a3,
      roughness: 0.36,
      metalness: 0.75,
      envMapIntensity: 1.1,
      flatShading: true,
    }),
    silverRoof: doubleSided({ color: 0x9aa3ad, roughness: 0.5, metalness: 0.35 }),
    bronze: doubleSided({ color: 0x5c4a3c, roughness: 0.5, metalness: 0.4 }),

    // Dortmund
    yellowSteel: doubleSided({
      color: 0xf2c200,
      roughness: 0.5,
      emissive: 0xffb800,
      emissiveIntensity: 0,
    }),
    litGlass: doubleSided({
      color: 0xb9c6c8,
      map: panelTexture(),
      roughness: 0.25,
      envMapIntensity: 0.9,
      emissive: 0xe8f4f0,
      emissiveIntensity: 0,
    }),
    slateCladding: doubleSided({ color: 0x3d4146, roughness: 0.6, envMapIntensity: 0.6 }),

    // Leverkusen
    clearSheets: translucent({
      color: 0xf1f4f6,
      opacity: 0.66,
      roughness: 0.35,
      emissive: 0xf4f8ff,
      emissiveIntensity: 0.05,
    }),

    // Liverpool
    orangeBrick: doubleSided({ color: 0xb0623c, roughness: 0.9, envMapIntensity: 0.55 }),

    // Monaco and dense city districts
    roofTile: doubleSided({
      color: 0xc9654c,
      map: tileTexture(),
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    terracottaBand: doubleSided({ color: 0xc4695a, roughness: 0.8, envMapIntensity: 0.6 }),
    ochreEdge: doubleSided({ color: 0xd8bd98, roughness: 0.85, envMapIntensity: 0.6 }),
    facade: doubleSided({
      color: 0xf0dcc4,
      map: arcadeFacadeTexture({ isLit: false }),
      emissiveMap: arcadeFacadeTexture({ isLit: true }),
      emissive: 0xffd9a0,
      emissiveIntensity: 0,
      roughness: 0.85,
      envMapIntensity: 0.6,
    }),
    louvre: doubleSided({
      color: 0xc7ab86,
      map: louvreTexture(),
      roughness: 0.55,
      metalness: 0.15,
      envMapIntensity: 0.7,
      emissive: 0xffd9a8,
      emissiveIntensity: 0.06,
    }),
    whiteArch: solid({
      color: 0xf7f7f5,
      roughness: 0.5,
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
    }),
    plainWhite: unlit({}),
  };
}

/** Colours that depend on the stadium. */
export function applyStadiumColors(materials, stadium) {
  materials.apron.color.set(stadium.apronColor ?? DEFAULT_APRON_COLOR);
  materials.wall.color.set(stadium.wallColor ?? DEFAULT_WALL_COLOR);
}
