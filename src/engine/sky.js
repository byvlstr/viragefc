import * as THREE from 'three';

const VERTEX = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  gl_Position = clip.xyww;
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vDirection;
uniform vec3 zenithColor, horizonColor, groundColor, sunDirection, sunColor, cloudColor;
uniform float cloudCover, night, time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}

float cloudNoise(vec2 p) {
  float amplitude = .5, sum = 0.;
  for (int i = 0; i < 6; i++) {
    sum += amplitude * noise(p);
    p = p * 2.03 + vec2(3.1, 1.7);
    amplitude *= .5;
  }
  return sum;
}

void main() {
  vec3 view = normalize(vDirection);
  float height = view.y;
  vec3 color = mix(horizonColor, zenithColor, pow(clamp(height, 0., 1.), .52));
  if (height < 0.) color = mix(horizonColor, groundColor, clamp(-height * 8., 0., 1.));

  vec3 sun = normalize(sunDirection);
  float towardsSun = max(dot(view, sun), 0.);
  color += sunColor * (
    pow(towardsSun, 6.) * .12
    + pow(towardsSun, 60.) * .35
    + smoothstep(.9994, .9998, towardsSun) * 14. * (1. - night * .85)
  );

  if (height > .02) {
    vec2 p = view.xz / (height + .12) * 1.5 + time * .004;
    float density = cloudNoise(p);
    float cloud = smoothstep(1. - cloudCover, 1.25 - cloudCover * .7, density + .12);
    float lit = clamp(.55 + (density - cloudNoise(p + sun.xz * .12)) * 3., 0., 1.);
    vec3 cloudShade = mix(
      cloudColor * .62,
      cloudColor + sunColor * pow(towardsSun, 8.) * .4,
      lit
    );
    color = mix(color, cloudShade, cloud * smoothstep(.02, .2, height) * .9);
    if (night > 0.) {
      vec2 cell = view.xz / (height + .35) * 160.;
      float random = hash(floor(cell));
      float star = step(.9965, random) * (1. - smoothstep(0., .35, length(fract(cell) - .5)));
      color += vec3(.8, .88, 1.) * star * night * (1. - cloud) * (random - .9965) * 260. * .7;
    }
  }
  gl_FragColor = vec4(color, 1.);
}`;

/** Procedural sky dome: gradient, sun, moving clouds, stars. */
export function createSky() {
  const uniforms = {
    zenithColor: { value: new THREE.Color() },
    horizonColor: { value: new THREE.Color() },
    groundColor: { value: new THREE.Color() },
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    sunColor: { value: new THREE.Color() },
    cloudCover: { value: 0.5 },
    cloudColor: { value: new THREE.Color() },
    night: { value: 0 },
    time: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}
