import { onLanguageChange, t } from '../texts/index.js';
import { all, byId, openSheet, showToast } from './dom.js';

const LINK_NAME = 'ouvrir';
/** Views of the season menu that a reminder can open. The names are written by the server. */
const VIEWS = { hebdo: 'weekly', votes: 'votes', classement: 'ranking' };
/** Answers after the player asked for the reminders. */
const ANSWERS = { on: 'reminders.on', blocked: 'reminders.blocked', off: 'reminders.notAllowed' };
const FAILURES = { unreachable: 'connection.unreachable', push: 'reminders.notSent' };
const HINTS = { install: 'reminders.installFirst', blocked: 'reminders.blocked' };

/** Asks the player for the reminders, shows them in the settings, and opens the ones touched. */
export class ReminderSettings {
  sheet = byId('reminder-sheet');
  tick = byId('receive-reminders');

  constructor({ reminders, supporter, invitation, seasonMenu, viewer }) {
    Object.assign(this, { reminders, supporter, invitation, seasonMenu, viewer });
    this.tick.onchange = () => this.change(this.tick.checked);
    byId('accept-reminders').onclick = () => this.accept();
    byId('install-for-reminders').onclick = () => invitation.install();
    byId('refuse-reminders').onclick = () => this.sheet.close();
    this.sheet.onclick = (event) => {
      if (event.target === this.sheet) this.sheet.close();
    };
    // Escape closes the sheet only.
    this.sheet.onkeydown = (event) => event.stopPropagation();
    reminders.addEventListener('change', () => this.show());
    supporter.addEventListener('change', () => this.show());
    onLanguageChange(() => this.show());
    seasonMenu.menu.addEventListener('viewshown', () => this.show());
    // The player may come back from the settings of the phone.
    document.addEventListener('visibilitychange', () => this.show());
    this.show();
  }

  start() {
    this.reminders.renew();
    this.openLink(location.hash);
    addEventListener('hashchange', () => this.openLink(location.hash));
    if (!navigator.serviceWorker) return;
    navigator.serviceWorker.onmessage = ({ data }) => this.openLink(new URL(data.address).hash);
  }

  show() {
    const { state } = this.reminders;
    byId('reminder-setting').hidden = !this.supporter.card || state === 'unavailable';
    this.tick.checked = state === 'on';
    this.tick.disabled = state in HINTS;
    const hint = byId('reminder-hint');
    hint.textContent = t(HINTS[state] ?? 'reminders.moments');
    hint.classList.toggle('is-warning', state in HINTS);
    byId('install-for-reminders').hidden = state !== 'install';
  }

  async change(isWanted) {
    const { reminders } = this;
    this.tick.disabled = true;
    try {
      if (!isWanted) {
        await reminders.turnOff();
        return;
      }
      await reminders.turnOn();
      showToast(t(ANSWERS[reminders.state]));
    } catch (error) {
      showToast(t(FAILURES[error.code] ?? 'reminders.failed'));
    } finally {
      this.show();
    }
  }

  /** After a tifo was sent. Returns false when the player was already asked, or cannot have them. */
  ask() {
    const { reminders } = this;
    if (!reminders.canAsk) return false;
    const mustInstall = reminders.state === 'install';
    byId('reminder-reason').textContent = t(
      mustInstall ? 'reminders.installFirst' : 'reminders.reason',
    );
    byId('accept-reminders').textContent = t(mustInstall ? 'install.menu' : 'reminders.accept');
    // Whatever closes the sheet, it does not come back.
    reminders.choose('off');
    openSheet(this.sheet);
    return true;
  }

  accept() {
    this.sheet.close();
    if (this.reminders.state === 'install') this.invitation.install();
    else this.change(true);
  }

  /** Opens the view named in the link of a reminder. */
  openLink(hash) {
    const [name, value] = hash.slice(1).split('=');
    if (name !== LINK_NAME) return;
    if (location.hash === hash) {
      history.replaceState(history.state, '', location.pathname + location.search);
    }
    if (!Object.hasOwn(VIEWS, value)) return;
    for (const dialog of all('dialog[open]')) dialog.close();
    this.viewer.close();
    this.seasonMenu.open();
    this.seasonMenu.show(this.supporter.card ? VIEWS[value] : 'connection');
  }
}
