/**
 * Builds the game into a single HTML file, sounds included.
 *
 *  - dist/virage-fc.html      complete page, opens on its own
 *  - dist/site/               the website: page, search engine and AI files, images
 *  - dist/virage-fc.body.html the same page without the page skeleton, for hosts that add their own
 *
 * `npm run watch` builds again at every change.
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { headTags, noScriptContent, SITE_IMAGES, siteFiles } from './site.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = (...path) => join(root, 'src', ...path);
const read = (...path) => readFile(source(...path), 'utf8');

const TITLE = 'Virage FC';
const DESCRIPTION = 'Composez vos tifos et vivez-les en 3D depuis la pelouse.';
const SEARCH_TEXT =
  'Virage FC, un simulateur 3D de tifos dans vingt et un stades, en France (Brest, Le Mans, Lens, Lille, Lorient, Lyon, ' +
  'Marseille, Nice, Rennes, Strasbourg, Toulouse, Troyes et deux à Paris), à Monaco, en Allemagne (Dortmund, Leverkusen et Munich), en Espagne (Madrid), en Angleterre (Liverpool) et en Italie (Milan). On se place au centre de la pelouse pour ' +
  "regarder à 360°, on marche, on tire au but, on s'assoit sur n'importe quel siège, puis on " +
  'compose un tifo feuille par feuille, avec motif, texte et banderole, et on le voit se lever ' +
  'dans une vraie ambiance de stade. Rendu réaliste de jour, au crépuscule ou de nuit, comme dans ' +
  'un jeu de football.';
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

async function writePages(script, styles) {
  const look = `<link rel="stylesheet" href="${FONT}">\n<style>${styles}</style>`;
  const game = `${await markup()}
<script>${script.replaceAll('</script', '<\\/script')}</script>
`;
  const embedded = `<title>${TITLE}</title>
<meta name="claude:search" content="${SEARCH_TEXT}">
<meta name="claude:viewport-fit-sides" content="cover">
${look}
${game}`;
  const offlineHead = `<meta name="theme-color" content="#0d6b45">
<meta name="description" content="${DESCRIPTION}">
<link rel="icon" type="image/svg+xml" href="${await dataUri('image/svg+xml', 'brand', 'favicon.svg')}">
<link rel="icon" type="image/png" sizes="32x32" href="${await dataUri('image/png', 'brand', 'favicon-32.png')}">
<link rel="apple-touch-icon" href="${await dataUri('image/png', 'brand', 'apple-touch-icon.png')}">`;
  const siteHead = `${headTags()}
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${look}`;

  const site = join(root, 'dist', 'site');
  await mkdir(site, { recursive: true });
  await writeFile(join(root, 'dist', 'virage-fc.body.html'), embedded);
  await writeFile(join(root, 'dist', 'virage-fc.html'), htmlPage(offlineHead, embedded));
  await writeFile(join(site, 'index.html'), htmlPage(siteHead, `${noScriptContent()}\n${game}`));
  for (const [name, content] of Object.entries(siteFiles())) {
    await writeFile(join(site, name), content);
  }
  for (const name of SITE_IMAGES) await copyFile(source('brand', name), join(site, name));
  console.log('Built dist/virage-fc.html and dist/site/');
}

const pagePlugin = {
  name: 'single-page',
  setup(build) {
    build.onEnd(async ({ errors, outputFiles }) => {
      if (errors.length) return;
      const output = (extension) => outputFiles.find((file) => file.path.endsWith(extension)).text;
      await writePages(output('.js'), output('.css'));
    });
  },
};

const context = await esbuild.context({
  entryPoints: { game: source('main.js'), styles: source('styles', 'main.css') },
  outdir: join(root, 'dist'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  loader: { '.mp3': 'base64' },
  plugins: [pagePlugin],
});

if (process.argv.includes('--watch')) {
  await context.watch();
} else {
  await context.rebuild();
  await context.dispose();
}
