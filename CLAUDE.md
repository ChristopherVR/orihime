# Orihime

Co-op action RPG in the browser. Space-opera anime look in 2.5D (Three.js, cel-shaded), soulslike bosses, 1-4 players online and/or on one screen. Design and mission list: `docs/design.md`. The cartoon game *Silk* started from the same code but is a separate game in its own repo (`ChristopherVR/silk`); do not mix the two.

See [development and release checks](docs/development.md) and [security](SECURITY.md) before publishing.

## Commands

- `pnpm build:pages` builds the portable edition and verifies the files eligible for deployment.

- `pnpm dev:up`: start the review build in the background at the `webPort` in `package.json` (does nothing if already up). The user reviews there and wants it always running, so check it is up when starting work and still loads after changes. Log: `dev.log`. Stop: `pnpm dev:down`.
- `pnpm check`: typecheck and tests.
- `pnpm shots`: plays the game in headless Chrome (first launch, ship menus, two-browser online), fails on any page error, writes `shots/*.png`. Run it after touching `src/client`, and look at the pictures. Name parts to run them side by side: `node scripts/shots.ts battle`, `opening`, `near`, `far`, `last` (the four parts of `voyage`). Do not edit `src/client` during a run: the page reloads and the run fails.
- `pnpm pads`: the same with pretend gamepads: menus by pad, four players on one screen, frame times.
- `node scripts/gallery.ts <sheet>`: contact sheets without playing: `heroes` (add `&turn=-1.2` for full kit), `cast`, `moves`, `vessels`, `grunts`, `bosses`, creatures close up (`'zoo&who=crab,hound&far=420'`), `busts`, `pilots`, `worlds`, `fleet`, one ship (`'ship&kind=destroyer'`), faces close up (`'heads&who=kaito,juno&suit=1'`), `film&id=0|1|2`, a whole scene (`'reel&id=saturn&t=0.6'`), every cut of a scene (`'cuts&id=launch&t=0.6&page=0'`), one shot at nine moments (`'shot&id=saturn&n=5'`), every camera of a jump (`'folds&to=mars&t=0.5'`), `atlas&at=sol,near,galaxy,mars` (the star chart), `'sets&of=magpie,bridge&t=2'` (bare film sets), `'clip&part=0/2'` (does anybody on a set stand in anything), and any moment of a mission, e.g. `'stage&id=mars&x=0&y=-1750&n=230&done=3'` (`done` = bitmask of cleared rooms, `n` = ticks to run; `ago=4` stops just after a shot leaves the barrel, `hit=20` just after an asteroid breaks).
- `node scripts/look.ts pc up side title pause gear settings journal chart:sol,near,galaxy,group` checks the interface at PC (`pc`, `hd`) and phone (`up`, `side`) sizes and reports overflow.
- `pnpm atlas` exercises desktop and touch navigation, journal links and a diversion. `node scripts/gallery.ts sidearms` checks all four guns while moving. To refresh the four menu ships after a model change, set `SAVE_CARDS=1` and run `node scripts/gallery.ts difficulty`.
- `node scripts/phone.ts`: the game as one folder of static files (`dist/phone`) with touch controls and no online play, for publishing as a web page. Needs ffmpeg. `node scripts/shots.ts phone` plays it with thumbs, upright and sideways.
- `pnpm build:artifact`: a lone page with no server, in `dist-artifact`, without the sound converted. Quicker than `phone.ts`, but iPhones may be silent.
- `pnpm start`: production build and server on one port (8787, or `PORT`). To host it: `docs/hosting.md`.

Node runs the TypeScript directly, so imports need `.ts` extensions and syntax must be erasable (no enums, no parameter properties).

## Layout

