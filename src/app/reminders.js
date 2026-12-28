import { currentLanguage, onLanguageChange } from '../texts/index.js';
import { STORAGE, storage } from './environment.js';
import { callServer } from './server.js';

const readKey = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (letter) =>
    letter.charCodeAt(0),
  );

/** Reminders received on this device, sent by the server. Sends `change` when they change. */
export class Reminders extends EventTarget {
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
    if (choice) storage.set(STORAGE.reminders, choice);
    else storage.remove(STORAGE.reminders);
    this.dispatchEvent(new Event('change'));
  }

  /** Call it after a touch: the browser then asks the player. */
  async turnOn() {
    try {
      if ((await Notification.requestPermission()) !== 'granted') return;
      await this.subscribe();
      this.choose('on');
    } finally {
      // The browser may have changed its mind too.
      this.dispatchEvent(new Event('change'));
    }
  }

  async subscribe() {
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
      cardCode: this.supporter.card.code,
      body: { endpoint, keys, language: currentLanguage(), site: location.origin },
    });
  }

  /** At each visit: the browser can change the address of the device. */
  async renew() {
    if (!this.supporter.card || this.state !== 'on') return;
    // Without the server, the former address stays.
    await this.subscribe().catch(() => {});
  }

  /** `choice`: null when the player will be asked again. */
  async turnOff(choice = 'off') {
    this.choose(choice);
    const registration = await navigator.serviceWorker?.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    const { endpoint } = subscription;
    // Without the server, it finds out at the next reminder that the address is gone.
    await callServer('reminders', { method: 'DELETE', body: { endpoint } }).catch(() => {});
    await subscription.unsubscribe();
  }

  /** The reminders are those of a card. */
  followCard() {
    const number = this.supporter.card?.number;
    if (number === this.card) return;
    this.card = number;
    if (number) this.renew();
    else if (this.choice === 'on') this.turnOff(null);
  }
}
