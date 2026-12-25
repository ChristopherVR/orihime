# Orihime

Co-op action RPG in the browser. Space-opera anime look in 2.5D (Three.js, cel-shaded), soulslike bosses, 1-4 players online and/or on one screen. Design and mission list: `docs/design.md`. The cartoon game *Silk* started from the same code but is a separate game in its own repo (`ChristopherVR/silk`); do not mix the two.

## Commands

- `pnpm dev:up`: start the review build in the background at the `webPort` in `package.json` (does nothing if already up). The user reviews there and wants it always running, so check it is up when starting work and still loads after changes. Log: `dev.log`. Stop: `pnpm dev:down`.
- `pnpm check`: typecheck and tests.
- `pnpm shots`: plays the game in headless Chrome (first launch, ship menus, two-browser online), fails on any page error, writes `shots/*.png`. Run it after touching `src/client`, and look at the pictures.
- `pnpm pads`: the same with pretend gamepads: menus by pad, four players on one screen, frame times.
- `node scripts/gallery.ts <sheet>`: contact sheets without playing: `heroes` (add `&turn=-1.2` for full kit), `cast`, `moves`, `vessels`, `grunts`, `bosses`, `busts`, `film&id=0|1|2`, and any moment of a mission, e.g. `'stage&id=mars&x=0&y=-1750&n=230&done=3'` (`done` = bitmask of cleared rooms, `n` = ticks to run).
- `pnpm build:artifact`: the game as a lone page with no server (no online play), in `dist-artifact`, for publishing as a Claude Artifact and trying on a phone.
- `pnpm start`: production build and server on one port (8787, or `PORT`). To host it: `docs/hosting.md`.

Node runs the TypeScript directly, so imports need `.ts` extensions and syntax must be erasable (no enums, no parameter properties).

## Layout

| Path | Role |
| --- | --- |
| `src/sim` | The game. Pure TypeScript, 60 Hz fixed step. No DOM, Node, clock or `Math.random` (use `random(world)`). |
| `src/story` | Cast, cinematics, radio lines. Every line is voiced. |
| `src/net` | Message types and validation, and `Room` (one party's game, transport-agnostic). |
| `src/server` | Room registry, WebSockets, static files. |
| `src/client` | Input, prediction, HUD, menus, audio, saves. |
| `src/client/three` | Models, places, effects, film sets: everything drawn in 3D, as code. |
| `three/people.ts` | The rig every person shares; `heads.ts` (faces, hair), `wardrobe.ts` (clothes), `sculpt.ts` (body surfaces, hair clumps, cloth). |
| `src/client/art` | Painted floors and skies (canvas textures). |
| `tools/audio` | Makes `public/audio`. See `tools/audio/CREDITS.md`. |

## Rules that keep co-op working

- The server decides everything. Couch play is the same `Room` running inside the tab; do not add an offline-only path.
- `stepPlayer` may only touch the player it is given, because the client runs the same function to predict. Anything affecting others goes in `world.ts` or `combat.ts`.
- Menus only send an `Action`; `act()` in `world.ts` decides.
- Tuning numbers live in `data.ts`, `items.ts` and `difficulty.ts`; boss moves in `enemies/bosses.ts`. Units are ticks and world units.
- Keys live in `client/bindings.ts`. Text that names one uses `keyFor` or `withKeys`, never a letter.
- Anything from a socket or a save goes through the cleaners in `src/net/protocol.ts`. Player names reach the DOM through `textContent` only.
- Bump `PROTOCOL` when message shapes or sim behaviour change.
- Loot is never competitive: everyone rolls their own.

## Phones

- Thumb controls are the `touch` device: `client/touch.ts` (buttons), `client/aim.ts` (which enemy a touch player faces). They only make input; the sim does not know about them.
- Small-screen styles are at the end of `style.css`. `.touching` is on `body` while someone plays by touch. Check 390x780 and 800x360 after changing the HUD or a menu.

## Adding things

- **Mission**: an entry in `STAGES` (`src/sim/stages.ts`). Alternate space and ground, and give each ground mission its own way to fight (`ride`, `rule`). A new theme needs a mood in `three/place.ts`, a floor in `art/floors.ts` or a sky in `art/sky.ts`.
- **Boss**: numbers in `data.ts`, moves in `enemies/bosses.ts`, a model in `three/beasts.ts` or `three/ships.ts`. Magenta attacks are always parryable.
- **Item**: an entry in `BASES`; modules also need a picture in `client/icons.ts`.
- **Dialogue**: add lines to `scenes.ts` or `radio.ts`, then run `tools/audio/voices.py`, which records only what changed.
- **Balance**: `test/balance.test.ts` plays bots of two skill levels, solo and duo, on every boss. Read the win rates after combat changes with `pnpm vitest run --disable-console-intercept`.

## Art direction

Ink outlines, two-tone cel shading with coloured shadows, glow, film grain, models animated on twos, a tilted Hades-like camera, big silhouettes. Characters, ships, names, lettering, music and story must be original: the feel of old space-opera anime, rubber-hose cartoons and soulslikes is fair game, but nobody's characters, designs, assets or catchphrases are.
