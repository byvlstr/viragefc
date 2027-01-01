import * as THREE from 'three';
import { paintPattern } from './patterns.js';
import { readTifo, writeTifo, writeSeatPlan } from './tifo-file.js';

/** A seat without a sheet. */
export const NO_SHEET = -1;
const ALL_SIDES = [0, 1, 2, 3];
const MAX_HISTORY = 25;
/** Offset where positions along a stand are measured, in metres behind the front line. */
const MEASURE_OFFSET = 30;
/** Part of a side, around its middle, where the rows are counted to centre a text or an image. */
const MIDDLE_PART = 0.2;
/** Space left between two tiers in the height of a stand, in rows. */
const TIER_GAP = 1.5;
/** A text is never wider than this, in metres, so that it can be read from the pitch. */
const MAX_TEXT_WIDTH = 92;
const PIXELS_PER_METRE = 5;

/**
 * The sheets held by the crowd (one colour per seat) and the banners.
 *
 * Zones are written as in the studio: 's0'–'s3' for one side, 'kops' for both ends, 'all'.
 * Tiers are '0', '1', '2' or 'all'.
 *
 * Seats receive three more coordinates:
 *  - along: metres from the middle of their side
 *  - level: rows from the bottom of their side, all tiers together
 *  - turn: position around the whole stadium, 0–1
 */
export class Tifo {
  /** Side → { tier, src, size } */
  banners = new Map();
  history = [];

  constructor({ key, stadium, bowl, crowd, bannerCloths }) {
    Object.assign(this, { key, stadium, bowl, crowd, bannerCloths });
    this.colors = new Int32Array(bowl.seats.length).fill(NO_SHEET);
    this.raiseDelays = new Float32Array(bowl.seats.length);
    this.measureStands();
    this.setRaiseOrder('lr');
  }

  measureStands() {
    const { seats, curve, tiers } = this.bowl;
    this.perimeter = curve.perimeter(MEASURE_OFFSET);
    this.halfLengths = [0, 0, 0, 0];
    for (const seat of seats) {
      const position = curve.arcLength(seat.t, MEASURE_OFFSET);
      const middle = curve.arcLength(seat.side * 2 + 0.5, MEASURE_OFFSET);
      let along = position - middle;
      if (along > this.perimeter / 2) along -= this.perimeter;
      if (along < -this.perimeter / 2) along += this.perimeter;
      seat.along = along;
      seat.turn = position / this.perimeter;
      this.halfLengths[seat.side] = Math.max(this.halfLengths[seat.side], Math.abs(along));
    }

    // In a ring the depth changes from one side to the next: count the rows really used in the
    // middle of each side.
    const usedRows = new Map();
    for (const seat of seats) {
      if (Math.abs(seat.along) >= this.halfLengths[seat.side] * 0.55) continue;
      const key = `${seat.side}|${seat.tier}`;
      usedRows.set(key, Math.max(usedRows.get(key) ?? 0, seat.row + 1));
    }

    /** For each side: its height in rows, and the first level and row count of each tier. */
    this.stands = ALL_SIDES.map((side) => {
      let height = 0;
      const standTiers = tiers.map((fallback, tier) => {
        const section = this.bowl.sectionFor ? this.bowl.sectionFor(side, tier) : fallback;
        if (!section) return null;
        const ringRows = section.isRing && usedRows.get(`${side}|${tier}`);
        const rowCount = ringRows || section.rowCount;
        const start = height;
        height += rowCount + (section.continuesPrevious ? 0 : TIER_GAP);
        return { start, rowCount };
      });
      return { tiers: standTiers, height };
    });
    for (const seat of seats) {
      seat.level = this.stands[seat.side].tiers[seat.tier].start + seat.row;
    }
  }

  /* ---- Zones ---- */

  sidesOf(zone) {
    if (zone === 'all') return ALL_SIDES;
    return zone === 'kops' ? [...this.stadium.endSides] : [Number(zone[1])];
  }

  hasTier(zone, tier) {
    return this.sidesOf(zone).some((side) => this.stands[side].tiers[tier]);
  }

  /** Height of a seat within its stand, 0–1. */
  heightOf(seat) {
    return seat.level / this.stands[seat.side].height;
  }

  /* ---- History ---- */

  remember() {
    this.history.push({ colors: this.colors.slice(), banners: new Map(this.banners) });
    if (this.history.length > MAX_HISTORY) this.history.shift();
  }

  undo() {
    const previous = this.history.pop();
    if (!previous) return;
    this.colors = previous.colors;
    this.banners = previous.banners;
    this.showAll();
  }

