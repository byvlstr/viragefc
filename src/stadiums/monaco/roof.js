import * as THREE from 'three';
import { QuadMesh, TexturedMesh } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';
import { standOutline } from '../../roofs/stand-outline.js';

/*
 * From interior and aerial photos: pleated tile roofs stepping down around the pitch, corner
 * pavilions with a pyramid roof, and nine white arches standing on shared legs.
 */
const SLAB_THICKNESS = 2.2;
const WALL_COLOR = [0.72, 0.6, 0.43];
const LEDGE_COLOR = [0.35, 0.33, 0.3];
/** The arches stand behind the right-hand end. */
const ARCHES_T = 2.5;

/** Frames: u runs along the stand, v away from the pitch. */
const alongTouchline = (sign) => ({
  toWorld: (u, v) => [u, sign * v],
  toFrame: (x, z) => [x, sign * z],
});
const alongLeftEnd = {
  toWorld: (u, v) => [-v, u],
  toFrame: (x, z) => [z, -x],
};

/** Two long stands: a main span, then lower steps getting closer to the pitch. */
const TOUCHLINE_ROOFS = [
  { sign: -1, front: 56, back: 97, frontHeight: 20, backHeight: 14.4, shift: 0 },
  { sign: 1, front: 60, back: 98, frontHeight: 21.4, backHeight: 15.4, shift: 1.6 },
];

export function buildRoof({ bowl, root, materials }) {
  const { curve, stadium } = bowl;
  const kit = new RoofKit({ curve, root, materials });
  const outline = standOutline(stadium, { count: 360, smoothing: 6 });
  const meshes = {
    tiles: new TexturedMesh(),
    bands: new TexturedMesh(),
    edges: new TexturedMesh(),
    louvres: new TexturedMesh(),
    facades: new TexturedMesh(),
  };

  const roofs = listRoofs();
  for (const roof of roofs) addPleatedRoof(meshes, roof);
  addPavilions(meshes);
  kit.addSurface(meshes.tiles.toGeometry(), materials.roofTile);
  kit.addSurface(meshes.bands.toGeometry(), materials.terracottaBand);
  kit.addSurface(meshes.edges.toGeometry(), materials.ochreEdge);
  kit.addSurface(meshes.louvres.toGeometry(), materials.louvre);
  kit.addSurface(meshes.facades.toGeometry(), materials.facade);

  addFloodlights(kit, roofs);
  addRearWall(kit, outline, roofs);
  addRoundTowers(kit, outline, roofs);
  const screen = addArches(kit, outline);
  kit.finish();
  return { surroundingsOffset: Math.min(...outline.backOffset), screens: [screen] };
}

function listRoofs() {
  const roofs = [];
  for (const { sign, front, back, frontHeight, backHeight, shift } of TOUCHLINE_ROOFS) {
    const frame = alongTouchline(sign);
    const add = (from, to, roofFront, setback, frontDrop, backDrop) =>
      roofs.push({
        frame,
        from,
        to,
        front: roofFront,
        back: back - setback,
        frontHeight: frontHeight - frontDrop,
        backHeight: backHeight - backDrop,
      });
    add(-46, 48, front, 0, 0, 0);
    add(48, 62, 50 + shift, 7, 1.7, 0.8);
    add(62, 75, 43.5 + shift, 15, 3.2, 1.4);
    add(-60, -46, 50 + shift, 4, 1.5, 0.5);
    add(-75, -60, 43 + shift, 9, 2.6, 1);
  }
  const frame = alongLeftEnd;
  const wing = { frame, front: 75, back: 116, frontHeight: 17.4, backHeight: 13.8 };
  roofs.push(
    { frame, from: -36, to: 36, front: 88.5, back: 120, frontHeight: 19.2, backHeight: 14.6 },
    { ...wing, from: -68, to: -36 },
    { ...wing, from: 36, to: 68 },
  );
  return roofs;
}

/** Facade between two ground points; the texture repeats every 8 × 5 m. */
function addFacadeWall({ facades }, from, to, base, topFrom, topTo = topFrom) {
  const width = Math.hypot(to[0] - from[0], to[1] - from[1]);
  facades.quad(
    [from[0], base, from[1]],
    [to[0], base, to[1]],
    [to[0], topTo, to[1]],
    [from[0], topFrom, from[1]],
    [0, base / 5],
    [width / 8, base / 5],
    [width / 8, topTo / 5],
    [0, topFrom / 5],
  );
}

