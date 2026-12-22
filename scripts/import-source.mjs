import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));

/** Imports source modules in Node: esbuild handles the JSON plans the way the game does. */
export async function importSource(code) {
  const folder = await mkdtemp(join(tmpdir(), 'virage-fc-'));
  const outfile = join(folder, 'bundle.mjs');
  await build({
    stdin: { contents: code, resolveDir: join(root, 'src'), loader: 'js' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
  });
  try {
    return await import(pathToFileURL(outfile));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
