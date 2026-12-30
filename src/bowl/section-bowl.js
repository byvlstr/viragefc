import { intervalsAtOffset } from './polygons.js';

const FAR = 1e9;
const DEFAULT_AISLE_HALF_WIDTH = 0.56;

/**
 * Places the seats of a stadium described by sections (one tier × one side, or a whole ring).
 *
 * Two kinds of section exist:
 *  - regular: blocks are bounded by two positions `start`/`end` (t) and two rows
 *  - polygonal: blocks are arbitrary [along, offset] outlines, cut row by row
 */
export function buildSectionBowl(stadium) {
  stadium.prepare?.();
  const bowl = { stadium, curve: stadium.curve, blocks: [], seats: [], isSectioned: true };

  stadium.sections.forEach((section, index) => {
    section.index = index;
    section.heightAt = (row) => section.baseHeight + section.rise(row);
    if (section.isPolygonal) fillPolygonalSection(bowl, section);
    else fillRegularSection(bowl, section);
  });

  if (stadium.sideLimits) assignSides(bowl.seats, stadium.sideLimits);
  bowl.tiers = summariseTiers(stadium.sections);
  bowl.sectionFor = (side, tier) =>
    stadium.sections.find((section) => section.tier === tier && section.side === side) ??
    stadium.sections.find((section) => section.tier === tier && section.side === undefined) ??
    null;
  return bowl;
}

function assignSides(seats, [topEnd, rightEnd, bottomEnd, leftEnd]) {
  for (const seat of seats) {
    if (seat.t < topEnd || seat.t >= leftEnd) seat.side = 0;
    else if (seat.t < rightEnd) seat.side = 1;
    else seat.side = seat.t < bottomEnd ? 2 : 3;
  }
}

/** One entry per tier (0 lower, 1 middle, 2 upper); a missing tier falls back to the first. */
function summariseTiers(sections) {
  return [0, 1, 2].map((tier) => {
    const matching = sections.filter((section) => section.tier === tier);
    const list = matching.length ? matching : [sections[0]];
    const rowCount = Math.max(...list.map((section) => section.rowCount));
    return {
      ...list[0],
      rowCount,
      backOffset: Math.max(...list.map((section) => section.backOffset)),
      topHeight: Math.max(...list.map((section) => section.heightAt(section.rowCount))),
    };
  });
}

/**
 * Fills the free space of a row: `obstacles` are sorted [from, to] intervals, and `place` receives
 * the centre of each seat.
 */
function fillRow({ start, end, obstacles, seatPitch, place }) {
  let cursor = start;
  for (const [from, to] of obstacles) {
    if (from > end) break;
    const room = Math.min(from, end) - cursor;
    if (room >= 2 * seatPitch - 0.05) {
      const count = Math.floor((room + 0.06) / seatPitch);
      const origin = cursor + (room - count * seatPitch) / 2;
      for (let i = 0; i < count; i++) place(origin + (i + 0.5) * seatPitch);
    }
    cursor = Math.max(cursor, to);
  }
}

const byStart = (a, b) => a[0] - b[0];

const isRowInCutout = (cutout, row) => row >= cutout.fromRow && row < cutout.toRow;

function fillRegularSection(bowl, section) {
  const { stadium, curve, blocks, seats } = bowl;
  const { seatPitch } = stadium;
  const aisle = stadium.aisleHalfWidth ?? DEFAULT_AISLE_HALF_WIDTH;
  const midOffset = section.offset + (section.rowCount * section.rowDepth) / 2;
  section.midOffset = midOffset;
  section.aisles = [];

  for (const block of section.blocks) {
    block.index = blocks.length;
    block.tier = section.tier;
    block.seatCount = 0;
    block.innerAisles = [];
    block.seatsPerRow = {};
    blocks.push(block);
    const start = curve.arcLength(block.start, midOffset);
    let width = curve.arcLength(block.end, midOffset) - start;
    if (width < 0) width += curve.perimeter(midOffset);
    block.width = width;
    const parts = Math.max(1, Math.round(width / stadium.maxBlockWidth));
    for (let i = 0; i <= parts; i++) {
      let t = curve.fromArcLength(start + (width * i) / parts, midOffset);
      if (i === 0) t = block.start;
      else if (i === parts) t = block.end;
      else block.innerAisles.push(t);
      section.aisles.push({ t, fromRow: block.fromRow, toRow: block.toRow });
    }
  }

  for (let row = 0; row < section.rowCount; row++) {
    const offset = section.offset + (row + 0.55) * section.rowDepth;
    const perimeter = curve.perimeter(offset);
    const height = section.heightAt(row);
    for (const block of section.blocks) {
      if (row < block.fromRow || row >= block.toRow) continue;
      const start = curve.arcLength(block.start, offset);
      let width = curve.arcLength(block.end, offset) - start;
      if (width < 0) width += perimeter;

      const relative = (t) => {
        const raw = curve.arcLength(t, offset) - start;
        const distance = ((raw % perimeter) + perimeter) % perimeter;
        return distance > perimeter / 2 + width / 2 ? distance - perimeter : distance;
      };
      const obstacles = [
        [-9, aisle],
        [width - aisle, width + 9],
      ];
      for (const t of block.innerAisles) {
        const centre = relative(t);
        obstacles.push([centre - aisle, centre + aisle]);
      }
      for (const cutout of section.cutouts) {
        if (!isRowInCutout(cutout, row)) continue;
        const centre = relative(cutout.t);
        const reach = cutout.halfWidth + 0.12;
        obstacles.push([centre - reach, centre + reach]);
      }

      fillRow({
        start: 0,
        end: width,
        obstacles: obstacles.sort(byStart),
        seatPitch,
        place: (distance) => {
          const t = curve.fromArcLength(start + distance, offset);
          const [x, z, nx, nz] = curve.pointAt(t, offset);
          block.seatsPerRow[row] = (block.seatsPerRow[row] ?? 0) + 1;
          block.seatCount++;
          seats.push({
            x,
            y: height,
            z,
            nx,
            nz,
            t,
            block: block.index,
            tier: section.tier,
            section: section.index,
            tierRows: section.rowCount,
            row,
            rowNumber: row + (section.rowNumberOffset ?? 0) + 1,
            number: block.seatsPerRow[row],
          });
        },
      });
    }
  }
}

