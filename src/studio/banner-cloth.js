import * as THREE from 'three';

/** Height of the cloth above the rows, over the heads, in metres. */
const CLEARANCE = 2.75;
const FABRIC_COLOR = '#f3f2ee';
const MAX_PRINT_SIZE = 1536;
/** Size of the mesh cells, in metres. */
const CELL = 0.55;
const MAX_COLUMNS = 150;
const MAX_ROWS = 110;

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lineLength = (points) =>
  points.reduce((sum, point, i) => (i ? sum + distance(points[i - 1], point) : 0), 0);

/** Printed images, kept because every change of size creates a new cloth. */
const prints = new Map();

/** Loads an image and prints it on fabric: sewn strips and a hem. */
function loadPrint(src) {
  if (!prints.has(src)) {
    prints.set(
      src,
      new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(printOnFabric(image));
        image.src = src;
      }),
    );
  }
  return prints.get(src);
}

function printOnFabric(image) {
  const scale = Math.min(1, MAX_PRINT_SIZE / Math.max(image.width, image.height));
  const width = Math.max(8, Math.round(image.width * scale));
  const height = Math.max(8, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  context.fillStyle = FABRIC_COLOR;
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  const stripCount = Math.max(4, Math.round((width / height) * 7));
  const seam = Math.max(1, width / 900);
  for (let i = 1; i < stripCount; i++) {
    const x = (i * width) / stripCount;
    context.fillStyle = 'rgba(0,0,0,.13)';
    context.fillRect(x, 0, seam, height);
    context.fillStyle = 'rgba(255,255,255,.1)';
    context.fillRect(x + width / 900, 0, seam, height);
  }
  const hem = Math.max(2, Math.min(width, height) * 0.012);
  context.strokeStyle = 'rgba(0,0,0,.2)';
  context.lineWidth = hem;
  context.strokeRect(hem / 2, hem / 2, width - hem, height - hem);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Large printed cloths stretched over the stands: at most one per side. */
export class BannerCloths {
  /** Side → { banner, mesh } */
  cloths = new Map();
  hiddenSide = -1;
  isFullyRaised = true;

  /** `onChange` is called when shadows must be drawn again. */
  constructor({ bowl, root, animation, onChange }) {
    Object.assign(this, { bowl, root, animation, onChange });
  }

  /** Adds, replaces or removes cloths so that they match `banners`. */
  show(banners) {
    for (const [side, cloth] of this.cloths) {
      if (banners.get(side) === cloth.banner) continue;
      cloth.isRemoved = true;
      this.cloths.delete(side);
      if (!cloth.mesh) continue;
      this.root.remove(cloth.mesh);
      cloth.mesh.geometry.dispose();
      cloth.mesh.material.dispose();
    }
    for (const [side, banner] of banners) {
      if (!this.cloths.has(side)) this.addCloth(side, banner);
    }
    this.onChange();
  }

  async addCloth(side, banner) {
    const cloth = { banner, mesh: null, isRemoved: false };
    this.cloths.set(side, cloth);
    const texture = await loadPrint(banner.src);
    if (cloth.isRemoved) return;
    cloth.mesh = this.createMesh(side, banner, texture);
    cloth.mesh.visible = side !== this.hiddenSide;
    this.root.add(cloth.mesh);
    this.onChange();
  }

  /** Hides the cloth above the viewer's seat; -1 shows them all. */
  hideSide(side) {
    this.hiddenSide = side;
    for (const [clothSide, { mesh }] of this.cloths) {
      if (mesh) mesh.visible = clothSide !== side;
    }
  }

  /** A cloth only casts a shadow once it is fully unrolled. */
  setFullyRaised(isFullyRaised) {
    if (isFullyRaised === this.isFullyRaised) return;
    this.isFullyRaised = isFullyRaised;
    for (const { mesh } of this.cloths.values()) if (mesh) mesh.castShadow = isFullyRaised;
    this.onChange();
  }

  /** Cross-section of the rows really used in the middle of a side: [offset, height] points. */
  standProfile(side, tier) {
    const { bowl } = this;
    const sideSeats = bowl.seats.filter((seat) => seat.side === side);
    const halfLength = sideSeats.reduce((max, seat) => Math.max(max, Math.abs(seat.along)), 0);
    const points = [];
    bowl.tiers.forEach((fallback, index) => {
      if (tier !== 'all' && Number(tier) !== index) return;
      const lowest = bowl.sectionFor ? bowl.sectionFor(side, index) : fallback;
      if (!lowest) return;
      const upperDecks = (bowl.stadium.sections ?? []).filter(
        (section) => section.tier === index && section.rowsBelow,
      );
      for (const section of [lowest, ...upperDecks]) {
        let first = 99;
        let last = -1;
        for (const seat of sideSeats) {
          if (seat.tier !== index || Math.abs(seat.along) >= halfLength * 0.6) continue;
          if (upperDecks.length && seat.section !== section.index) continue;
          first = Math.min(first, seat.row);
          last = Math.max(last, seat.row);
        }
        if (last < 0) continue;
        if (index) points.push([section.offset - 0.4, section.baseHeight + 0.3]);
        for (let row = first; row <= last; row++) {
          points.push([section.offset + (row + 0.5) * section.rowDepth, section.heightAt(row)]);
        }
      }
    });
    return points;
  }

  createMesh(side, { tier, size }, texture) {
    const { curve } = this.bowl;
    const ratio = texture.image.width / texture.image.height;
    const profile = this.standProfile(side, tier);
    const profileLength = lineLength(profile);
    const middle = side * 2 + 0.5;
    const middleOffset = profile[Math.floor(profile.length / 2)][0];

    // As large as asked, but never wider than the side.
    const perimeter = curve.perimeter(middleOffset);
    const centre = curve.arcLength(middle, middleOffset);
    const sideEnd = middle + curve.halfSpan * 0.9999;
    const halfSide =
      curve.arcLength(sideEnd, middleOffset) - centre + (sideEnd >= 8 ? perimeter : 0);
    const maxWidth = halfSide * 2 * 0.92;
    const height = Math.min(profileLength * size, maxWidth / ratio);
    const line = upperHull(
      cutMiddle(profile, (profileLength - height) / 2, (profileLength + height) / 2),
    );
    const length = lineLength(line);
    const width = Math.min(maxWidth, length * ratio);

    const geometry = clothGeometry({ curve, line, length, width, centre, middleOffset, perimeter });
    const mesh = new THREE.Mesh(geometry, clothMaterial(texture, length, this.animation));
    mesh.receiveShadow = true;
    mesh.castShadow = this.isFullyRaised;
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** Part of a line between two distances from its start. */
function cutMiddle(points, from, to) {
  let travelled = 0;
  return points.filter((point, i) => {
    if (i) travelled += distance(points[i - 1], point);
    return travelled >= from - 0.01 && travelled <= to + 0.01;
  });
}

/** The cloth is taut: it only touches the highest points. */
function upperHull(points) {
  const hull = [];
  for (const point of points) {
    while (hull.length > 1) {
      const a = hull[hull.length - 2];
      const b = hull[hull.length - 1];
      const turn = (b[0] - a[0]) * (point[1] - a[1]) - (b[1] - a[1]) * (point[0] - a[0]);
      if (turn < 0) break;
      hull.pop();
    }
    hull.push(point);
  }
  return hull;
}

/** Point of a line at a distance from its start: [offset, height, directionX, directionY]. */
function pointOnLine(points, travelled) {
  let left = travelled;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const length = distance(from, to);
    if (left <= length || i === points.length - 1) {
      const fraction = left / length;
      return [
        from[0] + (to[0] - from[0]) * fraction,
        from[1] + (to[1] - from[1]) * fraction,
        (to[0] - from[0]) / length,
        (to[1] - from[1]) / length,
      ];
    }
    left -= length;
  }
  return null;
}

function clothGeometry({ curve, line, length, width, centre, middleOffset, perimeter }) {
  const columns = Math.min(MAX_COLUMNS, Math.ceil(width / CELL));
  const rows = Math.min(MAX_ROWS, Math.ceil(length / CELL));
  const values = { position: [], normal: [], uv: [], clothPosition: [], clothTangent: [] };
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const [offset, height, slopeX, slopeY] = pointOnLine(line, length * v);
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const along = centre + (u - 0.5) * width;
      const t = curve.fromArcLength(((along % perimeter) + perimeter) % perimeter, middleOffset);
      const [x, z, normalX, normalZ] = curve.pointAt(t, offset - slopeY * CLEARANCE);
      values.position.push(x, height + slopeX * CLEARANCE, z);
      values.normal.push(-normalX * slopeY, slopeX, -normalZ * slopeY);
      values.uv.push(u, v);
      values.clothPosition.push(u * width, v * length);
      values.clothTangent.push(-normalZ, 0, normalX);
    }
  }
  const indices = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const sizes = { position: 3, normal: 3, uv: 2, clothPosition: 2, clothTangent: 3 };
  for (const [name, size] of Object.entries(sizes)) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values[name], size));
  }
  geometry.setIndex(indices);
  return geometry;
}

