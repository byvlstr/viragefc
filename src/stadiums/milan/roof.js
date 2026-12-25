import * as THREE from 'three';
import { evenPositions, sweepAlongCurve } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From a view of the outside and two of the inside: four long red beams crossed above the pitch,
 * a rectangular roof of clear vaults, eleven round towers wrapped in ramps, and the third tier that
 * leans out over the ramps of the older stadium. Drawn in metres from the centre spot.
 */
const COLOR = {
  red: 0xa3171f,
  lattice: 0x3c4744,
  sand: 0xd3c6a2,
  dark: 0x2b2926,
};

/** Outer edge of the roof, and its opening: the red beams follow the opening. */
const ROOF = { halfLength: 126, halfWidth: 101, openX: 57, openZ: 43, height: 54 };
const BEAM = { low: 56.4, high: 64, width: 4.4, overhang: 16, wing: 25 };
const VAULT_WIDTH = 4.2;

/** Positions of the towers around the curve: corners first, then those between them. */
const CORNER_TOWERS = [1.5, 3.5, 5.5, 7.5];
const SIDE_TOWERS = [7.98, 0.5, 1.02, 2.2, 2.8, 6.2, 6.8];
/** The Arancio side has no third tier. */
const OPEN_SIDE = { from: 3.55, to: 5.45 };

const mix = (from, to, share) => from + (to - from) * share;

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const [, second, third] = bowl.tiers;
  const sand = materials.concreteShell.clone();
  sand.color.set(COLOR.sand);
  addVaults(kit);
  addLattice(kit);
  addRedBeams(kit);
  addSmallFrames(kit);
  addRamps(kit, sand, second.backOffset);
  addThirdTierShell(kit, sand, third);
  addArancioCanopy(kit, second);
  addTowers(kit, sand, third.backOffset);
  kit.finish({ lampWidth: 1.6 });
}

/** The four parts of the roof: `along` runs beside the opening, `away` goes to the outer edge. */
const PARTS = [
  { span: ROOF.halfLength, near: ROOF.openZ, far: ROOF.halfWidth, at: (a, w, y) => [a, y, w] },
  { span: ROOF.halfLength, near: ROOF.openZ, far: ROOF.halfWidth, at: (a, w, y) => [a, y, -w] },
  { span: ROOF.openZ, near: ROOF.openX, far: ROOF.halfLength, at: (a, w, y) => [w, y, a] },
  { span: ROOF.openZ, near: ROOF.openX, far: ROOF.halfLength, at: (a, w, y) => [-w, y, a] },
];

/** Clear half cylinders side by side, from the opening to the outer edge. */
function addVaults(kit) {
  for (const { span, near, far, at } of PARTS) {
    const count = Math.round((span * 2) / VAULT_WIDTH);
    const steps = 6;
    kit.addGrid(
      kit.materials.clearSheets,
      (u, v) => {
        const phase = (u * count) % 1;
        return at(
          mix(-span, span, u),
          mix(near, far, v),
          ROOF.height + 1.5 * Math.sin(phase * Math.PI),
        );
      },
      { columns: count * steps + 1, rows: 2, receiveShadow: false },
    );
  }
}

