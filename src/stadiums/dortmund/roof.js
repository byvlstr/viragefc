import { evenPositions } from '../../engine/geometry.js';
import { RoofKit } from '../../roofs/roof-kit.js';

/*
 * From a night picture of the outside and a view of the inside: a flat roof carried by four
 * lattice girders, hanging from eight yellow pylons 62 m high, above glazed corners.
 */
const ROOF = 40;
const INNER = 2;
const OUTER = 60;
const PYLON_HEIGHT = 62;
/** Half sizes of the outside: where the pylons stand, in metres from the centre spot. */
const OUTSIDE = { x: 122, z: 102 };

const COLOR = {
  girder: 0xa9b0b5,
  purlin: 0xd9b21c,
  pillar: 0xb4b2ac,
};

export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const around = evenPositions(kit.curve, 40, 240);
  addSlab(kit, around);
  addGirders(kit);
  for (const signX of [-1, 1]) {
    for (const signZ of [-1, 1]) {
      addPylon(kit, [signX * 58, signZ * OUTSIDE.z], [0, signZ]);
      addPylon(kit, [signX * OUTSIDE.x, signZ * 37], [signX, 0]);
    }
  }
  addFacade(kit, around);
  kit.finish({ lampWidth: 2 });
}

/** Flat roof with its yellow beams underneath. */
function addSlab(kit, around) {
  const { curve, materials, steel } = kit;
  const slab = (lift) => [
    [INNER, ROOF + lift],
    [OUTER, ROOF - 1 + lift],
  ];
  kit.addSweep(around, slab(0.7), materials.slateCladding, { receiveShadow: false });
  kit.addSweep(around, slab(0), materials.greyDeck, { castShadow: false });
  const edge = (offset, low, high) => [
    [offset, low],
    [offset, high],
  ];
  kit.addSweep(around, edge(INNER, ROOF - 0.5, ROOF + 0.9), materials.roofEdge);
  kit.addSweep(around, edge(OUTER, ROOF - 1.8, ROOF + 0.2), materials.slateCladding);

  const count = 60;
  const bays = evenPositions(curve, 40, count);
  bays.forEach((t, bay) => {
    const next = bays[(bay + 1) % count];
    const at = (offset, drop) => kit.at(t, offset, ROOF - drop);
    steel.add(at(INNER, 0.4), at(56, 1.2), 0.3, 0.5, COLOR.purlin);
    steel.add(at(INNER, 2.2), at(56, 3.4), 0.25, 0.3, COLOR.purlin);
    for (let i = 0; i < 8; i++) {
      const [from, to] = [INNER + i * 6.7, INNER + (i + 1) * 6.7];
      steel.add(at(from, i % 2 ? 0.4 : 2.3), at(to, i % 2 ? 2.4 : 0.6), 0.16, 0.16, COLOR.purlin);
    }
    for (const offset of [INNER + 0.4, 15, 28, 42]) {
      steel.add(at(offset, 0.5), kit.at(next, offset, ROOF - 0.5), 0.2, 0.3, COLOR.purlin);
    }
    for (const shift of [-0.02, 0.02]) kit.addLamp(kit.at((t + shift + 8) % 8, 3.4, ROOF - 2.6));
  });
}

/** Four girders of triangles stand on the inner edge of the roof. */
function addGirders(kit) {
  const { steel } = kit;
  const bottom = ROOF + 1;
  const top = ROOF + 9.5;
  const addGirder = (toWorld, halfLength, parts) => {
    const step = (halfLength * 2) / parts;
    const low = (i) => toWorld(-halfLength + i * step, bottom);
    const high = (i) => toWorld(-halfLength + (i + 0.5) * step, top);
    for (let i = 0; i < parts; i++) {
      steel.add(low(i), low(i + 1), 0.9, 0.9, COLOR.girder);
      steel.add(low(i), high(i), 0.6, 0.6, COLOR.girder);
      steel.add(high(i), low(i + 1), 0.6, 0.6, COLOR.girder);
      if (i < parts - 1) steel.add(high(i), high(i + 1), 0.9, 0.9, COLOR.girder);
    }
  };
  for (const side of [-1, 1]) {
    addGirder((along, y) => [along, y, side * 44], 78, 13);
    addGirder((along, y) => [side * 64.5, y, along], 58, 10);
  }
}

/**
 * Yellow mast with two stays down to the girder behind it, and an outrigger on the outside whose
 * leg goes down to the ground. `outwards` points away from the stadium.
 */
function addPylon(kit, [x, z], [outX, outZ]) {
  const { materials } = kit;
  kit.addBox(materials.yellowSteel, [3.2, PYLON_HEIGHT, 3.2], [x, PYLON_HEIGHT / 2, z]);

  const at = (outwards, sideways, y) => [
    x + outX * outwards - outZ * sideways,
    y,
    z + outZ * outwards + outX * sideways,
  ];
  const top = at(0, 0, PYLON_HEIGHT - 2);
  const elbow = at(15, 0, ROOF - 3);
  const beams = kit.pylonBeams;
  beams.add(top, elbow, 0.9, 0.9);
  beams.add(at(0, 0, ROOF - 3), elbow, 1, 1);
  beams.add(elbow, at(9, 0, 0), 1, 1);
  for (const sideways of [-13, 13]) {
    const anchor = at(-34, sideways, ROOF + 1.4);
    beams.add(top, anchor, 1, 1);
    beams.add(at(0, 0, ROOF + 1.4), anchor, 0.8, 0.8);
  }
  beams.add(at(-34, -13, ROOF + 1.4), at(-34, 13, ROOF + 1.4), 0.7, 0.7);
}

/** Glazed band under the roof, glazed corners with their floors, and dark panels between. */
function addFacade(kit, around) {
  const { curve, materials, concrete } = kit;
  const band = (offset, low, high) => [
    [offset, low],
    [offset, high],
  ];
  kit.addSweep(around, band(OUTER - 0.4, 32, ROOF - 1.6), materials.litGlass);
  const soffit = [
    [OUTER - 0.4, 32],
    [OUTER - 4, 31],
  ];
  kit.addSweep(around, soffit, materials.slateCladding);
  kit.addSweep(around, band(56.6, 0, ROOF - 1), materials.darkWall);

  // Bays of glass and dark panels, every other one, between concrete pillars.
  const count = 56;
  const pillars = evenPositions(curve, 57.2, count);
  pillars.forEach((t, bay) => {
    const next = pillars[(bay + 1) % count];
    const width = (next - t + 8) % 8;
    const positions = [0, 0.25, 0.5, 0.75, 1].map((share) => (t + width * share) % 8);
    const [, , normalX, normalZ] = curve.pointAt(positions[2], 57);
    const isCorner = Math.min(Math.abs(normalX), Math.abs(normalZ)) > 0.1;
    const isGlazed = isCorner || bay % 3 !== 0;
    const material = isGlazed ? materials.litGlass : materials.slateCladding;
    kit.addSweep(positions, band(57.2, 6, 30.5), material, { closed: false });
    for (const height of [6, 12, 18, 24, 30.5]) {
      const floor = [
        [57, height],
        [58, height],
        [58, height + 0.6],
        [57, height + 0.6],
      ];
      kit.addSweep(positions, floor, materials.greyDeck, { closed: false });
    }
    concrete.add(kit.at(t, 57.8, 0), kit.at(t, 57.8, 32), 1.1, 1.6, COLOR.pillar);
  });
}
