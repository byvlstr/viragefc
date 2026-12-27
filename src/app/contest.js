import { callServer } from './server.js';

/** A week that is older than this is asked again. */
const FRESHNESS = 60_000;

async function pack(text) {
  // Without it, on old browsers, the server also reads the plain text.
  if (!window.CompressionStream) return new Blob([text]);
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}

export async function unpack(blob) {
  const [first, second] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (first !== 0x1f || second !== 0x8b) return blob.text();
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** The match of the week and the tifo of the player. Sends `change` when they change. */
export class Contest extends EventTarget {
  /** { name, end, match, sentAt, votes: { done, total } or null, lastResult }, see the server. null until it has answered. */
  week = null;
  hasFailed = false;
  fetchedAt = 0;
  /** Promise of the last request. */
  refreshing = null;
  /** Clock of the server less the one of the device, which can be wrong. */
  clockError = 0;

  constructor(supporter) {
    super();
    this.supporter = supporter;
    supporter.addEventListener('change', () => {
      this.fetchedAt = 0;
    });
  }

  get cardCode() {
    return this.supporter.card?.code;
  }

  get match() {
    return this.week?.match ?? null;
  }

  /** Milliseconds before the kick-off, when the tifos are no longer accepted. */
  get timeLeft() {
    return this.match ? Date.parse(this.match.kickOff) - Date.now() - this.clockError : 0;
  }

  get isOpen() {
    return this.timeLeft > 0;
  }

  refresh() {
    if (Date.now() - this.fetchedAt >= FRESHNESS) {
      this.fetchedAt = Date.now();
      this.refreshing = this.fetchWeek();
    }
    return this.refreshing;
  }

  async fetchWeek() {
    try {
      this.week = await callServer('week', { cardCode: this.cardCode });
      this.clockError = Date.parse(this.week.now) - Date.now();
      this.hasFailed = false;
    } catch {
      this.hasFailed = true;
      this.fetchedAt = 0;
    }
    this.dispatchEvent(new Event('change'));
  }

  /** Counts the marks without asking the week again. */
  keepVotes({ done, total }) {
    if (!this.week) return;
    this.week.votes = { done, total };
    this.dispatchEvent(new Event('change'));
  }

  /** `text`: the file of the tifo. */
  async send(text) {
    const { sentAt } = await callServer('tifo', {
      method: 'PUT',
      cardCode: this.cardCode,
      file: await pack(text),
    });
    this.week.sentAt = sentAt;
    this.dispatchEvent(new Event('change'));
    return sentAt;
  }

  /** The file sent this week, maybe from another device. */
  async readSent() {
    return unpack(await callServer('tifo', { cardCode: this.cardCode, isFile: true }));
  }
}
