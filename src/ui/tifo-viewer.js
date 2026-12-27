import { STADIUMS } from '../stadiums/index.js';
import { openLayer } from './back-button.js';
import { byId } from './dom.js';

/**
 * Shows the tifo of someone else in the stadium, between a bar at the top and a panel at the bottom.
 * The visitor walks, flies and sits as usual. Their own tifo comes back at the end.
 */
export class TifoViewer {
  top = byId('viewer-top');
  bottom = byId('viewer-bottom');
  isOpen = false;
  leaveLayer = null;
  onClose = null;
  onReport = null;

  /** `enter` closes the menus and leaves the welcome screen. */
  constructor(game, { enter }) {
    Object.assign(this, { game, enter });
    byId('close-viewer').onclick = () => this.close();
    byId('report-tifo').onclick = () => this.onReport();
    byId('replay-raise').onclick = () => game.raiseTifo('lr');
    // The views and the joystick stay above the panel, whatever its height.
    new ResizeObserver(() => {
      const { style } = document.documentElement;
      style.setProperty('--viewer-top', `${this.top.offsetHeight}px`);
      style.setProperty('--viewer-bottom', `${this.bottom.offsetHeight}px`);
    }).observe(this.bottom);
  }

  setTitle(title) {
    this.top.querySelector('h2').textContent = title;
  }

  /**
   * `form`: id of the part of the panel to show. `onClose` is called however it is closed. Without
   * `onReport`, nothing can be reported.
   */
  open({ title, form, onClose, onReport = null }) {
    this.enter();
    this.isOpen = true;
    this.onClose = onClose;
    this.onReport = onReport;
    this.setTitle(title);
    for (const element of this.bottom.querySelectorAll('form'))
      element.hidden = element.id !== form;
    byId('report-tifo').hidden = !onReport;
    this.top.hidden = false;
    this.bottom.hidden = false;
    document.body.classList.add('is-viewing');
    this.leaveLayer = openLayer(() => this.close());
  }

  /** `read` returns the promise of the file of the tifo. */
  async show(stadium, read) {
    const { game } = this;
    if (!Object.hasOwn(STADIUMS, stadium)) {
      throw Object.assign(new Error('Unknown stadium'), { code: 'stadium' });
    }
    if (game.world.key !== stadium) await game.reloadStadium(stadium);
    const file = await read();
    if (!this.isOpen) return;
    game.showGuestTifo(file);
    game.showView('pitch');
    game.raiseTifo('lr');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.leaveLayer();
    this.top.hidden = true;
    this.bottom.hidden = true;
    document.body.classList.remove('is-viewing');
    this.game.hideGuestTifo();
    this.onClose();
  }
}
