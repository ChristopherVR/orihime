# Orihime

A co-op action RPG for the browser: take the last battleship on Earth across the Milky Way before the sun goes out. One to four players, on one screen, online, or both.

Fleet battles alternate with ground missions, and every ground mission is fought differently: blades on the ice, Strider frames on Mars, stealth in the Nightforge, sand skiffs on Kharis. 3D cel-shaded, voiced, with soulslike bosses.

Needs Node 24+ and pnpm.

```sh
pnpm install
pnpm dev:up      # http://localhost:5173, stays up in the background
pnpm dev:down    # stop it
```

**Same screen**: once in the game, press Start on a gamepad or Enter on the number pad to join.
**Online**: *Host online*, then share the four-letter code or the page's link. `pnpm start` builds the game and serves it on port 8787 for others on your network.

| | Keyboard and mouse | Second player on the keyboard | Gamepad |
| --- | --- | --- | --- |
| Move / aim | WASD / mouse | Arrows | Sticks |
| Attack, main guns | Click | Num 1 | X |
| Gun | Right click | Num + | RT |
| Heavy, missiles, rockets | C or middle click | Num 2 | LT |
| Roll, burn, leap, ram | Space | Num 0 | A |
| Parry magenta attacks | Q | Num 3 | RB |
| Special, Dawn Cannon | F | Num 6 | Y |
| Repair | R | Num 4 | B |
| Use, rest, revive (hold), creep | E | Num 5 | D-pad up or down |
| Line between two players | Shift (hold) | Num . | LB (hold) |
| Loadout / menu | Tab / Esc | Num / | Back / Start |

These are the defaults: change them under *Controls*, on the title screen or in the game. M mutes. Progress and keys are saved in your browser.

`docs/hosting.md` covers putting it on the internet, `docs/design.md` has the design, `CLAUDE.md` the code layout, and `tools/audio/CREDITS.md` how the voices, score and club tracks were made. The 1930s cartoon game this began as, *Silk*, has its own repo: https://github.com/ChristopherVR/silk.
