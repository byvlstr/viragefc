/**
 * Patterns of the studio. Each one paints a canvas that is then read seat by seat.
 *
 * Every painter receives:
 *  - context, width, height: the canvas, whose bottom is the first row
 *  - colors: the three colours of the studio
 *  - count: number of repeats
 *  - text, textSize (0–1), maxTextWidth: for the text only
 *  - image, imageSize (0–1), pixelSize, imageShift: for the image only, see below
 */
const FULL_CIRCLE = 7;

const fillRect = (context, color, x, y, width, height) => {
  context.fillStyle = color;
  context.fillRect(x, y, width, height);
};

function solid({ context, width, height, colors }) {
  fillRect(context, colors[0], 0, 0, width, height);
}

/** Vertical stripes, always an odd number so that both ends match. */
function stripes({ context, width, height, colors, count }) {
  const total = count % 2 ? count : count + 1;
  for (let i = 0; i < total; i++) {
    const x = Math.floor((i * width) / total);
    fillRect(context, colors[i % 2], x, 0, Math.ceil(width / total) + 1, height);
  }
}

/** Horizontal bands. */
function bands({ context, width, height, colors, count }) {
  const total = Math.max(3, Math.round(count / 1.6));
  for (let i = 0; i < total; i++) {
    const y = Math.floor((i * height) / total);
    fillRect(context, colors[i % 3], 0, y, width, Math.ceil(height / total) + 1);
  }
}

/** Horizontal bands of the two main colours. The lowest count gives exactly two bands. */
function twoColorBands({ context, width, height, colors, count }) {
  const total = Math.max(2, Math.round(count / 1.6));
  for (let i = 0; i < total; i++) {
    const y = Math.floor((i * height) / total);
    fillRect(context, colors[i % 2], 0, y, width, Math.ceil(height / total) + 1);
  }
}

function checkers({ context, width, height, colors, count }) {
  const size = width / (count * 2);
  for (let row = 0; row * size < height; row++) {
    for (let column = 0; column < count * 2; column++) {
      const x = Math.floor(column * size);
      const y = Math.floor(row * size);
      const color = colors[(column + row) % 2];
      fillRect(context, color, x, y, Math.ceil(size) + 1, Math.ceil(size) + 1);
    }
  }
}

function diagonal({ context, width, height, colors, count }) {
  fillRect(context, colors[0], 0, 0, width, height);
  const size = width / count;
  const lean = height * 0.8;
  for (let i = -2; i < count + 4; i += 2) {
    context.fillStyle = i % 4 ? colors[1] : colors[2];
    context.beginPath();
    context.moveTo(i * size, height);
    context.lineTo((i + 1) * size, height);
    context.lineTo((i + 1) * size + lean, 0);
    context.lineTo(i * size + lean, 0);
    context.fill();
  }
}

function sunburst({ context, width, height, colors, count }) {
  fillRect(context, colors[0], 0, 0, width, height);
  const rays = count * 2;
  const x = width / 2;
  const y = height * 1.02;
  context.fillStyle = colors[1];
  for (let i = 0; i < rays; i += 2) {
    context.beginPath();
    context.moveTo(x, y);
    context.arc(x, y, width, Math.PI * (1 + i / rays), Math.PI * (1 + (i + 1) / rays));
    context.fill();
  }
  context.fillStyle = colors[2];
  context.beginPath();
  context.arc(x, y, height * 0.36, 0, FULL_CIRCLE);
  context.fill();
}

function chevrons({ context, width, height, colors, count }) {
  const size = height / Math.max(3, count / 2);
  const slope = width * 0.25;
  let index = 0;
  for (let y = -slope - size; y < height + size; y += size) {
    context.fillStyle = colors[index++ % 3];
    context.beginPath();
    context.moveTo(0, y + slope);
    context.lineTo(width / 2, y);
    context.lineTo(width, y + slope);
    context.lineTo(width, y + slope + size + 1);
    context.lineTo(width / 2, y + size + 1);
    context.lineTo(0, y + slope + size + 1);
    context.fill();
  }
}

/** One line of text between two thin borders, stretched to fill the stand. */
function text({ context, width, height, colors, text: content, textSize, maxTextWidth }) {
  const [ink, background, border] = colors;
  fillRect(context, background, 0, 0, width, height);
  fillRect(context, border, 0, 0, width, Math.max(1, height * 0.05));
  fillRect(context, border, 0, height * 0.95, width, height * 0.05 + 1);
  const label = (content || '').toUpperCase().trim() || ' ';
  const fontSize = height * 1.02 * textSize;
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.font = `800 ${fontSize}px "Saira Semi Condensed","Arial Narrow",Arial,sans-serif`;
  const available = Math.min(width * 0.86, maxTextWidth) * textSize;
  const stretch = Math.min(1.9, available / context.measureText(label).width);
  context.save();
  context.translate(width / 2, height * (0.5 + 0.36 * textSize));
  context.scale(stretch, 1);
  context.fillText(label, 0, 0);
  context.restore();
}

/** Averages an image down to a few pixels, by halves so that no detail is skipped. */
function shrinkTo(original, columns, rows) {
  let source = original;
  for (;;) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(columns, Math.ceil(source.width / 2));
    canvas.height = Math.max(rows, Math.ceil(source.height / 2));
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    if (canvas.width === columns && canvas.height === rows) return canvas;
    source = canvas;
  }
}

/**
 * Mosaic of an image, whole and centred. `pixelSize` is the side of its squares on the canvas,
 * `imageShift` moves it up, or down when negative, by a part of the height.
 */
function image({ context, width, height, image: source, imageSize, pixelSize, imageShift = 0 }) {
  const ratio = source.width / source.height;
  const drawnHeight = Math.min(height, width / ratio) * imageSize;
  const drawnWidth = drawnHeight * ratio;
  const toCount = (length) => Math.max(1, Math.round(length / pixelSize));
  const mosaic = shrinkTo(source, toCount(drawnWidth), toCount(drawnHeight));
  const x = (width - drawnWidth) / 2;
  const y = (height - drawnHeight) / 2 - imageShift * height;
  context.imageSmoothingEnabled = false;
  context.drawImage(mosaic, x, y, drawnWidth, drawnHeight);
}

/** `clear` is not here: it removes the sheets instead of painting them. */
const PATTERNS = {
  solid,
  stripes,
  bands,
  twoColorBands,
  checkers,
  diagonal,
  sunburst,
  chevrons,
  text,
  image,
};

export function paintPattern(name, options) {
  options.context.imageSmoothingEnabled = true;
  PATTERNS[name](options);
}
