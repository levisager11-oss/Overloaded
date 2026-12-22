# Overloaded

A bike courier with a wobbly tower of parcels on their back. Every pickup makes the stack taller
and shakier: lean gently into corners, duck under bridges and deliver before it tips.

Play it on Toki: https://overloaded.playtoki.app/

- **First ride**: a new courier's first minute is a short, wide road that cannot crash. A card at
  the top says what to do next (steer, lean gently, duck, brake, deliver). The title's big
  **Ride!** starts it; once it is done the same button starts the next route.
- **Routes**: nine districts, each with bronze, silver and gold for the parcels you deliver. The
  first six open one after another as they always did (Old Town, Market Street, The Park,
  Harbour, Hill Road, Night Shift); the three from 2.0 branch off them: **Beach Boardwalk** after
  The Park (soft sand, sharp gusts off the sea, crowds), **Rainy Docks** after Harbour (rain,
  puddles that make the bike slide, wet planks, crane hooks) and **Building Site** after Hill Road
  (ramps, scaffolding, beams, barriers, gravel).
- **Endless shift**: hand parcels over at green bays to win time; three crashes end the shift.
- **Daily route**: the same route and twist for everyone, new at 00:00 UTC (from 22 December 2026
  it also picks the three newer districts).
- **Race friends**: rooms with a 4-letter code, up to 8 couriers, bump into each other's stacks.
- **Wardrobe**: skin, eyes, face, hair, hair colour and clothes are free for everyone; jersey
  colours and hats are bought with coins. The dice puts together a courier at random.
- **Garage and parcel book**: nine bikes, parts that change how a bike rides (grippy or chunky
  tyres, bungee cords, a sprung fork), paint and bells; 27 kinds of parcels.

## Controls

Arrow keys or A/D steer, Up/W/Shift ducks, Down/S/Space brakes, B rings the bell, Esc pauses.
On phones: drag on the left half to steer, buttons on the right to brake and duck. Gamepads work too.

## Development

```bash
npm install
npm run dev      # http://localhost:5199
npm test         # physics, routes, texts and toki.json
npm run build    # the game in dist/
```

Only in development, the address takes extra settings: `?q=low|medium|high` fixes the picture
quality, `?go=route:oldtown` starts a ride, `?bot` lets the computer steer, `?turbo=4` runs several
steps per picture (for slow test machines), `?relay=ws://localhost:8787` uses a local relay.
`dev/play.cjs` and `dev/race.cjs` drive the game in a headless browser for screenshots.
`dev/gallery.html` shows single things in the game's light: `?what=world&route=market`,
`?what=props&set=houses`, `?what=cast` (couriers), `?ids=cake,tv` (parcels); with `&still` it draws
only when `__frame({ s: 60, turn: 2.7, back: 4 })` asks for a picture. `dev/logo.html` draws the logo and
`dev/thumbs.html` the little pictures of every item.

`tests/tune*.mjs` print how computer riders do on each route (`node tests/tune2.mjs`), for
balancing. `PORT=5113 node dev/play.cjs …` and `PORT=… ROUTE=docks node dev/race.cjs` use another
dev server port and route.

## How it is made

- `src/sim/`: the ride itself, without any drawing: the road (`track.js`), the bike (`bike.js`),
  the tower of parcels (`stack.js`, a balanced broom that sways late) and one ride (`run.js`).
