import { Ranking } from '../app/ranking.js';
import { STADIUMS } from '../stadiums/index.js';
import { cityName, currentLanguage, onLanguageChange, t } from '../texts/index.js';
import { all, byId, createElement, setPressed, showToast } from './dom.js';
import { setMessageIcon } from './message-icon.js';

const ADDRESS = 'https://viragefc.com';
const STAR = 'M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7z';

/** Icons of the reasons why a tifo is not ranked. */
const REASONS = { votes: 'flag', noVote: 'seat', paused: 'yellowCard', removed: 'redCard' };

const formatStars = (average) =>
  average.toLocaleString(currentLanguage(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** A stadium can be newer than the page. */
const cityOf = (key) => (STADIUMS[key] ? cityName(STADIUMS[key]) : '');
const ending = (rank) => t(rank === 1 ? 'ranking.first' : 'ranking.nth');

function createStar() {
  const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  star.setAttribute('viewBox', '0 0 24 24');
  star.setAttribute('aria-hidden', 'true');
  star.setAttribute('class', 'star');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', STAR);
  star.append(path);
  return star;
}

const createStars = (average) =>
  createElement('span', { className: 'stars', children: [formatStars(average), createStar()] });
const createRank = (rank) =>
  createElement('span', { children: [`${rank}`, createElement('sup', { text: ending(rank) })] });
const createFact = (value, label) =>
  createElement('div', {
    children: [createElement('b', { children: [value] }), createElement('span', { text: label })],
  });
const countVotes = (marks) => t(marks > 1 ? 'ranking.marks' : 'ranking.oneMark', { marks });

/** The results in the season menu, then the ranked tifos in their stadium. */
export class RankingView {
  period = 'week';
  isBusy = false;
  place = 0;

  constructor({ contest, seasonMenu, viewer, reportSheet }) {
    Object.assign(this, { contest, seasonMenu, viewer, reportSheet });
    this.ranking = new Ranking(contest);
    seasonMenu.menu.addEventListener('viewshown', ({ detail }) => {
      if (detail === 'ranking') this.prepare();
    });
    byId('retry-ranking').onclick = () => this.prepare();
    byId('show-ranking').onclick = () => this.showLists();
    byId('show-mine').onclick = () => this.showMine();
    byId('share-result').onclick = () => this.share();
    for (const button of all('#ranking-periods button')) {
      button.onclick = () => {
        this.period = button.dataset.period;
        this.showLists();
      };
    }
    byId('ranking-form').onsubmit = (event) => event.preventDefault();
    byId('previous-ranked').onclick = () => this.visit(this.place - 1);
    byId('next-ranked').onclick = () => this.visit(this.place + 1);
    contest.addEventListener('change', () => this.showSummary());
    onLanguageChange(() => this.showSummary());
    this.showSummary();
  }

  showSummary() {
    const summary = byId('ranking-summary');
    const { week, match } = this.contest;
    const { hasNews } = this.ranking;
    summary.classList.toggle('is-waiting', hasNews);
    if (hasNews) summary.textContent = t('ranking.news');
    else if (match) {
      const date = new Date(week.end).toLocaleString(currentLanguage(), {
        weekday: 'long',
        hour: '2-digit',
        minute: '2-digit',
      });
      summary.textContent = t('ranking.next', { date });
    } else summary.textContent = t('ranking.details');
  }

  /** `part`: the one of the three parts of the screen to show. */
  showPart(part) {
    for (const name of ['message', 'mine', 'lists']) byId(`ranking-${name}`).hidden = name !== part;
    this.seasonMenu.menu.scrollTop = 0;
  }

  showMessage({ icon, title = '', details, canRetry = false }) {
    setMessageIcon('ranking-icon', icon);
    byId('ranking-title').textContent = title;
    byId('ranking-details').textContent = details;
    byId('retry-ranking').hidden = !canRetry;
    this.showPart('message');
  }

  async prepare() {
    this.showMessage({ details: t('ranking.loading') });
    try {
      await this.ranking.refresh();
    } catch {
      this.showMessage({
        icon: 'floodlight',
        details: t('connection.unreachable'),
        canRetry: true,
      });
      return;
    }
    const { week, mine } = this.ranking.data;
    if (!week) {
      this.showMessage({
        icon: 'trophy',
        title: t('ranking.empty'),
        details: t('ranking.emptyDetails'),
      });
    } else if (mine && this.ranking.hasNews) this.showMine();
    else this.showLists();
  }

  showMatch(id) {
    const { home, away } = this.ranking.data.week;
    byId(id).textContent = home ? `${home} – ${away}` : '';
  }

  /** The picture appears when it has been received. */
  async showPicture(image, tifo) {
    try {
      image.src = await this.ranking.readPicture(tifo);
      image.hidden = false;
    } catch {
      image.hidden = true;
    }
  }

  /* ---- Result of the player ---- */

  showMine() {
    const { mine, week, season } = this.ranking.data;
    const isRanked = mine.state === 'ranked';
    this.showMatch('mine-match');
    byId('ranking-mine').classList.toggle('message', !isRanked);
    setMessageIcon('mine-icon', REASONS[mine.state]);
    const image = byId('mine-picture');
    image.hidden = true;
    if (mine.hasPhoto) this.showPicture(image, mine.tifo);
    const line = week.list.find(({ isMine }) => isMine);
    const rank = byId('mine-rank');
    rank.hidden = !isRanked;
    byId('mine-facts').hidden = !isRanked;
    byId('share-result').hidden = !isRanked;
    byId('mine-title').textContent = isRanked ? '' : t('ranking.notRanked');
    if (isRanked) {
      rank.replaceChildren(
        createElement('b', { children: [createRank(line.rank)] }),
        createElement('span', { text: t('ranking.outOf', { total: week.list.length }) }),
      );
      const place = season.list.find(({ isMine }) => isMine).rank;
      byId('mine-facts').replaceChildren(
        createFact(createStars(mine.average), countVotes(mine.marks)),
        createFact(`+${mine.points}`, t('ranking.points')),
        createFact(createRank(place), t('ranking.ofSeason')),
      );
    }
    const { done, target, minimum } = mine;
    const reason = isRanked && done < target ? 'penalty' : mine.state;
    byId('mine-details').textContent =
      reason === 'ranked' ? '' : t(`ranking.${reason}`, { done, target, minimum });
    this.showPart('mine');
    this.ranking.markAsSeen();
    this.showSummary();
  }

  async share() {
    const { mine, week } = this.ranking.data;
    const { rank } = week.list.find(({ isMine }) => isMine);
    const text = t('ranking.shared', {
      rank: `${rank}${ending(rank)}`,
      total: week.list.length,
      match: `${week.home} – ${week.away}`,
      address: ADDRESS,
    });
    const files = [];
    try {
      if (mine.hasPhoto) {
        const picture = await this.ranking.readPhoto(mine.tifo);
        const { type } = picture;
        files.push(new File([picture], `virage-fc.${type.split('/')[1]}`, { type }));
      }
    } catch {
      // The text is enough.
    }
    try {
      if (files.length && navigator.canShare?.({ files, text })) {
        await navigator.share({ files, text });
      } else if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        showToast(t('ranking.copied'));
      }
    } catch {
      // The visitor closed the share menu.
    }
  }

  /* ---- Lists ---- */

  showLists() {
    const { week, season, mine } = this.ranking.data;
    const isWeek = this.period === 'week';
    for (const button of all('#ranking-periods button')) {
      setPressed(button, button.dataset.period === this.period);
    }
    if (isWeek) this.showMatch('ranking-hint');
    else {
      const { matches, counted } = season;
      byId('ranking-hint').textContent = t(matches > 1 ? 'ranking.season' : 'ranking.oneMatch', {
        matches,
        counted,
      });
    }
    const { list } = isWeek ? week : season;
    byId('ranking-none').hidden = list.length > 0;
    byId('ranking-list').replaceChildren(
      ...list.map((line, place) =>
        isWeek ? this.createWeekLine(line, place) : this.createLine(line),
      ),
    );
    byId('show-mine').hidden = !mine;
    this.showPart('lists');
  }

  /** A line without its picture. `tag`: 'button' when it opens the tifo. */
  createLine({ rank, nickname, stadium, points, average, isMine }, tag = 'div') {
    const name = createElement('span', {
      className: 'ranked-name',
      children: [
        createElement('b', { text: isMine ? t('ranking.you') : nickname }),
        createElement('span', { text: cityOf(stadium) }),
      ],
    });
    const score = createElement('span', {
      className: 'ranked-score',
      children: [createElement('b', { text: t('ranking.score', { points }) })],
    });
    if (average !== undefined) score.append(createStars(average));
    const line = createElement(tag, {
      className: isMine ? 'ranked is-mine' : 'ranked',
      children: [createElement('b', { className: 'ranked-place', text: `${rank}` }), name, score],
    });
    return createElement('li', { className: isMine ? 'has-mine' : '', children: [line] });
  }

  /** The first three have a picture, larger for the first one. */
  createWeekLine(line, place) {
    const item = this.createLine(line, 'button');
    const button = item.firstChild;
    button.onclick = () => this.open(place);
    if (place < 3 && line.hasPhoto) {
      const image = createElement('img');
      image.alt = '';
      image.hidden = true;
      if (place === 0) button.classList.add('is-first');
      button.insertBefore(image, place === 0 ? button.firstChild : button.children[1]);
      this.showPicture(image, line.tifo);
    }
    return item;
  }

  /* ---- Visit ---- */

  open(place) {
    this.viewer.open({
      title: '',
      form: 'ranking-form',
      onReport: () => this.reportSheet.open('ranking', () => this.report()),
      onClose: () => {
        this.reportSheet.close();
        this.seasonMenu.open();
        this.seasonMenu.show('ranking');
      },
    });
    this.visit(place);
  }

  get visited() {
    return this.ranking.data.week.list[this.place];
  }

  async visit(place) {
    const { list } = this.ranking.data.week;
    if (this.isBusy || !list[place]) return;
    this.isBusy = true;
    this.place = place;
    const { rank, nickname, stadium, played, average, marks, points, tifo, isMine } = list[place];
    this.viewer.setTitle(isMine ? t('ranking.you') : nickname);
    byId('viewer-name').textContent = cityOf(stadium);
    byId('viewer-count').textContent = t('ranking.ofWeek', { rank: `${rank}${ending(rank)}` });
    byId('viewer-steps').replaceChildren();
    byId('ranked-facts').replaceChildren(
      createFact(createStars(average), countVotes(marks)),
      createFact(`${points}`, t('ranking.points')),
    );
    byId('report-tifo').hidden = isMine;
    byId('previous-ranked').disabled = place === 0;
    byId('next-ranked').disabled = place === list.length - 1;
    try {
      await this.viewer.show(played, () => this.ranking.readTifo(tifo));
    } catch (error) {
      showToast(t(error.code === 'stadium' ? 'weekly.update' : 'connection.unreachable'));
    } finally {
      this.isBusy = false;
    }
  }

  async report() {
    try {
      await this.ranking.report(this.visited.tifo);
      showToast(t('ranking.reported'));
    } catch {
      showToast(t('connection.unreachable'));
    }
  }
}
