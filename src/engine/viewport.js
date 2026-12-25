import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Highest pixel ratio per image quality. */
const MAX_PIXEL_RATIO = { high: 2, medium: 1.5, low: 1 };
/** From this width on, the studio opens beside the picture instead of below it. */
export const WIDE_SCREEN = 760;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Slight colour fringe, contrast curve, vignette and film grain. */
const gradeShader = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float time;
    void main() {
      vec2 fromCentre = vUv - .5;
      float radius = dot(fromCentre, fromCentre);
      vec2 fringe = fromCentre * radius * .0035;
      vec3 color = vec3(
        texture2D(tDiffuse, vUv + fringe).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - fringe).b
      );
      color = mix(color, color * color * (3. - 2. * color), .22);
      color *= 1. - radius * .55;
      float seed = dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233));
      color += (fract(sin(seed) * 43758.5453) - .5) * .012;
      gl_FragColor = vec4(color, 1.);
    }`,
};

/** Renderer, scene, camera and image effects. Throws when WebGL is not available. */
export class Viewport {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(62, 1, 0.12, 1400);
  /** Vertical field of view asked by the current camera mode, in degrees. */
  fieldOfView = 62;
  /** Lowered on slow devices, see AdaptiveResolution. */
  resolutionScale = 1;
  /** 0 panel closed … 1 panel open: the picture is shifted to stay centred. */
  panelShift = 0;
  bloom = null;
  /** Size of the video being made: { width, height }, or null for the size of the window. */
  filmSize = null;

  /** `pixelRatioFactor` lowers the resolution during the automated tests. */
  constructor({ canvas, quality, pixelRatioFactor = 1 }) {
    this.pixelRatioFactor = pixelRatioFactor;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    const { shadowMap } = this.renderer;
    shadowMap.enabled = true;
    shadowMap.type = THREE.PCFSoftShadowMap;
    shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.setQuality(quality);
    addEventListener('resize', () => this.resize());
  }

  get canvas() {
    return this.renderer.domElement;
  }

  /** Size of the picture, before the pixel ratio. */
  get size() {
    return this.filmSize ?? { width: innerWidth, height: innerHeight };
  }

  setFilmSize(size) {
    this.filmSize = size;
    this.resize();
  }

  setQuality(quality) {
    this.quality = quality;
    this.resolutionScale = 1;
    const isLow = quality === 'low';
    const target = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      samples: isLow ? 0 : 4,
    });
    this.composer?.dispose();
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = isLow ? null : new UnrealBloomPass(new THREE.Vector2(4, 4), 0.35, 0.7, 1);
    if (this.bloom) this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(gradeShader);
    this.composer.addPass(this.grade);
    this.resize();
  }

  resize() {
    const highest = Math.min(devicePixelRatio, MAX_PIXEL_RATIO[this.quality]);
    const base = this.quality === 'low' ? 1 : highest;
    const { width, height } = this.size;
    this.pixelRatio = this.filmSize ? 1 : base * this.pixelRatioFactor * this.resolutionScale;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    this.updateProjection();
  }

  setFieldOfView(degrees) {
    this.fieldOfView = degrees;
    this.updateProjection();
  }

  setPanelShift(shift) {
    this.panelShift = shift;
    this.updateProjection();
  }

  updateProjection() {
    const { camera, fieldOfView, panelShift } = this;
    if (camera.aspect < 1) {
      // Portrait screens: widen the view so that the stands still fit.
      const halfHeight = Math.tan(toRadians(fieldOfView) / 2) / Math.pow(camera.aspect, 0.45);
      camera.fov = clamp((2 * Math.atan(halfHeight) * 180) / Math.PI, 20, 92);
    } else {
      camera.fov = fieldOfView;
    }
    if (panelShift > 0.001 && !this.filmSize) {
      const isWide = innerWidth >= WIDE_SCREEN;
      const shiftX = isWide ? panelShift * 174 : 0;
      const shiftY = isWide ? 0 : panelShift * innerHeight * 0.3;
      camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight);
    } else if (camera.view?.enabled) {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }

  /** Shadows are only drawn again when something that casts one has changed. */
  refreshShadows() {
    this.renderer.shadowMap.needsUpdate = true;
  }

  render(seconds, now = 0) {
    this.grade.uniforms.time.value = now % 1000;
    this.composer.render(seconds);
  }
}

const SAMPLE_FRAMES = 45;

/** Lowers the resolution when the picture is slow, and raises it again when it is smooth. */
export class AdaptiveResolution {
  frames = 0;
  elapsed = 0;
  smoothSamples = 0;

  constructor(viewport, onVerySlow) {
    this.viewport = viewport;
    this.onVerySlow = onVerySlow;
  }

  update(seconds) {
    this.elapsed += seconds;
    this.frames++;
    if (this.frames < SAMPLE_FRAMES) return;
    const framesPerSecond = SAMPLE_FRAMES / this.elapsed;
    this.frames = 0;
    this.elapsed = 0;
    const { viewport } = this;
    if (framesPerSecond < 34 && viewport.resolutionScale > 0.55) {
      this.setScale(viewport.resolutionScale * 0.86);
    } else if (framesPerSecond < 26) {
      this.onVerySlow();
    } else if (framesPerSecond > 57 && viewport.resolutionScale < 1) {
      this.smoothSamples++;
      if (this.smoothSamples > 4) {
        this.smoothSamples = 0;
        this.setScale(Math.min(1, viewport.resolutionScale * 1.08));
      }
    }
  }

  setScale(scale) {
    this.viewport.resolutionScale = scale;
    this.viewport.resize();
  }
}
