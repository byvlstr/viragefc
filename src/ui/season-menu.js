import { all, byId, setExpanded } from './dom.js';

/** Menu of the season. What is not ready yet is greyed out in the page. */
export class SeasonMenu {
  menu = byId('season-menu');
  openButtons = all('[data-open-season]');
  opener = null;

  /** `onCreate` opens the studio, from any screen. */
  constructor({ onOpen, onCreate }) {
    this.onOpen = onOpen;
    for (const button of this.openButtons) {
      button.onclick = () => (this.isOpen ? this.close() : this.open(button));
    }
    byId('close-season-menu').onclick = () => this.close();
    byId('open-creation').onclick = () => {
      this.close();
      onCreate();
    };
  }

  get isOpen() {
    return !this.menu.hidden;
  }

  open(opener) {
    this.onOpen();
    this.opener = opener;
    this.menu.hidden = false;
    for (const button of this.openButtons) setExpanded(button, true);
    byId('close-season-menu').focus();
  }

  close() {
    if (!this.isOpen) return;
    this.menu.hidden = true;
    for (const button of this.openButtons) setExpanded(button, false);
    this.opener.focus();
    this.opener = null;
  }
}
