import { t } from '../texts/index.js';
import { byId } from './dom.js';

export function setUpLoadingScreen(game) {
  const screen = byId('loading');
  game.addEventListener('loading', ({ detail }) => {
    screen.hidden = false;
    byId('loading-message').textContent = detail.message;
    byId('loading-bar').style.width = `${detail.percent}%`;
  });
  game.addEventListener('loaded', () => {
    screen.hidden = true;
  });
}

/** `reason`: 'noWebGL', 'refused' (after a failure) or 'stopped' (while playing). */
export function showPictureError(reason) {
  byId('loading').hidden = false;
  byId('loading-message').textContent = t(`loading.${reason}`);
  byId('loading-progress').hidden = true;
  const button = byId('restart');
  button.hidden = false;
  button.onclick = () => location.reload();
}
