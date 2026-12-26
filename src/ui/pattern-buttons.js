import { byId, createElement } from './dom.js';

const LIGHT = '#fff';
const MEDIUM = '#5d6675';
const DARK = '#2f3640';

const rect = (x, y, width, height, color = LIGHT) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${color}"/>`;
const path = (shape, color = LIGHT) => `<path d="${shape}" fill="${color}"/>`;

function checkersIcon() {
  let squares = '';
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 5; column++) {
      if ((column + row) % 2 === 0) squares += rect(column * 10, row * 10, 10, 10);
    }
  }
  return squares;
}

/** Pattern name (see studio/patterns.js), icon on a 50 × 40 grid. */
const PATTERN_BUTTONS = [
  ['solid', rect(0, 0, 50, 40)],
  ['stripes', rect(0, 0, 10, 40) + rect(20, 0, 10, 40) + rect(40, 0, 10, 40)],
  ['bands', rect(0, 0, 50, 14) + rect(0, 27, 50, 13, MEDIUM)],
  ['twoColorBands', rect(0, 0, 50, 10) + rect(0, 20, 50, 10)],
  ['checkers', checkersIcon()],
  ['diagonal', path('M0 40h10L42 0H32zM22 40h10L64 0H54z')],
  [
    'sunburst',
    path('M25 42L-20 20V0zM25 42L12-10h12zM25 42L50-10h20zM25 42L70 20v20z') +
      `<circle cx="25" cy="42" r="12" fill="${MEDIUM}"/>`,
  ],
  ['chevrons', path('M0 18L25 4l25 14v9L25 13 0 27zM0 40l25-14 25 14v9L25 35 0 49z')],
];

/** Creates the buttons, named by `translatePage`. `onChoose` receives the name of the pattern. */
export function createPatternButtons(onChoose) {
  byId('patterns').replaceChildren(
    ...PATTERN_BUTTONS.map(([pattern, icon]) => {
      const button = createElement('button', { className: 'pattern' });
      button.dataset.pattern = pattern;
      button.dataset.label = `patterns.${pattern}`;
      button.innerHTML = `<svg viewBox="0 0 50 40" preserveAspectRatio="xMidYMid slice">
        ${rect(0, 0, 50, 40, DARK)}${icon}</svg>`;
      button.onclick = () => onChoose(pattern);
      const caption = createElement('div', { className: 'pattern-label' });
      caption.dataset.text = `patterns.${pattern}`;
      return createElement('div', { children: [button, caption] });
    }),
  );
}
