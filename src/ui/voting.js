import { Votes } from '../app/votes.js';
import { currentLanguage, onLanguageChange, t } from '../texts/index.js';
import { all, byId, createElement, showToast } from './dom.js';
import { setMessageIcon } from './message-icon.js';

const MINUTE = 60_000;
/** Messages of the server, by code of error. */
const ERRORS = {
  closed: 'votes.closed',
  stadium: 'weekly.update',
  code: 'connection.unknownCode',
};

const formatMoment = (date) =>
  new Date(date).toLocaleString(currentLanguage(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/** The marks given to the tifos of the others: their screen in the season menu, and the stars. */
export class Voting {
  isBusy = false;
  stars = all('#vote-stars input');

  constructor({ contest, seasonMenu, viewer, reportSheet }) {
    Object.assign(this, { contest, seasonMenu, viewer, reportSheet });
    this.votes = new Votes(contest);
    seasonMenu.menu.addEventListener('viewshown', ({ detail }) => {
      if (detail === 'votes') this.prepare();
    });
    byId('retry-votes').onclick = () => this.prepare();
    for (const star of this.stars) star.onchange = () => this.showStars();
    byId('vote-form').onsubmit = (event) => {
      event.preventDefault();
      this.send({ stars: this.chosenStars });
    };
    byId('start-votes').onclick = () => this.start();
    contest.addEventListener('change', () => this.showSummary());
    onLanguageChange(() => this.showSummary());
    setInterval(() => this.showSummary(), MINUTE / 2);
    this.showSummary();
  }

  /* ---- Season menu ---- */

  showSummary() {
    const summary = byId('votes-summary');
    const { week, match, isOpen } = this.contest;
    const { done, total } = week?.votes ?? {};
    const left = total - done;
    summary.classList.toggle('is-waiting', left > 0 && !isOpen);
    if (!week) summary.textContent = t('votes.details');
    else if (!match) summary.textContent = t('weekly.break');
    else if (isOpen) summary.textContent = t('votes.opensAtKickOff');
    else if (left > 0) summary.textContent = t(left > 1 ? 'votes.left' : 'votes.oneLeft', { left });
    else if (total === 0) summary.textContent = t('votes.none');
    else summary.textContent = t(total ? 'votes.done' : 'votes.open');
  }

  /** Shows one of the messages of the screen: an icon, a title, a date and an explanation. */
  showMessage({ icon, title, date = '', details = '', canRetry = false, canStart = false }) {
    setMessageIcon('votes-icon', icon);
    byId('votes-title').textContent = title;
    byId('votes-date').textContent = date;
    byId('votes-details').textContent = details;
    byId('retry-votes').hidden = !canRetry;
    byId('start-votes').hidden = !canStart;
  }

  /** Goes straight to the next tifo, or says why there is none. */
  async prepare() {
    const { contest } = this;
    this.showMessage({ title: '', details: t('votes.loading') });
    await contest.refresh();
    if (!contest.week) this.showProblem();
    else if (!contest.match) {
      this.showMessage({
        icon: 'ball',
        title: t('weekly.break'),
        details: t('weekly.breakDetails'),
      });
    } else if (contest.isOpen) {
      this.showMessage({
        icon: 'whistle',
        title: t('votes.waiting'),
        date: formatMoment(contest.match.kickOff),
        details: t('votes.waitingDetails'),
      });
    } else await this.find();
  }

  async find() {
    let current;
    try {
      current = await this.votes.next();
    } catch (error) {
      this.showProblem(error);
      return;
    }
    if (current.tifo) {
      // Else the player has already left this screen.
      if (!this.seasonMenu.isOpen || byId('votes').hidden) return;
      if (current.done) this.start();
      else this.showRules(current);
      return;
    }
    const date = t('votes.closing', { date: formatMoment(this.contest.week.end) });
    if (current.done)
      this.showMessage({
        icon: 'check',
        title: t('votes.thanks'),
        date,
        details: t('votes.results'),
      });
    else
      this.showMessage({
        icon: 'seat',
        title: t('votes.none'),
        date,
        details: t('votes.noneDetails'),
      });
  }

  /** Before the first mark: what the votes change for the tifo of the player. */
  showRules({ total }) {
    let rules = 'votes.waitingDetails';
    if (this.contest.week.sentAt) rules = total > 1 ? 'votes.rules' : 'votes.oneRule';
    this.showMessage({
      icon: 'star',
      title: t(total > 1 ? 'votes.left' : 'votes.oneLeft', { left: total }),
      date: t('votes.closing', { date: formatMoment(this.contest.week.end) }),
      details: t(rules, { total, minimum: Math.ceil(total / 2) }),
      canStart: true,
    });
  }

  showProblem(error) {
    const details = t(ERRORS[error?.code] ?? 'connection.unreachable');
    this.showMessage({ icon: 'floodlight', title: '', details, canRetry: true });
  }

  /* ---- Stars ---- */

  get chosenStars() {
    return Number(this.stars.find((star) => star.checked)?.value ?? 0);
  }

  showStars() {
    const { chosenStars } = this;
    for (const star of this.stars) {
      star.parentElement.classList.toggle('is-on', Number(star.value) <= chosenStars);
    }
    byId('send-vote').disabled = this.isBusy || !chosenStars;
  }

  setBusy(isBusy) {
    this.isBusy = isBusy;
    for (const star of this.stars) star.disabled = isBusy;
    byId('report-tifo').disabled = isBusy;
    byId('replay-raise').disabled = isBusy;
    this.showStars();
  }

  start() {
    this.viewer.open({
      title: t('season.votes'),
      form: 'vote-form',
      onReport: () => this.reportSheet.open('votes', () => this.send({ isReport: true })),
      onClose: () => {
        const { tifo, done } = this.votes.current;
        this.reportSheet.close();
        if (tifo && done) showToast(t('votes.comeBack'));
      },
    });
    this.showTifo();
  }

  /** Progress at the top of the screen, as in a story. */
  showProgress() {
    const { done, total } = this.votes.current;
    const { home, away } = this.contest.match;
    byId('viewer-name').textContent = `${home} – ${away}`;
    byId('viewer-count').textContent = t('votes.count', { number: done + 1, total });
    byId('viewer-steps').replaceChildren(
      ...Array.from({ length: total }, (_, index) =>
        createElement('span', { className: index < done ? 'is-done' : '' }),
      ),
    );
  }

  async showTifo() {
    for (const star of this.stars) star.checked = false;
    this.setBusy(true);
    this.showProgress();
    try {
      await this.viewer.show(this.votes.current.stadium, () => this.votes.readTifo());
    } catch (error) {
      showToast(t(ERRORS[error.code] ?? 'connection.unreachable'));
      this.viewer.close();
    } finally {
      this.setBusy(false);
    }
  }

  async send(vote) {
    if (this.isBusy) return;
    this.setBusy(true);
    try {
      const { tifo } = await this.votes.vote(vote);
      if (vote.isReport) showToast(t('votes.reported'));
      if (!this.viewer.isOpen) return;
      if (tifo) await this.showTifo();
      else this.finish();
    } catch (error) {
      showToast(t(ERRORS[error.code] ?? 'connection.unreachable'));
      if (error.code === 'closed') this.viewer.close();
    } finally {
      this.setBusy(false);
    }
  }

  finish() {
    this.viewer.close();
    this.seasonMenu.open();
    this.seasonMenu.show('votes');
  }
}
