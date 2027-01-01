import { storage, STORAGE } from './environment.js';
import { avoidQuality } from './quality-memory.js';

/** Once the picture has been moving for this long, the start is a success. */
const SUCCESS_AFTER = 4000;
/** Another failure sooner than this after a restart: the device cannot do better. */
const GIVES_UP_WITHIN = 60_000;
const RESTART_KEY = 'virage-restart';

function readRestart() {
  try {
    return Number(sessionStorage.getItem(RESTART_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Returns false when it cannot be remembered: restarting again and again must not be possible. */
function rememberRestart() {
  try {
    sessionStorage.setItem(RESTART_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

/**
 * The browser may have closed or frozen the page while it was starting: nothing warns the game.
 * Call it before choosing the quality.
 */
export function learnFromLastStart() {
  const quality = storage.get(STORAGE.unfinishedStart);
  storage.remove(STORAGE.unfinishedStart);
  if (quality) avoidQuality(quality);
}

/** Notes that a start is in progress, until the picture moves or the player leaves. */
export function watchStart(quality) {
  storage.set(STORAGE.unfinishedStart, quality);
  const forget = () => storage.remove(STORAGE.unfinishedStart);
  addEventListener('pagehide', forget, { once: true });
  // In the background, the system may close the page without any fault of the game.
  document.addEventListener('visibilitychange', forget, { once: true });
  return () => setTimeout(forget, SUCCESS_AFTER);
}

/**
 * The browser stops the 3D picture when it is too heavy, or to save memory while the page is
 * hidden. The game then starts again, lighter in the first case. `giveUp` tells the player.
 */
export function restartWhenPictureStops(game, giveUp) {
  game.viewport.canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    game.isLoading = true;
    storage.remove(STORAGE.unfinishedStart);
    if (game.world?.tifo) game.saveTifo();
    if (document.visibilityState === 'hidden') {
      document.addEventListener('visibilitychange', () => location.reload(), { once: true });
      return;
    }
    const isRepeated = Date.now() - readRestart() < GIVES_UP_WITHIN;
    const isLightest = game.quality === 'low';
    avoidQuality(game.quality);
    if ((isLightest && isRepeated) || !rememberRestart()) giveUp();
    else location.reload();
  });
}
