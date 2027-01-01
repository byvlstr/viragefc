import * as THREE from 'three';
import { WIDE_SCREEN } from '../engine/viewport.js';
import { STADIUMS } from '../stadiums/index.js';
import { pixelizeImage } from '../studio/pixel-image.js';
import {
  cityName,
  formatNumber,
  onLanguageChange,
  standName,
  standNames,
  t,
} from '../texts/index.js';
import { openLayer } from './back-button.js';
import { byId, setPressed, showToast } from './dom.js';
import { saveFile } from './download.js';
import { FilmPanel } from './film-panel.js';
import { createPatternButtons } from './pattern-buttons.js';
import { ZoneMarker } from './zone-marker.js';

const MAX_IMAGE_SIZE = 1280;
const DEFAULT_BANNER_SIZE = 0.7;
const ALL_SIDES = [0, 1, 2, 3];
/** Offset used to know in which direction a stand is, in metres. */
const STAND_OFFSET = 40;
/** A stand within this angle of the view counts as looked at, in radians. */
const LOOKED_AT = 0.75;
const PASTED_BACKGROUND = '#f3f2ee';

const percent = (input) => Number(input.value) / 100;

/** The panel where tifos are composed, saved and exported. */
export class Studio {
  panel = byId('studio');
  zone = byId('zone');
  tier = byId('tier');
  bannerSize = byId('banner-size');
  brushButton = byId('brush');
  brushColorInput = byId('brush-color');
  marker = new ZoneMarker();
  /** Image to put on the sheets, as a canvas. */
  sheetImage = null;
  /** What was painted last, to redraw a text or an image when its size changes. */
  lastPattern = null;
  isResizingBanner = false;
  /** In the contest, the banners are made of large pixels. */
  isPixelized = false;
  brush = {
    isActive: false,
    radius: 2.2,
    /** null is the eraser */
    color: '#ffffff',
    begin: () => this.rememberTifo(),
    paint: (point) => this.paintAt(point),
    end: () => this.game.saveTifo(),
    cancel: () => this.tifo.undo(),
  };

  constructor(game) {
    this.game = game;
    this.panel.inert = true;
    byId('toggle-studio').onclick = () => (this.isOpen ? this.close() : this.open());
    byId('close-studio').onclick = () => this.close();
    byId('quality').value = game.qualityChoice;
    byId('quality').onchange = (event) => game.chooseQuality(event.target.value);
    this.setUpZone();
    this.setUpPatterns();
    this.setUpSheetImage();
    this.setUpBanner();
    this.setUpBrush();
    this.setUpRaise();
    this.setUpFiles();
    game.addEventListener('loaded', ({ detail }) => this.showStadium(detail));
    game.addEventListener('tifochange', () => {
      this.lastPattern = null;
      this.showCount();
      this.showBannerControls();
    });
    onLanguageChange(() => {
      if (!game.world) return;
      this.showNames();
      this.showCount();
    });
  }

  get tifo() {
    return this.game.world.tifo;
  }

  get isOpen() {
    return this.panel.classList.contains('is-open');
  }

  /* ---- Opening ---- */

  open() {
    this.setOpen(true);
    const sides = this.tifo.sidesOf(this.zone.value);
    const isLookingAtZone = sides.some((side) => this.angleToSide(side) < 0.7);
    if (this.game.rig.view !== 'drone' && !isLookingAtZone) {
      this.zone.value = `s${this.closestSide(ALL_SIDES)}`;
      this.showTiers();
      this.showBannerControls();
    }
    this.showMarker();
  }

  close() {
    this.setOpen(false);
    this.setBrushActive(false);
    this.showMarker();
  }

  setOpen(isOpen) {
    if (isOpen && !this.isOpen) this.leave = openLayer(() => this.close());
    if (!isOpen) this.leave?.();
    this.panel.classList.toggle('is-open', isOpen);
    this.panel.inert = !isOpen;
    this.game.isPanelOpen = isOpen;
    setPressed(byId('toggle-studio'), isOpen);
    document.body.classList.toggle('is-studio-open', isOpen);
  }

