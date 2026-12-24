# Silk

A co-op action RPG in needle and thread: 1930s cartoon looks, soulslike bosses, one to four players.

Needs Node 24+ and pnpm.

```sh
pnpm install
pnpm dev:up      # http://localhost:5173, stays up in the background
pnpm dev:down    # stop it
```

**Couch co-op**: choose *Play here*, then press Start on a gamepad or Enter on the numpad to add a player.
**Online**: choose *Host online* and share the room code or link. `pnpm start` serves the whole game on port 8787 for others on your network.

| | Keyboard + mouse | Second keyboard player | Gamepad |
| --- | --- | --- | --- |
| Move / aim | WASD / mouse | Arrows | Sticks |
| Attack / heavy | Click / right click (or J / K) | Num 1 / 2 | X / Y |
| Roll / parry | Space / Q | Num 0 / 3 | A / RB |
| Oil (heal) / special | R / F | Num 4 / 6 | B / RT |
| Rest, revive | E | Num 5 | LT |
| Thread (two players) | Shift | Num . | LB |
| Level up at the lamp | 1 2 3 | Num 7 8 9 | D-pad ↑ ← → |

The numpad needs Num Lock on. See `docs/design.md` for the design and `CLAUDE.md` for how the code is organised.
