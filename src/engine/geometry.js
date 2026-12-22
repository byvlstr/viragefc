import * as THREE from 'three';

/** Builds a geometry from [x, y, z] points, with optional uvs and indices. */
export function geometryFrom({ positions, uvs, indices }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (indices) geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Triangle indices of a grid stored column by column (`columns` strips of `rows` points). */
export function gridIndices(columns, rows) {
  const indices = [];
  for (let column = 0; column < columns - 1; column++) {
    for (let row = 0; row < rows - 1; row++) {
      const a = column * rows + row;
      const b = a + rows;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return indices;
}

/** Collects flat coloured quads. */
export class QuadMesh {
  positions = [];
  normals = [];
  colors = [];

  quad(a, b, c, d, normal, color) {
    for (const point of [a, b, c, a, c, d]) this.positions.push(point[0], point[1], point[2]);
    for (let i = 0; i < 6; i++) {
      this.normals.push(normal[0], normal[1], normal[2]);
      this.colors.push(color[0], color[1], color[2]);
    }
  }

  toGeometry() {
    const geometry = new THREE.BufferGeometry();
    const attribute = (values) => new THREE.Float32BufferAttribute(values, 3);
    geometry.setAttribute('position', attribute(this.positions));
    geometry.setAttribute('normal', attribute(this.normals));
    geometry.setAttribute('color', attribute(this.colors));
    return geometry;
  }
}

/** Collects textured triangles that share no vertex, so that every face stays flat. */
export class TexturedMesh {
  positions = [];
  uvs = [];

  triangle(a, b, c, uvA, uvB, uvC) {
    this.positions.push(...a, ...b, ...c);
    this.uvs.push(...uvA, ...uvB, ...uvC);
  }

  quad(a, b, c, d, uvA, uvB, uvC, uvD) {
    this.triangle(a, b, c, uvA, uvB, uvC);
    this.triangle(a, c, d, uvA, uvC, uvD);
  }

  toGeometry() {
    return geometryFrom({ positions: this.positions, uvs: this.uvs });
  }
}

/** Collects straight bars and draws them all as one instanced mesh. */
export class Beams {
  list = [];

  add(from, to, width, height = width, color = 0xffffff) {
    this.list.push({ from, to, width, height, color });
  }

  toMesh(material) {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.InstancedMesh(box, material, this.list.length);
    const matrix = new THREE.Matrix4();
    const right = new THREE.Vector3();
    const upward = new THREE.Vector3();
    const forward = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const tint = new THREE.Color();
    this.list.forEach(({ from, to, width, height, color }, index) => {
      forward.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const length = forward.length();
      forward.normalize();
      right.crossVectors(worldUp, forward);
      if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
      right.normalize();
      upward.crossVectors(forward, right);
      matrix.makeBasis(
        right.multiplyScalar(width),
        upward.multiplyScalar(height),
        forward.multiplyScalar(length),
      );
      matrix.setPosition((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, tint.set(color));
    });
    mesh.frustumCulled = false;
    return mesh;
  }
}

/** `count` positions spread evenly around the curve at the given offset. */
export function evenPositions(curve, offset, count) {
  const perimeter = curve.perimeter(offset);
  return Array.from({ length: count }, (_, i) =>
    curve.fromArcLength((i * perimeter) / count, offset),
  );
}

/** World point at [offset, height] above position `t` of the curve. */
export function pointAbove(curve, t, offset, height) {
  const [x, z] = curve.pointAt(t, offset);
  return [x, height, z];
}

/**
 * Sweeps a profile along the curve. `profile(t, fraction, index)` returns [offset, height] points
 * and may change from one position to the next.
 */
export function sweepAlongCurve(curve, positions, profile, { closed = true } = {}) {
  const columns = positions.length + (closed ? 1 : 0);
  const points = [];
  const uvs = [];
  let rows = 0;
  for (let i = 0; i < columns; i++) {
    const index = i % positions.length;
    const t = positions[index];
    const section = profile(t, i / positions.length, index);
    rows = section.length;
    section.forEach(([offset, height], row) => {
      points.push(...pointAbove(curve, t, offset, height));
      uvs.push(i / positions.length, row / (rows - 1));
    });
  }
  return geometryFrom({ positions: points, uvs, indices: gridIndices(columns, rows) });
}

/** Repeats a texture horizontally on one geometry only. */
export function scaleU(geometry, factor) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * factor);
  return geometry;
}

/** Smooth line through [x, y] points, resampled into `segments` parts. */
export function smoothProfile(points, segments) {
  const curve = profileCurve(points);
  return Array.from({ length: segments + 1 }, (_, i) => {
    const point = curve.getPoint(i / segments);
    return [point.x, point.y];
  });
}

/** Catmull-Rom curve in the plane of a cross-section. */
export function profileCurve(points) {
  const vectors = points.map(([x, y]) => new THREE.Vector3(x, y, 0));
  return new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.5);
}
