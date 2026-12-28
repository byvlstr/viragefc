import { takeCardPhoto } from '../app/card-photo.js';
import { STORAGE, storage } from '../app/environment.js';
import { STADIUMS } from '../stadiums/index.js';
import { cityName, currentLanguage, onLanguageChange, t } from '../texts/index.js';
import { byId, showToast } from './dom.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Messages of the server, by code of error. */
const ERRORS = { closed: 'weekly.closed', tifo: 'weekly.empty', code: 'connection.unknownCode' };

/** The tifo of the week: its screen in the season menu, and the button that sends it. */
export class WeeklyTifo {
  isSending = false;
  /** The player came to compose for the contest: the send buttons are shown. */
  isComposing = false;

  /**
   * `onCompose` closes the menu and leaves the welcome screen. `onSent` can answer the player, and
   * then returns true.
   */
  constructor(game, { contest, supporter, seasonMenu, studio, onCompose, onSent }) {
    Object.assign(this, { game, contest, supporter, seasonMenu, studio, onCompose, onSent });
    this.sendButtons = [byId('send-tifo'), byId('send-from-studio')];
    byId('compose-weekly').onclick = () => this.compose();
    byId('retry-week').onclick = () => contest.refresh();
    for (const button of this.sendButtons) button.onclick = () => this.send();
    seasonMenu.menu.addEventListener('viewshown', () => {
      if (supporter.card) contest.refresh();
    });
    contest.addEventListener('change', () => this.show());
    supporter.addEventListener('change', () => {
      if (!supporter.card) this.stopComposing();
      else if (seasonMenu.isOpen) contest.refresh();
    });
    game.addEventListener('loaded', () => {
      if (game.world.key !== contest.match?.stadium) this.stopComposing();
    });
    onLanguageChange(() => this.show());
    setInterval(() => this.show(), MINUTE / 2);
    this.show();
  }

  /* ---- Screen ---- */

  show() {
    const { contest } = this;
    const { week, match } = contest;
    const isBroken = !week && contest.hasFailed;
    byId('weekly-loading').hidden = Boolean(week) || isBroken;
    byId('weekly-error').hidden = !isBroken;
    byId('weekly-break').hidden = !week || Boolean(match);
    byId('weekly-match').hidden = !match;
    byId('weekly-summary').textContent = this.summary;
    if (this.isComposing && !contest.isOpen) {
      this.stopComposing();
      showToast(t('weekly.closed'));
    }
    if (!match) return;

    byId('weekly-league').textContent = t(`leagues.${match.league}`);
    byId('weekly-home').textContent = match.home;
    byId('weekly-away').textContent = match.away;
    byId('weekly-date').textContent = this.kickOffText;
    byId('weekly-stadium').textContent = t('weekly.stadium', {
      city: cityName(STADIUMS[match.stadium]),
    });
    byId('weekly-left').textContent = contest.isOpen
      ? t('weekly.left', { time: this.timeLeftText })
      : t('weekly.closed');
    byId('weekly-sent').hidden = !week.sentAt;
    byId('weekly-votes').hidden = contest.isOpen;
    const button = byId('compose-weekly');
    button.hidden = !contest.isOpen;
    button.textContent = t(week.sentAt ? 'weekly.edit' : 'weekly.compose');
  }

  get summary() {
    const { week, match } = this.contest;
    if (!week) return t('weekly.title');
    return match ? `${match.home} – ${match.away}` : t('weekly.break');
  }

  get kickOffText() {
    return new Date(this.contest.match.kickOff).toLocaleString(currentLanguage(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  get timeLeftText() {
    const { timeLeft } = this.contest;
    const days = Math.floor(timeLeft / DAY);
    const hours = Math.floor((timeLeft % DAY) / HOUR);
    const minutes = Math.max(1, Math.floor((timeLeft % HOUR) / MINUTE));
    if (days) return t(hours ? 'weekly.daysLeft' : 'weekly.onlyDaysLeft', { days, hours });
    return hours ? t('weekly.hoursLeft', { hours, minutes }) : t('weekly.minutesLeft', { minutes });
  }

  /* ---- Composing ---- */

  async compose() {
    const { game, contest, studio } = this;
    const { stadium } = contest.match;
    if (!Object.hasOwn(STADIUMS, stadium)) {
      showToast(t('weekly.update'));
      return;
    }
    this.onCompose();
    if (game.world.key !== stadium) await game.reloadStadium(stadium);
    try {
      await this.openTifo();
    } catch {
      game.switchTifo(null);
      showToast(t('connection.unreachable'));
      return;
    }
    this.isComposing = true;
    this.showSendButtons();
    studio.setTitle('season.tifo');
    await studio.setPixelized(true);
    studio.open();
    // The home stand is the one of the card.
    studio.aimAt(`s${STADIUMS[stadium].homeSide}`, { turnsCamera: true });
  }

  /**
   * Shows the tifo of the contest, apart from the one of the creation mode: the last changes made on
   * this device, else the tifo that was sent, else the one of the stadium.
   */
  async openTifo() {
    const { game, contest, studio } = this;
    const { name, sentAt } = contest.week;
    const owner = this.readOwner();
    const isDraft = owner?.week === name && owner.card === this.supporter.card.number;
    if (!isDraft) {
      if (game.contestPlace) game.switchTifo(null);
      storage.remove(STORAGE.weeklyTifo);
    }
    game.switchTifo(STORAGE.weeklyTifo);
    // Sent since then from another device: it replaces the draft of this one.
    if (sentAt && !(isDraft && owner.sentAt === sentAt)) {
      studio.loadTifo(JSON.parse(await contest.readSent()));
      game.world.tifo.history = [];
    }
    this.saveOwner(sentAt);
  }

  readOwner() {
    try {
      return JSON.parse(storage.get(STORAGE.weeklyOwner));
    } catch {
      return null;
    }
  }

  saveOwner(sentAt) {
    const owner = { week: this.contest.week.name, card: this.supporter.card.number, sentAt };
    storage.set(STORAGE.weeklyOwner, JSON.stringify(owner));
  }

  /** Back to the tifo of the creation mode. */
  stopComposing() {
    if (!this.isComposing) return;
    this.isComposing = false;
    this.studio.setPixelized(false);
    this.studio.setTitle('studio.title');
    this.game.switchTifo(null);
    this.showSendButtons();
  }

  showSendButtons() {
    for (const button of this.sendButtons) button.hidden = !this.isComposing;
  }

  async send() {
    if (this.isSending) return;
    this.isSending = true;
    for (const button of this.sendButtons) button.disabled = true;
    try {
      const { game, contest } = this;
      const sentAt = await contest.send(game.world.tifo.toJSON());
      this.saveOwner(sentAt);
      this.studio.close();
      // Before the message: the picture stops the page for a moment.
      const photo = takeCardPhoto(game);
      if (!this.onSent()) showToast(t('weekly.sent'));
      // The tifo is safe: a problem with the picture of the card does not matter.
      await this.supporter.savePhoto(photo).catch(() => {});
    } catch (error) {
      showToast(t(ERRORS[error.code] ?? 'connection.unreachable'));
      if (error.code === 'closed') this.stopComposing();
    } finally {
      this.isSending = false;
      for (const button of this.sendButtons) button.disabled = false;
    }
  }
}
