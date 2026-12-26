/**
 * Reading and writing tifos.
 *
 * Current format, `tifo3d-2` (field names are in people's saved files, never rename them):
 *  - stade: stadium key; sieges: number of seats
 *  - blocs: one entry per block
 *      k  "tier|side|name|rank among blocks of the same name"
 *      p  [centre, half width, bottom, top]: turn around the stadium and height, 0–1
 *      r  number of seats of each row
 *      c  colours, run-length encoded: [colour, repeats, colour, repeats, …], -1 for no sheet
 *  - banderoles: [{ cote: side, tier, src, size }]
 *
 * Saving by block lets a tifo survive a correction of the stadium plan: each block is stretched
 * to its new rows. The older `tifo3d-1` format (`rle`: all seats in order) is still read.
 */
import { standName, t } from '../texts/index.js';
const FORMAT = 'tifo3d-2';
const OLD_FORMAT = 'tifo3d-1';
const MAX_BLOCKS = 4000;
const MAX_ROWS = 200;
const MAX_REPEAT = 20000;
const NO_SHEET = -1;
const TAU = Math.PI * 2;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
/** Shortest signed distance between two positions around the stadium, both 0–1. */
const turnBetween = (from, to) => to - from - Math.round(to - from);

const layouts = new WeakMap();

/**
 * Blocks of a stadium with their seats row by row, in a stable order:
 * { key, centre, halfWidth, bottom, top, rows: [[seat index, …], …] }
 */
export function blockLayout(tifo) {
  if (!layouts.has(tifo.bowl)) layouts.set(tifo.bowl, computeLayout(tifo));
  return layouts.get(tifo.bowl);
}

function computeLayout(tifo) {
  const { seats, blocks } = tifo.bowl;
  const seatsOfBlock = new Map();
  seats.forEach((seat, index) => {
    if (!seatsOfBlock.has(seat.block)) seatsOfBlock.set(seat.block, []);
    seatsOfBlock.get(seat.block).push(index);
  });

  const layout = [];
  for (const [blockIndex, indices] of seatsOfBlock) {
    let x = 0;
    let y = 0;
    const seatsPerSide = [0, 0, 0, 0];
    for (const index of indices) {
      const seat = seats[index];
      x += Math.cos(seat.turn * TAU);
      y += Math.sin(seat.turn * TAU);
      seatsPerSide[seat.side]++;
    }
    const centre = (Math.atan2(y, x) / TAU + 1) % 1;
    const fromCentre = (index) => turnBetween(centre, seats[index].turn);
    const firstRow = Math.min(...indices.map((index) => seats[index].row));
    const rows = [];
    let halfWidth = 0;
    let bottom = 9;
    let top = -9;
    for (const index of indices) {
      const seat = seats[index];
      const height = tifo.heightOf(seat);
      (rows[seat.row - firstRow] ??= []).push(index);
      halfWidth = Math.max(halfWidth, Math.abs(fromCentre(index)));
      bottom = Math.min(bottom, height);
      top = Math.max(top, height);
    }
    for (let row = 0; row < rows.length; row++) {
      (rows[row] ??= []).sort((a, b) => fromCentre(a) - fromCentre(b));
    }
    layout.push({
      name: String(blocks[blockIndex].name ?? ''),
      tier: seats[indices[0]].tier,
      side: seatsPerSide.indexOf(Math.max(...seatsPerSide)),
      centre,
      halfWidth,
      bottom,
      top,
      rows,
    });
  }

  layout.sort(
    (a, b) => a.tier - b.tier || a.side - b.side || a.centre - b.centre || a.bottom - b.bottom,
  );
  const sameName = new Map();
  for (const block of layout) {
    const name = [block.tier, block.side, block.name].join('|');
    const rank = sameName.get(name) ?? 0;
    sameName.set(name, rank + 1);
    block.key = `${name}|${rank}`;
  }
  return layout;
}

function encodeRuns(values) {
  const runs = [];
  let current = values[0];
  let repeats = 0;
  for (const value of values) {
    if (value === current) {
      repeats++;
    } else {
      runs.push(current, repeats);
      current = value;
      repeats = 1;
    }
  }
  runs.push(current, repeats);
  return runs;
}

function decodeRuns(runs) {
  const values = [];
  for (let i = 0; i < runs.length; i += 2) {
    const repeats = Math.min(runs[i + 1] | 0, MAX_REPEAT);
    for (let k = 0; k < repeats; k++) values.push(runs[i] | 0);
  }
  return values;
}

export function writeTifo(tifo) {
  const round = (value) => +value.toFixed(5);
  return JSON.stringify({
    format: FORMAT,
    stade: tifo.key,
    sieges: tifo.colors.length,
    blocs: blockLayout(tifo).map((block) => ({
      k: block.key,
      p: [block.centre, block.halfWidth, block.bottom, block.top].map(round),
      r: block.rows.map((row) => row.length),
      c: encodeRuns(block.rows.flat().map((index) => tifo.colors[index])),
    })),
    banderoles: [...tifo.banners].map(([side, banner]) => ({ cote: side, ...banner })),
  });
}

/** Returns { colors, banners, isAdapted }, or null when the file is not a tifo. */
export function readTifo(tifo, file) {
  const seatCount = tifo.colors.length;
  let sheets = null;
  if (file?.format === OLD_FORMAT && file.sieges === seatCount && Array.isArray(file.rle)) {
    sheets = { colors: readOldColors(file.rle, seatCount), isAdapted: false };
  } else if (file?.format === FORMAT && Array.isArray(file.blocs)) {
    const savedBlocks = readBlocks(file.blocs);
    if (savedBlocks) sheets = fitBlocks(tifo, savedBlocks);
  }
  return sheets && { ...sheets, banners: readBanners(file.banderoles) };
}

