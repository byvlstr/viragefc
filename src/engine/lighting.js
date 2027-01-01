import * as THREE from 'three';
import { createSky } from './sky.js';

/**
 * Light of each moment of the day.
 *  - sky: colours of the dome and the clouds; `night` shows the stars
 *  - ambient: light from the sky and bounced by the ground
 *  - floodlights: strength of the stadium lights
 *  - glow: what the materials emit
 */
const TIMES = {
  jour: {
    sun: { direction: [0.42, 0.78, -0.46], color: 0xfff3dd, intensity: 4.1 },
    sky: {
      zenith: 0x1f62b8,
      horizon: 0xa9cdea,
      ground: 0x8a9384,
      cloud: 0xffffff,
      cloudCover: 0.44,
      night: 0,
    },
    ambient: { sky: 0xcfe3ff, ground: 0x6f7a58, intensity: 1.75, reflections: 0.7 },
    fog: { color: 0xb8d2e6, density: 0.0007 },
    exposure: 0.72,
    bloom: 0.18,
    floodlights: 0,
    glow: {
      lamps: 1.1,
      membrane: 0.3,
      etfe: 0.16,
      boxes: 0.35,
      roofLining: 0.2,
      facade: 0,
      glassSkin: 0.02,
      boards: 1,
      screens: 1.15,
    },
    redNeon: [0.8, 0.002, 0.01],
    ceilingSlit: 0xe6eef6,
    cushionFacade: { color: 0xeef1f4, glow: 0 },
    cushionRoof: 0xe3e9ee,
  },
  soir: {
    sun: { direction: [-0.86, 0.23, 0.42], color: 0xffa45c, intensity: 4.2 },
    sky: {
      zenith: 0x2f66a6,
      horizon: 0xf1cfae,
      ground: 0x5d5148,
      cloud: 0xffdcbc,
      cloudCover: 0.42,
      night: 0.05,
    },
    ambient: { sky: 0xb4c0de, ground: 0x6b5a45, intensity: 1.2, reflections: 0.65 },
    fog: { color: 0xd79a77, density: 0.0008 },
    exposure: 0.86,
    bloom: 0.34,
    floodlights: 1.25,
    glow: {
      lamps: 7,
      membrane: 0.2,
      etfe: 0.256,
      boxes: 0.9,
      roofLining: 0.14,
      facade: 0.35,
      glassSkin: 0.1,
      boards: 1.25,
      screens: 1.2,
    },
    redNeon: [1.05, 0.002, 0.014],
    ceilingSlit: 0xd9c4c0,
    cushionFacade: { color: 0xe6e8ea, glow: 0.3 },
    cushionRoof: 0xd9dde2,
  },
  nuit: {
    sun: { direction: [-0.3, 0.8, 0.4], color: 0x9db4ff, intensity: 0.18 },
    sky: {
      zenith: 0x04070f,
      horizon: 0x131c30,
      ground: 0x0a0c10,
      cloud: 0x1c2436,
      cloudCover: 0.36,
      night: 1,
    },
    ambient: { sky: 0xdbe5ff, ground: 0x46543e, intensity: 1.05, reflections: 0.5 },
    fog: { color: 0x10172a, density: 0.0011 },
    exposure: 0.95,
    bloom: 0.42,
    floodlights: 1.75,
    glow: {
      lamps: 11,
      membrane: 0.09,
      etfe: 0.32,
      boxes: 1.1,
      roofLining: 0.08,
      facade: 0.8,
      glassSkin: 0.3,
      boards: 1.25,
      screens: 1.2,
    },
    redNeon: [1.15, 0.002, 0.016],
    ceilingSlit: 0x9aa4b4,
    cushionFacade: { color: 0xc9ced4, glow: 0.5 },
    cushionRoof: 0xd3d7dc,
  },
};

export const DEFAULT_TIME = 'soir';

/** Share of the sun that is left when nothing stops it. */
const UNSHADED_SUN = 0.5;

/** Sun, sky, floodlights, and the light of the flares. */
export class Lighting {
  sky = createSky();
  sun = new THREE.DirectionalLight(0xffffff, 3);
  ambient = new THREE.HemisphereLight(0xffffff, 0x556655, 1);
  floodlights = [new THREE.DirectionalLight(0xf3f6ff, 0), new THREE.DirectionalLight(0xf3f6ff, 0)];
  flareLight = new THREE.PointLight(0xff3a1c, 0, 90, 1.4);

