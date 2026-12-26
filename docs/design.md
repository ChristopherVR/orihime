# Orihime: design

**Pitch.** The sun is being wrapped in thread. Earth's last fleet is lost at Saturn, and one old ship gets away. Rebuilt around a gift from a stranger, a new one has 412 days to reach another galaxy and come back with the cure. A classic space-opera voyage, played as a co-op action RPG with soulslike bosses.

The look mixes the things the brief asked for: a 2.5D tilted camera and quick, readable rooms; cel-shaded space-opera anime, in the cleaner, more detailed manner of its 2010s revivals; the bounce and ink of old cartoons; and patient, punishing bosses. Characters, ships, names, music and story are our own.

## Pillars

1. **Together.** Every system asks what it does with two players. Loot is never shared out, revives are risky, and a taut line between two players opens up bosses.
2. **Fair and fierce.** Every attack is telegraphed. Magenta can always be parried. Death costs scrap you can win back.
3. **No two missions alike.** Space and ground alternate, and each ground mission changes how you fight.
4. **The clock is running.** Each mission shows the days Earth has left.

## Act One: The First Stitch

| Days left | Mission | How it is fought | Boss |
| --- | --- | --- | --- |
| 436 | The Last Line, Saturn | In the old cruiser Magpie: hold the line, outlast the Carrion, then run | The Carrion (cannot be beaten yet) |
| 424 | The Red Relay, Mars | Strider frames: cannons, rockets, stomps | Relay Wardens (two at once) |
| 412 | Frozen Harbor, Earth | On foot: blade and gun | Bulwark Walker |
| 411 | First Light, lunar orbit | Fleet battle, first use of the Dawn Cannon | Picket Cruiser Harrow |
| 396 | Storm Anchor, Jupiter | Fleet battle: strip a dreadnought's turrets | Dreadnought Carrion |
| 383 | The Nightforge, Pluto | Stealth: sight cones, searchlights, silent kills | Commander Tessaly Vane |
| 371 | The Reef of Ships | Hunted among wrecks by a cloaked ship | Hunter Mirage |
| 352 | The Glass Desert, Kharis | Sand skiffs, then on foot | The Burrower, The Glass Sovereign |
| 330 | The Choir, a nebula | A living labyrinth | The Choir |
| 309 | The Rimward Gate | Flagship against flagship | Flagship Noctuary |

**The opening** is played, not watched. The first three missions run into each other with no ship to go home to:

1. **Saturn.** Thirty one ships against sixty. You fly Captain Maro's old cruiser, the Magpie. The count of friendly ships falls as you fight, and hulls go down round you as it does. The dreadnought Carrion arrives and cannot be hurt; you last fifty seconds. Her son Elias ties his crippled ship, the Penelope, to the Carrion with towing cable so that you can run, and you run, through ring ice, with the Carrion's gun coming down the channel behind you.
2. **Mars.** On the way home, with one engine and nine days of air, the Magpie picks up a polite signal: the missing half of the blueprint for an engine that can cross between stars.
3. **Earth.** The two halves make the loom. The enemy has followed you, so the crew fight across a frozen harbor to the ship that will carry it, the Orihime. She launches, and the journey starts.

Three secret levels are entered from inside other missions: **The Sewing Box** (Mars), **The Penelope** (Jupiter, fought in the dark by lamplight) and **The Lit Comet** (The Choir).

In space one player flies the Orihime and the others launch in fighters. Asteroids chip, crack and break apart, for scrap and for the blast; the ship under burn goes straight through them. The great fleets stay far behind the fight, so that anything bright and near is something to deal with. Aboard ship you can walk through nine rooms along one spine: the bridge and star chart forward, the Long Gallery with the wall for the lost fleet, sick bay and the mess either side of it, the flight deck and the Airlock Club amidships, and the loom room aft between Mira's workshop and the training deck. `src/client/three/quarters.ts` draws them.

## Aboard

The Orihime is a place to walk round between missions, and the crew are the reason to.

- Everyone aboard has a story told in short conversations, a few more after each mission. Some ask you something, and one or two remember the answer.
- Errands come out of those conversations: iron from asteroids for Mira, the doctor's tonic, Juno's wager, a tune behind a wall on Mars for PIP-9, how the Penelope ended for the captain. Most are done in the course of missions, or by going back to one. Everyone aboard is paid, whoever did the work.
- Whoever a player has chosen to be is not also standing about waiting to be spoken to.
- Memory belongs to the ship, not the player: what one has been told, all have (`Campaign.told`, `Campaign.errands`).

**The interface arrives as it is needed.** The first battle has health, shields and a trigger. The loadout and training open after Saturn, Earth's calendar after Mars, the star chart when the captain hands it over, the workshop from Mira, the journal with the first errand, and the club after the Moon. A second voyage starts with everything.