/** Front band, then a slope folded into triangles, louvres underneath and a facade behind. */
function addPleatedRoof(meshes, roof) {
  const { tiles, bands, edges, louvres } = meshes;
  const { frame, from, to, front, back, frontHeight, backHeight } = roof;
  const point = (u, v, height) => {
    const [x, z] = frame.toWorld(u, v);
    return [x, height, z];
  };
  const length = to - from;
  const bandDepth = 3.4;
  const slopeStart = front + bandDepth;
  const slopeStartHeight = frontHeight + 0.25;
  const lip = front + 0.9;

  bands.quad(
    point(from, front, frontHeight),
    point(to, front, frontHeight),
    point(to, slopeStart, slopeStartHeight),
    point(from, slopeStart, slopeStartHeight),
    [0, 0],
    [length / 4, 0],
    [length / 4, 1],
    [0, 1],
  );
  edges.quad(
    point(from, lip, frontHeight - SLAB_THICKNESS),
    point(to, lip, frontHeight - SLAB_THICKNESS),
    point(to, front, frontHeight),
    point(from, front, frontHeight),
    [0, 0],
    [length / 6, 0],
    [length / 6, 1],
    [0, 1],
  );

  const tileScale = 0.55;
  const slopeLength = Math.hypot(back - slopeStart, frontHeight - backHeight);
  const uvAt = (u, v) => [u * tileScale, v * tileScale];
  const foldCount = Math.max(1, Math.round(length / 11.5)) * 2;
  for (let fold = 0; fold < foldCount; fold++) {
    const start = from + (length * fold) / foldCount;
    const end = from + (length * (fold + 1)) / foldCount;
    const isRidge = fold % 2 === 1;
    const startHeight = backHeight + (isRidge ? 3.3 : -0.4);
    const endHeight = backHeight + (isRidge ? -0.4 : 3.3);
    const frontStart = point(start, slopeStart, slopeStartHeight);
    const frontEnd = point(end, slopeStart, slopeStartHeight);
    const backStart = point(start, back, startHeight);
    const backEnd = point(end, back, endHeight);
    const uvFrontStart = uvAt(start, 0);
    const uvFrontEnd = uvAt(end, 0);
    const uvBackStart = uvAt(start, slopeLength);
    const uvBackEnd = uvAt(end, slopeLength);
    if (isRidge) {
      tiles.triangle(frontStart, frontEnd, backStart, uvFrontStart, uvFrontEnd, uvBackStart);
      tiles.triangle(frontEnd, backEnd, backStart, uvFrontEnd, uvBackEnd, uvBackStart);
    } else {
      tiles.triangle(frontStart, frontEnd, backEnd, uvFrontStart, uvFrontEnd, uvBackEnd);
      tiles.triangle(frontStart, backEnd, backStart, uvFrontStart, uvBackEnd, uvBackStart);
    }
    const wallStart = frame.toWorld(start, back);
    const wallEnd = frame.toWorld(end, back);
    addFacadeWall(meshes, wallStart, wallEnd, 0, startHeight, endHeight);
  }

  const depth = back - front;
  louvres.quad(
    point(from, lip, frontHeight - SLAB_THICKNESS),
    point(to, lip, frontHeight - SLAB_THICKNESS),
    point(to, back, backHeight - SLAB_THICKNESS),
    point(from, back, backHeight - SLAB_THICKNESS),
    [0, 0],
    [length / 3, 0],
    [length / 3, depth / 3],
    [0, depth / 3],
  );
  for (const u of [from, to]) {
    edges.quad(
      point(u, lip, frontHeight - SLAB_THICKNESS),
      point(u, back, backHeight - SLAB_THICKNESS),
      point(u, back, backHeight + 0.4),
      point(u, front, frontHeight),
      [0, 0],
      [depth / 6, 0],
      [depth / 6, 1],
      [0, 1],
    );
  }
}

