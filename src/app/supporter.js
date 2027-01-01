import { STORAGE, storage } from './environment.js';
import { callServer } from './server.js';

/** Letters and length of the secret codes, see the server. */
const CODE = /^[0-9A-HJKMNP-TV-Z]{24}$/;
const LINK_NAME = 'carte';

/** Finds the code in what was typed, pasted or scanned: a code with spaces or dashes, or a link. */
export function readCode(text, linkName = LINK_NAME) {
  const code = text
    .split(`#${linkName}=`)
    .at(-1)
    .replace(/[\s-]/g, '')
    .toUpperCase()
    // Never used in codes: they can only be a digit, misread.
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  return CODE.test(code) ? code : null;
}

/** "ABCD-EFGH-…", easier to copy by hand. */
export const formatCode = (code) => code.match(/.{4}/g).join('-');

/** What follows # is never sent to a server when the link is opened. */
export const linkTo = (code) =>
  `${location.origin}${location.pathname}#${LINK_NAME}=${formatCode(code)}`;

/** The code of the link that opened the page, removed from the address and from the history. */
export function takeCodeFromAddress(linkName = LINK_NAME) {
  if (!location.hash.startsWith(`#${linkName}=`)) return null;
  const code = readCode(location.hash, linkName);
  history.replaceState(history.state, '', location.pathname + location.search);
  return code;
}

/** The player of this device, known by a supporter card. Sends `change` when it changes. */
export class Supporter extends EventTarget {
  /** { code, number, nickname, stadium, createdOn, photoAt }, or null. */
  card = null;

  constructor() {
    super();
    try {
      const card = JSON.parse(storage.get(STORAGE.card));
      if (CODE.test(card?.code)) this.card = card;
    } catch {
      // Unreadable: as if there were no card.
    }
  }

  keep(card) {
    this.card = card;
    if (card) storage.set(STORAGE.card, JSON.stringify(card));
    else storage.remove(STORAGE.card);
    this.dispatchEvent(new Event('change'));
  }

  async create({ nickname, stadium }) {
    const body = { nickname, stadium };
    this.keep(await callServer('cards', { method: 'POST', body }));
  }

  async connect(code) {
    this.keep({ code, ...(await callServer('card', { cardCode: code })) });
  }

  /** Puts the picture of the last tifo on the card. */
  async savePhoto(canvas) {
    const { card } = this;
    const file = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    const options = { method: 'PUT', cardCode: card.code, file };
    this.keep({ ...card, ...(await callServer('card/photo', options)) });
  }

  /** The picture of the last tifo, as a Blob, or null. */
  async readPhoto() {
    const { code, photoAt } = this.card;
    if (!photoAt) return null;
    return callServer('card/photo', { cardCode: code, isFile: true }).catch(() => null);
  }

  /** Changes the favourite stadium or the nickname, and so the card: { stadium } or { nickname }. */
  async change(body) {
    const { code } = this.card;
    const options = { method: 'PATCH', cardCode: code, body };
    this.keep({ code, ...(await callServer('card', options)) });
  }

  disconnect() {
    this.keep(null);
  }

  /** Deletes the card from the server, for good. */
  async delete() {
    try {
      await callServer('card', { method: 'DELETE', cardCode: this.card.code });
    } catch (error) {
      if (error.code !== 'code') throw error; // else it was already deleted
    }
    this.disconnect();
  }

  /** Checks the card at each visit. Without the server, the player stays connected. */
  async refresh() {
    if (!this.card) return;
    try {
      await this.connect(this.card.code);
    } catch (error) {
      if (error.code === 'code') this.disconnect();
    }
  }
}
