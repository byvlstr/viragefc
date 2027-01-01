/** What the page knows about the device, the URL and the previous visits. */

export const isTouchDevice = matchMedia('(pointer: coarse)').matches;
/** The visitor asked their system for less movement. */
export const prefersCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const query = new URLSearchParams(location.search);

/**
 * URL parameters, mostly used by the automated tests:
 *  - s: stadium key
 *  - q: image quality (high, medium, low)
 *  - time: jour, soir, nuit
 *  - dpr: factor applied to the resolution
 *  - fix: keep the resolution and the quality constant
 *  - fresh: ignore the saved tifo
 *  - ff: skip the camera movements
 *  - fps: show the speed of the picture
 *  - apart: keep the objects apart, see still-meshes.js
 */
export const urlOptions = {
  stadium: query.get('s'),
  quality: query.get('q'),
  time: query.get('time'),
  pixelRatioFactor: Number(query.get('dpr')) || 1,
  hasFixedResolution: query.has('fix'),
  ignoresSavedTifo: query.has('fresh'),
  skipsFlights: query.has('ff'),
  showsSpeed: query.has('fps'),
  keepsObjectsApart: query.has('apart'),
};

/** Names used in the browser storage: never rename them, visitors would lose their tifos. */
export const STORAGE = {
  stadium: 'tifo3d-std',
  quality: 'tifo3d-q',
  automaticQuality: 'tifo3d-q-auto',
  /** Quality of a start that has not succeeded yet, see recovery.js. */
  unfinishedStart: 'tifo3d-demarrage',
  sound: 'tifo3d-snd2',
  language: 'tifo3d-lang',
  card: 'tifo3d-card',
  visits: 'tifo3d-visits',
  gameIntro: 'tifo3d-intro-vue',
  installRefusal: 'tifo3d-install-refus',
  installWelcome: 'tifo3d-install-vu',
  reminders: 'tifo3d-rappels',
  /** Last week whose results were seen. */
  rankingSeen: 'tifo3d-classement-vu',
  /** The tifo of the week being composed, and { week, card, sentAt } that says whose it is. */
  weeklyTifo: 'tifo3d-hebdo',
  weeklyOwner: 'tifo3d-hebdo-info',
  tifo: (stadiumKey) => `tifo3d-${stadiumKey}`,
  /** Copy of a tifo made before it was adjusted to a new stadium plan. */
  previousTifo: (stadiumKey) => `tifo3d-avant-${stadiumKey}`,
};

/** localStorage may be blocked or full: the game works without it. */
export const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Nothing was kept.
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Nothing to do: the tifo is simply not remembered.
    }
  },
};