  /** Fills the panel for the stadium that has just been loaded. */
  showStadium({ isAdapted }) {
    const { stadium } = this.game.world;
    this.showNames();
    this.zone.value = `s${stadium.homeSide}`;
    stadium.palette.forEach((color, index) => {
      byId(`color-${index + 1}`).value = color;
    });
    byId('invert-colors').checked = false;
    this.brush.color = stadium.palette[1];
    this.brushColorInput.value = this.brush.color;
    byId('tifo-text').value = stadium.defaultText;
    byId('text-size').value = Math.round((stadium.defaultTextSize ?? 1) * 100);
    this.lastPattern = null;
    this.showTiers();
    this.showCount();
    this.showBannerControls();
    this.marker.group = null; // it went away with the previous stadium
    this.showMarker();
    if (isAdapted) {
      setTimeout(() => showToast(t('messages.adjusted')), 600);
    }
  }

  /** City and stands, in the current language. */
  showNames() {
    const { stadium } = this.game.world;
    const { endSidesLabel, sides } = stadium;
    const chosen = this.zone.value;
    const zones = [
      ['kops', endSidesLabel ? standNames(endSidesLabel) : t('studio.bothEnds')],
      ...sides.map((name, side) => [`s${side}`, standName(name)]),
      ['all', t('studio.wholeStadium')],
    ];
    this.zone.replaceChildren(...zones.map(([value, label]) => new Option(label, value)));
    this.zone.value = chosen;
    byId('studio-where').textContent = t('studio.where', { city: cityName(stadium) });
  }

  /** After any change of the tifo. */
  refresh() {
    this.showCount();
    this.showBannerControls();
    this.game.saveTifo();
  }

  showCount() {
    const count = this.tifo.countSheets();
    const seatCount = this.game.world.bowl.seats.length;
    byId('sheet-count').textContent = count
      ? t('studio.sheets', { count: formatNumber(count), total: formatNumber(seatCount) })
      : t('studio.noSheet');
  }

  /* ---- Zone ---- */

  setUpZone() {
    this.zone.onchange = () => this.aimAt(this.zone.value, { turnsCamera: true });
    this.tier.onchange = () => this.showMarker();
  }

  /** Chooses a zone, and turns the camera towards it when asked. */
  aimAt(zone, { turnsCamera = false } = {}) {
    this.zone.value = zone;
    this.showTiers();
    this.showBannerControls();
    this.showMarker();
    const { rig, world } = this.game;
    if (!turnsCamera || rig.view !== 'pitch' || !rig.hasEntered) return;
    const sides = this.tifo.sidesOf(zone);
    if (sides.some((side) => this.angleToSide(side) < LOOKED_AT)) return;
    const [x, z] = world.bowl.curve.pointAt(this.closestSide(sides) * 2 + 0.5, STAND_OFFSET);
    rig.turnTowards(new THREE.Vector3(x, 17, z));
  }

  angleToSide(side) {
    const [x, z] = this.game.world.bowl.curve.pointAt(side * 2 + 0.5, STAND_OFFSET);
    return this.game.rig.angleTo(x, z);
  }

  closestSide(sides) {
    return sides.reduce((a, b) => (this.angleToSide(b) < this.angleToSide(a) ? b : a));
  }

  /** Only offers the tiers that exist in the zone. */
  showTiers() {
    for (const option of this.tier.options) {
      if (option.value === 'all') continue;
      const isMissing = !this.tifo.hasTier(this.zone.value, Number(option.value));
      option.disabled = isMissing;
      option.hidden = isMissing;
    }
    if (this.tier.selectedOptions[0].disabled) this.tier.value = 'all';
  }

  showMarker() {
    if (!this.isOpen) {
      this.marker.hide();
      return;
    }
    const sides = this.tifo.sidesOf(this.zone.value);
    this.marker.show(this.game.world, sides, this.tier.value);
  }

  /* ---- Patterns and text ---- */

  setUpPatterns() {
    createPatternButtons((pattern) => this.applyPattern(pattern));
    byId('apply-text').onclick = () => this.applyPattern('text');
    byId('clear-zone').onclick = () => this.applyPattern('clear');
    byId('text-size').onchange = () => this.redoPattern('text');
    byId('undo').onclick = () => {
      this.lastPattern = null;
      this.tifo.undo();
      this.refresh();
    };
  }

  patternKey(pattern) {
    return [pattern, this.zone.value, this.tier.value].join('|');
  }

