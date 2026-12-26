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
    for (const id of ['close-season-menu', 'close-season-menu-from-settings']) {
      byId(id).onclick = () => this.close();
    }
    byId('open-settings').onclick = () => {
      this.showSettings(true);
      byId('close-settings').focus();
    };
    byId('close-settings').onclick = () => {
      this.showSettings(false);
      byId('open-settings').focus();
    };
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
    this.showSettings(false);
    this.menu.hidden = false;
    for (const button of this.openButtons) setExpanded(button, true);
    byId('close-season-menu').focus();
  }

  showSettings(isShown) {
    byId('season-home').hidden = isShown;
    byId('settings').hidden = !isShown;
  }

  close() {
    if (!this.isOpen) return;
    this.menu.hidden = true;
    for (const button of this.openButtons) setExpanded(button, false);
    this.opener.focus();
    this.opener = null;
  }
}
