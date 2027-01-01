import * as THREE from 'three';

/**
 * Animation values shared by the crowd, the tifo sheets, the banners and the smoke:
 *  - time: seconds
 *  - hype: 0 calm … 1 everybody jumps
 *  - reveal: 0 sheets down … 1 tifo fully raised
 *  - viewerSeat: seat taken by the viewer, whose occupant and nearby sheets are hidden
 */
export function createAnimationUniforms() {
  return {
    time: { value: 0 },
    hype: { value: 0.12 },
    reveal: { value: 1 },
    viewerSeat: { value: new THREE.Vector3(0, -99, 0) },
  };
}

const SHARED_UNIFORMS = /* glsl */ `
uniform float time, hype, reveal;
uniform vec3 viewerSeat;
`;

/** Pseudo-random value of an instance, from its position. */
const INSTANCE_RANDOM = /* glsl */ `
vec3 seatPosition = instanceMatrix[3].xyz;
float random = fract(sin(dot(seatPosition.xz, vec2(12.98, 78.23))) * 43758.54);
`;

function extendMaterial(material, uniforms, { name, declarations, vertex, varyings, fragment }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${SHARED_UNIFORMS}${declarations}${varyings}`,
      )
      .replace('#include <begin_vertex>', vertex);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${varyings}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragment}`);
  };
  material.customProgramCacheKey = () => name;
  return material;
}

/** On slow devices nobody moves; the sheets still go up with the tifo. */
export function setCrowdStill({ person, sheet }, isStill) {
  for (const material of [person, sheet]) {
    material.defines = isStill ? { IS_STILL: '' } : {};
    material.needsUpdate = true;
  }
}

export function createCrowdMaterials(uniforms) {
  const seat = extendMaterial(new THREE.MeshLambertMaterial(), uniforms, {
    name: 'seat',
    declarations: 'attribute float part;\n',
    varyings: 'varying float vPart;\n',
    vertex: '#include <begin_vertex>\nvPart = part;',
    fragment: 'if (vPart > .5) diffuseColor.rgb = vec3(.03);',
  });

  const person = extendMaterial(new THREE.MeshLambertMaterial(), uniforms, {
    name: 'person',
    declarations: 'attribute float part, raised;\n',
    varyings: 'varying float vPart;\nvarying vec3 vSkin;\n',
    vertex: /* glsl */ `
      vec3 transformed = position;
      vPart = part;
      ${INSTANCE_RANDOM}
      float random2 = fract(random * 57.31);
      #ifndef IS_STILL
      float excitement = smoothstep(random * .75, random * .75 + .25, hype);
      float beat = abs(sin(time * (5.2 + random2 * .5) + random * 1.2));
      if (raised > .5) {
        float up = excitement * (.55 + .45 * beat);
        transformed.y = mix(position.y, 2.02 - position.y + .32, up);
        transformed.x *= mix(1., 1.15, up);
      }
      transformed.y += excitement * beat * .2 + sin(time * 1.1 + random * 40.) * .006
        + .12 * excitement;
      transformed.x += sin(time * .8 + random * 30.) * .018;
      #endif
      transformed *= .93 + random2 * .13;
      if (distance(seatPosition, viewerSeat) < .7) transformed *= 0.;
      vSkin = mix(vec3(.62, .38, .26), vec3(.16, .075, .045), step(.72, random2) * random2);
      bool isHair = position.y > 1.27 || position.z < -.045;
      if (raised < .5 && isHair) {
        vSkin = mix(vec3(.035, .022, .015), vec3(.2, .11, .045), step(.8, random) * random2);
      }`,
    fragment: /* glsl */ `
      if (vPart > 1.5) diffuseColor.rgb = vec3(.022, .028, .05);
      else if (vPart > .5) diffuseColor.rgb = vSkin;`,
  });

  const sheetMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const sheet = extendMaterial(sheetMaterial, uniforms, {
    name: 'sheet',
    // x: moment when the sheet goes up (0–1); y: 1 when the seat holds a sheet, else 0
    declarations: 'attribute vec2 sheetState;\n',
    varyings: 'varying float vRaise;\nvarying float vShade;\n',
    vertex: /* glsl */ `
      vec3 transformed = position;
      ${INSTANCE_RANDOM}
      float raise = clamp((reveal * 1.35 - sheetState.x - random * .06) / .22, 0., 1.);
      raise = raise * raise * (3. - 2. * raise);
      float angle = (1. - raise) * 1.75;
      float c = cos(angle), s = sin(angle);
      transformed.x *= mix(.55, 1., raise);
      transformed.yz = vec2(
        c * transformed.y + s * transformed.z,
        -s * transformed.y + c * transformed.z
      ) * mix(.7, 1., raise);
      transformed.y += mix(.62, 1.3, raise);
      transformed.z += .24;
      #ifndef IS_STILL
      transformed.xz += vec2(
        sin(time * 1.7 + random * 40.),
        cos(time * 1.3 + random * 30.)
      ) * .012 * raise;
      transformed.y += sin(time * 2.1 + random * 50.) * .012 * raise;
      #endif
      transformed *= sheetState.y;
      if (distance(seatPosition, viewerSeat) < 3.3) transformed *= 0.;
      vRaise = raise;
      // No two sheets catch the light the same way: a single colour does not look flat.
      vShade = mix(.94, 1.06, fract(random * 17.));`,
    fragment: 'diffuseColor.rgb *= mix(.35, 1., vRaise) * vShade;',
  });

  return { seat, person, sheet };
}
