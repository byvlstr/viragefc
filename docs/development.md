# Development

Node.js 20 or later is needed. `npm run watch` builds the game again at every change.

## Checks

```sh
npm run lint           # code style
npm test               # curves and seats, a few seconds
npx playwright install chromium   # once, for the next line
npm run test:browser   # plays the game in a real browser, several minutes
npm run test:stadium milan   # everything about one stadium, about a minute
npm run readme         # writes the table of stadiums of the README
```

`tests/baseline` holds the fingerprint of every seat and every object of the stadiums, so a
change that moves something by accident is caught. When a stadium is changed on purpose:

```sh
npm run test:update    # records the new fingerprints: check the differences before committing
```

`tests/fixtures` holds tifos saved by earlier versions, which must keep opening.

## Where things are

```
src/
  main.js        starts the game and connects the menus to it
  app/           the game: loading a stadium, camera, keyboard and touch, main loop
  stadiums/      one folder per stadium: description, seating plan, roof, own materials
  bowl/          works out where each seat goes
  stands/        concrete: steps, aisles, entrances, walls
  roofs/         parts shared by several roofs
  engine/        picture: materials, light, sky, crowd, pitch, ball, scenery
  studio/        the tifo: patterns, banner, saved files
  ui/            menus and panels
  texts/         every text of the game, one file per language
  audio/         crowd sound
  video/         vertical video of a tifo
  styles/        style sheets
  brand/         logo
  fonts/         font of the interface and of the tifo texts
  sponsors.json  fake sponsors of the LED boards, the same in every stadium
scripts/         build
tools/           from the picture of a seating plan to a stadium
tests/           unit/ (Node) and browser/ (Playwright)
docs/            how to add a stadium, credits
```

A stadium never needs a special case in the shared code: what makes it different is written in its
own folder. See [Adding a stadium](adding-a-stadium.md).

## Good to know

- One unit is one metre. x runs along the pitch, z across it, y up.
- The names inside saved files (`stade`, `blocs`, `sieges`…), the stadium keys and the browser
  storage names must not change: people would lose their tifos.
- URL parameters for testing: `?s=lens&time=nuit&q=low`. The list is in `src/app/environment.js`.
- `window.virage` gives access to the game from the browser console.

## Texts and languages

No text is written in the page or in the code: `src/index.html` names it (`data-text="home.enter"`)
and the code calls `t('home.enter')`. The texts are in `src/texts/fr.json` and `de.json`.

At the first visit the game takes the language of the device, or French. Visitors change it in
"Ma saison", "Paramètres". To add a language, translate `fr.json` in a new file and add it to
`src/texts/index.js`: `npm test` says what is missing.

What search engines read (`scripts/site.mjs`) is in French only.

## Installation on the home screen

`src/app/installation.js` says if the game can be installed, and how: with the window of the browser,
or with steps to follow on an iPhone. `src/ui/install-invitation.js` invites players on the welcome
screen from the second visit (again 30 days after a refusal), after the creation of a card, and in
"Ma saison". An installed game on an iPhone has its own storage: it asks for the card once.

## Reminders

The server sends up to three reminders a week to the devices that asked for them. `src/app/reminders.js`
gives it the address of the device, `src/ui/reminder-settings.js` asks the player once, after a tifo
was sent, and holds the setting in "Ma saison", "Paramètres". `src/service-worker.js` shows the
reminders when the game is closed. Their texts are on the server, in the language of the device. On an
iPhone, only an installed game can receive them.

## The season and its server

The game works without a server. The season needs one, in a private repository: its address is in
`src/app/server.js`, and `src/app/supporter.js` holds the supporter card of the device. The code of a
card is in its link after `#`, so that it is never sent when the page is opened.

The front of the card shows the picture of the stadium from `src/cards`, taken by
`npm run build && npm run cards -- <key>`. Without it, the card shows the plan of the stadium.

The tifo of the week is the file that the studio saves, with its banners in large pixels
(`src/app/contest.js`, `src/ui/weekly-tifo.js`). It is kept apart from the
tifos of the creation mode (`switchTifo` in `src/app/game.js`). When it is sent, `src/app/card-photo.js` takes its
picture for the card. Each panel that opens calls `openLayer` (`src/ui/back-button.js`), so that the
back button of a phone closes it.

`tests/browser/connection.test.mjs` plays with a small imitation of this server.

## The website

The page is `index.html`; the font and the sounds are separate files, and the sounds are loaded once
the game is visible. Nothing is loaded from another site. Every push
to `main` runs the checks, builds `dist/site` and publishes it on GitHub Pages at
[viragefc.com](https://viragefc.com) (`.github/workflows/publish.yml`).

What search engines, social networks and AI assistants read (title, description, structured data,
`sitemap.xml`, `robots.txt`, `llms.txt`) is written in `scripts/site.mjs`. The picture shown when the
link is shared is `src/brand/social-card.jpg`.
