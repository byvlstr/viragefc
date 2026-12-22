import * as THREE from 'three';
import { geometryFrom, gridIndices } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From an aerial picture and a view of the inside. The four roofs are straight, so they are drawn
 * in metres from the centre spot: `front` and `back` are measured away from the pitch.
 */
const COLOR = {
  beam: 0x4b4d51,
  lightBeam: 0xc9ccce,
  post: 0x7f8387,
  pylon: 0xd9cba9,
  rim: 0xb9bdc1,
};

/** Axes of each stand: `along` follows the pitch, `away` goes to the back of the stand. */
const AXES = {
  presidentielle: (along, away, y) => [along, y, -away],
  honneur: (along, away, y) => [along, y, away],
  nord: (along, away, y) => [-away, y, along],
  sud: (along, away, y) => [away, y, along],
};

const PYLONS = [
  [-61, -50],
  [63, -53],
  [-72, 47],
  [66, 49],
];

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  addFlatRoof(kit, {
    axes: AXES.presidentielle,
    span: [-54, 59],
    front: 49.5,
    back: 73.5,
    frontHeight: 25,
    backHeight: 21.8,
    top: materials.blackRoof,
    beamCount: 13,
    edge: materials.blueNeon,
  });
  addFlatRoof(kit, {
    axes: AXES.nord,
    span: [-46, 34],
    front: 70,
    back: 90,
    frontHeight: 22.4,
    backHeight: 19.6,
    top: materials.whiteRoof,
    beamCount: 10,
    edge: materials.roofEdge,
  });
  addRibbedRoof(kit);
  addSudRoof(kit);
  for (const [x, z] of PYLONS) addPylon(kit, x, z);
  kit.finish({ lampWidth: 1.4 });
}

/** Surface through a grid of points: `pointAt(u, v)` with u and v from 0 to 1. */
function gridSurface(columns, rows, pointAt) {
  const positions = [];
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      positions.push(...pointAt(i / (columns - 1), j / (rows - 1)));
    }
  }
  return geometryFrom({ positions, indices: gridIndices(columns, rows) });
}

/** Flat roof hanging from cantilevered beams, with a wall behind the stand. */
function addFlatRoof(kit, settings) {
  const { axes, span, front, back, frontHeight, backHeight, top, beamCount, edge } = settings;
  const { materials, steel } = kit;
  const [start, end] = span;
  const at = (u, v, lift = 0) =>
    axes(
      start + (end - start) * u,
      front + (back - front) * v,
      frontHeight + (backHeight - frontHeight) * v + lift,
    );
  kit.addSurface(
    gridSurface(2, 2, (u, v) => at(u, v, 0.5)),
    top,
    { receiveShadow: false },
  );
  kit.addSurface(
    gridSurface(2, 2, (u, v) => at(u, v)),
    materials.greyDeck,
    {
      castShadow: false,
    },
  );
  kit.addSurface(
    gridSurface(2, 2, (u, v) => at(u, -0.004, -0.35 + v * 0.95)),
    edge,
    {
      castShadow: false,
    },
  );
  const wall = (u, v) => axes(start + (end - start) * u, back, backHeight * v);
  kit.addSurface(gridSurface(2, 2, wall), materials.cladding);

  for (let i = 0; i <= beamCount; i++) {
    const u = 0.004 + (i / beamCount) * 0.992;
    steel.add(at(u, 0.01, -0.35), at(u, 0.5, -0.75), 0.35, 0.7, COLOR.beam);
    steel.add(at(u, 0.5, -0.75), at(u, 1, -1.05), 0.4, 1.4, COLOR.beam);
    const foot = at(u, 0.93);
    steel.add([foot[0], 0, foot[2]], foot, 0.45, 0.45, COLOR.post);
    if (i < beamCount) kit.addLamp(at(u + 0.5 / beamCount, 0.03, -0.5));
  }
  for (const v of [0.2, 0.4, 0.6, 0.8]) {
    steel.add(at(0, v, -0.25), at(1, v, -0.25), 0.2, 0.35, COLOR.beam);
  }
}

/** The oldest stand: a low dark roof with raised ribs, resting on posts. */
function addRibbedRoof(kit) {
  const { materials, steel } = kit;
  const axes = AXES.honneur;
  const [start, end] = [-51.5, 44.5];
  const [front, back] = [40.5, 60.5];
  const ribs = 13;
  const heightAt = (v) => 15.4 - 1.9 * v;
  const fold = (u) => 0.9 * Math.abs(((u * ribs) % 1) - 0.5) * 2;
  const at = (u, v, lift = 0) =>
    axes(start + (end - start) * u, front + (back - front) * v, heightAt(v) + lift);
  const top = gridSurface(ribs * 2 + 1, 2, (u, v) => at(u, v, 0.4 + fold(u)));
  kit.addSurface(top, materials.blackRoof, { receiveShadow: false });
  kit.addSurface(
    gridSurface(2, 2, (u, v) => at(u, v)),
    materials.greyDeck,
    {
      castShadow: false,
    },
  );
  kit.addSurface(
    gridSurface(2, 2, (u, v) => at(u, 0, -0.6 + v)),
    materials.roofEdge,
    {
      castShadow: false,
    },
  );
  const wall = (u, v) => axes(start + (end - start) * u, back - 0.6, v * heightAt(1));
  kit.addSurface(gridSurface(2, 2, wall), materials.wall);
  for (let i = 0; i <= ribs; i++) {
    const u = 0.004 + (i / ribs) * 0.992;
    steel.add(at(u, 0, -0.4), at(u, 1, -0.4), 0.3, 0.8, COLOR.beam);
    if (i % 2 === 0) {
      const foot = at(u, 0.42);
      steel.add([foot[0], 0, foot[2]], foot, 0.28, 0.28, COLOR.post);
    }
    if (i < ribs) kit.addLamp(at(u + 0.5 / ribs, 0.04, -0.7));
  }
}