function readOldColors(runs, seatCount) {
  const colors = new Int32Array(seatCount).fill(NO_SHEET);
  let index = 0;
  for (let i = 0; i < runs.length; i += 2) {
    for (let k = 0; k < runs[i + 1] && index < seatCount; k++) colors[index++] = runs[i] | 0;
  }
  return colors;
}

function readBlocks(list) {
  if (list.length === 0 || list.length >= MAX_BLOCKS) return null;
  const blocks = [];
  for (const entry of list) {
    const isValid =
      entry &&
      Array.isArray(entry.r) &&
      Array.isArray(entry.c) &&
      Array.isArray(entry.p) &&
      entry.p.every(Number.isFinite) &&
      entry.r.length <= MAX_ROWS;
    if (!isValid) return null;
    const colors = decodeRuns(entry.c);
    const rows = [];
    let start = 0;
    for (const count of entry.r) {
      rows.push(colors.slice(start, start + count));
      start += count;
    }
    if (!start) continue;
    const [centre, halfWidth, bottom, top] = entry.p;
    blocks.push({ key: String(entry.k), rows, centre, halfWidth, bottom, top });
  }
  return blocks.length ? blocks : null;
}

/** Colour of a saved block at a relative height and position, both 0–1. */
function pickColor({ rows }, height, across) {
  const lastRow = rows.length - 1;
  let row = clamp(Math.floor(height * rows.length), 0, lastRow);
  for (let distance = 0; distance < rows.length; distance++) {
    if (rows[row - distance]?.length) {
      row -= distance;
      break;
    }
    if (rows[row + distance]?.length) {
      row += distance;
      break;
    }
  }
  const colors = rows[row];
  return colors[clamp(Math.floor(across * colors.length), 0, colors.length - 1)];
}

/** Pours the saved blocks into the blocks of the current plan. */
function fitBlocks(tifo, savedBlocks) {
  const { seats } = tifo.bowl;
  const layout = blockLayout(tifo);
  const colors = new Int32Array(seats.length).fill(NO_SHEET);
  const byKey = new Map(savedBlocks.map((block) => [block.key, block]));
  let isAdapted = savedBlocks.length !== layout.length;

  for (const block of layout) {
    const saved = byKey.get(block.key);
    // Same name but somewhere else in the stadium: do not trust it.
    const isSameBlock =
      saved &&
      Math.abs(turnBetween(block.centre, saved.centre)) <
        Math.max(saved.halfWidth, block.halfWidth) &&
      saved.top > block.bottom - 0.05 &&
      saved.bottom < block.top + 0.05;
    const hasSameRows =
      isSameBlock &&
      saved.rows.length === block.rows.length &&
      saved.rows.every((row, index) => row.length === block.rows[index].length);
    if (!hasSameRows) isAdapted = true;

    block.rows.forEach((row, rowIndex) =>
      row.forEach((seatIndex, position) => {
        if (isSameBlock) {
          const height = (rowIndex + 0.5) / block.rows.length;
          colors[seatIndex] = pickColor(saved, height, (position + 0.5) / row.length);
        } else {
          const seat = seats[seatIndex];
          colors[seatIndex] = colorAtPlace(savedBlocks, seat.turn, tifo.heightOf(seat));
        }
      }),
    );
  }
  return { colors, isAdapted };
}

/** Colour of the closest saved block at a place of the stadium. */
function colorAtPlace(savedBlocks, turn, height) {
  let closest = null;
  let closestDistance = 1e9;
  for (const block of savedBlocks) {
    const beside = Math.max(0, Math.abs(turnBetween(block.centre, turn)) - block.halfWidth);
    const above = Math.max(0, block.bottom - height, height - block.top);
    const distance = beside * 6 + above;
    if (distance < closestDistance) {
      closestDistance = distance;
      closest = block;
    }
  }
  const { centre, halfWidth, bottom, top } = closest;
  return pickColor(
    closest,
    (height - bottom) / Math.max(1e-6, top - bottom),
    (turnBetween(centre, turn) + halfWidth) / Math.max(1e-6, 2 * halfWidth),
  );
}

function readBanners(list) {
  const banners = new Map();
  for (const { cote: side, tier, src, size } of Array.isArray(list) ? list : []) {
    const isValid =
      [0, 1, 2, 3].includes(side) &&
      /^data:image\/(png|jpeg|webp);base64,/.test(src) &&
      ['all', '0', '1', '2'].includes(tier);
    if (isValid) banners.set(side, { tier, src, size: clamp(+size || 0.7, 0.2, 1) });
  }
  return banners;
}

/** Spreadsheet with the colour of every seat that holds a sheet. */
export function writeSeatPlan(tifo) {
  const { seats, blocks } = tifo.bowl;
  const { sides } = tifo.stadium;
  const toHex = (color) => `#${color.toString(16).padStart(6, '0')}`;
  const byteOrderMark = '\ufeff'; // lets Excel read the accents
  const lines = [`${byteOrderMark}${t('seatPlan.columns')}`];
  seats.forEach((seat, index) => {
    const color = tifo.colors[index];
    if (color === NO_SHEET) return;
    const block = blocks[seat.block].name || '-';
    lines.push(
      [
        standName(sides[seat.side]),
        t(`seatPlan.tier${seat.tier}`),
        block,
        seat.rowNumber,
        seat.number,
        toHex(color),
      ].join(';'),
    );
  });
  return lines.join('\n');
}
