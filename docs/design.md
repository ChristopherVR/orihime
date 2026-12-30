# Orihime: design

**Pitch.** The sun is being wrapped in thread. Earth's last fleet is lost at Saturn, and one old ship gets away. Rebuilt around a gift from a stranger, a new one has 412 days to reach another galaxy and come back with the cure. A classic space-opera voyage, played as a co-op action RPG with soulslike bosses.

The look mixes the things the brief asked for: a 2.5D tilted camera and quick, readable rooms; cel-shaded space-opera anime, in the cleaner, more detailed manner of its 2010s revivals; the bounce and ink of old cartoons; and patient, punishing bosses. Characters, ships, names, music and story are our own.

## Pillars

1. **Together.** Every system asks what it does with two players. Loot is never shared out, revives are risky, and a taut line between two players opens up bosses.
2. **Fair and fierce.** Every attack is telegraphed. Magenta can always be parried. Death costs scrap you can win back.
3. **No two missions alike.** Space and ground alternate, and each ground mission changes how you fight.
4. **The clock is running.** Each mission shows the days Earth has left.

## The three acts

A voyage follows one continuous route. The menu uses the last act ending cleared on this run to choose the title painting. Clearing Luna brings up Vane over Nightforge. Defeating Vane brings up Maro at the Rim. The Rim closes the story and unlocks the next voyage. The three optional recoveries leave those milestones intact.

New voyage and Continue voyage show the same illustrated route beside officer and difficulty selection. Starting or resuming commits the choices. Each saved log keeps its own officer, callsign, difficulty and campaign progress. Levels and equipment remain shared by seat and officer. The film archive gathers unlocked scenes from all the logs on this browser.

On the first clear of Luna and Nightforge in each voyage, the closing film plays in full before the crew votes on its next order. While the report is open, the game prepares the sets and music for the next act. Confirming the report rolls the opening before control returns to the ship. Repeat visits and the standalone duel leave the route unchanged.

### Act I · The First Stitch

| Days left | Mission | How it is fought | Boss |
| --- | --- | --- | --- |
| 412 | The Last Line, Saturn | Pilot Magpie, hold the courier lane and escape | Unidentified dreadnought |
| 412 | The Red Relay, Mars | Defend the crash site in Strider frames and extract the Spindle | Two armoured figures |
| 412 | Orihime Drydock | Fight across the ice to board the battleship | Bulwark Walker |
| 411 | First Light, lunar orbit | Fleet battle, first use of the Dawn Cannon | Picket Cruiser Harrow |

### Act II · The Nightforge

Earth fills the eye of the bow. The camera travels the length of Orihime, then cuts wide as two escorts take up formation. The sun breaks over Luna and the title comes in with the brass in *Earthset*.

| Days left | Mission | How it is fought | Boss |
| --- | --- | --- | --- |
| 396 | Storm Anchor, Jupiter | Lure lightning into the dreadnought’s turrets | Dreadnought Carrion |
| 383 | The Nightforge, Pluto | Stealth: sight cones, searchlights, silent kills | Commander Tessaly Vane |

### Act III · The Last Star

Vane's two knocks answer from the broken ring at Pluto. Orihime crosses the gap alone. The view swings behind her as the strings rise in *Beyond Pluto* and a single cold light appears against the Milky Way.

| Days left | Mission | How it is fought | Boss |
| --- | --- | --- | --- |
| 371 | The Reef of Ships | Hunted among wrecks by a cloaked ship | Hunter Mirage |
| 352 | The Glass Desert, Kharis | Sand skiffs, then on foot | The Burrower, The Glass Sovereign |
| 330 | The Choir, a nebula | Dodge spore volleys and listen for a chance to spare the creature | The Choir |
| 309 | The Rimward Gate | Flagship against flagship | Flagship Noctuary |

**The opening film** runs for three minutes and five seconds. It follows the same stretch of the Pacific coast from the first ferry of the morning to the first winter. Streetlights give the two scenes a shared clock.

