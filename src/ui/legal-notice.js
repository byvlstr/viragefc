import { all, byId } from './dom.js';

/** Legal notice and privacy, over everything else. */
export class LegalNotice {
  dialog = byId('legal-notice');

  constructor() {
    for (const button of all('[data-open-legal]')) button.onclick = () => this.dialog.showModal();
    byId('close-legal-notice').onclick = () => this.dialog.close();
    // The dialog has no padding: a click on itself is a click beside its content.
    this.dialog.onclick = (event) => {
      if (event.target === this.dialog) this.dialog.close();
    };
    // Escape closes the dialog only, not the menu under it.
    this.dialog.onkeydown = (event) => event.stopPropagation();
  }

  get isOpen() {
    return this.dialog.open;
  }
}
