# Orihime: design

**Pitch.** The sun is being wrapped in thread. One old ship, rebuilt around a gift from a stranger, has 412 days to reach another galaxy and come back with the cure. A classic space-opera voyage, played as a co-op action RPG with soulslike bosses.

The look mixes five things the brief asked for: a 2.5D tilted camera and quick, readable rooms; cel-shaded 1970s space-opera anime; the bounce and ink of old cartoons; and patient, punishing bosses. Characters, ships, names, music and story are our own.

## Pillars

1. **Together.** Every system asks what it does with two players. Loot is never shared out, revives are risky, and a taut line between two players opens up bosses.
2. **Fair and fierce.** Every attack is telegraphed. Magenta can always be parried. Death costs scrap you can win back.
3. **No two missions alike.** Space and ground alternate, and each ground mission changes how you fight.
4. **The clock is running.** Each mission shows the days Earth has left.

## Act One: The First Stitch

| Days left | Mission | How it is fought | Boss |
| --- | --- | --- | --- |
| 412 | Frozen Harbor, Earth | On foot: blade and gun | Bulwark Walker |
| 411 | First Light, lunar orbit | Fleet battle, first use of the Dawn Cannon | Picket Cruiser Harrow |
| 405 | The Red Relay, Mars | Strider frames: cannons, rockets, stomps | Relay Wardens (two at once) |
| 396 | Storm Anchor, Jupiter | Fleet battle: strip a dreadnought's turrets | Dreadnought Carrion |
| 383 | The Nightforge, Pluto | Stealth: sight cones, searchlights, silent kills | Commander Tessaly Vane |
| 371 | The Reef of Ships | Hunted among wrecks by a cloaked ship | Hunter Mirage |
| 352 | The Glass Desert, Kharis | Sand skiffs, then on foot | The Burrower, The Glass Sovereign |
| 330 | The Choir, a nebula | A living labyrinth | The Choir |
| 309 | The Rimward Gate | Flagship against flagship | Flagship Noctuary |

Three secret levels are entered from inside other missions: **The Sewing Box** (Mars), **The Penelope** (Jupiter, fought in the dark by lamplight) and **The Lit Comet** (The Choir).

In space one player flies the Orihime and the others launch in fighters. Aboard ship there is the bridge and star chart, sick bay, Mira's workshop, and the Airlock Club with PIP-9 on the decks.

## Combat

- Stamina gates attacks, rolls and parries. Emptying it delays recovery. Guns run on heat and jam if pushed.
- Breaking a boss's balance staggers it for a long damage window.
- **Line**: two players hold Thread to pull a line taut. Bosses caught on it lose balance; one that charges into it is floored.
- Downed players can be revived until they bleed out. If everyone falls, the party returns to the last beacon and leaves its scrap behind.

## Dropped connections

A player who drops keeps their place for two minutes (`HOLD_SECONDS` in `src/net/room.ts`). The game retries by itself, and reloading the page and pressing Join works too. Until they are back they are out of the world: enemies ignore them and no cinematic or exit waits for them. They return with the same gear, health and scrap. If they were flying the ship, whoever took the wheel keeps it. With everybody gone the game stands still, and is deleted once the last place runs out. *Save and leave* gives the place up at once.

## Controls

Each device has its own keys, changed on the Controls page and kept in the browser: the main keyboard and mouse, a second player on the same keyboard, and each gamepad. Choosing a key that is taken trades the two, across both keyboard players, so nothing is left without a key. Sticks, Esc, Start, Enter and M stay fixed, and menus keep their own keys.

On a touch screen the left thumb steers a stick that appears where it lands and the right thumb has the buttons. The player faces the nearest enemy by themselves, and can aim by hand by sliding off an attack button. Holding Attack keeps swinging, at the usual stamina cost. Putting the phone away pauses a game that is not online.

## RPG layer

- Four heroes with their own weapon, passive and special. Four stats, trained with scrap at beacons or aboard.
- Five equipment slots, 27 base items, five rarities, random bonuses, nine perks that change how you play. Upgrade gear and the ship at the workshop.
- **Difficulty**: Cadet, Officer, Captain, Legend change enemy health, damage, balance, tempo, numbers and salvage. Enemies also scale with party size, mission level and repeat voyages (`src/sim/difficulty.ts`).

## Not in the build

Saves on the server (they live in the browser and can be edited by their owner), and Act Two.
