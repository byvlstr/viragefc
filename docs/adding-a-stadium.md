# Adding a stadium

You need a picture of the seating plan from the ticketing site, the capacity, the names and colours
of the stands, and photos of the roof.

## 1. Read the plan

```sh
pip install opencv-python-headless numpy scipy pytesseract   # and the tesseract program
python3 tools/read_plan.py plan.png blocks.json check.png
```

Open `check.png`: names in red need a check, blocks in blue have no name. Then write the data of
the stadium, correcting names by block number (`null` removes a block that is not a stand). Ticket plans are often
sketches: a last argument such as `0.82,0.93` brings the stands closer to the pitch.

```sh
mkdir src/stadiums/nantes
python3 tools/plan_to_game.py blocks.json src/stadiums/nantes/plan.json '{"12": "Loges"}'
```

## 2. Describe the stadium

Create `src/stadiums/nantes/index.js`. `paris-2` is the simplest model. The main settings are:

| Setting                | Meaning                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `key`                  | Short name used in saved files. Never change it afterwards.                                                |
| `country`              | Code of the country: see `src/stadiums/countries.js`, and add it there if it is new                        |
| `sides`                | Names of the stands: top, right, bottom, left of the plan                                                  |
| `endSidesLabel`        | Name of the two ends together, in French: `Nord et Sud`                                                    |
| `endSides`, `homeSide` | The two ends, and the one of the home fans                                                                 |
| `benchSide`            | 1 when the dugouts are at the bottom of the plan, -1 at the top                                            |
| `palette`, `accent`    | Colours of the tifo and of the interface                                                                   |
| `openingTifo`          | Tifo shown at the first visit                                                                              |
| `landmarks`            | Eight points of the front row: middle of the top side, corner, middle of the right side, corner… clockwise |
| `levels`               | One entry per tier: which blocks, height of the first row, slope                                           |
| `screens`, `landscape` | Giant screens (`src/engine/screens.js`), city, trees and hills                                             |

Add the stadium to the list in `src/stadiums/index.js`, and the name of its city, by `key`, to
`cities` in each file of `src/texts`. A stand whose name changes with the language ("Nord") goes to
`stands` there; the others keep their name. Then take the picture of the supporter cards, once the
stadium is finished: `npm run build && npm run cards -- nantes`. The picker, the menus, the website and the
tests find it on their own.

## 3. Match the capacity

```sh
node tools/fit-capacity.mjs nantes
```

Copy the three printed settings into `index.js`.

## 4. Draw the roof

Create `roof.js` next to `index.js` and export `buildRoof({ bowl, root, materials })`. These parts
do most of the work:

- `standOutline` (`src/roofs/stand-outline.js`) measures the back and the top of the stands all
  around, so that the roof fits them.
- `sweepOutline` turns a cross-section into a surface that follows the stands; `addRibs` adds the
  beams along it.
- `RoofKit` (`src/roofs/roof-kit.js`) collects surfaces, bars and floodlights.

`src/stadiums/paris-2/roof.js` uses all of them. A stadium can also have its own surroundings
(`buildSurroundings`, see Munich), track (`buildTrack`, see Monaco) or extras (`buildExtras`, see
the nets in Nice).

Materials shared by several stadiums are in `src/engine/materials.js`. When the stadium needs one of
its own, create `materials.js` in its folder, export `createMaterials` and add it to the description:
see Rennes, whose material also glows at night.

## 5. Check

While you work, test this stadium only. `--update` records its fingerprints:

```sh
npm run test:stadium nantes -- --update
```

Before publishing, update the table of the README and run everything:

```sh
npm run readme && npm run lint && npm test && npm run test:browser
```

## Other ways to describe the stands

- `src/stadiums/lyon`, `nice`: three rings, with blocks traced as an SVG plan
  (`src/bowl/traced-bowl.js`).
- `src/stadiums/paris`, `lens`, `munich`, `marseille`: sections written by hand
  (`src/bowl/section-bowl.js`), when row and block numbers are known precisely.
