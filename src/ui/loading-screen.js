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

export function showWebGLError() {
  byId('loading-message').textContent = t('loading.noWebGL');
}

/** The picture stopped, and starting again did not help. */
export function showStoppedError() {
  byId('loading').hidden = false;
  byId('loading-message').textContent = t('loading.stopped');
}
