/** Every language has every text, with the same values and links. */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { importSource } from '../../scripts/import-source.mjs';
import { LANGUAGES, STADIUMS } from '../support/stadiums.mjs';

const { closestLanguage, formatDate, rankEnding, standNames, setLanguage } = await importSource(
  `export { closestLanguage, formatDate, rankEnding, standNames, setLanguage } from './texts/index.js';`,
);
const source = new URL('../../src/', import.meta.url);
const { fr, ...others } = LANGUAGES;

/** { 'studio.title': 'Studio tifo', … } */
const flatten = (texts, prefix = '') =>
  Object.assign(
    {},
    ...Object.entries(texts).map(([key, value]) =>
      typeof value === 'string' ? { [prefix + key]: value } : flatten(value, `${prefix + key}.`),
    ),
  );
const french = flatten(fr);
const valuesOf = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
const countLinks = (text) => (text.match(/\]\(https:/g) ?? []).length;

for (const [language, texts] of Object.entries(others)) {
  test(`${language}: every text is translated`, () => {
    const translated = flatten(texts);
    assert.deepEqual(Object.keys(translated).sort(), Object.keys(french).sort());
    for (const [key, text] of Object.entries(translated)) {
      assert.ok(text.trim(), key);
      assert.deepEqual(valuesOf(text), valuesOf(french[key]), key);
      assert.equal(countLinks(text), countLinks(french[key]), key);
    }
  });
}

test('every stadium has the name of its city', () => {
  assert.deepEqual(Object.keys(fr.cities).sort(), Object.keys(STADIUMS).sort());
});

test('the page and the code only use texts that exist', async () => {
  const files = (await readdir(source, { recursive: true })).filter((name) =>
    /^(index\.html|.*\.js)$/.test(name),
  );
  const pattern = /(?:data-(?:text|label|hint|placeholder|alt)="|\bt\(\s*')([\w.]+)/g;
  let count = 0;
  for (const file of files) {
    for (const [, key] of (await readFile(new URL(file, source), 'utf8')).matchAll(pattern)) {
      assert.ok(Object.hasOwn(french, key), `${file}: ${key}`);
      count++;
    }
  }
  assert.ok(count > 100);
});

test('the language comes from the device, else it is English', () => {
  assert.equal(closestLanguage(['de-AT', 'fr']), 'de');
  assert.equal(closestLanguage(['es-ES', 'de']), 'de');
  assert.equal(closestLanguage(['en-US', 'de']), 'en');
  assert.equal(closestLanguage(['es-ES']), 'en');
});

test('the names of the stands are translated, except proper names', () => {
  setLanguage('de');
  assert.equal(standNames('Nord et Sud'), 'Nord und Süd');
  assert.equal(standNames('Kop et Anfield Road'), 'Kop und Anfield Road');
});

test('ranks and dates are written as in each language', () => {
  const ranks = [1, 2, 3, 4, 11, 12, 21, 22, 103];
  const endings = (language) => {
    setLanguage(language);
    return ranks.map((rank) => `${rank}${rankEnding(rank)}`).join(' ');
  };
  assert.equal(endings('en'), '1st 2nd 3rd 4th 11th 12th 21st 22nd 103rd');
  assert.match(formatDate('2027-01-02T15:00:00', { month: 'long', day: 'numeric' }), /^2 January/);
  assert.equal(endings('fr'), '1er 2e 3e 4e 11e 12e 21e 22e 103e');
  assert.equal(endings('de'), '1. 2. 3. 4. 11. 12. 21. 22. 103.');
});
