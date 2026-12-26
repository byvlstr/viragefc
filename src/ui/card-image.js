import qrcode from 'qrcode-generator';
import { currentLanguage, t } from '../texts/index.js';
import { byId } from './dom.js';
import { stadiumPlan } from './stadium-plan.js';

/** The card is an A6 sheet, drawn at 3 pixels per unit: 288 dots per inch once printed. */
const WIDTH = 559;
const HEIGHT = 397;
const SCALE = 3;
const FONT = '"Saira Semi Condensed", Arial, sans-serif';
const HEADER = 44;
const FOOTER = 104;
const BAND = 7;
const STRIPE = 13;
const MARGIN = 20;
/** Part of the QR code hidden by the logo: the highest level of correction accepts it. */
const LOGO_SHARE = 0.2;
const DEFAULT_COLOR = '#0d6b45';
/** Luminances, 0–1. */
const DARKEST = 0.03;
const BLACK = 0.012;
const LIGHT = 0.35;

function createCard() {
  const canvas = Object.assign(document.createElement('canvas'), {
    width: WIDTH * SCALE,
    height: HEIGHT * SCALE,
  });
  const context = canvas.getContext('2d');
  context.scale(SCALE, SCALE);
  context.textBaseline = 'middle';
  return { canvas, context };
}

const channelsOf = (color) =>
  [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);

const luminanceOf = (color) => {
  const [red, green, blue] = channelsOf(color).map((value) => value ** 2);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** The darkest colour of the club, made dark enough for white texts. Black is for yellow clubs. */
function backgroundOf(stadium) {
  if (!stadium) return DEFAULT_COLOR;
  const colors = [stadium.accent, ...stadium.palette];
  const isLight = luminanceOf(stadium.accent) > LIGHT;
  const candidates = colors.filter((color) => isLight || luminanceOf(color) > BLACK);
  const darkest = candidates.reduce((a, b) => (luminanceOf(b) < luminanceOf(a) ? b : a));
  const factor = Math.min(1, Math.sqrt(DARKEST / Math.max(luminanceOf(darkest), 1e-4)));
  const channels = channelsOf(darkest).map((value) => Math.round(value * factor * 255));
  return `rgb(${channels.join(' ')})`;
}

async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

const loadSvg = (content) => loadImage(`data:image/svg+xml,${encodeURIComponent(content)}`);

/** Draws a symbol of index.html, whose size is in its viewBox. */
function loadSymbol(id, color) {
  const symbol = byId(id);
  const [, , width, height] = symbol.getAttribute('viewBox').split(' ');
  return loadSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${symbol.getAttribute('viewBox')}" width="${width * 4}" height="${height * 4}" color="${color}">${symbol.innerHTML}</svg>`,
  );
}

function write(context, text, x, y, { size, weight = 500, color, align = 'left', maxWidth }) {
  context.font = `${weight} ${size}px ${FONT}`;
  context.fillStyle = color;
  context.textAlign = align;
  let shown = text;
  while (maxWidth && context.measureText(shown).width > maxWidth) {
    shown = `${[...shown].slice(0, -2).join('')}…`;
  }
  context.fillText(shown, x, y);
}

/** Writes a text on several lines. Returns the height under it. */
function writeLines(context, text, x, y, { lineHeight, maxWidth, ...style }) {
  context.font = `${style.weight} ${style.size}px ${FONT}`;
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (context.measureText(longer).width > maxWidth) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  lines.forEach((line, index) => {
    write(context, line, x, y + (index + 0.5) * lineHeight, style);
  });
  return y + lines.length * lineHeight;
}

/** Colours of the tifo, along the whole card. */
function drawStripes(context, y, palette) {
  for (let i = 0; i * STRIPE < WIDTH; i++) {
    context.fillStyle = palette[i % palette.length];
    context.fillRect(i * STRIPE, y, STRIPE, BAND);
  }
}

/** Fills a rectangle with an image, cut at the edges. */
function cover(context, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const [cutWidth, cutHeight] = [width / scale, height / scale];
  const left = (image.width - cutWidth) / 2;
  const top = (image.height - cutHeight) / 2;
  context.drawImage(image, left, top, cutWidth, cutHeight, x, y, width, height);
}

/**
 * The picture of the last tifo, else the one taken by scripts/card-photos.mjs, else the plan of the
 * stadium.
 */
async function drawStadium(context, stadium, photo) {
  const height = HEIGHT - FOOTER - BAND;
  const address = photo && URL.createObjectURL(photo);
  try {
    const image = await loadImage(address ?? `cards/${stadium.key}.webp`);
    cover(context, image, 0, 0, WIDTH, height);
    return;
  } catch {
    if (photo) {
      await drawStadium(context, stadium, null);
      return;
    }
  } finally {
    if (address) URL.revokeObjectURL(address);
  }
  const plan = stadiumPlan(stadium).replace(
    '<svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="860" color="#fff"',
  );
  const image = await loadSvg(plan);
  const size = height - HEADER - 24;
  const width = (size * image.width) / image.height;
  context.drawImage(image, (WIDTH - width) / 2, HEADER + 12, width, size);
}