- `src/data/`: routes (and the first ride, `firstTrack`), the daily route and the endless road,
  parcels (a parcel's `home` is the district where it turns up from the start), bikes, the courier's
  looks (`packLook` squeezes the new ones into the bell's word, so the relay and older games need
  no change: only add to the ends of those lists), parts
  (`rideStats` adds a bike's and its parts' perks: `loose`, `accel`, `grip`, `wet`, `soft`, see
  `sim/bike.js`) and the shop. A track stores its theme as a number: only add themes at the end of
  `THEMES`. New routes need an `after` (the route whose bronze opens them).
- `src/render/`: Three.js, meant to look like an animated film. Everything is built from code.
  - `builder.js`: shapes with colours baked in; a corner also carries what it is made of (`KIND`)
    and how far it sways. A piece of the world sorts its parts by size, so small ones are left out
    far away (`tiers`, `reach`).
  - `film.js`: one shader paints plaster, brick, tiles, planks, leaves, cloth and windows with rooms
    behind them, and the road (`ROAD`), from numbers; there are no picture files. `LOW_*` are the
    light versions for weaker devices.
  - `engine.js`: light, sky, sea and weather of each district (`LOOKS`) and the three picture levels
    (`QUALITY`); `post.js`: the finish at "high" (bloom, soft shade in corners, wet mirrors, focus).
  - `houses.js`, `props.js`, `parcelModels.js`, `riderBody/Head/Bikes.js`: the models; `life.js`:
    passers-by, birds, smoke and leaves; `rideView.js`: things on the road, streaks, confetti.
- `src/game/`: a ride on screen (`session.js`), sound and music, saves, controls, texts (English
  and German), Toki, and how often a picture is drawn (`pace.js`): menus and the results card 30
  a second, a ride at the screen's rate but at most 60 on phones, a paused ride not at all, and
  **Battery saver** (settings) 30 everywhere at the "Fast" picture (the picture choice is locked
  meanwhile). The ride itself always steps at a fixed 60 a second (`DT` in `sim/run.js`), so the
  drawing rate never changes what happens, also in races.
- Start-up: `index.html` already shows the logo; the fonts load while the first five
  pieces of the district are built (the menu camera never sees further), the shaders are handed
  to the driver early (`eng.warm`), the rest of the district is built a few milliseconds at a time
  on the title (`world.buildSome`), and the parcel pictures (`ui/thumbs.js`) are made after the
  title is up, never during a ride.
- `src/ui/`: menus, HUD and results, plain DOM and CSS, in the style of a courier's post bag.
  `thumbs.js` draws the pictures of parcels, bikes and looks when a screen asks for them; the
  postcards in `public/ui/` were photographed in the game.
- `src/net/` and `relay/`: online races. The relay is a Cloudflare Worker with one Durable Object
  per room (`relay/README.md`). Games from 2.0 connect with `&f=2`; a room only rides the newer
  routes while every game in it sent that, and an older game can't join a room set to one.
- Music in `public/music/` was made with ElevenLabs (`districts.mp3` plays on the Beach Boardwalk, Rainy Docks and Building Site); every sound effect is made in code (also the
  rain on the docks, the waves at the beach and the splash of a puddle).

## Toki

`toki.json` describes the game for Toki (texts, high-score lists, achievements, pictures).
Lists: the main one is the tallest stack delivered (cm); one per route of the first six, the
endless shift, the daily route (a day list) and `city`, every route's best points added up (the
three newer districts have no list of their own: only two of Toki's list slots were left).

Stats moments (`toki.event`, sent once per visit by `stat()` in `main.js`; Toki counts each once per
player and day):

| Name | When |
| --- | --- |
| `game-start` | the game has loaded |
| `first-ride-start` | the first ride starts |
| `first-ride-steer` | the second parcel of the first ride is picked up |
| `first-ride-duck` | the courier is past the banner to duck under |
| `first-ride-brake` | the courier is past the sharp bend |
| `first-ride-done` | the first ride delivered something |
| `district-<id>` | a ride on that route starts (`oldtown`, `market`, `park`, `beach`, `harbour`, `docks`, `hills`, `site`, `night`) |
| `medal-won` | a route's first medal |
| `endless-played` | an endless shift ended |
| `daily-played` | a daily route ended |
| `room-opened` / `room-joined` | in a room for racing friends: opened it / joined it |

`.github/workflows/toki.yml` builds the game and puts it on Toki on every push to `main`,
without a key: Toki accepts the upload because the game follows this repository.
