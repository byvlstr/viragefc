import { formatCode, linkTo, readCode, takeCodeFromAddress } from '../app/supporter.js';
import { COUNTRIES } from '../stadiums/countries.js';
import { STADIUMS } from '../stadiums/index.js';
import { cityName, currentLanguage, onLanguageChange, t } from '../texts/index.js';
import { drawBack, drawFront, joinSides } from './card-image.js';
import { all, byId, createElement, showToast } from './dom.js';
import { saveFile } from './download.js';

/** Messages of the server, by code of error. */
const ERRORS = {
  nickname: 'connection.badNickname',
  code: 'connection.unknownCode',
  limit: 'connection.limit',
  locked: 'settings.nicknameLocked',
};

/** Connection with a supporter card, inside the season menu, and the card itself. */
export class Connection {
  error = byId('connection-error');
  /** Promise of both sides of the card, as canvases. */
  sides = null;
  isBusy = false;
  /** The game can be installed: see install-invitation.js. */
  invitesToInstall = false;

  constructor(game, { seasonMenu, supporter }) {
    Object.assign(this, { game, seasonMenu, supporter });
    byId('use-card').onsubmit = (event) => this.submit(event, () => this.useCard());
    byId('create-card').onsubmit = (event) => this.submit(event, () => this.createCard());
    byId('flip-card').onclick = () => this.showSide({ isBack: byId('card-back').hidden });
    byId('save-card').onclick = () => this.saveImage();
    byId('print-card').onclick = () => this.print();
    byId('share-card').onclick = () => this.share();
    byId('nickname-setting').onsubmit = (event) => this.changeNickname(event);
    byId('favourite-stadium').onchange = (event) => this.changeStadium(event.target);
    byId('delete-card').onclick = () => this.deleteCard();
    byId('show-new-code').onclick = () => this.showCode();
    byId('copy-card').onclick = () => this.copyLink();
    byId('disconnect').onclick = () => this.disconnect();
    seasonMenu.menu.addEventListener('viewshown', ({ detail }) => {
      if (detail === 'connection') this.prepareForms();
      if (detail === 'card') this.showSide({ isBack: false });
      if (detail === 'card' || detail === 'newCard') this.draw();
    });
    this.supporter.addEventListener('change', () => this.showCard());
    onLanguageChange(() => {
      this.listStadiums();
      this.showCard();
      this.showSide({ isBack: !byId('card-back').hidden });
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
    for (const id of ['card-stadium', 'favourite-stadium']) {
      const list = byId(id);
      const { value } = list;
      list.replaceChildren(...this.stadiumOptions());
      if (value) list.value = value;
    }
  }

  /** Grouped by country, in the current language. */
  stadiumOptions() {
    return Object.keys(COUNTRIES).map((country) => {
      const stadiums = Object.values(STADIUMS)
        .filter((stadium) => stadium.country === country)
        .sort((a, b) => cityName(a).localeCompare(cityName(b), currentLanguage()));
      const group = createElement('optgroup', {
        children: stadiums.map((stadium) => new Option(cityName(stadium), stadium.key)),
      });
      group.label = t(`countries.${country}`);
      return group;
    });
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
    if (!this.seasonMenu.isOpen) this.seasonMenu.open();
    if (this.invitesToInstall) this.seasonMenu.show('newCard');
    else this.showCode();
  }

  /** The secret side of the card: it is the only way back. */
  showCode() {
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
    byId('nickname-setting').hidden = !card;
    byId('stadium-setting').hidden = !card;
    byId('new-nickname').value = card?.nickname ?? '';
    if (card) byId('favourite-stadium').value = card.stadium;
    this.sides = null;
    // Else the former card would show for a moment.
    for (const id of ['card-front', 'card-back-image', 'new-card-front']) {
      byId(id).removeAttribute('src');
    }
    if (!card) {
      byId('card-secret').textContent = '';
      return;
    }
    const city = this.cityOf(card);
    byId('card-summary').textContent = [card.nickname, city].filter(Boolean).join(', ');
    const description = t('card.front', { nickname: card.nickname, city });
    byId('card-front').alt = description;
    byId('new-card-front').alt = description;
    byId('card-secret').textContent = formatCode(card.code);
    if (this.isShown) this.draw();
  }

  get isShown() {
    return this.seasonMenu.isOpen && !(byId('card').hidden && byId('newCard').hidden);
  }

  cityOf({ stadium }) {
    return STADIUMS[stadium] ? cityName(STADIUMS[stadium]) : '';
  }

  async drawSides(card) {
    const stadium = STADIUMS[card.stadium];
    const photo = await this.supporter.readPhoto();
    return Promise.all([
      drawFront({ card, city: this.cityOf(card), stadium, photo }),
      drawBack({ card, link: linkTo(card.code), stadium }),
    ]);
  }

  /** Draws both sides, once: the picture of the stadium is only downloaded here. */
  async draw() {
    const { card } = this.supporter;
    if (!card) return null;
    this.sides ??= this.drawSides(card);
    const drawing = this.sides;
    const [front, back] = await drawing;
    if (this.sides === drawing) {
      const picture = front.toDataURL('image/jpeg', 0.92);
      byId('card-front').src = picture;
      byId('new-card-front').src = picture;
      byId('card-back-image').src = back.toDataURL('image/png');
    }
    return [front, back];
  }

  showSide({ isBack }) {
    byId('card-front').hidden = isBack;
    byId('card-back').hidden = !isBack;
    byId('card-tools').hidden = !isBack;
    byId('flip-card').textContent = t(isBack ? 'card.showFront' : 'card.showCode');
  }

  async saveImage() {
    const image = joinSides(await this.draw());
    image.toBlob((blob) => saveFile('virage-fc-carte.png', blob, 'image/png'), 'image/png');
  }

  /** An A4 sheet with both sides, in A6: to cut and fold. */
  async print() {
    const images = (await this.draw()).map((side) =>
      Object.assign(new Image(), { src: side.toDataURL('image/png') }),
    );
    await Promise.all(images.map((image) => image.decode()));
    byId('print-sheet').replaceChildren(...images);
    window.print();
  }

  /** Only the front: the back holds the secret. */
  async share() {
    const [front] = await this.draw();
    const blob = await new Promise((resolve) => front.toBlob(resolve, 'image/jpeg', 0.92));
    const file = new File([blob], 'virage-fc.jpg', { type: 'image/jpeg' });
    if (!navigator.canShare?.({ files: [file] })) {
      saveFile(file.name, file, file.type);
      return;
    }
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name !== 'AbortError') showToast(t('film.cannotShare'));
    }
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
    this.leave('card.disconnected');
  }

  async deleteCard() {
    if (!confirm(t('card.deleteWarning'))) return;
    try {
      await this.supporter.delete();
      this.leave('card.deleted');
    } catch {
      showToast(t('connection.unreachable'));
    }
  }

  async changeNickname(event) {
    event.preventDefault();
    const button = event.target.querySelector('button');
    button.disabled = true;
    try {
      await this.supporter.change({ nickname: byId('new-nickname').value });
      showToast(t('settings.nicknameChanged', { nickname: this.supporter.card.nickname }));
    } catch (error) {
      showToast(t(ERRORS[error.code] ?? 'connection.unreachable'));
    } finally {
      button.disabled = false;
    }
  }

  async changeStadium(list) {
    list.disabled = true;
    try {
      await this.supporter.change({ stadium: list.value });
      showToast(t('settings.stadiumChanged', { city: this.cityOf(this.supporter.card) }));
    } catch (error) {
      list.value = this.supporter.card.stadium;
      showToast(t(ERRORS[error.code] ?? 'connection.unreachable'));
    } finally {
      list.disabled = false;
    }
  }

  leave(message) {
    byId('print-sheet').replaceChildren();
    this.seasonMenu.show(null);
    showToast(t(message));
  }
}