  /** Before a change that is not a pattern. */
  rememberTifo() {
    this.lastPattern = null;
    this.tifo.remember();
  }

  /** Replaces the last pattern after a change of its settings, instead of piling up. */
  redoPattern(pattern) {
    if (this.lastPattern !== this.patternKey(pattern)) return;
    this.tifo.undo();
    this.applyPattern(pattern);
  }

  /** The three colours, with the two main ones swapped when the box is ticked. */
  readColors() {
    const [first, second, third] = [1, 2, 3].map((index) => byId(`color-${index}`).value);
    return byId('invert-colors').checked ? [second, first, third] : [first, second, third];
  }

  applyPattern(pattern) {
    const zone = this.zone.value;
    this.aimAt(zone, { turnsCamera: true });
    this.tifo.remember();
    this.tifo.apply({
      pattern,
      zone,
      tier: this.tier.value,
      colors: this.readColors(),
      text: byId('tifo-text').value,
      count: Number(byId('pattern-count').value),
      textSize: percent(byId('text-size')),
      image: {
        source: this.sheetImage,
        size: percent(byId('image-size')),
        pixelSize: Number(byId('pixel-size').value),
        shift: percent(byId('image-shift')),
      },
    });
    this.lastPattern = this.patternKey(pattern);
    this.tifo.setRaiseOrder(byId('raise-order').value);
    this.game.showTifoRaised();
    this.refresh();
  }

  /* ---- Image on the sheets ---- */

  setUpSheetImage() {
    const controls = ['apply-image', 'image-size', 'pixel-size', 'image-shift'].map(byId);
    const [applyButton, ...sliders] = controls;
    onFileChosen(byId('sheet-image'), async (file) => {
      const image = await readImage(file);
      if (!image) return;
      this.sheetImage = shrinkImage(image);
      for (const control of controls) control.disabled = false;
      byId('image-shift').value = 0;
      this.applyPattern('image');
    });
    applyButton.onclick = () => this.applyPattern('image');
    for (const slider of sliders) slider.onchange = () => this.redoPattern('image');
  }

  /* ---- Banner ---- */

  setUpBanner() {
    this.bannerSize.oninput = () => {
      if (!this.tifo.bannerIn(this.zone.value)) return;
      if (!this.isResizingBanner) {
        this.rememberTifo();
        this.isResizingBanner = true;
      }
      this.tifo.resizeBanner(this.zone.value, percent(this.bannerSize));
    };
    this.bannerSize.onchange = () => {
      this.isResizingBanner = false;
      this.game.saveTifo();
    };
    byId('remove-banner').onclick = () => {
      this.rememberTifo();
      this.tifo.removeBanner(this.zone.value);
      this.showBannerControls();
      this.game.saveTifo();
    };
    onFileChosen(byId('banner-image'), (file) => this.hangImage(file));
  }

  showBannerControls() {
    const banner = this.tifo.bannerIn(this.zone.value);
    this.bannerSize.disabled = !banner;
    byId('remove-banner').disabled = !banner;
    if (banner) this.bannerSize.value = Math.round(banner.size * 100);
  }

  /** `titleKey`: the text shown at the top of the panel. */
  setTitle(titleKey) {
    const title = this.panel.querySelector('h2');
    title.dataset.text = titleKey;
    title.textContent = t(titleKey);
  }

  /** Turns the banners into large pixels, now and from now on. */
  async setPixelized(isPixelized) {
    this.isPixelized = isPixelized;
    const { tifo } = this;
    if (!isPixelized || !tifo.banners.size) return;
    const banners = await Promise.all(
      [...tifo.banners].map(async ([side, banner]) => [
        side,
        { ...banner, src: await pixelizeImage(banner.src) },
      ]),
    );
    if (banners.every(([side, { src }]) => src === tifo.banners.get(side)?.src)) return;
    this.rememberTifo();
    tifo.banners = new Map(banners);
    tifo.showAll();
    this.refresh();
  }