/** Dark lattice girders under the vaults, and the ones that join them. */
function addLattice(kit) {
  const { steel } = kit;
  for (const { span, near, far, at } of PARTS) {
    const count = Math.round((span * 2) / VAULT_WIDTH / 2);
    const parts = 9;
    for (let i = 0; i <= count; i++) {
      const along = mix(-span, span, i / count);
      for (let k = 0; k < parts; k++) {
        const [from, to] = [mix(near, far, k / parts), mix(near, far, (k + 1) / parts)];
        const middle = (from + to) / 2;
        const [top, bottom] = [ROOF.height - 0.1, ROOF.height - 2.8];
        steel.add(at(along, from, top), at(along, to, top), 0.28, 0.28, COLOR.lattice);
        steel.add(at(along, from, bottom), at(along, to, bottom), 0.28, 0.28, COLOR.lattice);
        steel.add(at(along, from, top), at(along, middle, bottom), 0.15, 0.15, COLOR.lattice);
        steel.add(at(along, middle, bottom), at(along, to, top), 0.15, 0.15, COLOR.lattice);
      }
    }
    for (const share of [0, 0.25, 0.5, 0.75, 1]) {
      const away = mix(near, far, share);
      for (let i = 0; i < count; i++) {
        const [from, to] = [mix(-span, span, i / count), mix(-span, span, (i + 1) / count)];
        const [high, low] = [ROOF.height - 0.2, ROOF.height - 2.8];
        steel.add(at(from, away, low), at(to, away, low), 0.3, 0.3, COLOR.lattice);
        steel.add(at(from, away, high), at((from + to) / 2, away, low), 0.15, 0.15, COLOR.lattice);
        steel.add(at((from + to) / 2, away, low), at(to, away, high), 0.15, 0.15, COLOR.lattice);
      }
    }
    // Floodlights under the edge of the opening.
    const lamps = Math.round(Math.min(span, ROOF.openX + 6) / 2.6);
    const reach = Math.min(span, ROOF.openX + 6);
    for (let i = 0; i < lamps; i++) {
      kit.addLamp(at(mix(-reach, reach, (i + 0.5) / lamps), near + 1.4, ROOF.height - 3.3));
    }
  }
}

/** Two frames of thick red bars; both ends are closed boxes with a slanted tip. */
function addRedBeams(kit) {
  const { steel, materials } = kit;
  const { low, high, width, overhang, wing } = BEAM;
  const redPaint = materials.redPanel.clone();
  redPaint.color.set(COLOR.red);
  redPaint.side = THREE.DoubleSide;
  const alongX = (along, side, y, away) => [along, y, side * away];
  const alongZ = (along, side, y, away) => [side * away, y, along];
  for (const [place, half, away] of [
    [alongX, ROOF.halfLength + overhang, ROOF.openZ],
    [alongZ, ROOF.halfWidth + overhang, ROOF.openX],
  ]) {
    for (const side of [-1, 1]) {
      const at = (along, y, shift) => place(along, side, y, away + shift * width * 0.5);
      const inner = half - wing;
      const count = Math.round((inner * 2) / 11);
      for (const shift of [-1, 1]) {
        for (let i = 0; i < count; i++) {
          const [from, to] = [mix(-inner, inner, i / count), mix(-inner, inner, (i + 1) / count)];
          steel.add(at(from, low, shift), at(to, low, shift), 1.1, 1.3, COLOR.red);
          steel.add(at(from, high, shift), at(to, high, shift), 1.1, 1.3, COLOR.red);
          steel.add(at(from, low, shift), at(from, high, shift), 0.8, 0.8, COLOR.red);
          const [start, end] = i % 2 ? [high, low] : [low, high];
          steel.add(at(from, start, shift), at(to, end, shift), 0.7, 0.7, COLOR.red);
        }
      }
      for (let i = 0; i <= count; i++) {
        const along = mix(-inner, inner, i / count);
        for (const y of [low, high])
          steel.add(at(along, y, -1), at(along, y, 1), 0.6, 0.6, COLOR.red);
      }
      for (const end of [-1, 1]) addWing(kit, redPaint, at, end, inner, half);
    }
  }
}

/** Closed end of a beam: its lower side is shorter, and its tip leans outwards. */
function addWing(kit, material, at, end, inner, half) {
  const { low, high } = BEAM;
  const [bottomTip, topTip] = [half - 9, half];
  const corners = (shift) => [
    at(end * (inner - 0.6), low - 0.65, shift),
    at(end * bottomTip, low - 0.65, shift),
    at(end * topTip, high + 0.65, shift),
    at(end * (inner - 0.6), high + 0.65, shift),
  ];
  const [near, far] = [corners(-1.25), corners(1.25)];
  const face = (a, b, c, d) =>
    kit.addGrid(material, (u, v) =>
      [0, 1, 2].map((axis) => mix(mix(a[axis], b[axis], u), mix(d[axis], c[axis], u), v)),
    );
  face(...near);
  face(...far);
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    face(near[i], near[next], far[next], far[i]);
  }
}