| Path | Role |
| --- | --- |
| `src/sim` | The game. Pure TypeScript, 60 Hz fixed step. No DOM, Node, clock or `Math.random` (use `random(world)`). |
| `src/sim/jump.ts` | The jump between missions: timings, scoring, who pulled what. |
| `src/sim/errands.ts` | Side quests, who has something to say, and which parts of the interface are open yet. |
| `src/story` | Cast, cinematics, radio lines, conversations aboard (`talks.ts`). Every line is voiced. |
| `src/net` | Message types and validation, and `Room` (one party's game, transport-agnostic). |
| `src/server` | Room registry, WebSockets, static files. |
| `src/client` | Input, prediction, HUD, menus, audio, saves. |
| `src/client/three` | Models, places, effects, film sets: everything drawn in 3D, as code. |
| `src/client/three/heads.ts` | Skulls, painted faces, hair and helmets. Bodies are in `people.ts`. |
| `src/client/three/land.ts`, `stone.ts` | The country round ground missions and its landmarks; asteroids and drifting ring ice. |
| `src/client/three/war.ts`, `rendezvous.ts`, `lys.ts` | Saturn, the courier, crash site and drydock approach. |
| `src/client/formation.ts`, `art/panorama.ts` | Animated title fleet and the illustrated settings used in portraits and the journal. |
| `src/client/three/universe.ts`, `weather.ts`, `planets.ts`, `horizon.ts` | Shared environments for gameplay, films and jump arrivals. |
| `src/story/edit.ts` | Dialogue timings and effects. Run `node scripts/opening.ts` against the dev server after changing the opening. |
| `src/client/three/decks.ts`, `vistas.ts`, `scenery.ts` | Film sets indoors and outdoors, and what they are built from. `src/client/clip.ts` checks them. |
| `src/client/three/quarters.ts` | The Orihime's rooms and where her crew stand in them. The floor and spots are `STAGES.orihime`. |
| `src/client/three/armada.ts` | Whole navies in a few draw calls, for films and for the far background of missions. |
| `src/client/atlas.ts`, `starchart.ts`, `three/chart.ts` | Chart addresses, signals, navigation controls, 3D map and camera. |
| `src/client/three/blasts.ts`, `fleet.ts` | Fire and wreckage; the background battle. |
| `src/client/cinema.ts`, `three/cover.ts`, `three/cel.ts` | The film player and its cutting rules; close-ups; drawn fire, cloud and beams. |
| `src/client/touch.ts` | Thumb controls. |
| `src/client/cutin.ts` | The cut to a pilot's face in space battles. |
| `src/client/talk.ts` | Conversations aboard ship. |
| `src/client/three/gunfire.ts`, `rubble.ts` | Shots drawn from the barrel that fired them; asteroids being hit and breaking. |
| `src/client/art` | Painted floors and skies (canvas textures). Planets are a shader in `worlds.ts`. |
| `src/client/score.ts` | Which piece of music plays when. `music()` in `audio.ts` gets from one to the next. |
| `tools/audio` | Production tools and cast records for `public/audio`. See `tools/audio/CREDITS.md` for the two voice pipelines, orchestral recordings and generated effects. |

## Rules that keep co-op working

- The server decides everything. Couch play is the same `Room` running inside the tab; do not add an offline-only path.
- `stepPlayer` may only touch the player it is given, because the client runs the same function to predict. Anything affecting others goes in `world.ts` or `combat.ts`.
- Menus send an `Action`. `Room` checks ownership and host permissions before `act()` in `world.ts` applies the game rules.
- Tuning numbers live in `data.ts`, `items.ts` and `difficulty.ts`; boss moves in `enemies/bosses.ts`. Units are ticks and world units.
- Keys live in `client/bindings.ts`. Text that names one uses `keyFor` or `withKeys`, never a letter.
- Anything from a socket or a save goes through the cleaners in `src/net/protocol.ts`. Player names reach the DOM through `textContent` only.
- Bump `PROTOCOL` when message shapes or sim behaviour change.
- Loot is never competitive: everyone rolls their own.
- The next mission is built behind the film that leads to it (`foresee` in `world.ts`, `prepare` in `main.ts`), so it opens without a hitch. Nothing in the real game depends on that guess.

## Phones

- Thumb controls are the `touch` device: `client/touch.ts` (buttons), `client/aim.ts` (which enemy a touch player faces). They only make input; the sim does not know about them.
- Small-screen styles are at the end of `style.css`. `.thumbs` is on `body` on a phone, and while someone plays by touch. Check 390x780 and 800x360 after changing the HUD or a menu.

## Adding things

- **Mission**: an entry in `STAGES` (`src/sim/stages.ts`). Alternate space and ground, and give each ground mission its own way to fight (`ride`, `rule`). Missions in `FIRST` follow one another until the crew boards Orihime. `recovery` defines the hold and extraction on Mars. `rule: 'storm'` marks Jupiter strikes. `siege`, `barrage`, `fleet` and `vessel` are what the Saturn mission uses. A new theme needs a mood in `three/place.ts`, a floor in `art/floors.ts` or a sky in `art/sky.ts`.
- **Shot**: a name in `ShotArt` (`scenes.ts`) and a set in `three/stages.ts`, `war.ts`, `decks.ts`, `vistas.ts` or `folds.ts`; run the `clip` sheet on it. `FilmSet` has `beam`, `blast`, `flare`, `rays` (focus lines) and `jolt` (1.5 and up also flashes to ink). The player cuts to a close-up of whoever speaks by itself; a line's third and fourth arguments give the feeling and the framing. Put new shots at the end of a scene, or in a new one: line ids follow shot order, so inserting one re-records the rest.
- **Boss**: numbers in `data.ts`, moves in `enemies/bosses.ts`, a model in `three/beasts.ts` or `three/ships.ts`. Magenta attacks are always parryable.
- **Item**: an entry in `BASES`; modules also need a picture in `client/icons.ts`.
- **Conversation**: an entry in `TALKS` (`talks.ts`), offered in the order written. `needs`, `after` and `chose` decide when; `gives`, `counts` and `ends` tie it to an errand.
- **Errand**: an entry in `ERRANDS`, a talk that `gives` it and one that `ends` it. What it counts is a `Deed`, reported with `deed()` in `combat.ts`.
- **Interface**: anything new that can wait gets a `Feature` in `errands.ts`, so players meet it when it starts to matter.
- **Gun**: put a `mark('gun' | 'tube' | 'flak', x, y, z)` at the muzzle on the model. Hull positions in the sim (`SHIP.battery.at`, `TURRETS` in `bosses.ts`) must match the model.
- **Dialogue**: add lines to `scenes.ts`, `radio.ts` or `talks.ts`, each with a feeling, then check `python tools/audio/eleven.py` (dry run) for the protected opening cast and use `python tools/audio/voices.py lines` for local dialogue. See `tools/audio/CREDITS.md`.
- **Music**: a mission has a calm piece and a fight piece, `mars` and `mars_fight`: same tempo, chords and length, crossed over in place. A boss that is part of the story may have its own in the same family. Write them in `tools/audio/score.py`, run `score.py check`, then render. Strudel tracks are for the jukebox only.
- **Balance**: `test/balance.test.ts` plays bots of two skill levels, solo and duo, on every boss. Read the win rates after combat changes with `pnpm vitest run --disable-console-intercept`.

## Art direction

Ink outlines, two-tone cel shading with coloured shadows for people, ships and machines; planets, asteroids and ice are painted and realistic, never inked. Also glow, film grain, models animated on the display clock, a tilted Hades-like camera, big silhouettes. Characters, ships, names, lettering, music and story must be original: the feel of old space-opera anime, rubber-hose cartoons and soulslikes is fair game, but nobody's characters, designs, assets or catchphrases are.
