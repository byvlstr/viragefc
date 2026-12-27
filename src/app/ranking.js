import { unpack } from './contest.js';
import { STORAGE, storage } from './environment.js';
import { callServer } from './server.js';

/** A ranking that is older than this is asked again. */
const FRESHNESS = 60_000;

/** Results of the last week and of the season. */
export class Ranking {
  /** { week, season, mine }, see the server: all null before the first results. */
  data = null;
  fetchedAt = 0;
  cardCode = null;
  /** Addresses of the pictures already received, by tifo. */
  pictures = new Map();

  constructor(contest) {
    this.contest = contest;
  }

  async refresh() {
    const { cardCode } = this.contest;
    if (this.cardCode === cardCode && Date.now() - this.fetchedAt < FRESHNESS) return this.data;
    this.data = await callServer('ranking', { cardCode });
    this.cardCode = cardCode;
    this.fetchedAt = Date.now();
    return this.data;
  }

  /** The results of the player that they have not seen yet. */
  get hasNews() {
    const last = this.contest.week?.lastResult;
    return Boolean(last) && storage.get(STORAGE.rankingSeen) !== last;
  }

  markAsSeen() {
    storage.set(STORAGE.rankingSeen, this.data.week.name);
  }

  async readTifo(tifo) {
    const { cardCode } = this.contest;
    const file = await callServer(`ranking/tifo?id=${tifo}`, { cardCode, isFile: true });
    return JSON.parse(await unpack(file));
  }

  readPhoto(tifo) {
    const { cardCode } = this.contest;
    return callServer(`ranking/photo?id=${tifo}`, { cardCode, isFile: true });
  }

  async readPicture(tifo) {
    if (!this.pictures.has(tifo)) {
      this.pictures.set(tifo, URL.createObjectURL(await this.readPhoto(tifo)));
    }
    return this.pictures.get(tifo);
  }

  report(tifo) {
    const { cardCode } = this.contest;
    return callServer('ranking/report', { method: 'PUT', cardCode, body: { tifo } });
  }
}
