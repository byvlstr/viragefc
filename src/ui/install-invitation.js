import { Installation } from '../app/installation.js';
import { formatCode, readCode } from '../app/supporter.js';
import { t } from '../texts/index.js';
import { openLayer } from './back-button.js';
import { all, byId, showToast } from './dom.js';

/** Opens a sheet at the bottom of the screen, that the back button and a click beside it close. */
function openSheet(dialog) {
  dialog.showModal();
  const leave = openLayer(() => dialog.close());
  dialog.addEventListener('close', leave, { once: true });
}

/** Invites players to install the game: welcome screen, new card, and season menu. */
export class InstallInvitation {
  installation = new Installation();
  steps = byId('install-steps');
  welcome = byId('install-welcome');

  constructor({ connection, supporter, seasonMenu }) {
    Object.assign(this, { connection, supporter, seasonMenu });
    for (const button of all('[data-install]')) button.onclick = () => this.install();
    byId('refuse-install').onclick = () => this.installation.refuse();
    byId('copy-install-code').onclick = () => this.copyCode();
    byId('paste-install-code').onclick = () => this.pasteCode();
    byId('install-without-card').onclick = () => this.openConnection();
    for (const dialog of [this.steps, this.welcome]) {
      dialog.querySelector('[data-close-sheet]').onclick = () => dialog.close();
      dialog.onclick = (event) => {
        if (event.target === dialog) dialog.close();
      };
      // Escape closes the sheet only, not the menu under it.
      dialog.onkeydown = (event) => event.stopPropagation();
    }
    this.installation.addEventListener('change', () => this.show());
    this.show();
  }

  show() {
    const { way, isInvited } = this.installation;
    byId('open-install').hidden = !way;
    byId('install-strip').hidden = !isInvited;
    byId('intro').classList.toggle('has-strip', isInvited);
    // A new card is then shown with the invitation.
    this.connection.invitesToInstall = Boolean(way);
  }

  /** At the first opening on an iPhone, helps to find the card again. */
  start() {
    if (!this.installation.isNewOnApple || this.supporter.card) return;
    this.installation.welcome();
    openSheet(this.welcome);
  }

  install() {
    const { way } = this.installation;
    if (way === 'window') {
      this.installation.openWindow();
      return;
    }
    if (!way) return;
    byId('copy-install-step').hidden = way !== 'apple' || !this.supporter.card;
    for (const step of all('[data-install-way]', this.steps)) {
      step.hidden = step.dataset.installWay !== way;
    }
    openSheet(this.steps);
  }

  async copyCode() {
    try {
      await navigator.clipboard.writeText(formatCode(this.supporter.card.code));
      byId('copy-install-code').textContent = t('install.copied');
    } catch {
      showToast(t('card.notCopied'));
    }
  }

  openConnection(text = '') {
    this.welcome.close();
    this.seasonMenu.open();
    this.seasonMenu.show('connection');
    byId('card-code').value = text;
  }

  async pasteCode() {
    let text = '';
    try {
      text = await navigator.clipboard.readText();
    } catch {
      // Refused: the player pastes the code in the form.
    }
    this.openConnection(text.slice(0, 200));
    if (readCode(text)) byId('use-card').requestSubmit();
  }
}
