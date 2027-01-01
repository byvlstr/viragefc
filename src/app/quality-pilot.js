/** Image qualities, from the lightest to the most beautiful. */
export const QUALITIES = ['low', 'medium', 'high'];
export const STANDARD_QUALITY = 'medium';

/** Seconds ignored after a change, and length of a measure. */
const WARM_UP = 2;
const MEASURE = 2;
/** A longer time between two pictures is a pause: another tab, a locked phone. */
const PAUSE = 1.5;

/** Pictures per second. Some phones stop at 30 to save their battery: that is not slow. */
const SLOW = 27;
const COMFORTABLE = 34;
const SMOOTH = 55;
/** The best quality has to stay smoother than the others. */
const HIGH_MINIMUM = 45;

/** Number of measures in a row before a change. */
const BEFORE_LOWER = 2;
const BEFORE_RAISE = 4;

/** Resolution: size of a step, lowest share, and gain that makes the blur worth it. */
const SCALE_STEP = 0.84;
const LOWEST_SCALE = 0.6;
const USEFUL_GAIN = 1.08;

export const lowerQuality = (quality) => QUALITIES[Math.max(0, QUALITIES.indexOf(quality) - 1)];

/**
 * Chooses the image quality from the number of pictures per second, and nothing else: the name of
 * the device is never used.
 *  - too slow: a lighter quality, for good; then, if it really helps, a lower resolution
 *  - always smooth: a better quality, up to `highest`; it comes back down if it does not hold
 */
export class QualityPilot {
  scale = 1;
  /** A lower resolution being tried: { speed, scale } before it. */
  trial = null;
  doesResolutionHelp = true;
  slowMeasures = 0;
  smoothMeasures = 0;

  /**
   * `isAutomatic`: false when the player chose the quality; only the resolution then changes.
   * `setScale(scale)` and `setQuality(quality)` apply the decisions.
   */
  constructor({ quality, highest, isAutomatic, setScale, setQuality }) {
    Object.assign(this, { quality, highest, isAutomatic });
    this.apply = { setScale, setQuality };
    this.rest();
  }

  /** Starts a new measure after a moment: everything is slower just after a change. */
  rest() {
    this.warmUp = WARM_UP;
    this.frames = 0;
    this.elapsed = 0;
  }

  update(seconds) {
    if (seconds > PAUSE) return this.rest();
    if (this.warmUp > 0) {
      this.warmUp -= seconds;
      return;
    }
    this.frames++;
    this.elapsed += seconds;
    if (this.elapsed < MEASURE) return;
    const speed = this.frames / this.elapsed;
    this.frames = 0;
    this.elapsed = 0;
    this.decide(speed);
  }

  decide(speed) {
    if (this.trial) return this.endTrial(speed);
    const isSlow = speed < (this.quality === 'high' ? HIGH_MINIMUM : SLOW);
    this.slowMeasures = isSlow ? this.slowMeasures + 1 : 0;
    this.smoothMeasures = speed >= SMOOTH ? this.smoothMeasures + 1 : 0;

    if (this.slowMeasures >= BEFORE_LOWER && this.isAutomatic && this.quality !== 'low') {
      this.changeQuality(lowerQuality(this.quality));
      this.highest = this.quality;
    } else if (speed < COMFORTABLE && this.doesResolutionHelp && this.scale > LOWEST_SCALE) {
      // A lighter quality comes first: it keeps the texts readable.
      if (isSlow && this.isAutomatic && this.quality !== 'low') return;
      this.trial = { speed, scale: this.scale };
      this.changeScale(Math.max(LOWEST_SCALE, this.scale * SCALE_STEP));
    } else if (this.smoothMeasures >= BEFORE_RAISE) {
      this.smoothMeasures = 0;
      if (this.scale < 1) this.changeScale(Math.min(1, this.scale / SCALE_STEP));
      else this.raiseQuality();
    }
  }

  /** Blurring the picture for nothing would be a pity. */
  endTrial(speed) {
    const { trial } = this;
    this.trial = null;
    if (speed >= trial.speed * USEFUL_GAIN) return;
    this.doesResolutionHelp = false;
    this.changeScale(trial.scale);
  }

  raiseQuality() {
    const level = QUALITIES.indexOf(this.quality);
    if (!this.isAutomatic || level >= QUALITIES.indexOf(this.highest)) return;
    this.changeQuality(QUALITIES[level + 1]);
  }

  changeQuality(quality) {
    this.quality = quality;
    this.scale = 1;
    this.slowMeasures = 0;
    this.smoothMeasures = 0;
    this.doesResolutionHelp = true;
    this.rest();
    this.apply.setQuality(quality);
  }

  changeScale(scale) {
    this.scale = scale;
    this.rest();
    this.apply.setScale(scale);
  }
}
