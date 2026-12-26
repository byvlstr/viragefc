import { onLanguageChange, t } from '../texts/index.js';
import { all, byId, setPressed, showToast } from './dom.js';

/** Times of day, in the order of the button. */
const TIMES = ['jour', 'soir', 'nuit'];

/** Views, and the round buttons at the top right. */
export function setUpToolbar(game) {
  const timeButton = byId('toggle-time');
  timeButton.onclick = () => {
    const next = (TIMES.indexOf(game.timeOfDay) + 1) % TIMES.length;
    game.setTime(TIMES[next]);
  };
  const nameTime = () => {
    timeButton.title = t('toolbar.time', { time: t(`times.${game.timeOfDay}`) });
    timeButton.setAttribute('aria-label', timeButton.title);
  };
  game.addEventListener('timechange', () => {
    for (const icon of timeButton.querySelectorAll('svg')) {
      icon.toggleAttribute('hidden', icon.dataset.time !== game.timeOfDay);
    }
    nameTime();
  });
  onLanguageChange(nameTime);

  const viewButtons = all('[data-view]');
  for (const button of viewButtons) {
    button.onclick = () => {
      const { view } = button.dataset;
      if (view !== 'seat') {
        game.showView(view);
        return;
      }
      game.showRandomSeat();
      showToast(t('views.otherSeat'));
    };
  }
  game.addEventListener('viewchange', ({ detail }) => {
    document.body.dataset.mode = detail.view;
    for (const button of viewButtons) setPressed(button, button.dataset.view === detail.view);
  });

  const rotateButton = byId('auto-rotate');
  rotateButton.onclick = () => {
    game.rig.isAutoRotating = !game.rig.isAutoRotating;
    setPressed(rotateButton, game.rig.isAutoRotating);
  };
  const crowdButton = byId('toggle-crowd');
  crowdButton.onclick = () => {
    game.setCrowdVisible(!game.isCrowdVisible);
    setPressed(crowdButton, game.isCrowdVisible);
  };
  const flaresButton = byId('toggle-flares');
  const showFlares = () => setPressed(flaresButton, game.world.flares.areLit);
  flaresButton.onclick = () => {
    game.setFlares(!game.world.flares.areLit);
    showFlares();
  };
  game.addEventListener('loaded', showFlares);
}
