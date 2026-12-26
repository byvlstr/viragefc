import { STORAGE, storage } from '../app/environment.js';
import { t } from '../texts/index.js';
import { openLayer } from './back-button.js';
import { all, byId, setExpanded, setPressed, showToast } from './dom.js';

const DEFAULT_AMBIENCE = 'kop';

export class SoundMenu {
  menu = byId('sound-menu');
  button = byId('open-sound-menu');

  constructor(game, { onOpen }) {
    this.game = game;
    this.button.onclick = () => {
      onOpen();
      this.toggle(this.menu.hidden);
    };
    for (const option of all('[data-sound]')) {
      option.onclick = () => this.choose(option.dataset.sound);
    }
    byId('volume').oninput = (event) => game.sound.setVolume(Number(event.target.value));
    byId('test-goal-sound').onclick = async () => {
      if (!game.sound.isOn) await this.choose(DEFAULT_AMBIENCE);
      game.sound.playGoal();
      game.hype = 1;
    };
  }

  toggle(isOpen) {
    if (isOpen === !this.menu.hidden) return;
    if (isOpen) this.leave = openLayer(() => this.close());
    else this.leave();
    this.menu.hidden = !isOpen;
    setExpanded(this.button, isOpen);
  }

  close() {
    this.toggle(false);
  }

  /** `ambience` is a key of the sound engine, or '' for silence. */
  async choose(ambience) {
    for (const option of all('[data-sound]')) {
      setPressed(option, option.dataset.sound === ambience);
    }
    setPressed(this.button, ambience !== '');
    storage.set(STORAGE.sound, ambience);
    try {
      await this.game.sound.setAmbience(ambience || null);
    } catch {
      showToast(t('sounds.blocked'));
    }
  }

  get lastAmbience() {
    return storage.get(STORAGE.sound) ?? DEFAULT_AMBIENCE;
  }

  /** Downloads the recordings once the game is visible, unless the visitor chose silence. */
  preload() {
    if (this.lastAmbience) this.game.sound.preload();
  }

  /** Browsers only allow sound after a click: called when the visitor enters. */
  startLastAmbience() {
    this.choose(this.lastAmbience);
  }
}
