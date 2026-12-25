/**
 * Builds the game into a single HTML file.
 *
 *  - dist/virage-fc.html      complete page, sounds included, opens on its own
 *  - dist/site/               the website: page, sounds loaded after it, search engine and AI files,
 *                             images
 *  - dist/virage-fc.body.html the same page without the page skeleton, for hosts that add their own
 *
 * `npm run watch` builds again at every change.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { headTags, noScriptContent, SEARCH_TEXT, SITE_IMAGES, siteFiles } from './site.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = join(dist, 'site');
const source = (...path) => join(root, 'src', ...path);
const read = (...path) => readFile(source(...path), 'utf8');

const TITLE = 'Virage FC';
const DESCRIPTION = 'Composez vos tifos et vivez-les en 3D depuis la pelouse.';
const FONT =
  'https://fonts.googleapis.com/css2?family=Saira+Semi+Condensed:wght@500;600;800&display=swap';

async function dataUri(type, ...path) {
  const content = await readFile(source(...path));
  return `data:${type};base64,${content.toString('base64')}`;
}

async function markup() {
  const word = JSON.parse(await read('brand', 'wordmark.json'));
  const icon = await read('brand', 'icon.svg');
  const values = {
    logoIcon: icon.trim().replace(/^<svg[^>]*>|<\/svg>$/g, ''),
    logoWord: word.word,
    logoWordBox: `0 -1 ${word.w} 86`,
  };
  const html = await read('index.html');
  return html
    .replace(/<!--[\s\S]*?-->\s*/g, '')
    .replace(/\{\{(\w+)\}\}/g, (match, name) => values[name]);
}

const htmlPage = (head, body) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${head}
</head>
<body>
${body}</body>
</html>
`;

const look = (styles) => `<link rel="stylesheet" href="${FONT}">\n<style>${styles}</style>`;
const gameContent = async (script) => `${await markup()}
<script>${script.replaceAll('</script', '<\\/script')}</script>
`;

/** The pages that hold everything. */
async function writeSinglePages({ script, styles }) {
  const embedded = `<title>${TITLE}</title>
<meta name="claude:search" content="${SEARCH_TEXT}">
<meta name="claude:viewport-fit-sides" content="cover">
${look(styles)}
${await gameContent(script)}`;
  const offlineHead = `<meta name="theme-color" content="#0d6b45">
<meta name="description" content="${DESCRIPTION}">
<link rel="icon" type="image/svg+xml" href="${await dataUri('image/svg+xml', 'brand', 'favicon.svg')}">
<link rel="icon" type="image/png" sizes="32x32" href="${await dataUri('image/png', 'brand', 'favicon-32.png')}">
<link rel="apple-touch-icon" href="${await dataUri('image/png', 'brand', 'apple-touch-icon.png')}">`;
  await writeFile(join(dist, 'virage-fc.body.html'), embedded);
  await writeFile(join(dist, 'virage-fc.html'), htmlPage(offlineHead, embedded));
}

async function writeSite({ script, styles, files }) {
  const siteHead = `${headTags()}
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${look(styles)}`;
  const body = `${noScriptContent()}\n${await gameContent(script)}`;
  await rm(site, { recursive: true, force: true });
  await mkdir(join(site, 'sounds'), { recursive: true });
  await writeFile(join(site, 'index.html'), htmlPage(siteHead, body));
  for (const { path, contents } of files) await writeFile(path, contents);
  for (const [name, content] of Object.entries(siteFiles())) {
    await writeFile(join(site, name), content);
  }
  for (const name of SITE_IMAGES) await copyFile(source('brand', name), join(site, name));
}

/** `soundLoader` says what becomes of the recordings, see https://esbuild.github.io/content-types */
const createContext = (writePages, soundLoader) =>
  esbuild.context({
    entryPoints: { game: source('main.js'), styles: source('styles', 'main.css') },
    outdir: site,
    assetNames: 'sounds/[name]-[hash]',
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    write: false,
    loader: { '.mp3': soundLoader },
    plugins: [
      {
        name: 'pages',
        setup(build) {
          build.onEnd(async ({ errors, outputFiles }) => {
            if (errors.length) return;
            const output = (extension) =>
              outputFiles.find((file) => file.path.endsWith(extension)).text;
            await writePages({
              script: output('.js'),
              styles: output('.css'),
              files: outputFiles.filter((file) => file.path.endsWith('.mp3')),
            });
          });
        },
      },
    ],
  });

await mkdir(dist, { recursive: true });
const contexts = await Promise.all([
  createContext(writeSinglePages, 'dataurl'),
  createContext(writeSite, 'file'),
]);
if (process.argv.includes('--watch')) {
  await Promise.all(contexts.map((context) => context.watch()));
} else {
  await Promise.all(contexts.map((context) => context.rebuild()));
  await Promise.all(contexts.map((context) => context.dispose()));
}
console.log('Built dist/virage-fc.html and dist/site/');
