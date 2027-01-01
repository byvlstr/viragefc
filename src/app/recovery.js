import { storage, STORAGE } from './environment.js';
import { avoidQuality } from './quality-memory.js';

/** Once the picture has been moving for this long, the start is a success. */
const SUCCESS_AFTER = 4000;
/**
 * The browser may have closed or frozen the page while it was starting: nothing warns the game.
 * Call it before choosing the quality.
 */
export function learnFromLastStart() {
  const quality = storage.get(STORAGE.unfinishedStart);
  storage.remove(STORAGE.unfinishedStart);
  if (quality) avoidQuality(quality);
}

/** Notes that a quality is being started, until the picture moves or the player leaves. */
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
 * hidden. In the first case the next start is lighter, and `offerRestart` shows a button: a browser
 * may refuse the 3D to a page that reloads on its own, but not to a player who asks for it.
 */
export function watchPicture(game, offerRestart) {
  game.viewport.canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    game.isLoading = true;
    storage.remove(STORAGE.unfinishedStart);
    if (game.world?.tifo) game.saveTifo();
    if (document.visibilityState === 'hidden') {
      document.addEventListener('visibilitychange', () => location.reload(), { once: true });
      return;
    }
    avoidQuality(game.quality);
    offerRestart();
  });
}
