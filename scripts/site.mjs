/**
 * Everything search engines, social networks and AI assistants read about the game. The stadium
 * list comes from the game itself, so it stays right when a stadium is added.
 */
import { importSource } from './import-source.mjs';

const { STADIUMS, COUNTRIES, LANGUAGES, cityName } = await importSource(`
  export { STADIUMS } from './stadiums/index.js';
  export { COUNTRIES } from './stadiums/countries.js';
  export { LANGUAGES, cityName } from './texts/index.js';
`);

const SITE_URL = 'https://viragefc.com/';
const REPOSITORY_URL = 'https://github.com/byvlstr/viragefc';
const AUTHOR = 'Valentin Lungenstrass';
const NAME = 'Virage FC';
const TITLE = 'Virage FC : créez vos tifos de football en 3D';
const DESCRIPTION =
  'Créez un tifo de football siège par siège, puis regardez-le se lever dans un stade 3D ' +
  'réaliste : Lyon, Marseille, Paris, Lille, Rennes, Lens, Munich… Jeu en ligne gratuit.';
const SOCIAL_CARD = `${SITE_URL}social-card.jpg`;
const SOCIAL_CARD_TEXT = 'Menu de Virage FC, avec le stade de Lyon en 3D et son tifo rouge et bleu';

const FEATURES = [
  'Création de tifos siège par siège, au pinceau',
  'Motifs, textes, images en feuilles et banderoles',
  'Lever du tifo animé, feuille par feuille',
  'Vues depuis la pelouse, un drone ou n’importe quel siège',
  'Ambiance sonore de stade, fumigènes, jour, soir et nuit',
  'Tirs au but avec le ballon',
  'Sauvegarde du tifo, photo PNG, vidéo 360° et plan des feuilles par siège',
];

const countryNames = LANGUAGES.fr.countries;
const stadiums = Object.values(STADIUMS)
  .sort((a, b) => b.officialCapacity - a.officialCapacity)
  .map((stadium) => ({ ...stadium, city: cityName(stadium) }));

/** « en France (Brest, Lyon et Nice), à Monaco et en Espagne (Madrid) » */
function stadiumsByCountry() {
  const list = new Intl.ListFormat('fr');
  const parts = Object.entries(COUNTRIES).map(([code, { place }]) => {
    const cities = stadiums
      .filter(({ country }) => country === code)
      .map(({ city }) => city)
      .sort((a, b) => a.localeCompare(b, 'fr'));
    return cities.join() === countryNames[code] ? place : `${place} (${list.format(cities)})`;
  });
  return list.format(parts);
}

/** Describes the game to the search of the hosts that show it inside their own page. */
export const SEARCH_TEXT =
  `Virage FC, un simulateur 3D de tifos dans ${stadiums.length} stades, ${stadiumsByCountry()}. ` +
  'On se place au centre de la pelouse pour ' +
  "regarder à 360°, on marche, on tire au but, on s'assoit sur n'importe quel siège, puis on " +
  'compose un tifo feuille par feuille, avec motif, texte et banderole, et on le voit se lever ' +
  'dans une vraie ambiance de stade. Rendu réaliste de jour, au crépuscule ou de nuit, comme dans ' +
  'un jeu de football.';

const escapeHtml = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}#website`,
      url: SITE_URL,
      name: NAME,
      inLanguage: Object.keys(LANGUAGES),
      publisher: { '@id': `${SITE_URL}#author` },
    },
    { '@type': 'Person', '@id': `${SITE_URL}#author`, name: AUTHOR },
    {
      '@type': ['VideoGame', 'WebApplication'],
      '@id': `${SITE_URL}#game`,
      url: SITE_URL,
      name: NAME,
      description: DESCRIPTION,
      image: SOCIAL_CARD,
      inLanguage: Object.keys(LANGUAGES),
      genre: ['Football', 'Simulation', 'Création'],
      applicationCategory: 'GameApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript and WebGL 2',
      gamePlatform: ['Web browser', 'Smartphone'],
      playMode: 'SinglePlayer',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      featureList: FEATURES,
      gameLocation: stadiums.map(({ city, country }) => ({
        '@type': 'Place',
        name: `${city}, ${countryNames[country]}`,
      })),
      author: { '@id': `${SITE_URL}#author` },
      license: `${REPOSITORY_URL}/blob/main/LICENSE`,
      sameAs: REPOSITORY_URL,
    },
  ],
};

