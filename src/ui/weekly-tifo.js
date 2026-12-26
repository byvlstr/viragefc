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

  /** `onCompose` closes the menu and leaves the welcome screen. */
  constructor(game, { contest, supporter, seasonMenu, studio, onCompose }) {
    Object.assign(this, { game, contest, supporter, seasonMenu, studio, onCompose });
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
    if (this.isComposing && !contest.isOpen) this.stopComposing();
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
    this.isComposing = true;
    this.showSendButtons();
    await this.loadSent();
    await studio.setPixelized(true);
    studio.open();
    // The home stand is the one of the card.
    studio.aimAt(`s${STADIUMS[stadium].homeSide}`, { turnsCamera: true });
  }

  /** Opens the tifo sent from another device. On this one, the last changes are kept. */
  async loadSent() {
    const { sentAt } = this.contest.week;
    if (!sentAt || sentAt === storage.get(STORAGE.sentTifo)) return;
    try {
      this.studio.loadTifo(JSON.parse(await this.contest.readSent()));
      storage.set(STORAGE.sentTifo, sentAt);
    } catch {
      showToast(t('connection.unreachable'));
    }
  }

  stopComposing() {
    if (!this.isComposing) return;
    this.isComposing = false;
    this.studio.setPixelized(false);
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
      storage.set(STORAGE.sentTifo, sentAt);
      this.studio.close();
      // Before the message: the picture stops the page for a moment.
      const photo = takeCardPhoto(game);
      showToast(t('weekly.sent'));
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