/** "2026/27": a season starts in July. */
function seasonYears(date = new Date()) {
  const first = date.getFullYear() - (date.getMonth() < 6 ? 1 : 0);
  return `${first}/${String(first + 1).slice(2)}`;
}

const numberOf = ({ number }) => String(number ?? 0).padStart(5, '0');

/** Side to show: the stadium with the tifo, the nickname and the city. */
export async function drawFront({ card, city, stadium, photo }) {
  const { canvas, context } = createCard();
  const background = backgroundOf(stadium);
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  if (stadium) await drawStadium(context, stadium, photo);

  const [icon, word] = await Promise.all([
    loadSymbol('logo-icon'),
    loadSymbol('logo-word', '#fff'),
  ]);
  const wordHeight = 15;
  const wordWidth = (wordHeight * word.width) / word.height;
  context.fillStyle = background;
  context.fillRect(0, 0, MARGIN + 28 + 9 + wordWidth + 16, HEADER);
  context.drawImage(icon, MARGIN, 8, 28, 28);
  context.drawImage(word, MARGIN + 37, (HEADER - wordHeight) / 2, wordWidth, wordHeight);

  const season = t('card.season', { years: seasonYears() });
  context.font = `600 15px ${FONT}`;
  const seasonWidth = context.measureText(season).width + MARGIN + 16;
  context.fillRect(WIDTH - seasonWidth, 0, seasonWidth, HEADER);
  const right = WIDTH - MARGIN;
  write(context, season, right, HEADER / 2 + 1, {
    size: 15,
    weight: 600,
    color: '#fff',
    align: 'right',
  });

  context.fillStyle = background;
  context.fillRect(0, HEIGHT - FOOTER, WIDTH, FOOTER);
  drawStripes(context, HEIGHT - FOOTER - BAND, stadium?.palette ?? ['#fff', DEFAULT_COLOR]);
  const maxWidth = WIDTH - 2 * MARGIN;
  const nameStyle = { size: 38, weight: 800, color: '#fff', maxWidth };
  write(context, card.nickname, MARGIN, HEIGHT - 63, nameStyle);
  const place = t('card.number', { city, number: numberOf(card) });
  write(context, place, MARGIN, HEIGHT - 28, { size: 18, color: '#e4e7ec', maxWidth });
  return canvas;
}

function drawQr(context, text, x, y, size) {
  const qr = qrcode(0, 'H');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  // Whole pixels: the squares stay sharp.
  const cell = Math.floor((size * SCALE) / count) / SCALE;
  const start = (size - cell * count) / 2;
  context.fillStyle = '#15181d';
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (!qr.isDark(row, column)) continue;
      context.fillRect(x + start + column * cell, y + start + row * cell, cell, cell);
    }
  }
}

/** Side to keep secret: the QR code and the code. */
export async function drawBack({ card, link, stadium }) {
  const { canvas, context } = createCard();
  context.fillStyle = '#fff';
  context.fillRect(0, 0, WIDTH, HEIGHT);
  drawStripes(context, 0, stadium?.palette ?? ['#fff', DEFAULT_COLOR]);

  const size = 268;
  const top = 40;
  drawQr(context, link, 24, top, size);
  const logo = size * LOGO_SHARE;
  const logoAt = [24 + (size - logo) / 2, top + (size - logo) / 2];
  context.drawImage(await loadSymbol('logo-icon'), ...logoAt, logo, logo);
  write(context, link.split('=').at(-1), 24, top + size + 32, {
    size: 19,
    weight: 600,
    color: '#15181d',
  });

  const x = 320;
  const maxWidth = WIDTH - x - 24;
  const color = backgroundOf(stadium);
  const title = { size: 32, weight: 800, lineHeight: 35, color, maxWidth };
  let y = writeLines(context, t('card.backTitle'), x, top + 4, title) + 14;
  const text = { size: 16, weight: 500, lineHeight: 23, color: '#15181d', maxWidth };
  y = writeLines(context, t('card.backText'), x, y, text) + 14;
  const warning = { size: 16, weight: 600, lineHeight: 22, maxWidth: maxWidth - 26 };
  const measure = createCard().context;
  const warningHeight = writeLines(measure, t('card.backWarning'), 0, 0, warning) + 22;
  context.fillStyle = '#fbe6e8';
  context.fillRect(x, y, maxWidth, warningHeight);
  writeLines(context, t('card.backWarning'), x + 13, y + 11, { ...warning, color: '#8f101c' });
  y += warningHeight + 14;
  const small = { size: 14, color: '#4b535f', maxWidth };
  write(context, `${card.nickname}, ${numberOf(card)}`, x, y + 10, small);
  if (card.createdOn) {
    const date = new Date(`${card.createdOn}T12:00:00`).toLocaleDateString(currentLanguage(), {
      dateStyle: 'long',
    });
    write(context, t('card.created', { date }), x, y + 30, small);
  }
  return canvas;
}

/** Both sides, one above the other, to keep in the photos of a phone. */
export function joinSides([front, back]) {
  const canvas = Object.assign(document.createElement('canvas'), {
    width: front.width,
    height: front.height * 2,
  });
  const context = canvas.getContext('2d');
  context.drawImage(front, 0, 0);
  context.drawImage(back, 0, front.height);
  return canvas;
}
