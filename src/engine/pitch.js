import * as THREE from 'three';
import { addMesh } from '../stands/parts.js';
import { PITCH_GLSL } from './pitch.glsl.js';

/** Official pitch, in metres. */
export const PITCH_HALF_LENGTH = 52.5;
export const PITCH_HALF_WIDTH = 34;
/** Half width and height of the goal, measured on the middle of the posts. */
export const GOAL_HALF_WIDTH = 3.72;
export const GOAL_HEIGHT = 2.5;

const BLADE_COUNT = { high: 90000, medium: 34000, low: 0 };
/** Size of the patch of real blades that follows the camera, in metres. */
const BLADE_PATCH = { high: 13, medium: 9 };

/** Turf, goals, corner flags, dugouts. Returns what the game loop needs to animate or limit. */
export function buildPitch({ stadium, root, materials, quality }) {
  const { halfLength, halfWidth, cornerRadius, grassHalfSize } = stadium;
  const [turfX, turfZ] = grassHalfSize ?? [
    halfLength + cornerRadius - 4.2,
    halfWidth + cornerRadius - 3.4,
  ];
  addTurf(root, turfX, turfZ, grassHalfSize ? 1.6 : 5);

  const [apronX, apronZ] = stadium.apronHalfSize ?? [halfLength + 60, halfWidth + 60];
  const apron = new THREE.PlaneGeometry(2 * apronX, 2 * apronZ).rotateX(-Math.PI / 2);
  addMesh(root, apron, materials.apron);
  stadium.buildTrack?.({ stadium, root, materials });

  const growBlades = (wantedQuality) =>
    BLADE_COUNT[wantedQuality]
      ? addBlades({
          root,
          quality: wantedQuality,
          turfX,
          turfZ,
          roundedTurf: stadium.roundedTurf,
        })
      : null;
  addGoals(root);
  addCornerFlags(root, stadium);
  addDugouts(root, stadium, materials);

  const [walkX, walkZ] = stadium.walkLimits
    ? stadium.walkLimits.map((limit) => limit - 1.2)
    : [turfX - 0.6, turfZ - 0.6];
  return {
    blades: growBlades(quality),
    walkX,
    walkZ,
    setQuality(wantedQuality) {
      const mesh = this.blades?.mesh;
      mesh?.removeFromParent();
      mesh?.geometry.dispose();
      mesh?.material.dispose();
      this.blades = growBlades(wantedQuality);
    },
  };
}

function addTurf(root, halfX, halfZ, radius) {
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.95,
    metalness: 0,
    envMapIntensity: 0.35,
    // Drawn as if a little closer: from high above, the ground 2 cm below would flicker through.
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${PITCH_GLSL}`)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        vec2 p = vWorld.xz;
        vec3 grass = grassColor(p);
        float detail = pitchNoise(p * 38.) * .6 + pitchNoise(p * 95.) * .4;
        grass *= mix(1., .55 + .9 * detail, exp(-length(vWorld - cameraPosition) * .05));
        float distanceToLine = lineDistance(p);
        float blur = fwidth(distanceToLine) + .004;
        float paint = 1. - smoothstep(.06 - blur * .5, .06 + blur, distanceToLine);
        paint *= min(1., .12 / blur + .25);
        vec3 white = vec3(.82, .85, .82) * (.8 + .25 * pitchNoise(p * 30.));
        diffuseColor.rgb = mix(grass, white, paint * .93);`,
      );
  };
  const shape = new THREE.Shape();
  const x = halfX - radius;
  const z = halfZ - radius;
  shape.moveTo(-x, -halfZ);
  shape.lineTo(x, -halfZ);
  shape.absarc(x, -z, radius, -Math.PI / 2, 0);
  shape.lineTo(halfX, z);
  shape.absarc(x, z, radius, 0, Math.PI / 2);
  shape.lineTo(-x, halfZ);
  shape.absarc(-x, z, radius, Math.PI / 2, Math.PI);
  shape.lineTo(-halfX, -z);
  shape.absarc(-x, -z, radius, Math.PI, 1.5 * Math.PI);
  const geometry = new THREE.ShapeGeometry(shape, 10).rotateX(-Math.PI / 2);
  addMesh(root, geometry, material).position.y = 0.02;
}