const CLOTH_DECLARATIONS = /* glsl */ `
attribute vec2 clothPosition;
attribute vec3 clothTangent;
uniform float time, reveal, clothLength;
varying vec2 vCloth;
varying float vUnrolled;

/** Share of the cloth already unrolled, from the top. */
float unrolledShare() {
  return clamp((reveal - .3) / .62, 0., 1.) * 1.06;
}

/** Height of the waves, plus the roll at the lower edge while it comes down. */
float wave(vec2 q) {
  float height = .36 * sin(q.x * .3 + time * 1.15 + 1.3 * sin(q.y * .21 + time * .45))
    + .2 * sin(q.y * .5 - q.x * .17 + time * 1.5)
    + .085 * sin(q.x * 1.25 + q.y * .8 + time * 2.2 + sin(q.y * .9))
    + .04 * sin(q.x * 2.3 - q.y * 1.7 + time * 3.);
  float unrolled = unrolledShare();
  float fromRoll = (1. - q.y / clothLength - unrolled) * clothLength;
  return height + (1. - step(1.05, unrolled)) * 1.1 * exp(-fromRoll * fromRoll * .9);
}
`;

const CLOTH_NORMAL = /* glsl */ `
vec3 baseNormal = normalize(normal);
vec3 bitangentDirection = normalize(cross(baseNormal, clothTangent));
const float delta = .18;
float waveHeight = wave(clothPosition);
float slopeAcross = (wave(clothPosition + vec2(delta, 0.)) - waveHeight) / delta;
float slopeAlong = (wave(clothPosition + vec2(0., delta)) - waveHeight) / delta;
if (bitangentDirection.y < 0.) bitangentDirection = -bitangentDirection;
vec3 objectNormal = normalize(
  baseNormal - clothTangent * slopeAcross - bitangentDirection * slopeAlong
);`;

