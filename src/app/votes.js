import { unpack } from './contest.js';
import { callServer } from './server.js';

/** Marks of the week, given one tifo at a time: the server chooses it and remembers it. */
export class Votes {
  /** { done, total, tifo, stadium }, see the server. `tifo` is null when there is nothing left. */
  current = null;

  constructor(contest) {
    this.contest = contest;
  }

  keep(current) {
    this.current = current;
    this.contest.keepVotes(current);
    return current;
  }

  /** The tifo to mark, the same as last time when it was left without a mark. */
  async next() {
    return this.keep(await callServer('vote', { cardCode: this.contest.cardCode }));
  }

  async readTifo() {
    const file = await callServer('vote/tifo', { cardCode: this.contest.cardCode, isFile: true });
    return JSON.parse(await unpack(file));
  }

  /** `vote`: { stars } or { isReport: true }. Returns the next tifo. */
  async vote(vote) {
    const { cardCode } = this.contest;
    const body = { tifo: this.current.tifo, ...vote };
    try {
      return this.keep(await callServer('vote', { method: 'PUT', cardCode, body }));
    } catch (error) {
      // Marked from another device, or paused after reports.
      if (error.code !== 'changed') throw error;
      return this.next();
    }
  }
}

/** A reported tifo, opened by the publisher with the link of a mail. */
export class Review {
  constructor(code) {
    this.code = code;
  }

  /** { tifo, stadium, nickname, decision, reports } */
  read() {
    return callServer('review', { cardCode: this.code });
  }

  async readTifo() {
    return JSON.parse(
      await unpack(await callServer('review/tifo', { cardCode: this.code, isFile: true })),
    );
  }

  /** `body`: { decision: 'kept' or 'removed' }, or { replacesNickname: true }. */
  decide(body) {
    return callServer('review', { method: 'PUT', cardCode: this.code, body });
  }
}
