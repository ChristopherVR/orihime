# Silk

Co-op top-down action RPG in the browser. 1930s rubber-hose cartoon look, soulslike bosses, 1-4 players online and/or on one couch. Vision and roadmap: `docs/design.md`.

## Commands

- `pnpm dev:up`: start the review build at http://localhost:5173 in the background (does nothing if already up). The user reviews there and wants it always running, so check it is up when starting work and still loads after changes. Log: `dev.log`. Stop: `pnpm dev:down`.
- `pnpm check`: typecheck and tests.
- `pnpm shots`: plays the game in headless Chrome (couch, boss, two-browser online), fails on any page error, writes `shots/*.png`. Run it after touching `src/client`, and look at the pictures.
- `pnpm start`: production build and server on one port (8787, or `PORT`).

Node runs the TypeScript directly, so imports need `.ts` extensions and syntax must be erasable (no enums, no parameter properties).

## Layout

| Path | Role |
| --- | --- |
| `src/sim` | The game. Pure TypeScript, 60 Hz fixed step. No DOM, Node, clock or `Math.random` (use `random(world)`). |
| `src/net` | Message types and validation, and `Room` (one party's game, transport-agnostic). |
| `src/server` | Room registry, WebSockets, static files. |
| `src/client` | Input, prediction, rendering, HUD, audio. |
| `src/client/art` | Everything drawn, as code. |

## Rules that keep co-op working

- The server decides everything. Couch play is the same `Room` running inside the tab; do not add an offline-only path.
- `stepPlayer` may only touch the player it is given, because the client runs the same function to predict. Anything affecting others goes in `world.ts` or `combat.ts`.
- Tuning numbers live in `src/sim/data.ts`; boss moves live in their enemy file. Units are ticks and world units.
- Anything from a socket goes through the cleaners in `src/net/protocol.ts`. Player names reach the DOM through `textContent` only.
- Bump `PROTOCOL` when message shapes or sim behaviour change.
- Loot is never competitive: every player gets the full reward.

## Adding things

- **Boss attack**: an entry in `BARON_MOVES` (`src/sim/enemies/baron.ts`) plus `<id>_w` and `<id>_a` drawings in `src/client/art/baron.ts`. Pink attacks are always parryable.
- **Enemy**: data in `data.ts`, `step<Name>` in `src/sim/enemies/`, wired into `world.ts`, plus a drawing and a cel function in `renderer.ts`.
- **Hand-drawn art**: `registerCel(key, …)` in `art/cels.ts` replaces a code-drawn frame with a texture.
- **Balance**: a test in `test/sim.test.ts` plays bots of two skill levels, solo and duo. Read the win rates after combat changes with `pnpm vitest run --disable-console-intercept`.

## Art direction

Thick brown-black ink, flat gouache fills, white gloves, pie-cut eyes, animation held on twos, film grain. Characters, names, lettering and music must be original: the era's style is fair game, but Cuphead's (or anyone's) characters, assets and catchphrases are not.