/** Printed fabric: waves, unrolls from the top, shows its weave from close up. */
function clothMaterial(texture, length, animation) {
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xdcdcdc,
    roughness: 0.82,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.7,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = animation.time;
    shader.uniforms.reveal = animation.reveal;
    shader.uniforms.clothLength = { value: length };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CLOTH_DECLARATIONS}`)
      .replace('#include <beginnormal_vertex>', CLOTH_NORMAL)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        vec3 transformed = position + baseNormal * waveHeight;
        vCloth = clothPosition;
        vUnrolled = unrolledShare();`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec2 vCloth;
        varying float vUnrolled;
        uniform float clothLength;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        if (1. - vCloth.y / clothLength > vUnrolled) discard;
        #include <map_fragment>
        float pixelSize = max(fwidth(vCloth.x), fwidth(vCloth.y));
        float weave = sin(vCloth.x * 150.) * sin(vCloth.y * 150.);
        diffuseColor.rgb *= 1. + .09 * weave * (1. - smoothstep(.004, .018, pixelSize));`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `
        float faceDirection = 1.;
        vec3 normal = normalize(vNormal);
        if (!gl_FrontFacing && dot(normal, vViewPosition) < 0.) normal = -normal;
        vec3 nonPerturbedNormal = normal;`,
      );
  };
  material.customProgramCacheKey = () => 'cloth';
  return material;
}
