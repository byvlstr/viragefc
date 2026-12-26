import { STORAGE, storage } from './environment.js';

const DAY = 86_400_000;
/** The invitation comes back after this time. */
const PAUSE = 30 * DAY;

const { userAgent } = navigator;
/** iPads say that they are Macs. */
const isApple =
  /iPhone|iPad|iPod/.test(userAgent) ||
  (userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
/** Inside Instagram or Facebook, nothing can be installed. */
const isInsideApp = /Instagram|FBAN|FBAV/.test(userAgent);

/**
 * Installation of the game on the home screen. Sends `change` when it becomes possible, or done.
 *
 * Browsers such as Chrome let the page open their own window. The others only have a command in a
 * menu, that the page explains.
 */
export class Installation extends EventTarget {
  /** Event kept from the browser: it opens the window. */
  promptEvent = null;
  isInstalled = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  constructor() {
    super();
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.promptEvent = event;
      this.dispatchEvent(new Event('change'));
    });
    addEventListener('appinstalled', () => {
      this.isInstalled = true;
      this.dispatchEvent(new Event('change'));
    });
    this.visits = Number(storage.get(STORAGE.visits)) + 1;
    storage.set(STORAGE.visits, this.visits);
  }

  /** 'window', 'apple' or 'menu' (what to explain), or null when it is not possible. */
  get way() {
    if (this.isInstalled || isInsideApp || !location.protocol.startsWith('http')) return null;
    if (this.promptEvent) return 'window';
    if (isApple) return 'apple';
    // With this event, a browser that stays silent has already installed the game.
    const isSilent = 'onbeforeinstallprompt' in window;
    return userAgent.includes('Android') && !isSilent ? 'menu' : null;
  }

  /** The installed game of an iPhone does not know the card used in the browser. */
  get isNewOnApple() {
    return this.isInstalled && isApple && !storage.get(STORAGE.installWelcome);
  }

  welcome() {
    storage.set(STORAGE.installWelcome, '1');
  }

  /** On the welcome screen: not at the first visit, and not soon after a refusal. */
  get isInvited() {
    const refusedAt = Number(storage.get(STORAGE.installRefusal));
    return Boolean(this.way) && this.visits > 1 && Date.now() - refusedAt > PAUSE;
  }

  refuse() {
    storage.set(STORAGE.installRefusal, Date.now());
    this.dispatchEvent(new Event('change'));
  }

  /** Opens the window of the browser, which can only be used once. */
  async openWindow() {
    const event = this.promptEvent;
    this.promptEvent = null;
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === 'accepted') this.isInstalled = true;
    else this.refuse();
    this.dispatchEvent(new Event('change'));
  }
}