| Time | What the player sees |
| --- | --- |
| 0:00–0:31 | In 2211 a mother and child wait hand in hand at the ferry landing. The streetlights go out at dawn. Mercury’s night watch spots seven lights that resolve into seven warships. The Regency appears and orders Earth to stay away from the Sun. |
| 0:31–0:49 | Maro spots the towed looms. The patrol tries to cut them loose. The surviving looms pass the wrecks. |
| 0:49–1:10 | Drums pay out ribbons. One fleet flies over the Sun’s poles and a second circles its equator. Their ribbons form the Pall. |
| 1:10–1:40 | The last eight minutes of direct sunlight reach Earth. At 12:10 the streetlights return. Ice traps the freighters. The family from the pier crosses the ice and descends into District 6. |
| 1:40–1:51 | The growing hall shuts down row by row. The family sees a forecast of 412 days of food left on Earth. The narrator falls silent for seven seconds. |
| 1:51–2:06 | A signal from Lys brings ship plans. A courier will deliver the engine’s missing heart at Saturn. |
| 2:06–3:05 | Penelope takes station on Magpie’s port side. Elias signs off with the weather, a memory Maro shares later aboard Orihime. The forward batteries open a lane. The player takes the helm. |

The globe uses the [Natural Earth 1:110m land polygons](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/). The shoreline rings in `src/client/art/coasts.json` store alternating x and y coordinates at 16 samples per degree from the northwest corner of a longitude/latitude map. Clouds, ice, the terminator, city lights and the moving shadow are drawn on the sphere at runtime.

Across the bay, the ferry passes between the marina and the shipyard. The same mountains, island, cranes and numbered hangars mark the shore in all three visits. The two lights at the harbour mouth keep blinking through the first winter. The liner lists in the pack ice and snow drifts over the abandoned promenade.

In District 6, grow lights illuminate citrus trees below balconies, a market and a clinic. Pedestrians follow separate lanes. Each walker's travelled distance drives their stride, and their heading follows their path. The observatory projects the received signal over a model of the galaxy. This is the scientists' reconstruction of the transmission, separate from the navigation chart the player operates.

The Penelope has a red rudder, white engine pods and nine grapnel winches. The bridge sounds general quarters as the stern tears open. Cables spark by the fire shutoff. Elias braces against the rail. The tow lines follow the drums as the ships roll. Broken cruisers expose torn decks, engines and gun mounts from the same design as the intact ships. The crew can find that same damaged ship by its mast beacon near Jupiter.

On the return to the ice docks, Director Adeyemi sets the deadline. Mira shows Maro why the courier came. In the simulation the Loom opens a fold for just 0.74 seconds. A projection of the recovered Spindle seats in its empty socket, the aperture holds and a model of Orihime sails through. The dialogue, effects and motion share their timing in `src/story/loom.ts`. The physical drive stays aboard for the first jump.

1. **Saturn.** Captain Maro commands Magpie. Clear a lane for the courier, then hold for fifty seconds against a dreadnought. The crew learns its call sign at Jupiter from an intercepted transmission or a tow order recovered aboard Penelope. The fleet count falls. The courier is hit. Its capsule opens a passage, and Kaito recognises Mars on the other side. Elias tethers Penelope to the dreadnought while Magpie runs the ice channel under fire. The red lane and the rising charge give the pilot 1.4 seconds to evade each beam. The pilot can fly straight past the mines with fighters in pursuit. The destroyers at the gap form the final blockade.
2. **Mars.** Saturn is visible through the passage as the capsule falls into Valles Marineris. Magpie follows it just as the passage closes. Forty minutes later Magpie stays in orbit. Blue One carries the Striders down to the south pad and lifts off as the crew approaches the relay. Patrols at the relay and the batteries appear as their terrain opens to the team. Jump jets recharge for three seconds from takeoff. On first approach two unknown figures land beside the capsule. A skippable 13.36-second film follows the lead Strider through a dodge, return fire and a blade deflection. Control returns with both attackers still active. One pilot must stay inside the recovery ring for four seconds while the others screen the drones. Blue One takes five seconds to brake, land on the north ridge and lower her ramp. Pilots can keep moving and defending the landing zone throughout Juno’s radio call. Everyone still standing must be in the ring to board. A message from Ilma identifies the Spindle and directs the crew to Lys.
3. **Orihime Drydock.** Blue One brings the Spindle back to the ice docks. The Regency follows. Fight through the landing parties and get the Spindle aboard Orihime. The ship becomes the crew’s home between missions as they escape toward the Rimward Gate.

Three secret levels are entered from inside other missions: **The Sewing Box** (Mars), **The Penelope** (Jupiter, fought in the dark by lamplight) and **The Lit Comet** (The Choir).

