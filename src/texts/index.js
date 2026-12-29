/**
 * Every text of the game, one file per language. To add a language: translate fr.json in a new file
 * and add it to LANGUAGES. The tests check that nothing is missing.
 *
 * In the files, {name} is replaced by a value and [text](address) is a link.
 */
import de from './de.json';
import en from './en.json';
import fr from './fr.json';

/** The first one is the one of the page before any script, which search engines read. */
export const LANGUAGES = { fr, de, en };
/** For a visitor who speaks none of them. */
const COMMON_LANGUAGE = 'en';

let [current] = Object.keys(LANGUAGES);
const listeners = [];

export const currentLanguage = () => current;

/** Calls `listener` after each change, to write again what is not in index.html. */
export const onLanguageChange = (listener) => listeners.push(listener);

export function setLanguage(language) {
  if (!Object.hasOwn(LANGUAGES, language) || language === current) return;
  current = language;
  for (const listener of listeners) listener();
}

/** `preferred`: languages of the browser, such as "de-AT", best first. */
export function closestLanguage(preferred) {
  const codes = preferred.map((name) => name.toLowerCase().split('-')[0]);
  return codes.find((code) => Object.hasOwn(LANGUAGES, code)) ?? COMMON_LANGUAGE;
}

/** The text of a key such as "studio.title", with its values. */
export function t(key, values = {}) {
  const text = key.split('.').reduce((part, name) => part?.[name], LANGUAGES[current]);
  if (typeof text !== 'string') throw new Error(`No text "${key}" in ${current}.json`);
  return text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}

export const formatNumber = (value, options) => value.toLocaleString(t('language.locale'), options);

export const formatDate = (date, options) =>
  new Date(date).toLocaleString(t('language.locale'), options);

/** End of a rank: "er" for 1, "nd" for 22… */
export const rankEnding = (rank) => {
  const rules = new Intl.PluralRules(t('language.locale'), { type: 'ordinal' });
  return t(`ranking.ordinal.${rules.select(rank)}`);
};

export const cityName = (stadium) => t(`cities.${stadium.key}`);

/** Most stands have a proper name, which stays the same in every language. */
export const standName = (name) => LANGUAGES[current].stands[name] ?? name;

/** "Nord et Sud", as written in the stadiums. */
export const standNames = (names) =>
  names
    .split(' et ')
    .map(standName)
    .join(` ${t('common.and')} `);

const escapeHtml = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const toHtml = (text) =>
  escapeHtml(text).replace(
    /\[([^\]]+)\]\((https:[^)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener">$1</a>',
  );

/** Attributes of index.html that name a text, and where the text goes. */
const TEXT_ATTRIBUTES = {
  'data-label': ['aria-label'],
  'data-hint': ['title', 'aria-label'],
  'data-placeholder': ['placeholder'],
  'data-alt': ['alt'],
};

/** Writes the texts in the source of the page, when it is built. */
export function fillHtml(html) {
  let filled = html.replace(
    /<[^>]*\sdata-text="([^"]+)"[^>]*>/g,
    (tag, key) => tag + toHtml(t(key)),
  );
  for (const [attribute, targets] of Object.entries(TEXT_ATTRIBUTES)) {
    filled = filled.replace(new RegExp(`${attribute}="([^"]+)"`, 'g'), (source, key) =>
      [source, ...targets.map((target) => `${target}="${escapeHtml(t(key))}"`)].join(' '),
    );
  }
  return filled;
}

/** Writes the texts of the page again, in the current language. */
export function translatePage() {
  document.documentElement.lang = current;
  for (const element of document.querySelectorAll('[data-text]')) {
    element.innerHTML = toHtml(t(element.dataset.text));
  }
  for (const [attribute, targets] of Object.entries(TEXT_ATTRIBUTES)) {
    for (const element of document.querySelectorAll(`[${attribute}]`)) {
      const text = t(element.getAttribute(attribute));
      for (const target of targets) element.setAttribute(target, text);
    }
  }
}