/** Real blades of grass around the viewer: one patch, wrapped around the camera. */
function addBlades({ root, quality, turfX, turfZ, roundedTurf }) {
  const count = BLADE_COUNT[quality];
  const patch = BLADE_PATCH[quality];
  const outline = [-0.006, 0, 0, 0.006, 0, 0, -0.004, 0.022, 0, 0.004, 0.022, 0, 0, 0.044, 0];
  const upNormals = Array.from({ length: 5 }, () => [0, 1, 0]).flat();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(outline, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(upNormals, 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  // x and z in the patch, heading, height
  const blade = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    blade[i * 4] = Math.random() * patch;
    blade[i * 4 + 1] = Math.random() * patch;
    blade[i * 4 + 2] = Math.random() * 6.283;
    blade[i * 4 + 3] = 0.6 + Math.random() * 0.7;
  }
  geometry.setAttribute('blade', new THREE.InstancedBufferAttribute(blade, 4));
  geometry.instanceCount = count;

  const float = (value) => value.toFixed(1);
  let roundedLimit = '';
  if (roundedTurf) {
    const { straightHalfLength, radius } = roundedTurf;
    roundedLimit = `
      vec2 fromBend = vec2(max(abs(ground.x) - ${float(straightHalfLength)}, 0.), ground.y);
      if (length(fromBend) > ${float(radius)}) transformed.y = -1.;`;
  }
  const uniforms = { patchCentre: { value: new THREE.Vector3() }, time: { value: 0 } };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute vec4 blade;
        uniform vec3 patchCentre;
        uniform float time;
        varying vec3 vGrass;
        ${PITCH_GLSL}`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        float size = ${float(patch)};
        vec2 ground = mod(blade.xy - patchCentre.xz, size) - size * .5 + patchCentre.xz;
        float edge = length(ground - patchCentre.xz) / (size * .5);
        float c = cos(blade.z), s = sin(blade.z);
        vec3 local = position * vec3(1., blade.w * (1. - smoothstep(.7, 1., edge)), 1.);
        float bend = local.y * local.y * 16.;
        vec2 wind = vec2(sin(time * 1.6 + ground.x * .7), cos(time * 1.3 + ground.y * .8)) * .25
          + vec2(cos(blade.z * 3.), sin(blade.z * 3.)) * .8;
        vec3 transformed = vec3(
          local.x * c + ground.x + wind.x * bend,
          local.y + .02,
          local.x * s + ground.y + wind.y * bend
        );
        if (abs(ground.x) > ${float(turfX - 0.3)} || abs(ground.y) > ${float(turfZ - 0.3)}) {
          transformed.y = -1.;
        }
        ${roundedLimit}
        vGrass = grassColor(ground) * (.55 + local.y * 22.);
        float paint = (1. - smoothstep(.05, .075, lineDistance(ground))) * .95;
        vGrass = mix(vGrass, vec3(.8, .83, .8) * (.55 + local.y * 14.), paint);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrass;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrass;')
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `
        float faceDirection = 1.;
        vec3 normal = normalize(vNormal);
        vec3 nonPerturbedNormal = normal;`,
      );
  };
  const mesh = addMesh(root, geometry, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms, reach: quality === 'high' ? 4.6 : 3 };
}

const vector = (x, y, z) => new THREE.Vector3(x, y, z);

function addTube(root, material, from, to, radius) {
  const direction = new THREE.Vector3().subVectors(to, from);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 12);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(from).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(vector(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  root.add(mesh);
}

const whitePaint = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

function addGoals(root) {
  const white = whitePaint();
  const width = GOAL_HALF_WIDTH;
  const height = GOAL_HEIGHT;
  for (const end of [-1, 1]) {
    const line = 52.56 * end;
    const back = (52.56 + 2.1) * end;
    const corners = [
      vector(line, 0, -width),
      vector(line, height, -width),
      vector(line, height, width),
      vector(line, 0, width),
    ];
    for (let i = 0; i < 3; i++) addTube(root, white, corners[i], corners[i + 1], 0.06);
    for (const z of [-width, width]) {
      addTube(root, white, vector(line, height, z), vector(back, 2.3, z), 0.02);
      addTube(root, white, vector(back, 2.3, z), vector(back, 0, z), 0.025);
    }
    addNet(root, { line, back, end });
  }
}

function addNet(root, { line, back, end }) {
  const mesh = 0.24;
  const width = GOAL_HALF_WIDTH;
  const points = [];
  const thread = (from, to) => points.push(...from, ...to);
  for (let z = -width; z <= width + 0.01; z += mesh) {
    thread([line, 2.5, z], [back, 2.3, z]);
    thread([back, 2.3, z], [back, 0.02, z]);
  }
  for (let y = 0.02; y < 2.4; y += mesh) {
    thread([back, y, -width], [back, y, width]);
    for (const z of [-width, width]) thread([line, y, z], [back, y, z]);
  }
  for (let depth = 0; depth <= 2.1; depth += mesh) {
    const x = line + depth * end;
    const top = 2.5 - depth * 0.095;
    thread([x, top, -width], [x, top, width]);
    for (const z of [-width, width]) thread([x, 0.02, z], [x, top, z]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const material = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
  });
  root.add(new THREE.LineSegments(geometry, material));
}

function addCornerFlags(root, { accent, accentAlt }) {
  const white = whitePaint();
  const isTooDark = accentAlt === '#111214';
  for (const x of [-PITCH_HALF_LENGTH, PITCH_HALF_LENGTH]) {
    for (const z of [-PITCH_HALF_WIDTH, PITCH_HALF_WIDTH]) {
      addTube(root, white, vector(x, 0, z), vector(x, 1.5, z), 0.018);
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.45, 0.32),
        new THREE.MeshStandardMaterial({
          color: isTooDark ? accent : accentAlt,
          side: THREE.DoubleSide,
        }),
      );
      flag.position.set(x - 0.23 * Math.sign(x), 1.33, z);
      root.add(flag);
    }
  }
}

/** Two dugouts in front of the main stand. */
function addDugouts(root, { benchSide }, materials) {
  for (const side of [-1, 1]) {
    const dugout = new THREE.Group();
    const hood = new THREE.CylinderGeometry(1.7, 1.7, 9, 20, 1, true, Math.PI, Math.PI * 0.62);
    const hoodMesh = new THREE.Mesh(hood.rotateZ(Math.PI / 2), materials.dugoutHood);
    hoodMesh.position.y = 0.35;
    dugout.add(hoodMesh);
    for (let i = 0; i < 14; i++) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), materials.blackPanel);
      seat.position.set(-4.1 + i * 0.63, 0.55, -0.55);
      dugout.add(seat);
    }
    dugout.rotation.y = benchSide > 0 ? Math.PI : 0;
    dugout.position.set(side * 9.5, 0, benchSide * (PITCH_HALF_WIDTH + 3.1));
    root.add(dugout);
  }
}
