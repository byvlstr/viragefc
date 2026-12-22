import { RoofKit } from '../../roofs/roof-kit.js';

const MAST_HEIGHT = 72;
const MAST_X = 66.5;
const MAST_Z = 49.5;
const COLOR = { truss: 0xe9ebed, mast: 0xf2f3f4, cable: 0xf4f4f4 };

const steps = (count, from, to) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/** Four independent roofs. Each front truss hangs from the 72 m masts of the open corners. */
export function buildRoof({ bowl, root, materials }) {
  const kit = new RoofKit({ curve: bowl.curve, root, materials });
  const mastTops = [-1, 1].flatMap((signX) =>
    [-1, 1].map((signZ) => [signX * MAST_X, MAST_HEIGHT, signZ * MAST_Z]),
  );
  for (let side = 0; side < 4; side++) {
    addStandRoof(kit, bowl.stadium.sections, side, mastTops);
  }
  for (const top of mastTops) addMast(kit, top);
  kit.finish();
}

function addStandRoof(kit, allSections, side, mastTops) {
  const { steel, materials } = kit;
  const sections = allSections.filter((section) => section.side === side);
  const upper = sections.reduce((a, b) => (b.offset > a.offset ? b : a));
  const lower = sections.reduce((a, b) => (b.offset < a.offset ? b : a));
  const isEnd = side % 2 === 1;
  const standTop = upper.heightAt(upper.rowCount);
  const front = lower.offset + (isEnd ? 3 : 1.5);
  const back = upper.backOffset + 2;
  const glassBack = front + (back - front) * 0.22;
  const roofHeight = (offset) => standTop + 4.2 + (back - offset) * 0.045;
  const at = (t, offset, height) => kit.at(t, offset, height);
  /** Position along the stand; 0 and 1 are its two ends. */
  const alongStand = (fraction) => side * 2 + 0.0001 + fraction * 0.9998;
  const color = COLOR.truss;

  const positions = steps(24, 0, 1).map(alongStand);
  const offsets = steps(8, front, back);
  const roofOffsets = steps(7, glassBack, back);
  const open = { closed: false };
  const layer = (list, lift = 0) => list.map((offset) => [offset, roofHeight(offset) + lift]);
  const frontHeight = roofHeight(front);
  const frontEdge = [
    [front - 0.3, frontHeight - 0.5],
    [front - 0.3, frontHeight + 0.7],
    [front + 0.1, frontHeight + 0.7],
  ];
  const rearWall = [
    [back, roofHeight(back) + 0.6],
    [back, standTop + 1.2],
  ];
  kit.addSweep(
    positions,
    layer([front, (front + glassBack) / 2, glassBack]),
    materials.polycarbonate,
    { ...open, castShadow: false },
  );
  kit.addSweep(positions, layer(roofOffsets), materials.concreteUnderside, open);
  kit.addSweep(positions, layer(roofOffsets, 0.5), materials.membrane, {
    ...open,
    castShadow: false,
    receiveShadow: false,
  });
  kit.addSweep(positions, frontEdge, materials.roofEdge, { ...open, castShadow: false });
  kit.addSweep(positions, rearWall, materials.cladding, open);

  // Beams along the two gable ends.
  for (const t of [side * 2 + 0.0001, side * 2 + 0.9999]) {
    for (let i = 0; i < offsets.length - 1; i++) {
      const from = at(t, offsets[i], roofHeight(offsets[i]) - 0.4);
      const to = at(t, offsets[i + 1], roofHeight(offsets[i + 1]) - 0.4);
      steel.add(from, to, 0.4, 0.8, color);
    }
  }

  // Front truss.
  const bayCount = isEnd ? 14 : 18;
  const trussOffset = front + 0.6;
  const bottomChord = (t) => at(t, trussOffset, frontHeight - 0.4);
  const topChord = (t) => at(t, trussOffset, frontHeight + 4.2);
  for (let i = 0; i < bayCount; i++) {
    const start = alongStand(i / bayCount);
    const end = alongStand((i + 1) / bayCount);
    const [low, high] = i % 2 ? [start, end] : [end, start];
    steel.add(bottomChord(start), bottomChord(end), 0.5, 0.5, color);
    steel.add(topChord(start), topChord(end), 0.55, 0.55, color);
    steel.add(bottomChord(start), topChord(start), 0.25, 0.25, color);
    steel.add(bottomChord(low), topChord(high), 0.28, 0.28, color);
    kit.addLamp(at((start + end) / 2, front + 1.4, frontHeight - 0.9));
  }
  steel.add(bottomChord(alongStand(1)), topChord(alongStand(1)), 0.3, 0.3, color);

  // Cross trusses and purlins.
  const trussCount = isEnd ? 7 : 9;
  const chord = (t, offset, drop) => at(t, offset, roofHeight(offset) - drop);
  for (let i = 0; i <= trussCount; i++) {
    const t = alongStand(i / trussCount);
    for (let k = 0; k < offsets.length - 1; k++) {
      const from = offsets[k];
      const to = offsets[k + 1];
      const [fromDrop, toDrop] = k % 2 ? [1.9, 0.3] : [0.3, 1.9];
      steel.add(chord(t, from, 0.3), chord(t, to, 0.3), 0.3, 0.3, color);
      steel.add(chord(t, from, 1.9), chord(t, to, 1.9), 0.3, 0.3, color);
      steel.add(chord(t, from, fromDrop), chord(t, to, toDrop), 0.18, 0.18, color);
    }
    const postFoot = at(t, upper.backOffset + 0.6, standTop - 0.5);
    const postHead = at(t, upper.backOffset + 0.8, roofHeight(upper.backOffset));
    steel.add(postFoot, postHead, 0.5, 0.5, color);
  }
  for (let k = 1; k < offsets.length; k += 2) {
    for (let i = 0; i < trussCount; i++) {
      const from = chord(alongStand(i / trussCount), offsets[k], 0.3);
      const to = chord(alongStand((i + 1) / trussCount), offsets[k], 0.3);
      steel.add(from, to, 0.18, 0.18, color);
    }
  }

  // Cables up to the closest mast.
  const groundDistance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  for (const fraction of [0.02, 0.17, 0.33]) {
    for (const mirrored of [fraction, 1 - fraction]) {
      const anchor = topChord(alongStand(mirrored));
      const mast = mastTops.reduce((a, b) =>
        groundDistance(b, anchor) < groundDistance(a, anchor) ? b : a,
      );
      steel.add(anchor, mast, 0.13, 0.13, COLOR.cable);
    }
  }
}

/** Spindle-shaped mast with two back stays. */
function addMast({ steel }, top) {
  const [x, , z] = top;
  const partCount = 7;
  for (let i = 0; i < partCount; i++) {
    const width = 1.7 * (1 - (Math.abs(i + 0.5 - partCount * 0.45) / partCount) * 0.9);
    const low = [x, (i * MAST_HEIGHT) / partCount, z];
    const high = [x, ((i + 1) * MAST_HEIGHT) / partCount, z];
    steel.add(low, high, width, width, COLOR.mast);
  }
  for (const [shareX, shareZ] of [
    [1, 0.35],
    [0.35, 1],
  ]) {
    const anchor = [x + Math.sign(x) * shareX * 34, 0, z + Math.sign(z) * shareZ * 34];
    steel.add(top, anchor, 0.16, 0.16, COLOR.cable);
  }
}
