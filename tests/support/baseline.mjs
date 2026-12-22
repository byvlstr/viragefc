import { readFile, writeFile } from 'node:fs/promises';

const isUpdating = process.env.UPDATE_BASELINE === '1';
const locate = (name) => new URL(`../baseline/${name}.json`, import.meta.url);

/**
 * Reference values recorded earlier. With UPDATE_BASELINE=1 the new values replace them: do it
 * only when a stadium was changed on purpose, and look at the differences before committing.
 */
export async function openBaseline(name) {
  const values = JSON.parse(await readFile(locate(name), 'utf8').catch(() => '{}'));
  return {
    isUpdating,
    get: (key) => values[key],
    set: (key, value) => {
      values[key] = value;
    },
    save: () => writeFile(locate(name), `${JSON.stringify(values, null, 2)}\n`),
  };
}