function fillPolygonalSection(bowl, section) {
  const { stadium, curve, seats } = bowl;
  const seatPitch = section.seatPitch ?? stadium.seatPitch;
  const { isRing, length, referenceOffset } = section;
  const aisle = stadium.aisleHalfWidth ?? DEFAULT_AISLE_HALF_WIDTH;
  const edgeMargin = aisle - 0.46;

  section.toT = isRing
    ? (along) => curve.fromArcLength(along, referenceOffset)
    : (along) => section.side * 2 + Math.min(0.999999, along / length);
  section.cutouts = [];
  section.middleAisles = [];

  const placed = section.blocks
    .map((source) => cutBlockIntoRows(bowl, section, source))
    .filter(Boolean);
  if (section.aisleWidth) narrowAisles(section, placed, curve);
  section.rowIntervals = mergeRowIntervals(section, placed);
  if (section.vomitoryRow !== undefined) addVomitories(section);
  if (section.aisleVomitories) addAisleVomitories(section);

  for (const block of placed) {
    for (let row = 0; row < section.rowCount; row++) {
      const offset = section.offset + (row + 0.55) * section.rowDepth;
      const height = section.heightAt(row);
      // Metres along this very row, unrolled so that a block never wraps around.
      const toRowLength = isRing
        ? (along) =>
            curve.arcLength(curve.fromArcLength(along, referenceOffset), offset) +
            Math.floor(along / length) * curve.perimeter(offset)
        : (along) => along;
      const toPosition = isRing
        ? (distance) => curve.fromArcLength(distance, offset)
        : (distance) => section.side * 2 + distance / length;

      let number = 0;
      for (const [from, to] of block.rowIntervals[row]) {
        const start = toRowLength(from);
        const end = toRowLength(to);
        const obstacles = block.innerAisles.map((along) => [
          toRowLength(along) - aisle,
          toRowLength(along) + aisle,
        ]);
        for (const cutout of section.cutouts) {
          if (!isRowInCutout(cutout, row)) continue;
          for (const turn of isRing ? [-length, 0, length] : [0]) {
            const centre = toRowLength(cutout.along + turn);
            const reach = cutout.halfWidth + 0.1;
            if (centre + reach > start && centre - reach < end) {
              obstacles.push([centre - reach, centre + reach]);
            }
          }
        }
        obstacles.push([end - edgeMargin, FAR]);

        fillRow({
          start: start + edgeMargin,
          end,
          obstacles: obstacles.sort(byStart),
          seatPitch,
          place: (distance) => {
            const t = toPosition(distance);
            const [x, z, nx, nz] = curve.pointAt(t, offset);
            block.seatCount++;
            number++;
            seats.push({
              x,
              y: height,
              z,
              nx,
              nz,
              t,
              side: block.side,
              block: block.index,
              tier: section.tier,
              section: section.index,
              tierRows: section.rowCount,
              row,
              rowNumber: row - block.fromRow + 1,
              number,
            });
          },
        });
      }
    }
  }
}

