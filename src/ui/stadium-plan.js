import { blockOutlines } from '../bowl/block-outlines.js';

const plans = new Map();

/** Small top view of a stadium, as SVG markup. */
export function stadiumPlan(stadium) {
  if (!plans.has(stadium.key)) plans.set(stadium.key, drawPlan(blockOutlines(stadium)));
  return plans.get(stadium.key);
}

function drawPlan(outlines) {
  const points = outlines.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  const path = outlines
    .map((outline) => {
      const corners = outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`);
      return `M${corners.join('L')}Z`;
    })
    .join('');
  const pitch = [
    `x="${left + width * 0.31}" y="${top + height * 0.35}"`,
    `width="${width * 0.38}" height="${height * 0.3}"`,
  ].join(' ');
  return `<svg viewBox="${left} ${top} ${width} ${height}">
    <path d="${path}" fill="currentColor"/>
    <rect ${pitch} rx="3" fill="#3f9a4e"/>
  </svg>`;
}