/** Open red frames that stick out of the edges between the ends of the big beams. */
function addSmallFrames({ steel }) {
  const frame = (at) => {
    const [low, high] = [ROOF.height + 1.8, ROOF.height + 7.4];
    steel.add(at(-13, low), at(5, low), 0.7, 0.7, COLOR.red);
    steel.add(at(5, low), at(5, high), 0.7, 0.7, COLOR.red);
    steel.add(at(5, high), at(-4, high), 0.7, 0.7, COLOR.red);
    steel.add(at(-4, high), at(-13, low), 0.6, 0.6, COLOR.red);
    steel.add(at(5, low), at(-4, high), 0.5, 0.5, COLOR.red);
  };
  for (const side of [-1, 1]) {
    for (const share of [-0.6, -0.2, 0.2, 0.6]) {
      frame((out, y) => [side * (ROOF.halfLength + out), y, ROOF.openZ * share]);
      frame((out, y) => [ROOF.openX * share, y, side * (ROOF.halfWidth + out)]);
    }
  }
}

/** Ramps of the older stadium: slightly sloping parapets, all around, with dark gaps in between. */
function addRamps(kit, sand, backOffset) {
  const { curve, materials, concrete } = kit;
  const around = evenPositions(curve, backOffset, 180);
  const wall = [
    [backOffset - 0.4, 0],
    [backOffset - 0.4, 27.5],
  ];
  kit.addSweep(around, wall, materials.darkWall);
  const storey = 2.9;
  for (let level = 0; level < 7; level++) {
    const profile = (t) => {
      // Two storeys higher after a full turn: each ramp carries on into another one.
      const floor = level * storey + ((t % 8) / 8) * storey * 2;
      const out = backOffset + 4.6;
      return [
        [backOffset - 0.4, floor],
        [out, floor],
        [out + 0.15, floor + 1.45],
        [out - 0.15, floor + 1.45],
        [out - 0.15, floor + 0.3],
        [backOffset - 0.4, floor + 0.3],
      ];
    };
    kit.addSurface(sweepAlongCurve(curve, [...around, 7.9999], profile, { closed: false }), sand);
  }
  // Curved brackets above the last ramp.
  const brackets = 96;
  for (const t of evenPositions(curve, backOffset, brackets)) {
    const at = (offset, y) => kit.at(t, backOffset + offset, y);
    concrete.add(at(-0.2, 21), at(1.6, 25), 0.7, 0.9, COLOR.sand);
    concrete.add(at(1.6, 25), at(4.6, 28), 0.7, 0.9, COLOR.sand);
  }
  const crown = [
    [backOffset - 0.4, 28],
    [backOffset + 4.8, 28],
    [backOffset + 4.8, 29.6],
    [backOffset - 0.4, 29.6],
  ];
  kit.addSweep(around, crown, sand);
}

/** Ring girder, leaning ribs and crown of the third tier; nothing on the Arancio side. */
function addThirdTierShell(kit, sand, third) {
  const { curve, concrete, materials } = kit;
  const back = third.backOffset;
  const top = third.topHeight;
  const isBuilt = (t) => t < OPEN_SIDE.from || t > OPEN_SIDE.to;
  const ring = evenPositions(curve, back, 260);
  const start = ring.findIndex((t) => t > OPEN_SIDE.to);
  const around = [...ring.slice(start), ...ring.slice(0, start)].filter(isBuilt);
  const addBand = (profile, material) => {
    const geometry = sweepAlongCurve(curve, around, () => profile, { closed: false });
    kit.addSurface(geometry, material);
  };
  const girder = [
    [back - 9, 27.6],
    [back - 0.8, 27.6],
    [back - 0.8, 33.4],
    [back - 3, 33.4],
  ];
  addBand(girder, sand);
  const soffit = [
    [back - 2.4, 33.4],
    [back - 1.4, 37],
    [back + 0.8, 40.4],
    [back + 3.4, top - 1.2],
  ];
  addBand(soffit, materials.concreteShell);
  const crown = [
    [back - 0.4, top - 1.4],
    [back + 4.2, top - 1.4],
    [back + 4.4, top + 1.5],
    [back + 3.9, top + 1.5],
    [back + 3.9, top + 0.2],
    [back - 0.4, top + 0.2],
  ];
  addBand(crown, sand);
  for (const t of evenPositions(curve, back, 150).filter(isBuilt)) {
    const at = ([offset, y], out) => kit.at(t, offset + out, y);
    for (let i = 0; i < soffit.length - 1; i++) {
      concrete.add(at(soffit[i], 0.4), at(soffit[i + 1], 0.4), 0.45, 1.1, COLOR.sand);
    }
  }
  for (const share of [0.2, 0.4, 0.6, 0.8]) {
    const y = mix(33.4, top - 1.2, share);
    const offset = back - 2 + 5.4 * share ** 1.5;
    const step = [
      [offset, y],
      [offset + 0.35, y + 0.9],
    ];
    addBand(step, sand);
  }
}

