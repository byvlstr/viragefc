import { isTouchDevice } from '../app/environment.js';
import { COUNTRIES } from '../stadiums/countries.js';
import { STADIUMS } from '../stadiums/index.js';
import { cityName, currentLanguage, formatNumber, onLanguageChange, t } from '../texts/index.js';
import { openLayer } from './back-button.js';
import { all, byId, createElement, setExpanded, setPressed } from './dom.js';
import { stadiumPlan } from './stadium-plan.js';

/** From this number of stadiums on, a search field appears. */
const SEARCH_THRESHOLD = 7;
const countryOrder = Object.keys(COUNTRIES);

/** Lower case without accents, to search "Munich" by typing "allem". */
const simplify = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function createFlag(country) {
  const flag = createElement('i', { className: 'flag' });
  flag.style.background = COUNTRIES[country].flag;
  return flag;
}

/** List of stadiums grouped by country. It fills itself from the stadium descriptions. */
export class StadiumPicker {
  panel = byId('stadium-picker');
  search = byId('stadium-search');
  list = byId('stadium-list');
  openButtons = all('[data-open-stadiums]');
  opener = null;
  stadiums = Object.values(STADIUMS);

  constructor(game, { onOpen }) {
    this.game = game;
    this.onOpen = onOpen;
    for (const button of this.openButtons) {
      button.onclick = () => (this.isOpen ? this.close() : this.open(button));
    }
    byId('close-stadium-picker').onclick = () => this.close();
    this.search.oninput = () => this.render();
    this.panel.addEventListener('keydown', (event) => this.moveFocus(event));
    game.addEventListener('loaded', () => this.showCurrent());
    onLanguageChange(() => this.showCurrent());
  }

  get isOpen() {
    return !this.panel.hidden;
  }

  open(opener) {
    this.onOpen();
    this.opener = opener;
    this.panel.hidden = false;
    this.leave = openLayer(() => this.close());
    this.search.value = '';
    this.render();
    for (const button of this.openButtons) setExpanded(button, true);
    const current = this.list.querySelector('[aria-pressed=true]');
    current?.scrollIntoView({ block: 'nearest' });
    // On a phone, focusing the search field would open the keyboard.
    const target = isTouchDevice || this.search.hidden ? current : this.search;
    target?.focus();
  }

  close() {
    if (!this.isOpen) return;
    this.panel.hidden = true;
    this.leave();
    for (const button of this.openButtons) setExpanded(button, false);
    this.opener?.focus();
    this.opener = null;
  }

  /** Name, flag and plan on the buttons that open the picker. */
  showCurrent() {
    if (!this.game.world) return;
    const { stadium } = this.game.world;
    for (const button of this.openButtons) {
      button.querySelector('.stadium-plan').innerHTML = stadiumPlan(stadium);
      button.querySelector('b').replaceChildren(createFlag(stadium.country), cityName(stadium));
    }
    this.render();
  }

  render() {
    const query = simplify(this.search.value.trim());
    const found = this.stadiums
      .filter((stadium) =>
        simplify(`${cityName(stadium)} ${t(`countries.${stadium.country}`)}`).includes(query),
      )
      .sort(
        (a, b) =>
          countryOrder.indexOf(a.country) - countryOrder.indexOf(b.country) ||
          cityName(a).localeCompare(cityName(b), currentLanguage()),
      );
    this.search.hidden = this.stadiums.length < SEARCH_THRESHOLD;
    byId('stadium-none').hidden = found.length > 0;
    this.list.replaceChildren(
      ...found.flatMap((stadium, index) => {
        const item = this.createItem(stadium);
        const isSameCountry = found[index - 1]?.country === stadium.country;
        return isSameCountry ? [item] : [this.createCountryTitle(stadium.country), item];
      }),
    );
  }

  createCountryTitle(country) {
    return createElement('h4', {
      className: 'country',
      children: [createFlag(country), t(`countries.${country}`)],
    });
  }

  createItem(stadium) {
    const plan = createElement('i', { className: 'stadium-plan' });
    plan.innerHTML = stadiumPlan(stadium);
    const name = createElement('span', {
      children: [createElement('b', { text: cityName(stadium) })],
    });
    const capacity = createElement('em', {
      text: t('stadiums.capacity', { count: formatNumber(stadium.officialCapacity) }),
    });
    const item = createElement('button', {
      className: 'stadium-item',
      children: [plan, name, capacity],
    });
    item.dataset.stadium = stadium.key;
    setPressed(item, stadium.key === this.game.world?.key);
    item.onclick = () => this.choose(stadium.key);
    return item;
  }

  async choose(key) {
    this.close();
    if (key !== this.game.world.key) await this.game.reloadStadium(key);
  }

  moveFocus(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    const items = all('.stadium-item', this.list);
    if (!step || !items.length) return;
    event.preventDefault();
    event.stopPropagation();
    const next = items.indexOf(document.activeElement) + step;
    items[Math.min(items.length - 1, Math.max(0, next))].focus();
  }
}
