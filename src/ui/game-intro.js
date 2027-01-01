import { STORAGE, storage } from '../app/environment.js';
import { byId, openSheet, setUpSheet } from './dom.js';

/** Explains the game in a few lines: once at the first visit, then from the season menu. */
export class GameIntro {
  sheet = byId('game-intro');

  constructor({ supporter, installation }) {
    Object.assign(this, { supporter, installation });
    setUpSheet(this.sheet);
    byId('open-game-intro').onclick = () => openSheet(this.sheet);
  }

  /**
   * Not for a player who has a card, who follows a link, or who has just installed the game on an
   * iPhone: they saw it in the browser, and another sheet helps them to find their card.
   */
  get isNeeded() {
    if (storage.get(STORAGE.gameIntro) || this.supporter.card) return false;
    return !location.hash && !this.installation.isNewOnApple;
  }

  /** Call it before the links in the address are read. */
  start() {
    if (!this.isNeeded) return;
    storage.set(STORAGE.gameIntro, '1');
    openSheet(this.sheet);
  }
}