  async hangImage(file) {
    const image = await readImage(file);
    if (!image) return;
    const zone = this.zone.value;
    this.aimAt(zone, { turnsCamera: true });
    const size = this.bannerSize.disabled ? DEFAULT_BANNER_SIZE : percent(this.bannerSize);
    const picture = shrinkImage(image, PASTED_BACKGROUND).toDataURL('image/jpeg', 0.86);
    const src = this.isPixelized ? await pixelizeImage(picture) : picture;
    this.rememberTifo();
    this.tifo.setBanner(zone, this.tier.value, src, size);
    this.game.showTifoRaised();
    this.showBannerControls();
    this.game.saveTifo();
  }

  /* ---- Brush ---- */

  setUpBrush() {
    const { brush, brushButton, brushColorInput } = this;
    brushButton.onclick = () => {
      this.setBrushActive(!brush.isActive);
      if (brush.isActive) showToast(t('messages.paint'));
    };
    byId('eraser').onclick = () => {
      brush.color = null;
      this.setBrushActive(true);
      showToast(t('messages.eraser'));
    };
    byId('brush-size').oninput = (event) => {
      brush.radius = Number(event.target.value);
    };
    const useColor = () => {
      brush.color = brushColorInput.value;
    };
    brushColorInput.oninput = useColor;
    brushColorInput.onclick = useColor;
    brushColorInput.onfocus = useColor;
  }

  setBrushActive(isActive) {
    this.brush.isActive = isActive;
    setPressed(this.brushButton, isActive);
  }

  paintAt(screenPoint) {
    const point = this.game.standPointAt(screenPoint);
    if (!point) return;
    const seats = this.game.world.seatFinder.within(point, this.brush.radius);
    if (seats.length) {
      const indices = seats.map(([index]) => index);
      this.tifo.paintSeats(indices, this.brush.color);
    }
    this.showCount();
  }

  /* ---- Raising ---- */

  setUpRaise() {
    byId('raise').onclick = () => this.raise();
    byId('raise-from-studio').onclick = () => this.raise();
  }

  raise() {
    // On a phone the panel hides the stands.
    if (this.isOpen && innerWidth < WIDE_SCREEN) this.close();
    this.game.raiseTifo(byId('raise-order').value);
  }

  /* ---- Files ---- */

  setUpFiles() {
    byId('export-tifo').onclick = () =>
      saveFile(`tifo-${this.tifo.key}.json`, this.tifo.toJSON(), 'application/json');
    byId('export-seat-plan').onclick = () =>
      saveFile(`plan-feuilles-${this.tifo.key}.csv`, this.tifo.toSeatPlan(), 'text/csv');
    byId('export-photo').onclick = () => this.takePhoto();
    this.filmPanel = new FilmPanel(this.game, {
      onStart: () => this.marker.hide(),
      onEnd: () => this.showMarker(),
    });
    onFileChosen(byId('import-tifo'), (file) => this.openTifo(file));
  }

  takePhoto() {
    const { viewport } = this.game;
    this.marker.whileHidden(() => viewport.render());
    viewport.canvas.toBlob((blob) => {
      if (blob) saveFile(`tifo-${this.tifo.key}.png`, blob, 'image/png');
    }, 'image/png');
  }

  /** Replaces the tifo. Returns true, or 'adapted' when the stadium has changed since. */
  loadTifo(content) {
    this.rememberTifo();
    const result = this.tifo.load(content);
    if (!result) throw new Error('Unreadable tifo');
    this.refresh();
    return result;
  }

  async openTifo(file) {
    try {
      const content = JSON.parse(await file.text());
      const { stade: key } = content;
      if (!Object.hasOwn(STADIUMS, key)) throw new Error('Unknown stadium');
      if (key !== this.game.world.key) {
        await this.game.loadStadium(key);
        this.game.showView('drone');
      }
      const result = this.loadTifo(content);
      await this.setPixelized(this.isPixelized);
      showToast(t(result === 'adapted' ? 'messages.openedAdjusted' : 'messages.opened'));
    } catch {
      showToast(t('messages.notATifo'));
    }
  }
}

/** The same file can be chosen twice in a row. */
function onFileChosen(input, onChoose) {
  input.onchange = () => {
    const [file] = input.files;
    input.value = '';
    if (file) onChoose(file);
  };
}

/** Returns null, with a message, when the file is not an image. */
async function readImage(file) {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return image;
  } catch {
    showToast(t('messages.badImage'));
    return null;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

/** Copies an image on a canvas of a reasonable size. Without `background` it stays transparent. */
function shrinkImage(image, background) {
  const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