/** Tags for the <head> of the website. */
export function headTags() {
  const named = {
    description: DESCRIPTION,
    author: AUTHOR,
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    'theme-color': '#0d6b45',
    'application-name': NAME,
    'apple-mobile-web-app-title': NAME,
    'twitter:card': 'summary_large_image',
    'twitter:title': TITLE,
    'twitter:description': DESCRIPTION,
    'twitter:image': SOCIAL_CARD,
    'twitter:image:alt': SOCIAL_CARD_TEXT,
  };
  const properties = {
    'og:type': 'website',
    'og:site_name': NAME,
    'og:locale': 'fr_FR',
    'og:url': SITE_URL,
    'og:title': TITLE,
    'og:description': DESCRIPTION,
    'og:image': SOCIAL_CARD,
    'og:image:type': 'image/jpeg',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': SOCIAL_CARD_TEXT,
  };
  const tags = (attribute, values) =>
    Object.entries(values).map(
      ([name, content]) => `<meta ${attribute}="${name}" content="${escapeHtml(content)}">`,
    );
  const json = JSON.stringify(structuredData).replaceAll('<', '\\u003c');
  return [
    `<title>${escapeHtml(TITLE)}</title>`,
    `<link rel="canonical" href="${SITE_URL}">`,
    ...tags('name', named),
    ...tags('property', properties),
    '<link rel="manifest" href="/site.webmanifest">',
    '<link rel="alternate" type="text/markdown" href="/llms.txt" title="Présentation pour les IA">',
    `<script type="application/ld+json">${json}</script>`,
  ].join('\n');
}

/** Shown instead of the 3D game to visitors and robots without JavaScript. */
export function noScriptContent() {
  const items = (list) => list.map((text) => `<li>${escapeHtml(text)}</li>`).join('');
  const places = stadiums.map(({ city, country }) => `${city} (${countryNames[country]})`);
  return `<noscript>
<style>#loading,#intro{display:none!important}html,body{overflow:auto!important}</style>
<main style="max-width:42em;margin:auto;padding:24px">
<h1>${escapeHtml(TITLE)}</h1>
<p>${escapeHtml(DESCRIPTION)}</p>
<p>Activez JavaScript pour jouer.</p>
<h2>Dans le jeu</h2><ul>${items(FEATURES)}</ul>
<h2>Les stades</h2><ul>${items(places)}</ul>
<p><a href="${REPOSITORY_URL}">Code source</a></p>
</main>
</noscript>`;
}

/** Facts for AI assistants, see https://llmstxt.org */
function llmsText() {
  const list = stadiums.map(
    ({ city, country, officialCapacity }) =>
      `- ${city} (${COUNTRIES[country].english}): ${officialCapacity.toLocaleString('en-US')} seats`,
  );
  return `# ${NAME}

> ${NAME} is a football game where you create tifos seat by seat, then watch them rise in a realistic 3D stadium. It is free, runs in a web browser and works on smartphones. The interface is in French and German.

A tifo is a display made by the fans in the stands of a football stadium, usually with coloured sheets held up at every seat, large banners, or both.

- Website: ${SITE_URL}
- Author: ${AUTHOR}
- Languages of the game: French and German
- Price: free, no account needed
- Needs: a web browser with WebGL 2, on a computer or a smartphone
- Licence of the code: MIT

## What players can do

- Fill a stand, a tier or the whole stadium with patterns: plain, stripes, bands, two-colour bands, checkers, diagonal, sunburst, chevrons
- Write a text, turn their own image into coloured sheets or into a banner, or paint seat by seat with a brush
- Raise the tifo and watch it from the pitch, from a drone, or from any seat
- Choose daylight, sunset or night, light flares, and choose the sound of the crowd
- Walk on the pitch and take shots at goal
- Save a tifo, reopen it, export a photo or a vertical 360° video, or export a spreadsheet with the colour of the sheet for every seat

## Stadiums (published capacity)

${list.join('\n')}

Stadiums are named after their city only. "Paris 2" is a second stadium in Paris; a colour tells apart those of Manchester and London.

## Links

- [Play](${SITE_URL}): the game
- [Source code](${REPOSITORY_URL}): code, documentation and tests
- [Adding a stadium](${REPOSITORY_URL}/blob/main/docs/adding-a-stadium.md): from a seating plan to a 3D stadium
`;
}

const manifest = {
  name: NAME,
  short_name: NAME,
  description: DESCRIPTION,
  lang: 'fr',
  start_url: '/',
  display: 'standalone',
  background_color: '#15181d',
  theme_color: '#0d6b45',
  icons: [192, 512].map((size) => ({
    src: `/icon-${size}.png`,
    sizes: `${size}x${size}`,
    type: 'image/png',
  })),
};

/** Text files published next to the page. */
export const siteFiles = () => ({
  'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE_URL}</loc></url>
</urlset>
`,
  'llms.txt': llmsText(),
  'site.webmanifest': `${JSON.stringify(manifest, null, 2)}\n`,
});

/** Images published next to the page, from src/brand. */
export const SITE_IMAGES = [
  'favicon.ico',
  'favicon.svg',
  'favicon-32.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'badge-96.png',
  'social-card.jpg',
];
