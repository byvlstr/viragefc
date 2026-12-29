import { currentLanguage, onLanguageChange } from '../texts/index.js';
import { STORAGE, storage } from './environment.js';
import { callServer } from './server.js';

const readKey = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) =>
    letter.charCodeAt(0),
  );

/** Reminders received on this device, sent by the server. Sends `change` when they change. */
export class Reminders extends EventTarget {
  /** The calls are made one after the other: a player can sign out, then in again at once. */
  work = Promise.resolve();

  constructor({ supporter, installation }) {
    super();
    Object.assign(this, { supporter, installation });
    this.card = supporter.card?.number;
    supporter.addEventListener('change', () => this.followCard());
    onLanguageChange(() => this.renew());
  }

  /** What the player chose on this device: 'on', 'off', or null when never asked. */
  get choice() {
    return storage.get(STORAGE.reminders);
  }

  inOrder(task) {
    const result = this.work.then(task);
    this.work = result.catch(() => {});
    return result;
  }

  /** 'on', 'off', 'blocked' by the device, 'install' when it comes first, or 'unavailable'. */
  get state() {
    const isPossible =
      location.protocol.startsWith('http') &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    if (!isPossible) return this.installation.way === 'apple' ? 'install' : 'unavailable';
    if (Notification.permission === 'denied') return 'blocked';
    return this.choice === 'on' && Notification.permission === 'granted' ? 'on' : 'off';
  }

  /** Only once on each device. */
  get canAsk() {
    return !this.choice && ['off', 'install'].includes(this.state);
  }

  choose(choice) {
    storage.set(STORAGE.reminders, choice);
    this.dispatchEvent(new Event('change'));
  }

  /** Call it after a touch: the browser then asks the player. A first reminder arrives at once. */
  async turnOn() {
    try {
      if ((await Notification.requestPermission()) !== 'granted') return;
      await this.inOrder(() => this.subscribe({ isNew: true }));
      this.choose('on');
    } finally {
      // The browser may have changed its mind too.
      this.dispatchEvent(new Event('change'));
    }
  }

  async subscribe({ isNew = false } = {}) {
    const { card } = this.supporter;
    if (!card) return;
    await navigator.serviceWorker.register('service-worker.js');
    const { pushManager } = await navigator.serviceWorker.ready;
    let subscription = await pushManager.getSubscription();
    if (!subscription) {
      const { key } = await callServer('reminders');
      subscription = await pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: readKey(key),
      });
    }
    const { endpoint, keys } = subscription.toJSON();
    await callServer('reminders', {
      method: 'PUT',
      cardCode: card.code,
      body: { endpoint, keys, language: currentLanguage(), site: location.origin, isNew },
    });
  }

  /** At each visit: the browser can change the address of the device. */
  async renew() {
    if (!this.supporter.card || this.state !== 'on') return;
    // Without the server, the former address stays.
    await this.inOrder(() => this.subscribe()).catch(() => {});
  }

  async turnOff() {
    this.choose('off');
    await this.inOrder(() => this.unsubscribe());
  }

  /** `isPaused` keeps the permission of the browser, for the next card. */
  async unsubscribe({ isPaused = false } = {}) {
    const registration = await navigator.serviceWorker?.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    const { endpoint } = subscription;
    try {
      await callServer('reminders', { method: 'DELETE', body: { endpoint } });
      if (isPaused) return;
    } catch {
      // The server finds out at the next reminder that the address is gone.
    }
    await subscription.unsubscribe();
  }

  /** The reminders are those of the card in use. The choice stays the one of the device. */
  followCard() {
    const number = this.supporter.card?.number;
    if (number === this.card) return;
    this.card = number;
    if (number) this.renew();
    else if (this.choice === 'on') this.inOrder(() => this.unsubscribe({ isPaused: true }));
  }
}