/** Returns null when the outline does not reach this section. */
function cutBlockIntoRows({ stadium, curve, blocks }, section, source) {
  const rowIntervals = [];
  let usedRows = 0;
  let start = FAR;
  let end = -FAR;
  for (let row = 0; row < section.rowCount; row++) {
    const offset = section.offset + (row + 0.5) * section.rowDepth;
    const intervals = intervalsAtOffset(source.polygon, offset).filter(([a, b]) => b - a > 1.15);
    rowIntervals.push(intervals);
    if (!intervals.length) continue;
    usedRows++;
    start = Math.min(start, intervals[0][0]);
    end = Math.max(end, intervals[intervals.length - 1][1]);
  }
  if (usedRows < 2) return null;

  const block = {
    name: source.name,
    index: blocks.length,
    tier: section.tier,
    seatCount: 0,
    width: end - start,
    rowIntervals,
    fromRow: rowIntervals.findIndex((intervals) => intervals.length > 0),
    innerAisles: [],
  };
  if (section.isRing) {
    const middle = curve.fromArcLength((start + end) / 2, section.referenceOffset);
    block.side = stadium.sideOfBlock?.(source.name) ?? Math.floor(((middle + 0.5) % 8) / 2);
  }
  blocks.push(block);

  const parts = Math.max(1, Math.round((end - start) / section.maxBlockWidth));
  for (let i = 1; i < parts; i++) {
    const along = start + ((end - start) * i) / parts;
    block.innerAisles.push(along);
    section.middleAisles.push({ along, fromRow: block.fromRow });
  }
  return block;
}

/** A wider gap between two blocks is not an aisle, in metres. */
const WIDEST_AISLE = 3.6;

/**
 * Brings the blocks of a ring closer, row by row, so that `aisleWidth` metres are left between
 * them: ticket plans often draw very wide aisles.
 */
function narrowAisles(section, blocks, curve) {
  const { aisleWidth, rowCount, rowDepth, length, referenceOffset } = section;
  for (let row = 0; row < rowCount; row++) {
    const offset = section.offset + (row + 0.5) * rowDepth;
    /** Metres on this row for one metre of the ring where the blocks are measured. */
    const scaleAt = (along) => {
      const [from, to] = [-0.5, 0.5].map((shift) =>
        curve.arcLength(curve.fromArcLength(along + shift, referenceOffset), offset),
      );
      return to > from ? to - from : 1;
    };
    const wrap = (along) => ((along % length) + length) % length;
    const intervals = blocks
      .flatMap((block) => block.rowIntervals[row])
      .sort((a, b) => wrap(a[0]) - wrap(b[0]));
    const gaps = intervals.map((interval, i) => {
      const next = intervals[(i + 1) % intervals.length];
      return { interval, next, gap: wrap(next[0] - interval[1]) };
    });
    for (const { interval, next, gap } of gaps) {
      const scale = scaleAt(interval[1] + gap / 2);
      const excess = gap - aisleWidth / scale;
      if (gap * scale > WIDEST_AISLE || excess <= 0) continue;
      interval[1] += excess / 2;
      next[0] -= excess / 2;
    }
  }
}

/** All covered intervals of each row; blocks crossing the origin of a ring are repeated. */
function mergeRowIntervals({ rowCount, isRing, length }, blocks) {
  const rows = [];
  for (let row = 0; row < rowCount; row++) {
    const intervals = blocks
      .flatMap((block) => block.rowIntervals[row])
      .flatMap(([from, to]) => {
        if (!isRing) return [[from, to]];
        return [0, -length, length]
          .map((turn) => [from + turn, to + turn])
          .filter(([a, b]) => b > 0 && a < length);
      });
    rows.push(intervals.sort(byStart));
  }
  return rows;
}

/** Opens an entrance in every other gap between two blocks, unless `vomitorySpacing` is given. */
function addVomitories(section) {
  const { vomitoryRow, vomitorySpacing = 2, rowIntervals, cutouts } = section;
  const intervals = rowIntervals[vomitoryRow + 1];
  let gapIndex = 0;
  for (let i = 1; i < intervals.length; i++) {
    const gap = intervals[i][0] - intervals[i - 1][1];
    if (gap < 2 && gapIndex++ % vomitorySpacing === 0) {
      cutouts.push({
        along: (intervals[i][0] + intervals[i - 1][1]) / 2,
        halfWidth: 1.3,
        fromRow: vomitoryRow,
        toRow: vomitoryRow + 4,
      });
    }
  }
}

/**
 * Opens an entrance on some aisles inside the blocks. `aisleVomitories` lists the first row of
 * each one, turn by turn along the ring; null leaves the aisle as it is.
 */
function addAisleVomitories({ aisleVomitories, middleAisles, rowCount, rowIntervals, cutouts }) {
  const isSeated = (along, row) =>
    rowIntervals[row]?.some(([from, to]) => along - 2 > from && along + 2 < to);
  const aisles = [...middleAisles].sort((a, b) => a.along - b.along);
  let turn = 0;
  for (const { along } of aisles) {
    const fromRow = aisleVomitories[turn % aisleVomitories.length];
    if (fromRow === null) {
      turn++;
      continue;
    }
    const toRow = fromRow + 4;
    if (toRow >= rowCount || !isSeated(along, fromRow - 1) || !isSeated(along, toRow)) continue;
    cutouts.push({ along, halfWidth: 1.6, fromRow, toRow });
    turn++;
  }
}