/** Square towers with a pyramid of tiles, and the corner buildings behind the arches. */
function addPavilions(meshes) {
  const addPavilion = (x, z, width, height, { roofHeight = 5.2, onGround = true } = {}) => {
    const signs = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    const overhang = 0.8;
    const corners = signs.map(([a, b]) => [x + (a * width) / 2, z + (b * width) / 2]);
    const eaves = signs.map(([a, b]) => [
      x + a * (width / 2 + overhang),
      height,
      z + b * (width / 2 + overhang),
    ]);
    const apex = [x, height + roofHeight, z];
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4;
      const uvApex = [width * 0.28, width * 0.4];
      meshes.tiles.triangle(eaves[i], apex, eaves[next], [0, 0], uvApex, [width * 0.55, 0]);
      addFacadeWall(meshes, corners[i], corners[next], onGround ? 0 : height - 6, height);
    }
  };

  const onRoof = { roofHeight: 5.4, onGround: false };
  addPavilion(-40, -91, 13, 19.4, onRoof);
  addPavilion(43, -91, 13, 19.4, onRoof);
  addPavilion(-40, 92, 13, 19.4, onRoof);
  addPavilion(43, 92, 13, 19.4, onRoof);

  for (const sign of [-1, 1]) {
    addPavilion(-110, sign * 66, 15, 18.4);
    addPavilion(-84, sign * 88, 12, 17.6);
    addPavilion(84, sign * 72, 13, 19);
    addPavilion(96, sign < 0 ? -88 : 84, 15, 16.4);
    addPavilion(80, sign * 90, 14, 15.4);

    const height = 12.5;
    const corners = [
      [72, sign * 70],
      [103, sign * 70],
      [103, sign * 96],
      [72, sign * 96],
    ];
    for (let i = 0; i < 3; i++) addFacadeWall(meshes, corners[i], corners[i + 1], 0, height);
    const flatRoof = corners.map(([x, z]) => [x, height, z]);
    meshes.bands.quad(...flatRoof, [0, 0], [6, 0], [6, 6], [0, 6]);
  }
}

function addFloodlights(kit, roofs) {
  for (const { frame, from, to, front, frontHeight } of roofs) {
    const length = to - from;
    const count = Math.round(length / (length > 80 ? 2 : 5));
    for (let i = 0; i < count; i++) {
      const [x, z] = frame.toWorld(from + (length * (i + 0.5)) / count, front + 0.2);
      kit.addLamp([x, frontHeight - 0.9, z]);
    }
  }
}

/** Height of the underside of the roof above a ground point, or 0 in the open air. */
function ceilingAbove(roofs, x, z) {
  let height = 0;
  for (const roof of roofs) {
    const { front, back, frontHeight, backHeight } = roof;
    const [u, v] = roof.frame.toFrame(x, z);
    const isInside = u >= roof.from - 0.01 && u <= roof.to + 0.01 && v >= front && v <= back;
    if (!isInside) continue;
    const slope = (v - front) / (back - front);
    height = Math.max(
      height,
      frontHeight + (backHeight - frontHeight) * slope - SLAB_THICKNESS + 0.5,
    );
  }
  return height;
}

/** Wall behind the last row, with a gallery of small arches. */
function addRearWall(kit, outline, roofs) {
  const { curve, materials } = kit;
  const { count, positions, backOffset, topHeight } = outline;
  const wallOffset = positions.map((t, i) => backOffset[i] + 2.3);
  const wallTop = positions.map((t, i) => {
    const [x, z] = curve.pointAt(t, wallOffset[i]);
    return Math.max(ceilingAbove(roofs, x, z), topHeight[i] + 1.2);
  });

  const mesh = new QuadMesh();
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    const from = curve.pointAt(positions[i], wallOffset[i]);
    const to = curve.pointAt(positions[next], wallOffset[next]);
    const top = Math.max(wallTop[i], wallTop[next]);
    mesh.quad(
      [from[0], 0, from[1]],
      [to[0], 0, to[1]],
      [to[0], top, to[1]],
      [from[0], top, from[1]],
      [-from[2], 0, -from[3]],
      WALL_COLOR,
    );
    const lastRowFrom = curve.pointAt(positions[i], backOffset[i] - 0.6);
    const lastRowTo = curve.pointAt(positions[next], backOffset[next] - 0.6);
    mesh.quad(
      [lastRowFrom[0], topHeight[i], lastRowFrom[1]],
      [lastRowTo[0], topHeight[next], lastRowTo[1]],
      [to[0], topHeight[next], to[1]],
      [from[0], topHeight[i], from[1]],
      [0, 1, 0],
      LEDGE_COLOR,
    );
  }
  kit.addSurface(mesh.toGeometry(), materials.plainWhite);

  // Small arches on both faces of the wall: [t, offset, height, facing].
  const openings = [];
  for (let i = 0; i < count; i += 2) {
    const sill = topHeight[i] + 0.7;
    if (wallTop[i] > sill + 2.3) openings.push([positions[i], wallOffset[i] - 0.08, sill, -1]);
    for (const drop of [3.6, 8.2]) {
      const height = wallTop[i] - drop;
      if (height > 2) openings.push([positions[i], wallOffset[i] + 0.08, height, 1]);
    }
  }
  const shape = new THREE.Shape();
  shape.moveTo(-0.75, 0);
  shape.lineTo(0.75, 0);
  shape.lineTo(0.75, 1.15);
  shape.absarc(0, 1.15, 0.75, 0, Math.PI);
  shape.lineTo(-0.75, 0);
  const arcades = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(shape, 8),
    materials.darkRecess,
    openings.length,
  );
  const helper = new THREE.Object3D();
  openings.forEach(([t, offset, height, facing], index) => {
    const [x, z, normalX, normalZ] = curve.pointAt(t, offset);
    helper.position.set(x, height, z);
    helper.rotation.set(0, Math.atan2(normalX * facing, normalZ * facing), 0);
    helper.updateMatrix();
    arcades.setMatrixAt(index, helper.matrix);
  });
  arcades.frustumCulled = false;
  kit.root.add(arcades);
}