  /** Side with the most to see: the home stand, unless another one holds much more. */
  get mainSide() {
    const { homeSide } = this.stadium;
    const counts = ALL_SIDES.map((side) => (this.banners.has(side) ? 1500 : 0));
    this.bowl.seats.forEach(({ side }, index) => {
      if (this.colors[index] !== NO_SHEET) counts[side]++;
    });
    const best = counts.indexOf(Math.max(...counts));
    return counts[homeSide] >= counts[best] / 3 ? homeSide : best;
  }

  /* ---- Banners ---- */

  setBanner(zone, tier, src, size) {
    for (const side of this.sidesOf(zone)) this.banners.set(side, { tier, src, size });
    this.showAll();
  }

  bannerIn(zone) {
    const side = this.sidesOf(zone).find((candidate) => this.banners.has(candidate));
    return this.banners.get(side) ?? null;
  }

  resizeBanner(zone, size) {
    for (const side of this.sidesOf(zone)) {
      const banner = this.banners.get(side);
      if (banner) this.banners.set(side, { ...banner, size });
    }
    this.bannerCloths.show(this.banners);
  }

  removeBanner(zone, tier = 'all') {
    for (const side of this.sidesOf(zone)) {
      const banner = this.banners.get(side);
      if (banner && (tier === 'all' || banner.tier === tier)) this.banners.delete(side);
    }
    this.bannerCloths.show(this.banners);
  }

  /* ---- Sheets ---- */

  countSheets() {
    return this.colors.reduce((total, color) => total + (color === NO_SHEET ? 0 : 1), 0);
  }

  /** Paints a few seats. `color` is '#rrggbb', or null for the eraser. */
  paintSeats(indices, color) {
    const value = color ? parseInt(color.slice(1), 16) : NO_SHEET;
    for (const index of indices) this.colors[index] = value;
    this.showSheets(indices);
  }

  /**
   * Fills a zone with a pattern (see patterns.js), or empties it with 'clear'.
   * `image`: { source: canvas, size: 0–1, pixelSize: metres, shift: part of the height, upwards },
   * for the pattern 'image'.
   */
  apply({ pattern, zone, tier, colors, text, count, textSize = 1, image }) {
    const sides = this.sidesOf(zone);
    const isSelected = (seat) =>
      (tier === 'all' || seat.tier === Number(tier)) && sides.includes(seat.side);

    if (pattern === 'clear') {
      this.bowl.seats.forEach((seat, index) => {
        if (isSelected(seat)) this.colors[index] = NO_SHEET;
      });
      this.removeBanner(zone, tier);
      this.showAll();
      return;
    }
    const options = { pattern, tier, colors, text, count, textSize, image, isSelected };
    // A pattern on the whole stadium runs all around it; a text or an image is repeated on each side.
    const isRepeated = pattern === 'text' || pattern === 'image';
    if (zone === 'all' && !isRepeated) this.paintAround(options);
    else for (const side of sides) this.paintSide(side, options);
    this.showAll();
  }

  /** First level and number of levels covered on a side. */
  levelRange(side, tier) {
    const stand = this.stands[side];
    if (tier === 'all') return { start: 0, count: stand.height - TIER_GAP };
    const standTier = stand.tiers[Number(tier)];
    return standTier
      ? { start: standTier.start, count: standTier.rowCount }
      : { start: 0, count: 1 };
  }

  /**
   * Rows that exist in the middle of a side. Some stands are lower there than at their ends:
   * a text or an image centred on the whole height would be too high, and cut.
   */
  middleRange(side, options) {
    let lowest = Infinity;
    let highest = -Infinity;
    for (const seat of this.bowl.seats) {
      if (seat.side !== side || !options.isSelected(seat)) continue;
      if (Math.abs(seat.along) > this.halfLengths[side] * MIDDLE_PART) continue;
      lowest = Math.min(lowest, seat.level);
      highest = Math.max(highest, seat.level);
    }
    if (highest < lowest) return this.levelRange(side, options.tier);
    return { start: lowest, count: highest - lowest + 1 };
  }

  paintAround(options) {
    const ranges = ALL_SIDES.map((side) => this.levelRange(side, options.tier));
    this.paintArea({
      ...options,
      width: this.perimeter,
      levels: Math.max(...ranges.map((range) => range.count)),
      isInArea: options.isSelected,
      across: (seat) => seat.turn,
      rangeOf: (seat) => ranges[seat.side],
    });
  }

  paintSide(side, options) {
    const isCentred = options.pattern === 'text' || options.pattern === 'image';
    const range = isCentred ? this.middleRange(side, options) : this.levelRange(side, options.tier);
    const halfLength = this.halfLengths[side];
    this.paintArea({
      ...options,
      width: halfLength * 2 + 0.6,
      levels: range.count,
      isInArea: (seat) => seat.side === side && options.isSelected(seat),
      across: (seat) => ((seat.along / halfLength) * 0.997 + 1) / 2,
      rangeOf: () => range,
    });
  }

