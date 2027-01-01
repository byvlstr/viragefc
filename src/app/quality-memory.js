import { storage, STORAGE } from './environment.js';
import { lowerQuality, QUALITIES, STANDARD_QUALITY } from './quality-pilot.js';

/** What was too heavy is tried again after two weeks: the cause may have been something else. */
const LIMIT_LIFETIME = 14 * 24 * 3600 * 1000;
const isQuality = (value) => QUALITIES.includes(value);
const lightest = (a, b) => (QUALITIES.indexOf(a) < QUALITIES.indexOf(b) ? a : b);

function read() {
  try {
    return JSON.parse(storage.get(STORAGE.automaticQuality)) ?? {};
  } catch {
    return {};
  }
}

/** Quality chosen in the settings, or null when it is automatic. */
export function chosenQuality() {
  const choice = storage.get(STORAGE.quality);
  return isQuality(choice) ? choice : null;
}

/** { quality, limit }: where the automatic quality starts, and what was too heavy (or null). */
export function automaticQuality(now = Date.now()) {
  const { quality, limit, limitedAt } = read();
  const isLimited = isQuality(limit) && now - limitedAt < LIMIT_LIFETIME;
  const isExpired = isQuality(limit) && !isLimited;
  const start = isQuality(quality) && !isExpired ? quality : STANDARD_QUALITY;
  return isLimited ? { quality: lightest(start, limit), limit } : { quality: start, limit: null };
}

/** `limit`: nothing above this quality works well on this device. */
export function rememberQuality({ quality, limit = null }, now = Date.now()) {
  const known = read();
  const limitedAt = limit && limit === known.limit ? known.limitedAt : now;
  storage.set(
    STORAGE.automaticQuality,
    JSON.stringify(limit ? { quality, limit, limitedAt } : { quality }),
  );
}

/** After a failure: the next start is lighter, even if the player had chosen the quality. */
export function avoidQuality(quality) {
  const lighter = lowerQuality(quality);
  storage.remove(STORAGE.quality);
  rememberQuality({ quality: lighter, limit: lighter });
}
