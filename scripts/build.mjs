/**
 * Builds the game into a single HTML file.
 *
 *  - dist/virage-fc.html      complete page, sounds and font included, opens on its own
 *  - dist/site/               the website: page, font, sounds loaded after the game, search engine
 *                             and AI files, images
 *  - dist/virage-fc.body.html the same page without the page skeleton, for hosts that add their own
 *
 * `npm run watch` builds again at every change.
 */
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { importSource } from './import-source.mjs';
import { headTags, noScriptContent, SEARCH_TEXT, SITE_IMAGES, siteFiles } from './site.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const site = join(dist, 'site');
const source = (...path) => join(root, 'src', ...path);
const read = (...path) => readFile(source(...path), 'utf8');

const TITLE = 'Virage FC';
const DESCRIPTION = 'Composez vos tifos et vivez-les en 3D depuis la pelouse.';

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
  const { fillHtml } = await importSource(`export { fillHtml } from './texts/index.js';`);
  return fillHtml(html)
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

const look = (styles) => `<style>${styles}</style>`;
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
${look(styles)}`;
  const body = `${noScriptContent()}\n${await gameContent(script)}`;
  await rm(site, { recursive: true, force: true });
  await mkdir(join(site, 'assets'), { recursive: true });
  await writeFile(join(site, 'index.html'), htmlPage(siteHead, body));
  for (const { path, contents } of files) await writeFile(path, contents);
  for (const [name, content] of Object.entries(siteFiles())) {
    await writeFile(join(site, name), content);
  }
  await cp(source('cards'), join(site, 'cards'), { recursive: true });
  await copyFile(source('service-worker.js'), join(site, 'service-worker.js'));
  for (const name of SITE_IMAGES) await copyFile(source('brand', name), join(site, name));
}

/** `assetLoader`: what becomes of sounds and fonts, see https://esbuild.github.io/content-types */
const createContext = (writePages, assetLoader) =>
  esbuild.context({
    entryPoints: { game: source('main.js'), styles: source('styles', 'main.css') },
    outdir: site,
    assetNames: 'assets/[name]-[hash]',
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    write: false,
    loader: { '.mp3': assetLoader, '.woff2': assetLoader },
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
              files: outputFiles.filter((file) => !/\.(js|css)$/.test(file.path)),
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