  /** Paints the pattern on a canvas as large as the area, then gives each seat its colour. */
  paintArea({ width, levels, isInArea, across, rangeOf, ...options }) {
    const { pattern, colors, text, count, textSize, image } = options;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(2048, Math.round(width * PIXELS_PER_METRE));
    canvas.height = Math.max(8, Math.round((levels * 0.92 * canvas.width) / width));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    paintPattern(pattern, {
      context,
      width: canvas.width,
      height: canvas.height,
      colors,
      text,
      count,
      textSize,
      maxTextWidth: (MAX_TEXT_WIDTH * canvas.width) / width,
      ...(image && {
        image: image.source,
        imageSize: image.size,
        imageShift: image.shift,
        pixelSize: (image.pixelSize * canvas.width) / width,
      }),
    });
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const toPixel = (fraction, size) =>
      Math.min(size - 1, Math.max(0, Math.floor(fraction * size)));
    this.bowl.seats.forEach((seat, index) => {
      if (!isInArea(seat)) return;
      const range = rangeOf(seat);
      const height = (seat.level - range.start + 0.5) / range.count;
      // Rows above or below, where the stand is higher than in its middle: nothing around an
      // image, the background around a text.
      const isOutside = height < 0 || height > 1;
      if (isOutside && pattern === 'image') return;
      if (isOutside && pattern === 'text') {
        this.colors[index] = parseInt(colors[1].slice(1), 16);
        return;
      }
      const x = toPixel(across(seat), canvas.width);
      const y = toPixel(1 - height, canvas.height);
      const pixel = (y * canvas.width + x) * 4;
      if (data[pixel + 3] < 110) return;
      this.colors[index] = (data[pixel] << 16) | (data[pixel + 1] << 8) | data[pixel + 2];
    });
  }

  /** Tifo shown the first time a stadium is opened. */
  applyOpeningTifo() {
    for (const step of this.stadium.openingTifo) this.apply(step);
    this.setRaiseOrder('lr');
  }

  /** Decides when each sheet goes up: see the "Sens" menu of the studio. */
  setRaiseOrder(order) {
    const delayOf = {
      lr: (across) => (across + 1) / 2,
      rl: (across) => (1 - across) / 2,
      up: (across, height) => height,
      down: (across, height) => 1 - height,
      mid: (across) => Math.abs(across),
      ring: (across, height, turn) => turn,
      snap: () => 0.45,
    }[order];
    this.bowl.seats.forEach((seat, index) => {
      const across = seat.along / this.halfLengths[seat.side];
      this.raiseDelays[index] = delayOf(across, this.heightOf(seat), seat.turn) * 0.9 + 0.02;
    });
    this.showSheets();
  }

  /* ---- Display ---- */

  showAll() {
    this.showSheets();
    this.bannerCloths.show(this.banners);
  }

  /** Sends the colours to the graphics card: all of them, or only the given seats. */
  showSheets(indices) {
    const { sheetMeshes, groupOf, slotOf } = this.crowd;
    const { seats } = this.bowl;
    const color = new THREE.Color();
    const changed = new Set();
    const showSheet = (index) => {
      const mesh = sheetMeshes[groupOf[index]];
      const slot = slotOf[index];
      const value = this.colors[index];
      const isShown = value !== NO_SHEET;
      changed.add(mesh);
      mesh.geometry.attributes.sheetState.setXY(slot, this.raiseDelays[index], isShown ? 1 : 0);
      if (!isShown) return;
      color.setHex(value).multiplyScalar(0.35 + 0.65 * seats[index].shade);
      mesh.setColorAt(slot, color);
    };
    if (indices) indices.forEach(showSheet);
    else for (let index = 0; index < seats.length; index++) showSheet(index);
    for (const mesh of changed) {
      mesh.instanceColor.needsUpdate = true;
      const { sheetState } = mesh.geometry.attributes;
      sheetState.needsUpdate = true;
      mesh.visible = sheetState.array.some((value, i) => i % 2 === 1 && value === 1);
    }
  }

  /* ---- Files ---- */

  toJSON() {
    return writeTifo(this);
  }

  /** Returns false (unreadable), true, or 'adapted' when the stadium plan has changed since. */
  load(file) {
    const result = readTifo(this, file);
    if (!result) return false;
    this.colors = result.colors;
    this.banners = result.banners;
    this.showAll();
    return result.isAdapted ? 'adapted' : true;
  }

  toSeatPlan() {
    return writeSeatPlan(this);
  }
}
