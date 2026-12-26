import { formatCode, linkTo, readCode, Supporter, takeCodeFromAddress } from '../app/supporter.js';
import { COUNTRIES } from '../stadiums/countries.js';
import { STADIUMS } from '../stadiums/index.js';
import { cityName, currentLanguage, onLanguageChange, t } from '../texts/index.js';
import { drawCard, qrSvg } from './card-image.js';
import { all, byId, createElement, showToast } from './dom.js';
import { saveFile } from './download.js';
import { stadiumPlan } from './stadium-plan.js';

/** Messages of the server, by code of error. */
const ERRORS = {
  nickname: 'connection.badNickname',
  code: 'connection.unknownCode',
  limit: 'connection.limit',
};

/** Connection with a supporter card, inside the season menu, and the card itself. */
export class Connection {
  supporter = new Supporter();
  error = byId('connection-error');
  isBusy = false;

  constructor(game, seasonMenu) {
    Object.assign(this, { game, seasonMenu });
    byId('use-card').onsubmit = (event) => this.submit(event, () => this.useCard());
    byId('create-card').onsubmit = (event) => this.submit(event, () => this.createCard());
    byId('flip-card').onclick = () => this.showSide({ isBack: byId('card-back').hidden });
    byId('save-card').onclick = () => this.saveImage();
    byId('copy-card').onclick = () => this.copyLink();
    byId('disconnect').onclick = () => this.disconnect();
    seasonMenu.menu.addEventListener('viewshown', ({ detail }) => {
      if (detail === 'connection') this.prepareForms();
      if (detail === 'card') this.showSide({ isBack: false });
    });
    this.supporter.addEventListener('change', () => this.showCard());
    onLanguageChange(() => {
      this.listStadiums();
      this.showCard();
      this.error.hidden = true;
    });
    this.listStadiums();
    this.showCard();
  }

  /** Connects with the link of a card, else checks the card of this device. */
  async start() {
    const code = takeCodeFromAddress();
    if (!code || code === this.supporter.card?.code) {
      await this.supporter.refresh();
      return;
    }
    this.seasonMenu.open();
    this.seasonMenu.show('connection');
    byId('card-code').value = formatCode(code);
    // Another card is in use: the visitor decides.
    if (!this.supporter.card) byId('use-card').requestSubmit();
  }

  /* ---- Forms ---- */

  prepareForms() {
    this.error.hidden = true;
    byId('card-code').value = '';
    if (this.game.world) byId('card-stadium').value = this.game.world.key;
  }

  listStadiums() {
    const list = byId('card-stadium');
    const { value } = list;
    const groups = Object.keys(COUNTRIES).map((country) => {
      const stadiums = Object.values(STADIUMS)
        .filter((stadium) => stadium.country === country)
        .sort((a, b) => cityName(a).localeCompare(cityName(b), currentLanguage()));
      const group = createElement('optgroup', {
        children: stadiums.map((stadium) => new Option(cityName(stadium), stadium.key)),
      });
      group.label = t(`countries.${country}`);
      return group;
    });
    list.replaceChildren(...groups);
    if (value) list.value = value;
  }

  showError(key) {
    this.error.textContent = t(key);
    this.error.hidden = false;
    this.error.scrollIntoView({ block: 'nearest' });
  }

  /** One request at a time, whatever the number of clicks. */
  async submit(event, action) {
    event.preventDefault();
    if (this.isBusy) return;
    this.isBusy = true;
    this.error.hidden = true;
    const buttons = all('#connection form button');
    for (const button of buttons) button.disabled = true;
    try {
      await action();
    } catch (error) {
      this.showError(ERRORS[error.code] ?? 'connection.unreachable');
    } finally {
      this.isBusy = false;
      for (const button of buttons) button.disabled = false;
    }
  }

  async useCard() {
    const code = readCode(byId('card-code').value);
    if (!code) {
      this.showError('connection.badCode');
      return;
    }
    await this.supporter.connect(code);
    this.welcome();
    if (this.seasonMenu.isOpen) this.seasonMenu.show(null);
  }

  async createCard() {
    const nickname = byId('card-nickname').value.trim();
    if ([...nickname].length < 2) {
      this.showError('connection.badNickname');
      return;
    }
    await this.supporter.create({ nickname, stadium: byId('card-stadium').value });
    byId('card-nickname').value = '';
    this.welcome();
    // The code is shown at once: it is the only way back.
    if (!this.seasonMenu.isOpen) this.seasonMenu.open();
    this.seasonMenu.show('card');
    this.showSide({ isBack: true });
  }

  welcome() {
    showToast(t('connection.welcome', { nickname: this.supporter.card.nickname }));
  }

  /* ---- Card ---- */

  showCard() {
    const { card } = this.supporter;
    byId('disconnected').hidden = Boolean(card);
    byId('connected').hidden = !card;
    if (!card) {
      byId('card-qr').replaceChildren();
      byId('card-secret').textContent = '';
      return;
    }
    const stadium = STADIUMS[card.stadium];
    const city = stadium ? cityName(stadium) : '';
    byId('card-summary').textContent = [card.nickname, city].filter(Boolean).join(', ');
    byId('card-name').textContent = card.nickname;
    byId('card-city').textContent = city;
    byId('card-plan').innerHTML = stadium ? stadiumPlan(stadium) : '';
    byId('card-front').style.setProperty('--card-color', stadium?.accent ?? '#0d6b45');
    byId('card-qr').innerHTML = qrSvg(linkTo(card.code));
    byId('card-secret').textContent = formatCode(card.code);
    this.showSide({ isBack: !byId('card-back').hidden });
  }

  showSide({ isBack }) {
    byId('card-front').hidden = isBack;
    byId('card-back').hidden = !isBack;
    byId('card-tools').hidden = !isBack;
    byId('flip-card').textContent = t(isBack ? 'card.showFront' : 'card.showCode');
  }

  async saveImage() {
    const { code, nickname, stadium } = this.supporter.card;
    const image = await drawCard({
      link: linkTo(code),
      title: nickname,
      subtitle: STADIUMS[stadium] ? cityName(STADIUMS[stadium]) : '',
      code: formatCode(code),
      advice: t('card.imageText'),
    });
    saveFile('virage-fc-carte.png', image, 'image/png');
  }

  async copyLink() {
    try {
      await navigator.clipboard.writeText(linkTo(this.supporter.card.code));
      showToast(t('card.copied'));
    } catch {
      showToast(t('card.notCopied'));
    }
  }

  disconnect() {
    if (!confirm(t('card.disconnectWarning'))) return;
    this.supporter.disconnect();
    this.seasonMenu.show(null);
    showToast(t('card.disconnected'));
  }
}
