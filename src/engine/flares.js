import * as THREE from 'three';

const PARTICLE_COUNT = 420;
const DEFAULT_COLOR = 0xff3324;

const VERTEX = /* glsl */ `
attribute float phase;
uniform float time, pointScale;
varying float vAge;
void main() {
  float age = fract(time * .085 + phase);
  vAge = age;
  vec3 p = position;
  p.y += age * 24.;
  p.x += sin(phase * 90. + age * 4.) * age * 9.;
  p.z += cos(phase * 70. + age * 3.) * age * 9.;
  vec4 view = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * view;
  gl_PointSize = pointScale * (1. + age * 13.) / -view.z;
}`;

const FRAGMENT = /* glsl */ `
uniform float opacity;
uniform vec3 flareColor;
varying float vAge;
void main() {
  float distanceToCentre = length(gl_PointCoord - .5) * 2.;
  float alpha = smoothstep(1., .1, distanceToCentre) * (1. - vAge) * opacity * .32;
  vec3 color = mix(flareColor * 3.5, vec3(.55, .3, .28), smoothstep(0., .35, vAge));
  if (vAge < .03) alpha = smoothstep(1., 0., distanceToCentre) * opacity;
  gl_FragColor = vec4(color, alpha);
}`;

/** Six flares and their smoke in the home end, with the light they throw. */
export class Flares {
  constructor({ bowl, root, animation, light }) {
    this.light = light;
    const { stadium, curve } = bowl;
    const lower = bowl.sectionFor?.(stadium.homeSide, 0) ?? bowl.tiers[0];
    const middle = stadium.homeSide * 2 + 0.5;

    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const phases = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const flare = i % 6;
      const t = middle + (flare - 2.5) * 0.13;
      const [x, z] = curve.pointAt(t, lower.offset + 4 + (flare % 3) * 3);
      positions.set([x, bowl.tiers[0].baseHeight + 2.6 + (flare % 3), z], i * 3);
      phases[i] = Math.random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
    this.uniforms = {
      time: animation.time,
      opacity: { value: 0 },
      flareColor: { value: new THREE.Color(stadium.flareColor ?? DEFAULT_COLOR) },
      pointScale: { value: 600 },
    };
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    root.add(this.points);

    const [x, z] = curve.pointAt(middle, bowl.tiers[0].offset + 1);
    light.position.set(x * 0.93, 9, z * 0.93);
  }

  get areLit() {
    return this.points.visible;
  }

  setLit(areLit) {
    this.points.visible = areLit;
  }

  update({ seconds, now, pixelHeight, isDaytime }) {
    const { opacity, pointScale } = this.uniforms;
    if (!this.areLit) {
      opacity.value = 0;
      this.light.intensity = 0;
      return;
    }
    opacity.value = Math.min(1, opacity.value + seconds * 0.5);
    pointScale.value = pixelHeight * 0.9;
    const flicker = 380 + Math.sin(now * 0.021) * 80 + Math.sin(now * 0.047) * 50;
    this.light.intensity = flicker * (isDaytime ? 0.4 : 1);
  }
}
