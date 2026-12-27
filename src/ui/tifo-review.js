import { takeCodeFromAddress } from '../app/supporter.js';
import { Review } from '../app/votes.js';
import { t } from '../texts/index.js';
import { all, byId, showToast } from './dom.js';

const LINK_NAME = 'signalement';

/** Page of the publisher, opened by the link of a mail: keeps or removes a reported tifo. */
export class TifoReview {
  constructor(viewer) {
    this.viewer = viewer;
    byId('review-form').onsubmit = (event) => event.preventDefault();
    for (const button of all('[data-decision]')) {
      button.onclick = () => this.decide(button.dataset.decision);
    }
  }

  async start() {
    const code = takeCodeFromAddress(LINK_NAME);
    if (!code) return;
    this.review = new Review(code);
    try {
      const details = await this.review.read();
      this.viewer.open({ titleKey: 'review.title', form: 'review-form', onClose: () => {} });
      this.show(details);
      await this.viewer.show(details.stadium, () => this.review.readTifo());
    } catch (error) {
      showToast(t(error.code === 'code' ? 'review.unknown' : 'connection.unreachable'));
      this.viewer.close();
    }
  }

  show({ tifo, reports, decision }) {
    byId('viewer-name').textContent = t('review.name', { tifo });
    byId('viewer-count').textContent = t(reports > 1 ? 'review.reports' : 'review.oneReport', {
      reports,
    });
    byId('viewer-steps').replaceChildren();
    byId('review-state').textContent = t(`review.${decision ?? 'waiting'}`);
    for (const button of all('[data-decision]')) {
      button.disabled = button.dataset.decision === decision;
    }
  }

  async decide(decision) {
    try {
      this.show(await this.review.decide(decision));
    } catch {
      showToast(t('connection.unreachable'));
    }
  }
}
