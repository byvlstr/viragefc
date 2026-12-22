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
  byId('loading-message').textContent =
    "Votre navigateur ne peut pas afficher la 3D (WebGL désactivé). Activez l'accélération graphique puis rechargez la page.";
}
