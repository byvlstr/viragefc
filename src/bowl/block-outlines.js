import { pairs } from './polygons.js';

/** Block outlines seen from above, used for the small plans of the stadium picker. */
export function blockOutlines(stadium) {
  if (stadium.tracedBlocks) return stadium.tracedBlocks.map((block) => block.outline);
  if (stadium.plan) return stadium.plan.map(([, flat]) => pairs(flat));
  if (stadium.outlines) return stadium.outlines;
  return stadium.sections.flatMap((section) =>
    section.blocks.map((block) => regularBlockOutline(stadium.curve, section, block)),
  );
}

function regularBlockOutline(curve, section, block) {
  const margin = 0.25;
  let span = block.end - block.start;
  if (span < 0) span += 8;
  const steps = curve.isSplit ? 1 : Math.max(2, Math.ceil(span * 7));
  const front = section.offset + block.fromRow * section.rowDepth + margin;
  const back = section.offset + block.toRow * section.rowDepth - margin;
  const outline = [];
  for (let i = 0; i <= steps; i++) {
    outline.push(curve.pointAt(block.start + (span * i) / steps, front).slice(0, 2));
  }
  for (let i = steps; i >= 0; i--) {
    outline.push(curve.pointAt(block.start + (span * i) / steps, back).slice(0, 2));
  }
  return outline;
}