/** Index of the outline sample closest to a position of the curve. */
function closestSample(positions, t) {
  let best = 0;
  let bestDistance = 9;
  positions.forEach((candidate, index) => {
    const distance = Math.abs(((candidate - t + 12) % 8) - 4);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}

/** Round towers between two spans. */
function addRoundTowers(kit, { positions, backOffset }, roofs) {
  const { curve, materials } = kit;
  for (const [x, z] of [
    [-47, -58],
    [49, -58],
    [49, 56],
    [-47, 56],
    [64, -52],
    [64, 51],
  ]) {
    const t = curve.nearest(x, z);
    const sample = closestSample(positions, t);
    const [towerX, towerZ] = curve.pointAt(t, backOffset[sample] + 3.6);
    const height = (ceilingAbove(roofs, towerX, towerZ) || 14) + 0.6;
    const geometry = new THREE.CylinderGeometry(4.3, 4.3, height, 40);
    geometry.translate(0, height / 2, 0);
    kit.addSurface(geometry, materials.stoneTower).position.set(towerX, 0, towerZ);
  }
}

/** Nine arches on ten legs planted on the curved wall. Returns the screen that stands there. */
function addArches(kit, { count, backOffset, topHeight }) {
  const { curve, materials } = kit;
  const spacing = 7.2;
  const thickness = 0.95;
  const depth = 1.7;
  const legHeight = 24.6;
  const measureOffset = 20;
  const turn = curve.arcLength(ARCHES_T, measureOffset) / curve.perimeter(measureOffset);
  const sample = Math.round(turn * count) % count;
  const wallOffset = backOffset[sample] + 3.4;
  const centre = curve.arcLength(ARCHES_T, wallOffset);
  const legs = Array.from({ length: 10 }, (_, i) =>
    curve.pointAt(curve.fromArcLength(centre + (i - 4.5) * spacing, wallOffset), wallOffset),
  );

  for (const [x, z, normalX, normalZ] of legs) {
    const geometry = new THREE.BoxGeometry(thickness, legHeight, depth);
    geometry.translate(0, legHeight / 2, 0);
    const leg = kit.addSurface(geometry, materials.whiteArch);
    leg.position.set(x, 0, z);
    leg.rotation.y = Math.atan2(normalX, normalZ);
  }
  for (let i = 0; i < legs.length - 1; i++) {
    const from = legs[i];
    const to = legs[i + 1];
    const radius = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, radius + thickness / 2, 0, Math.PI, false);
    shape.absarc(0, 0, radius - thickness / 2, Math.PI, 0, true);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 28,
    }).translate(0, 0, -depth / 2);
    const arch = kit.addSurface(geometry, materials.whiteArch);
    arch.position.set((from[0] + to[0]) / 2, legHeight, (from[1] + to[1]) / 2);
    arch.rotation.y = Math.atan2(from[1] - to[1], to[0] - from[0]);
  }

  const [archesX] = curve.pointAt(ARCHES_T, wallOffset);
  return {
    t: ARCHES_T,
    mount: 'freestanding',
    position: [archesX - 4.5, 0],
    height: topHeight[sample] + 4.4,
    width: 10.5,
  };
}