  constructor(viewport, materials) {
    this.viewport = viewport;
    this.materials = materials;
    /** Materials of the stadium on screen, see `createMaterials` in its folder. */
    this.stadiumMaterials = {};
    this.environmentGenerator = new THREE.PMREMGenerator(viewport.renderer);

    const { shadow } = this.sun;
    this.sun.castShadow = true;
    shadow.camera.left = shadow.camera.bottom = -150;
    shadow.camera.right = shadow.camera.top = 150;
    shadow.camera.near = 10;
    shadow.camera.far = 620;
    shadow.bias = -0.0004;
    shadow.normalBias = 0.12;
    this.floodlights[0].position.set(60, 55, 70);
    this.floodlights[1].position.set(-60, 55, -70);

    const { scene } = viewport;
    scene.fog = new THREE.FogExp2(0xffffff, 0.0006);
    scene.add(this.sky.mesh, this.sun, this.sun.target, this.ambient);
    scene.add(...this.floodlights, this.flareLight);
  }

  /** `time` is a key of TIMES. */
  setTime(time) {
    this.time = time;
    const settings = TIMES[time];
    this.applySky(settings);
    this.applyLights(settings);
    this.applyGlow(settings);
    this.refreshReflections(settings.ambient.reflections);
    this.resizeShadowMap();
    this.viewport.refreshShadows();
  }

  applySky({ sun, sky }) {
    const { uniforms } = this.sky;
    uniforms.zenithColor.value.set(sky.zenith);
    uniforms.horizonColor.value.set(sky.horizon);
    uniforms.groundColor.value.set(sky.ground);
    uniforms.sunDirection.value.set(...sun.direction).normalize();
    uniforms.sunColor.value.set(sun.color);
    uniforms.cloudCover.value = sky.cloudCover;
    uniforms.cloudColor.value.set(sky.cloud);
    uniforms.night.value = sky.night;
  }

  applyLights({ sun, ambient, fog, floodlights, exposure, bloom }) {
    const { viewport } = this;
    this.sun.position.copy(this.sky.uniforms.sunDirection.value).multiplyScalar(320);
    this.sun.color.set(sun.color);
    // Without shadows the sun goes through the roofs and the stands.
    const hasShadows = viewport.quality !== 'low';
    this.sun.castShadow = hasShadows;
    this.sun.intensity = sun.intensity * (hasShadows ? 1 : UNSHADED_SUN);
    this.ambient.color.set(ambient.sky);
    this.ambient.groundColor.set(ambient.ground);
    this.ambient.intensity = ambient.intensity;
    for (const light of this.floodlights) light.intensity = floodlights;
    viewport.scene.fog.color.set(fog.color);
    viewport.scene.fog.density = fog.density;
    viewport.renderer.toneMappingExposure = exposure;
    if (viewport.bloom) viewport.bloom.strength = bloom;
  }

  applyGlow({ glow, redNeon, ceilingSlit, cushionFacade, cushionRoof }) {
    const { materials } = this;
    materials.lamp.color.setRGB(1, 1, 0.97).multiplyScalar(glow.lamps);
    for (const name of ['membrane', 'etfe', 'boxes', 'roofLining', 'facade', 'glassSkin']) {
      materials[name].emissiveIntensity = glow[name];
    }
    materials.plainFacade.emissiveIntensity = glow.facade;
    // Yellow pylons lit from below, and glazing lit from inside.
    materials.yellowSteel.emissiveIntensity = glow.facade * 0.55;
    materials.litGlass.emissiveIntensity = glow.facade * 0.28;
    materials.led.color.setScalar(glow.boards);
    materials.screen.color.setScalar(glow.screens);
    materials.redNeon.color.setRGB(...redNeon);
    materials.ceilingSlit.color.set(ceilingSlit);
    materials.cushionFacade.color.set(cushionFacade.color);
    materials.cushionFacade.emissiveIntensity = cushionFacade.glow;
    materials.cushionRoof.color.set(cushionRoof);
    for (const material of Object.values(this.stadiumMaterials)) {
      const { glow: intensities } = material.userData;
      if (intensities) material.emissiveIntensity = intensities[this.time];
    }
  }

  /** The sky is photographed once to light and reflect in every material. */
  refreshReflections(intensity) {
    const { scene } = this.viewport;
    const skyOnly = new THREE.Scene();
    skyOnly.add(this.sky.mesh);
    const environment = this.environmentGenerator.fromScene(skyOnly, 0, 1, 1200);
    scene.add(this.sky.mesh);
    this.environment?.dispose();
    this.environment = environment;
    scene.environment = environment.texture;
    scene.environmentIntensity = intensity;
  }

  resizeShadowMap() {
    const size = this.viewport.quality === 'high' ? 4096 : 2048;
    const { shadow } = this.sun;
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.map?.dispose();
    shadow.map = null;
  }
}