/** Row of small vaults that covers the last rows of the Arancio side. */
function addArancioCanopy(kit, second) {
  const { curve, steel, materials } = kit;
  const offset = second.backOffset - 5;
  const height = second.topHeight + 2.4;
  const from = curve.arcLength(3.7, offset);
  const to = curve.arcLength(5.3, offset);
  const count = Math.round((to - from) / 5.2);
  for (let i = 0; i < count; i++) {
    const at = (u, v) => {
      const t = curve.fromArcLength(mix(from, to, (i + u * 0.94) / count), offset);
      return kit.at(t, offset + v * 6.4, height + Math.sin(u * Math.PI) * 1.5);
    };
    kit.addGrid(materials.greyDeck, at, { columns: 9 });
    steel.add(
      at(0, 0.8),
      kit.at(curve.fromArcLength(mix(from, to, i / count), offset), offset + 5, height - 3),
      0.3,
    );
  }
}

/** Round towers. The four corner ones go up to the roof, with round holes in their upper part. */
function addTowers(kit, sand, backOffset) {
  const { curve, materials } = kit;
  const addDrum = ([x, z], radius, low, high, material) => {
    const drum = new THREE.CylinderGeometry(radius, radius, high - low, 40);
    kit.addSurface(drum, material).position.set(x, (low + high) / 2, z);
  };
  const addRampedDrum = (centre, radius, high) => {
    addDrum(centre, radius - 1.1, 0, high, materials.darkWall);
    for (let y = 0.6; y < high - 0.8; y += 2.9) addDrum(centre, radius, y, y + 1.7, sand);
    addDrum(centre, radius, high - 0.6, high, sand);
  };

  for (const t of SIDE_TOWERS) addRampedDrum(curve.pointAt(t, backOffset + 0.5), 7.4, 27.8);
  const holes = [];
  for (const t of CORNER_TOWERS) {
    const [x, z, normalX, normalZ] = curve.pointAt(t, backOffset - 5);
    addRampedDrum([x, z], 9.4, 29);
    addDrum([x, z], 9.4, 28.8, 38, sand);
    addDrum([x, z], 8.6, 38, 66.5, sand);
    const inward = Math.atan2(-normalZ, -normalX);
    for (let row = 0; row < 4; row++) {
      for (let k = -4; k <= 4; k++) {
        holes.push([x, z, inward + (k + (row % 2) / 2) * 0.3, 42.6 + row * 2.3]);
      }
    }
  }
  const disc = new THREE.CircleGeometry(0.62, 16);
  const mesh = new THREE.InstancedMesh(disc, materials.darkWall, holes.length);
  const place = new THREE.Object3D();
  holes.forEach(([x, z, angle, y], index) => {
    place.position.set(x + Math.cos(angle) * 8.66, y, z + Math.sin(angle) * 8.66);
    place.rotation.set(0, Math.PI / 2 - angle, 0);
    place.updateMatrix();
    mesh.setMatrixAt(index, place.matrix);
  });
  mesh.frustumCulled = false;
  kit.root.add(mesh);
}
