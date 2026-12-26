import { t } from '../texts/index.js';
import { findFilmSettings } from '../video/film.js';
import { filmTour } from '../video/tour.js';
import { byId, showToast } from './dom.js';
import { saveFile } from './download.js';

/** Makes the vertical video of a tifo, then offers to share or save it. */
export class FilmPanel {
  panel = byId('film');
  video = byId('film-video');
  button = byId('export-video');
  shareButton = byId('share-film');
  file = null;
  cancellation = null;

  /** `onStart` and `onEnd` surround the filming, to hide what should not be seen. */
  constructor(game, { onStart, onEnd }) {
    Object.assign(this, { game, onStart, onEnd });
    this.button.onclick = () => this.film();
    byId('close-film').onclick = () => this.close();
    byId('save-film').onclick = () => saveFile(this.file.name, this.file, this.file.type);
    this.shareButton.onclick = () => this.share();
    this.showButton();
  }

  /** Old browsers cannot write videos: the button stays hidden there. */
  async showButton() {
    this.settings = await findFilmSettings();
    this.button.hidden = !this.settings;
    byId('export-photo').classList.toggle('full-row', !this.settings);
  }

  async film(options) {
    this.cancellation = new AbortController();
    this.showStep('is-filming');
    this.showProgress(0);
    this.onStart();
    const wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
    let blob = null;
    try {
      blob = await filmTour(this.game, {
        settings: this.settings,
        signal: this.cancellation.signal,
        onProgress: (share) => this.showProgress(share),
        ...options,
      });
    } catch {
      showToast(t('film.failed'));
    }
    wakeLock?.release();
    this.cancellation = null;
    this.onEnd();
    if (blob) this.showResult(blob);
    else this.close();
  }

  /** `step`: 'is-filming', 'is-ready', or null once it is over. */
  showStep(step) {
    this.panel.hidden = !step;
    this.panel.classList.toggle('is-ready', step === 'is-ready');
    document.body.classList.toggle('is-filming', step === 'is-filming');
    byId('film-making').hidden = step !== 'is-filming';
    byId('film-ready').hidden = step !== 'is-ready';
    byId('close-film').textContent = t(step === 'is-filming' ? 'common.cancel' : 'common.close');
  }

  showProgress(share) {
    const percent = Math.round(share * 100);
    byId('film-bar').style.width = `${percent}%`;
    byId('film-message').textContent = t('film.progress', { percent });
  }

  showResult(blob) {
    const name = `tifo-${this.game.world.key}.mp4`;
    this.file = new File([blob], name, { type: 'video/mp4' });
    this.video.src = URL.createObjectURL(this.file);
    this.shareButton.hidden = !navigator.canShare?.({ files: [this.file] });
    this.showStep('is-ready');
  }

  async share() {
    try {
      await navigator.share({ files: [this.file] });
    } catch (error) {
      if (error.name !== 'AbortError') showToast(t('film.cannotShare'));
    }
  }

  close() {
    if (this.cancellation) {
      this.cancellation.abort();
      return;
    }
    URL.revokeObjectURL(this.video.src);
    this.video.removeAttribute('src');
    this.file = null;
    this.showStep(null);
  }
}