/** Glass front strip, dark roof with solar panels, and a curved facade towards the town. */
function addSudRoof(kit) {
  const { materials, steel } = kit;
  const axes = AXES.sud;
  const half = 63;
  const [front, joint] = [67, 76];
  const heightAt = (away) => 24.6 - (away - front) * 0.12;
  /** The back follows an arc: 104 m from the centre spot in the middle, 78 m at both ends. */
  const backAt = (along) => 78 + 26 * Math.sqrt(Math.max(0, 1 - (along / (half + 1)) ** 2));
  const roofBackAt = (along) => Math.max(joint + 2, backAt(along) - 9);
  const alongAt = (u) => -half + 2 * half * u;
  const at = (along, away, lift = 0) => axes(along, away, heightAt(away) + lift);

  const strip = (lift) =>
    gridSurface(2, 2, (u, v) => at(alongAt(u), front + (joint - front) * v, lift));
  kit.addSurface(strip(0.2), materials.polycarbonate, { castShadow: false });
  const roof = (lift) =>
    gridSurface(41, 3, (u, v) => {
      const along = alongAt(u);
      return at(along, joint + (roofBackAt(along) - joint) * v, lift);
    });
  kit.addSurface(roof(0.6), materials.blackRoof, { receiveShadow: false });
  kit.addSurface(roof(0), materials.greyDeck, { castShadow: false });

  for (let row = 0; row < 11; row++) {
    for (const away of [79.4, 84.2]) {
      const panel = kit.addSurface(new THREE.BoxGeometry(4, 0.15, 4.6), materials.solarPanel);
      panel.position.set(...at(-30 + row * 6, away, 0.85));
    }
  }

  // Curved facade of vertical blades, under a steel rim.
  const facade = gridSurface(61, 2, (u, v) => {
    const along = alongAt(u);
    return axes(along, backAt(along) - 1.4, 3 + v * 14);
  });
  kit.addSurface(facade, materials.darkGlass);
  const rimAt = (along, height) => axes(along, backAt(along), height);
  const blades = 110;
  for (let i = 0; i <= blades; i++) {
    const along = alongAt(i / blades);
    steel.add(rimAt(along, 1), rimAt(along, 19), 0.16, 0.4, COLOR.rim);
    if (i === blades) continue;
    const next = alongAt((i + 1) / blades);
    steel.add(rimAt(along, 19.4), rimAt(next, 19.4), 0.7, 0.7, COLOR.rim);
  }
  for (let i = 0; i <= 14; i++) {
    const along = alongAt(0.02 + (i / 14) * 0.96);
    steel.add(at(along, front, -0.2), at(along, joint, -0.2), 0.25, 0.5, COLOR.lightBeam);
    steel.add(at(along, joint, -0.5), at(along, roofBackAt(along), -0.5), 0.35, 1, COLOR.beam);
    steel.add(at(along, roofBackAt(along), 0.2), rimAt(along, 19.4), 0.35, 0.35, COLOR.rim);
    const foot = at(along, Math.min(roofBackAt(along), 90.5) - 0.4);
    steel.add([foot[0], 0, foot[2]], foot, 0.5, 0.5, COLOR.post);
    if (i < 14) kit.addLamp(at(along + 4.3, front + 0.4, -0.5));
  }
  for (const away of [front, (front + joint) / 2, joint]) {
    steel.add(at(-half, away, -0.05), at(half, away, -0.05), 0.3, 0.45, COLOR.lightBeam);
  }
}

/** Concrete mast with a panel of floodlights turned towards the pitch. */
function addPylon(kit, x, z) {
  const height = 41;
  const mast = new THREE.CylinderGeometry(0.75, 1.15, height, 18).translate(0, height / 2, 0);
  const color = new THREE.MeshStandardMaterial({ color: COLOR.pylon, roughness: 0.8 });
  kit.addSurface(mast, color).position.set(x, 0, z);
  const distance = Math.hypot(x, z);
  const [sideX, sideZ] = [-z / distance, x / distance];
  for (let row = 0; row < 6; row++) {
    const y = height + 0.8 + row * 1.25;
    const end = (sign) => [x + sideX * 3.4 * sign, y - 0.5, z + sideZ * 3.4 * sign];
    kit.steel.add(end(-1), end(1), 0.3, 0.2, COLOR.rim);
    for (let lamp = 0; lamp < 4; lamp++) {
      const shift = -2.4 + lamp * 1.6;
      kit.addLamp([x + sideX * shift, y, z + sideZ * shift]);
    }
  }
}
