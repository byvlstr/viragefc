/** Proportions of the logo, for an icon of 100. */
const ICON = 100;
const GAP = 20;
const WORD_HEIGHT = 50;
const SHADOW = 12;

/** The icon and the name side by side, from the symbols of the page, on a canvas. */
export async function drawLogo(width) {
  const icon = document.getElementById('logo-icon');
  const word = document.getElementById('logo-word');
  const [, , wordWidth, wordHeight] = word.getAttribute('viewBox').split(' ').map(Number);
  const nameWidth = (WORD_HEIGHT * wordWidth) / wordHeight;
  const [totalWidth, totalHeight] = [ICON + GAP + nameWidth + SHADOW * 2, ICON + SHADOW * 2];
  const height = Math.round((width * totalHeight) / totalWidth);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
    viewBox="${-SHADOW} ${-SHADOW} ${totalWidth} ${totalHeight}" color="#fff">
    <svg width="${ICON}" height="${ICON}" viewBox="${icon.getAttribute('viewBox')}">
      ${icon.innerHTML}</svg>
    <svg x="${ICON + GAP}" y="${(ICON - WORD_HEIGHT) / 2}" width="${nameWidth}"
      height="${WORD_HEIGHT}" viewBox="${word.getAttribute('viewBox')}">${word.innerHTML}</svg>
  </svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();

  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d');
  context.shadowColor = 'rgba(0, 0, 0, .55)';
  context.shadowBlur = (SHADOW * width) / totalWidth;
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}
