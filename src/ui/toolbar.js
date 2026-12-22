import { all, byId, setPressed, showToast } from './dom.js';

/** Time of day, views, and the round buttons at the top right. */
export function setUpToolbar(game) {
  const timeButtons = all('[data-time]');
  for (const button of timeButtons) button.onclick = () => game.setTime(button.dataset.time);
  game.addEventListener('timechange', () => {
    for (const button of timeButtons) setPressed(button, button.dataset.time === game.timeOfDay);
  });

  const viewButtons = all('[data-view]');
  for (const button of viewButtons) {
    button.onclick = () => {
      const { view } = button.dataset;
      if (view !== 'seat') {
        game.showView(view);
        return;
      }
      game.showRandomSeat();
      showToast('Touchez une tribune pour choisir un autre siège');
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
  byId('kick').onclick = () => game.kick();
}
