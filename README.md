# Overloaded

A bike courier with a wobbly tower of parcels on their back. Every pickup makes the stack taller
and shakier: lean gently into corners, duck under bridges and deliver before it tips.

Play it on Toki: https://overloaded.playtoki.app/

- **Routes**: six districts (Old Town, Market Street, The Park, Harbour, Hill Road, Night Shift),
  unlocked one after another, each with bronze, silver and gold for the parcels you deliver.
- **Endless shift**: hand parcels over at green bays to win time; three crashes end the shift.
- **Daily route**: the same route and twist for everyone, new at 00:00 UTC.
- **Race friends**: rooms with a 4-letter code, up to 8 couriers, bump into each other's stacks.
- **Garage and parcel book**: bikes, paint, jerseys, hats and bells; 21 kinds of parcels.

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

`tests/tune*.mjs` print how computer riders do on each route (`node tests/tune2.mjs`), for
balancing.

## How it is made

- `src/sim/`: the ride itself, without any drawing: the road (`track.js`), the bike (`bike.js`),
  the tower of parcels (`stack.js`, a balanced broom that sways late) and one ride (`run.js`).
- `src/data/`: routes, the daily route and the endless road, parcels, bikes and the shop.
- `src/render/`: Three.js: the toy city built from code (houses, props, parcels, the courier),
  lighting, shadows and the picture's finish (`engine.js`).
- `src/game/`: a ride on screen (`session.js`), sound and music, saves, controls, texts (English
  and German), Toki.
- `src/ui/`: menus, HUD and results, plain DOM and CSS.
- `src/net/` and `relay/`: online races. The relay is a Cloudflare Worker with one Durable Object
  per room (`relay/README.md`).
- Music in `public/music/` was made with ElevenLabs; every sound effect is made in code.

## Toki

`toki.json` describes the game for Toki (texts, high-score lists, achievements, pictures).
`.github/workflows/toki.yml` builds the game and puts it on Toki on every push to the game's
branch, without a key: Toki accepts the upload because the game follows this repository.
