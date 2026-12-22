# Virage FC

Compose a football tifo seat by seat, then watch it rise in a realistic 3D stadium.

Walk on the pitch, look around, take a shot, sit in any seat, and build the display of the crowd
with patterns, text, a banner or a brush. Everything runs in the browser from a single HTML file.
The interface is in French.

| Stadium   | Seats in the game | Published capacity |
| --------- | ----------------: | -----------------: |
| Lens      |            38,223 |             38,223 |
| Lyon      |            59,270 |             59,186 |
| Marseille |            67,206 |             67,394 |
| Monaco    |            16,352 |             16,360 |
| Munich    |            70,034 |             70,000 |
| Nice      |            36,151 |             36,178 |
| Paris     |            47,932 |             47,929 |
| Paris 2   |            20,045 |             20,000 |

## Getting started

Node.js 20 or later is needed.

```sh
npm install
npm run build      # writes dist/virage-fc.html: open it in a browser
npm run watch      # builds again at every change
```

## Checks

```sh
npm run lint           # code style
npm test               # curves and seats, a few seconds
npx playwright install chromium   # once, for the next line
npm run test:browser   # plays the game in a real browser, several minutes
```

`tests/baseline` holds the fingerprint of every seat and every object of the eight stadiums, so a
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
  stadiums/      one folder per stadium: description, seating plan, roof
  bowl/          works out where each seat goes
  stands/        concrete: steps, aisles, entrances, walls
  roofs/         parts shared by several roofs
  engine/        picture: materials, light, sky, crowd, pitch, ball, scenery
  studio/        the tifo: patterns, banner, saved files
  ui/            menus and panels
  audio/         crowd sound
  styles/        style sheets
  brand/         logo
scripts/         build
tools/           from the picture of a seating plan to a stadium
tests/           unit/ (Node) and browser/ (Playwright)
docs/            how to add a stadium, credits
```

A stadium never needs a special case in the shared code: what makes it different is written in its
own folder. See [Adding a stadium](docs/adding-a-stadium.md).

## Good to know

- One unit is one metre. x runs along the pitch, z across it, y up.
- The names inside saved files (`stade`, `blocs`, `sieges`…), the stadium keys and the browser
  storage names must not change: people would lose their tifos.
- URL parameters for testing: `?s=lens&time=nuit&q=low`. The list is in `src/app/environment.js`.
- `window.virage` gives access to the game from the browser console.

Credits for the sounds, the font and three.js: [docs/credits.md](docs/credits.md).
