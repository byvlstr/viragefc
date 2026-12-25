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

/** Pattern name (see studio/patterns.js), label, icon on a 50 × 40 grid. */
const PATTERN_BUTTONS = [
  ['solid', 'Uni', rect(0, 0, 50, 40)],
  ['stripes', 'Bandes', rect(0, 0, 10, 40) + rect(20, 0, 10, 40) + rect(40, 0, 10, 40)],
  ['bands', 'Rayures', rect(0, 0, 50, 14) + rect(0, 27, 50, 13, MEDIUM)],
  ['twoColorBands', 'Bicolore', rect(0, 0, 50, 10) + rect(0, 20, 50, 10)],
  ['checkers', 'Damier', checkersIcon()],
  ['diagonal', 'Diagonale', path('M0 40h10L42 0H32zM22 40h10L64 0H54z')],
  [
    'sunburst',
    'Rayons',
    path('M25 42L-20 20V0zM25 42L12-10h12zM25 42L50-10h20zM25 42L70 20v20z') +
      `<circle cx="25" cy="42" r="12" fill="${MEDIUM}"/>`,
  ],
  ['chevrons', 'Chevrons', path('M0 18L25 4l25 14v9L25 13 0 27zM0 40l25-14 25 14v9L25 35 0 49z')],
];

/** Creates the buttons; `onChoose` receives the name of the pattern. */
export function createPatternButtons(onChoose) {
  byId('patterns').replaceChildren(
    ...PATTERN_BUTTONS.map(([pattern, label, icon]) => {
      const button = createElement('button', { className: 'pattern' });
      button.dataset.pattern = pattern;
      button.setAttribute('aria-label', label);
      button.innerHTML = `<svg viewBox="0 0 50 40" preserveAspectRatio="xMidYMid slice">
        ${rect(0, 0, 50, 40, DARK)}${icon}</svg>`;
      button.onclick = () => onChoose(pattern);
      const caption = createElement('div', { className: 'pattern-label', text: label });
      return createElement('div', { children: [button, caption] });
    }),
  );
}
