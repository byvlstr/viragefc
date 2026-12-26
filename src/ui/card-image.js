import qrcode from 'qrcode-generator';
import { byId } from './dom.js';

const FONT = '"Saira Semi Condensed", Arial, sans-serif';
const SIZE = { width: 1000, height: 1400 };
const QR_SIZE = 760;
/** Part of the QR code hidden by the logo: the highest level of correction accepts it. */
const LOGO_SHARE = 0.2;

function createQr(text) {
  const qr = qrcode(0, 'H');
  qr.addData(text);
  qr.make();
  return qr;
}

/** The logo is laid over it by the style sheet. */
export const qrSvg = (text) =>
  createQr(text).createSvgTag({ cellSize: 4, margin: 0, scalable: true });

async function loadLogo() {
  const image = new Image();
  const content = byId('logo-icon').innerHTML;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${content}</svg>`;
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

/** Picture of the secret side of the card, to keep or to print. */
export async function drawCard({ link, title, subtitle, code, advice }) {
  const canvas = Object.assign(document.createElement('canvas'), SIZE);
  const context = canvas.getContext('2d');
  const centre = SIZE.width / 2;
  const write = (text, y, size, weight = 600, color = '#15181d') => {
    context.font = `${weight} ${size}px ${FONT}`;
    context.fillStyle = color;
    context.fillText(text, centre, y, SIZE.width - 100);
  };
  context.fillStyle = '#fff';
  context.fillRect(0, 0, SIZE.width, SIZE.height);
  context.textAlign = 'center';
  write('VIRAGE FC', 110, 60, 800, '#0d6b45');
  write(title, 210, 84, 800);
  write(subtitle, 275, 42);

  const qr = createQr(link);
  const count = qr.getModuleCount();
  const cell = Math.floor(QR_SIZE / count);
  const start = { x: Math.round(centre - (cell * count) / 2), y: 330 };
  context.fillStyle = '#15181d';
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (!qr.isDark(row, column)) continue;
      context.fillRect(start.x + column * cell, start.y + row * cell, cell, cell);
    }
  }
  const logoSize = cell * count * LOGO_SHARE;
  const logoAt = [centre - logoSize / 2, start.y + (cell * count - logoSize) / 2];
  context.drawImage(await loadLogo(), ...logoAt, logoSize, logoSize);

  write(code.slice(0, 14), 1175, 52, 600);
  write(code.slice(15), 1235, 52, 600);
  write(advice, 1330, 34, 500);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
