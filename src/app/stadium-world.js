import * as THREE from 'three';
import { roundedRectangle } from '../bowl/curves.js';
import { buildBowl } from '../bowl/index.js';
import { Ball } from '../engine/ball.js';
import { addPitchBoards, addTierBoards } from '../engine/boards.js';
import { Crowd } from '../engine/crowd.js';
import { Flares } from '../engine/flares.js';
import { buildLandscape } from '../engine/landscape.js';
import { applyStadiumColors } from '../engine/materials.js';
import { buildPitch } from '../engine/pitch.js';
import { addScreens } from '../engine/screens.js';
import { mergeStillMeshes } from '../engine/still-meshes.js';
import { SeatFinder } from '../engine/seat-finder.js';
import { buildSectionStands } from '../stands/section-stands.js';
import { buildTracedStands } from '../stands/traced-stands.js';
import { BannerCloths } from '../studio/banner-cloth.js';
import { Tifo } from '../studio/tifo.js';
import { formatNumber, t } from '../texts/index.js';
import { urlOptions } from './environment.js';

/** Outline used for the surroundings of the stadiums that do not define theirs. */
const DEFAULT_SURROUNDINGS = roundedRectangle({ halfLength: 57, halfWidth: 40 });

/** One stadium on screen, with its crowd, its ball and its tifo. */
export class StadiumWorld {
  root = new THREE.Group();

  constructor({ stadium, materials, animation, quality }) {
    /** Those that only this stadium uses. */
    this.stadiumMaterials = stadium.createMaterials?.() ?? {};
    Object.assign(this, { stadium, animation, quality });
    this.materials = { ...materials, ...this.stadiumMaterials };
    this.key = stadium.key;
  }

  /** Builds everything. `onProgress(message, percent)` may be asynchronous. */
  async build({ onProgress, isCrowdVisible, flareLight, refreshShadows, ballEvents }) {
    const { stadium, root, materials, animation, quality } = this;
    const count = formatNumber(stadium.officialCapacity);

    await onProgress(t('loading.seats', { count }), 15);
    this.bowl = buildBowl(stadium);
    const { bowl } = this;
    applyStadiumColors(materials, stadium);
    const context = { bowl, root, materials };

    await onProgress(t('loading.stands'), 40);
    const buildStands = stadium.usesSections ? buildSectionStands : buildTracedStands;
    /** Meshes that can be touched to pick a seat. */
    this.standMeshes = buildStands(bowl, root, materials);
    const roof = stadium.buildRoof(context) ?? {};

    await onProgress(t('loading.pitch'), 60);
    this.pitch = buildPitch({ stadium, root, materials, quality });
    const defaultCurve = stadium.usesSections ? DEFAULT_SURROUNDINGS : bowl.curve;
    buildLandscape({
      stadium,
      curve: stadium.surroundingsCurve ?? defaultCurve,
      offset: roof.surroundingsOffset ?? stadium.surroundingsOffset ?? bowl.tiers[2].backOffset,
      root,
      materials,
    });
    stadium.buildSurroundings?.(context);

    await onProgress(t('loading.crowd'), 78);
    this.crowd = new Crowd({ bowl, root, materials, quality, isVisible: isCrowdVisible });
    this.seatFinder = new SeatFinder(bowl.seats);
    addPitchBoards(root, stadium, materials);
    if (!stadium.usesSections) addTierBoards(root, bowl, materials);
    addScreens(root, bowl, roof.screens ?? stadium.screens, materials);
    stadium.buildExtras?.(context);
    if (!urlOptions.keepsObjectsApart) mergeStillMeshes(root, this.standMeshes);

    this.ball = new Ball({
      root,
      limits: stadium.walkLimits ?? [
        stadium.halfLength + stadium.cornerRadius - 0.6,
        stadium.halfWidth + stadium.cornerRadius - 0.6,
      ],
      startSide: stadium.kickOffSide ?? 1,
      ...ballEvents,
    });
    this.flares = new Flares({ bowl, root, animation, light: flareLight });
    this.bannerCloths = new BannerCloths({ bowl, root, animation, onChange: refreshShadows });
    this.tifo = new Tifo({
      key: this.key,
      stadium,
      bowl,
      crowd: this.crowd,
      bannerCloths: this.bannerCloths,
    });
  }

  /** Without building the stadium again. */
  setQuality(quality) {
    this.quality = quality;
    this.crowd.quality = quality;
    this.pitch.setQuality(quality);
  }

  /** Point in the middle of a side, used to place its sound. */
  middleOfSide(side) {
    const [x, z] = this.bowl.curve.pointAt(side * 2 + 0.5, this.bowl.tiers[0].offset + 10);
    return [x, 7, z];
  }

  dispose() {
    this.crowd.dispose();
    this.root.removeFromParent();
    this.root.traverse((object) => {
      if (object.geometry && !object.userData.isGeometryShared) object.geometry.dispose();
      if (object.isInstancedMesh) object.dispose();
    });
    for (const material of Object.values(this.stadiumMaterials)) {
      material.map?.dispose();
      material.alphaMap?.dispose();
      material.dispose();
    }
  }
}
