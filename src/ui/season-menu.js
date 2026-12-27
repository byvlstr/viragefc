import { openLayer } from './back-button.js';
import { all, byId, setExpanded } from './dom.js';

/** Views of the menu, and the button that leads to each one. */
const VIEWS = {
  settings: 'open-settings',
  connection: 'open-connection',
  weekly: 'open-weekly',
  votes: 'open-votes',
  ranking: 'open-ranking',
  card: 'open-card',
  /** Shown after the creation of a card. */
  newCard: null,
};

/** Menu of the season. What is not ready yet is greyed out in the page. */
export class SeasonMenu {
  menu = byId('season-menu');
  openButtons = all('[data-open-season]');
  opener = null;
  /** Say to the back button that the menu, or its view, is closed. */
  leaveMenu = null;
  leaveView = null;

  /** `onCreate` opens the studio, from any screen. `onShow` receives the name of each new view. */
  constructor({ onOpen, onCreate }) {
    this.onOpen = onOpen;
    for (const button of this.openButtons) {
      button.onclick = () => (this.isOpen ? this.close() : this.open(button));
    }
    for (const button of all('[data-season-close]')) button.onclick = () => this.close();
    for (const button of all('[data-season-back]')) button.onclick = () => this.show(null);
    for (const [view, id] of Object.entries(VIEWS)) {
      if (id) byId(id).onclick = () => this.show(view);
    }
    byId('open-creation').onclick = () => {
      this.close();
      onCreate();
    };
  }

  get isOpen() {
    return !this.menu.hidden;
  }

  open(opener = this.openButtons.find((button) => button.offsetParent)) {
    this.onOpen();
    this.opener = opener;
    if (!this.isOpen) this.leaveMenu = openLayer(() => this.close());
    this.menu.hidden = false;
    this.show(null);
    for (const button of this.openButtons) setExpanded(button, true);
  }

  /** `view`: a key of VIEWS, or null for the menu itself. */
  show(view) {
    const previous = Object.keys(VIEWS).find((name) => !byId(name).hidden);
    byId('season-home').hidden = view !== null;
    for (const name of Object.keys(VIEWS)) byId(name).hidden = name !== view;
    if (view && !previous) this.leaveView = openLayer(() => this.show(null));
    if (!view) this.leaveView?.();
    this.menu.scrollTop = 0;
    const opener = VIEWS[previous] && byId(VIEWS[previous]);
    if (view) byId(view).querySelector('.panel-header button').focus();
    else if (opener?.offsetParent) opener.focus();
    else byId('season-home').querySelector('[data-season-close]').focus();
    this.menu.dispatchEvent(new CustomEvent('viewshown', { detail: view }));
  }

  close() {
    if (!this.isOpen) return;
    this.show(null);
    this.menu.hidden = true;
    this.leaveMenu();
    for (const button of this.openButtons) setExpanded(button, false);
    this.opener?.focus();
    this.opener = null;
  }
}