## Jumps

The first three missions and lunar orbit are reached on engines. Everywhere else takes a jump through the loom, about 25 seconds long, and the whole crew flies it (`src/sim/jump.ts` for the rules, `src/client/jump.ts` for the pictures and instruments).

- Three knots run down a thread and cross a needle's eye. Everyone pulls as each one crosses. The best hand at each knot counts, so one good player carries the rest.
- Two points for a clean pull, one for a fair one. Five or six points arrive with every special charged, three or four with half. Anything less costs nothing.
- The server judges each pull at the moment the player saw, within 1.25 seconds of its own clock, so a slow connection is no handicap.
- Anyone who does not want to play it can skip once the whole crew agrees.

## Film scenes

- Scenes are cut, not staged. A shot opens on the place, then goes to whoever is speaking, and comes back when they have finished. People in a conversation look at each other across the cut.
- A close-up is filmed on the speaker's own set, with the place itself out of focus behind them.
- Every line carries a feeling (calm, stern, shout, sad, shock, warm), which sets the face, the tilt of the camera and what is behind it. A few orders are given as a strip across the eyes.
- The biggest hits get one frame of negative, one of bare paper, and focus lines. Players who ask their device for less motion never see the flashes.
- Fire, smoke and gun beams are flat tones with hard edges, like the characters.

## On a phone

- The left thumb steers from wherever it lands. Right-hand buttons are named for what you are flying. Attacks turn to the nearest enemy; dragging off Attack aims by hand.
- `scripts/phone.ts` builds a single-player version that needs no server.

## Interface

Slanted plates of cream and amber on midnight blue, wide lettering for names, condensed lettering for everything else, and lines that are sewn instead of ruled. A gold running stitch means done. The same screens are laid out for a PC (tabs along the top), an upright phone (tabs along the bottom) and a phone on its side (a rail).

The **star chart** is a live 3D map at three scales: the solar system, the near stars and the galaxy. The route so far is sewn through it in gold. Picking a destination flies the camera there and shows how far it is, how you cross, what it costs in days and how the mission is fought.

## Combat

- Stamina gates attacks, rolls and parries. Emptying it delays recovery. Guns run on heat and jam if pushed.
- Breaking a boss's balance staggers it for a long damage window.
- **Line**: two players hold Thread to pull a line taut. Bosses caught on it lose balance; one that charges into it is floored.
- Downed players can be revived until they bleed out. If everyone falls, the party returns to the last beacon and leaves its scrap behind.

## Space battles

- A flight of fighters arrives as a V, leader first. Turrets fire long straight beams; hits burst into drawn fire, and a capital ship burns, rolls and goes up while the camera stays on it.
- The Orihime's deck guns shoot at fighters and torpedoes that come close, by themselves, except while the Dawn Cannon is charging (`SHIP.flak` in `src/sim/data.ts`). They help; they do not win fights.
- Charging the Dawn Cannon or firing a special cuts to the pilot's eyes for a second and a half.
- At Saturn the fleet is counted: `fleet` in `src/sim/stages.ts` gives the number left at each stage, the display shows it, and the ships in the background sink to match.
- A **siege** is a fight that can only be outlasted; a **barrage** is a big gun behind you, with a lane marked on the plot before each shot.
- Behind the Saturn and Moon missions hang both navies, and behind Jupiter and the gate only theirs (`three/armada.ts`): sixty of theirs to thirty-one of ours at Saturn, with fighters between them. Our side sinks as the count falls, and theirs comes after you when you run. They are scenery: darker, dimmer in their fire, unmarked, and never a target. Real targets carry brackets.
- The Orihime is a needle: a point with an open eye through it, where the Dawn Cannon's light gathers, and two swept pylons amidships like the uprights of a loom, with the bridge slung across the top.

## Worlds

Planets and moons are lit spheres painted on the graphics card (`src/client/art/worlds.ts`), four colours each, listed in `WORLDS` in `art/sky.ts`: Earth frozen over, the Moon, Mars, Jupiter, Saturn, the Nightforge and Kharis. Saturn's rings are painted separately (`art/rings.ts`), with the planet's shadow across them, and drifting ice is thousands of instanced blocks (`three/stone.ts`). Sunlight comes from the upper left everywhere, asteroids included. Backdrops stay dimmer than gunfire.

On the ground, the ice, Mars and glass missions sit in real country (`three/land.ts`): shelves of rock or snowfields that run to the edge of the picture, never tall enough to hide a fight, with landmarks placed by hand.

## Characters

Drawn, not sculpted: hard two-tone shadow in warm tints, painted eyes with thick upper lashes, hair in pointed locks with one jagged band of shine, a few pen strokes for folds, about seven heads tall. Mouths have three shapes. Close-ups frame crown to collar.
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