In space one player flies the Orihime and the others launch in fighters. Asteroids chip, crack and break apart, for scrap and for the blast; the ship under burn goes straight through them. The great fleets stay far behind the fight, so that anything bright and near is something to deal with. Aboard ship you can walk through nine rooms along one spine: the bridge and star chart forward, the Long Gallery with the wall for the lost fleet, sick bay and the mess either side of it, the flight deck and the Airlock Club amidships, and the loom room aft between Mira's workshop and the training deck. `src/client/three/quarters.ts` draws them.

## Aboard

The Orihime is a place to walk round between missions, and the crew are the reason to.

- Everyone aboard has a story told in short conversations, a few more after each mission. Some ask you something, and one or two remember the answer.
- Errands come out of those conversations: iron from asteroids for Mira, the doctor's tonic, Juno's wager, a tune behind a wall on Mars for PIP-9, how the Penelope ended for the captain. Most are done in the course of missions, or by going back to one. Everyone aboard is paid, whoever did the work.
- Whoever a player has chosen to be is not also standing about waiting to be spoken to.
- Memory belongs to the ship, not the player: what one has been told, all have (`Campaign.told`, `Campaign.errands`).

**The interface arrives as it is needed.** The first battle has health, shields and a trigger. Loadout, training and Earth's calendar unlock together after extraction from Mars. The captain hands over the chart and voyage log aboard Orihime. Taking a crew request can open the Journal earlier. Mira gives access to the workshop. The jukebox comes online after the Moon. A second voyage starts with the features unlocked. Training, upgrades and records still use their stations.

## Jumps

Saturn, Mars and the return to Orihime play in sequence. After launch, the ship's last berth determines the crossing. Engines suffice within an orbit, including the Earth–Moon crossing and short trips to nearby wrecks. Crossing between orbits engages the loom. The crew flies the 25.5-second jump together. `src/sim/jump.ts` judges the timing and `src/client/jump.ts` controls the views and instruments. The score, dialogue and mechanical cues follow the same clock.

- Three knots run down a thread and cross a needle's eye. Everyone pulls as each one crosses. The best hand at each knot counts, so one good player carries the rest.
- Two points for a clean pull, one for a fair one. Five or six points arrive with every special charged, three or four with half. Anything less costs nothing.
- The server judges each pull at the moment the player saw, within 1.25 seconds of its own clock, so a slow connection is no handicap.
- Anyone who does not want to play it can skip once the whole crew agrees.

## Film scenes

The six paintings used for art direction live in `docs/concepts`. Compare the [bay](concepts/bay.webp), [first winter](concepts/first-winter.webp), [District 6](concepts/geothermal.webp), [Mercury](concepts/mercury.webp), [corona](concepts/corona.webp) and [cockpit](concepts/cockpit.webp) with the moving sets in the opening. The water in `three/pacific.ts` and the tiled concourse in `three/district.ts` use a second camera to reflect the people and vehicles as they pass.

- `src/story/edit.ts` combines shot starts, recorded durations, speaker cues and directional effects. The camera advances on display refreshes and follows the score with a small speed correction between audio buffers. Speakers look across each cut at the person answering.
- A close-up is filmed on the speaker's own set, with the place itself out of focus behind them.
- Every line carries a feeling (calm, stern, shout, sad, shock, warm), which sets the face, the tilt of the camera and what is behind it. A few orders are given as a strip across the eyes.
- The biggest hits get one frame of negative, one of bare paper, and focus lines. Reduced camera effects turn off the flashes, speed lines and camera shake. They also still the title illustration.
- Fire and smoke use bands of light with irregular, dissolving edges. Muzzle flashes, volley trails, moving debris and ship models share the set’s camera.

Nightforge has a separate [camera and cue sheet](../src/story/nightforge.ts). The low pulse at the end of *Inside the Shield* carries into the patrol. The alarm swaps the orchestration at the current playback position. Vane’s entrance shares the duel’s cello and violin. The same audio source plays through the handoff into combat. The player can skip the salute, and a checkpoint retry uses a shorter spoken challenge. A defeated Vane stays in the court. Go north to see *Keep My Place* (350 seconds). Vane remembers a ferry that left her brother on the ice. She explains why she took command of a fleet and what she did to Earth. The camera stays with Kaito as the two of them open the old mains. The broken catch forces them to decide who leaves. The signal Vane taught him on Mars returns against the hull. After Maro orders the first fold, the film ends on the Pacific coast. A letter tells Kaito what came of their choice.

## On a phone

- The left thumb steers from wherever it lands. Right-hand buttons are named for what you are flying. Attacks turn to the nearest enemy; dragging off Attack aims by hand.
- `scripts/phone.ts` builds a single-player version that needs no server.

## Interface

The animated title layers a moving flagship and its escorts over an illustrated sky. Engine light, glints and parallax respond independently. The roster uses illustrated portraits. Loadout photographs the equipped 3D officer, weapons, clothes and modules. Battles and films share ships, characters, terrain, planetary surfaces and atmospheric effects.

The voyage menu pauses local play and lets the player return to the previous screen. Settings groups controls and difficulty under Gameplay. Display controls resolution, FSR 1 upscaling, presentation rate and optional 2× interpolation. Graphics controls shadows, anti-aliasing, screen-space rays and lens effects. Audio includes a sound check and the mix under dialogue. Accessibility controls motion, colour contrast, flashes and subtitles. The Engine Workshop bench handles upgrades. Training is available on the Training Deck and through Loadout at a safe field beacon. The jukebox belongs in the Airlock Club. A selected record stops on leaving the club.

The **star chart** is a live 3D map of Sol, local stars, the Milky Way and the Local Group. Scrolling or pinching changes scale. Dragging pans across space or orbits a selected body. Select a mission to see its destination, crossing, danger, Earth countdown and tactical briefing. A single course appears during approach and fades before the close view. The ship and current objective have separate locator controls. Distant galaxies and survey worlds can be inspected. Only accessible missions offer a crossing.

The **Journal** holds the ordered voyage log, crew requests and the choice to start the next voyage. A signal can take the crew to the area where they must find a side entrance. Once discovered, the stop can be selected directly. Revisiting a region changes the ship's berth without rewinding Earth's countdown. A new landing gets its address in `src/client/atlas.ts` and its access conditions, orbit and exits in `src/sim/stages.ts`.

## Combat

In a crowded fight, `three/obstacles.ts` cuts a sightline through foreground objects for each player. `three/fx.ts` keeps crew labels apart in the camera view and groups hits from the same burst by target. Damage flashes on armoured enemies follow the point of impact.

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

The illustrated portraits set the silhouettes and colours. Conversations, the art book, officer files and radio calls use hand-directed 2D illustrations with live type. Cinematics, special attacks, flying and combat use the moving 3D cast. Sculpted planes, bands of shade, broken highlights and eyelid masks keep each face legible as it turns. Six recorded mouth positions per expression drive the jaw and the lip drawings. The neck and irises can turn independently. See the [workshop](blender.md) for the comparison viewer, packed paintings and export checks.

## Dropped connections

A player who drops keeps their place for two minutes (`HOLD_SECONDS` in `src/net/room.ts`). The game retries by itself, and reloading the page and pressing Join works too. Until they are back they are out of the world: enemies ignore them and no cinematic or exit waits for them. They return with the same gear, health and scrap. If they were flying the ship, whoever took the wheel keeps it. With everybody gone the game stands still, and is deleted once the last place runs out. *Save and leave* gives the place up at once.

## Controls

Settings → Controls saves bindings in the browser for the main keyboard and mouse, the second keyboard player and each gamepad. Choosing a key that is taken trades the two, across both keyboard players, so nothing is left without a key. Sticks, Esc, Start, Enter and M stay fixed, and menus keep their own keys.

On a touch screen the left thumb steers a stick that appears where it lands and the right thumb has the buttons. The player faces the nearest enemy by themselves, and can aim by hand by sliding off an attack button. Holding Attack keeps swinging, at the usual stamina cost. Putting the phone away pauses a game that is not online.

## RPG layer

- Four heroes with their own weapon, passive and special. Four stats, trained with scrap at safe beacons or on the Training Deck.
- Five equipment slots, 27 base items, five rarities, random bonuses and nine perks that change how you play. Upgrade gear and ship systems at the Engine Workshop bench.
- **Difficulty**: Cadet, Officer, Captain, Legend change enemy health, damage, balance, tempo, numbers and salvage. Enemies also scale with party size, mission level and repeat voyages (`src/sim/difficulty.ts`).

## Save storage

The browser stores voyage logs locally. Players can edit their own data. The server keeps a room alive during play.
