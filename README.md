# Orihime

A co-op action RPG for one to four players in the browser. Hold the line at Saturn, recover a capsule from Lys on Mars and bring it to the battleship Orihime before the Regency catches you. Three acts follow her flight to the edge of the Milky Way.

**New voyage** opens the three-act route. Pick an officer, enter an optional callsign, choose a difficulty and press **Begin voyage**. **Continue voyage** shows the route with your current act and next mission. Review your choices, then press **Resume voyage**. Back leaves the log untouched.

| Act | Main route | Title artwork | Music |
| --- | --- | --- | --- |
| I · The First Stitch | Saturn, Mars, Drydock, Luna | Orihime and her escort | North Star |
| II · The Nightforge | Jupiter, Nightforge on Pluto | Vane and Kaito at the forge | Embers of Pluto |
| III · The Last Star | The Reef, Kharis, the Choir, the Rim | Captain Maro at the edge of the galaxy | The Last Star |

Clearing Luna or Nightforge changes the title screen. Return trips and optional missions keep the current act. The Rim completes the voyage. Choose **Saves** under **Continue voyage** to review an older log. Each log keeps its own route, officer, callsign and difficulty. Equipment and levels follow each officer between voyages. Logs stay in this browser. Existing saves use their recorded mission clears and your last selected officer.

Fleet battles alternate with ground missions. Fight with blades on the ice, pilot a Strider on Mars, sneak through the Nightforge and ride a sand skiff on Kharis. The film and playable levels share 3D ships, inked characters, planetary surfaces and moving atmospheres. Dialogue and orchestral music are mixed with the action.

Needs Node 24+ and pnpm.

```sh
pnpm install
pnpm dev:up      # http://localhost:5173, stays up in the background
pnpm dev:down    # stop it
```

For **same-screen co-op**, press Start on a gamepad or Enter on the number pad to join a running game. To **play online**, select **Online co-op → Host online** and share the four-letter code or page link. `pnpm start` builds the game and serves it on port 8787 for others on your network.

| | Keyboard and mouse | Second player on the keyboard | Gamepad |
| --- | --- | --- | --- |
| Move / aim | WASD / mouse | Arrows | Sticks |
| Attack, main guns | Click | Num 1 | X |
| Gun | Right click | Num + | RT |
| Heavy, missiles, rockets | C or middle click | Num 2 | LT |
| Roll, burn, jump, ram | Space | Num 0 | A |
| Parry magenta attacks | Q | Num 3 | RB |
| Special, Dawn Cannon | F | Num 6 | Y |
| Repair | R | Num 4 | B |
| Use, rest, revive (hold), creep | E | Num 5 | D-pad up or down |
| Line between two players | Shift (hold) | Num . | LB (hold) |
| Loadout / menu | Tab / Esc | Num / | Back / Start |

Open **Settings → Gameplay → Controls** from the title screen or voyage menu. Highlight an action to watch your officer perform it. Select a binding and press a replacement to remap it. If a key is taken, the two actions swap. Touch players can tap each move to see where its button appears. M mutes. Progress and keys are saved in your browser. On Mars, the Strider's jump jets recharge for three seconds from takeoff. Check the gauge beside your name, then press again to jump. At the crater the opening exchange plays as a short film. You take over after the deflection, with both attackers still at full health.

## Simulator

From the title, choose **Simulator**, a course, an officer, then **Launch**. Drag or use the right stick to turn the model. Switch courses with Page Up and Page Down or the controller shoulder buttons. Pause with Esc, P, Start or the pause button. Retry, switch courses or return to the title from the pause screen or after the run. This practice room starts with standard equipment and stores results separately from voyage saves.

| Course | Role | Technique |
| --- | --- | --- |
| Crossfire | Battleship | Line up the two ships ahead and charge the Dawn Cannon. Hit two different hulls. |
| Breakwater | Boarding party | Land five melee hits. A heavy strike can open a shield. |
| Dustfall | Strider | Catch two different enemies in landing shock waves. |
| Glass run | Sand skiff | Dash through three different enemies. |
| Needle eye | Interceptor | Land three torpedo hits. |

Clear three waves in time for bronze. For silver, also stay in the cyan ring to winch the pilot before the final kill. For gold, complete the technique as well. Each kill raises the multiplier up to 5×. A timed defense keeps a chain alive for four more seconds. Each new wave restores stamina, fills the special meter and repairs 15% of maximum health. Finishing quickly with health left adds points. Records favour medal, then score, then faster time.

**Simulator → Bosses** opens 13 rematches. Pick an officer and try the fight with the supplied gear. Check the card for the gold time. Win with at least half your health for silver and meet the time as well for gold. The game keeps a separate best result for every officer and opponent. In the Choir, lower your weapons and listen when the song changes. If everyone holds fire for seven seconds, the singer can leave alive. The decision changes the campaign film and reward.

The combat display shows the current bindings, reloads and special charges. If **JAM** appears, let the sidearm cool. **Settings → Gameplay** controls hints and **Battle close-ups** independently.

## Officers and films

Use **Inspect** in voyage setup (I or gamepad X), in Loadout or in Training. Try 1–4 for portrait, uniform, field kit and flight suit. Drag to turn, scroll to zoom, use Q/E or +/− on the keyboard, and R to reset. Page Up and Page Down change officers during setup. Check the salute or swing a weapon. In Loadout you can preview an item on the officer before equipping it. Selecting a ship upgrade moves the camera to the part that changes.

The first time you leave Luna or Nightforge in a voyage, confirm the crew's order on the mission report to see the next act open. Each opening has its own orchestral score. If you close the game during the film, **Continue voyage** restarts it. Older saves that cleared either mission can play the corresponding opening in the archive.

**Film archive** opens with *Rendezvous at Saturn*. It collects the films seen across all your saved voyages, grouped by act. Replaying a film from the title leaves the campaign alone. In replays, drag the timeline, use Left and Right to move five seconds or Home to restart. P or the controller's Menu button pauses local playback. C or X cycles captions. The skip button, Enter, Space, Escape, A or B skips or votes to skip. Online, the shared clock keeps moving.

In a replay longer than one minute, click **Scenes**, press S, or press Down on the controller. Move with the arrows or the D-pad. Choose with Enter or A. Escape or B closes the list without moving the film. If you were paused, the new scene opens paused too. In a replay, press comma or period to step backward or forward one frame at 60 fps.

The menus and conversations use 2D illustrations. The game renders type, names and subtitles separately. All 38 films, including their close-ups, use live 3D sets and models. In the archive, open the **Art book** with X. Use Left and Right or swipe to turn pages, Z to enlarge and the arrows to pan. Seeing films unlocks their artwork.

### Nightforge

[Play the Nightforge chapter](http://localhost:5173/?chapter=nightforge) on the local server. Choose **Play from Mars** for both rescues and the full confrontation, **Start at Pluto** for the patrol and upper gate conversation, **Duel Vane** for the combat checkpoint, or **Watch aftermath** to watch *Keep My Place* (5 min 50 s). Chapter play uses temporary equipment and leaves your voyage slots and rewards alone.

For a closer look, open [the empty seat](http://localhost:5173/?chapter=nightforge&shot=glove), [Vane and Kaito’s hands](http://localhost:5173/?chapter=nightforge&shot=hands), [Vane at the wheel](http://localhost:5173/?chapter=nightforge&shot=face) or [first light](http://localhost:5173/?chapter=nightforge&shot=tear). Each link opens the live scene paused. Use the row below the picture or keys 1 through 4 to switch shots. Press P or **Resume** to continue with sound. Escape returns to the chapter menu.

* On **Mars**, jump the couplings on the school train and cut down the drones. Hold Use at the brake and winch to free Vane. At the junction, wait for her second knock.
* In the full voyage, stop at the tug console in **Drydock** after clearing the first room. Hold Use before you engage the next group. Launching the tug early brings an extra power cell to Pluto.
* At **Jupiter**, fly cover for the ferry. Shoot the red rockets and shield against blue rings. Pull alongside and hold Use to mend the hull. Each battery you clear with at least five sections intact earns a cell.
* On **Pluto**, get all three shield keys. Stay in cover to avoid the patrol alarm. Hold Use at the mains before entering the court to heat the districts. Going straight through reserves the cells for emergency healing. On the voyage and the Pluto route, Vane meets you at the upper gate before the salute. The Pluto shortcut starts with no spare cells. Her cello theme continues into the duel.

In **Watch aftermath**, the scene list includes **The empty seat** (1:00), **The mains** (2:00), **Come with me** (2:34), **At Jupiter** (2:48), **First light** (3:50) and **The letter** (5:09).

After the duel, approach Vane and press **Use** (E, D-pad Up or the on-screen button) when **Speak** appears. If you’re playing together, gather the crew beside her first. Listen for the signal you learned on Mars. The film ends with Kaito reading a letter by the sea before the mission report. You can revisit Kaito aboard ship or play **Keep My Place** in the Airlock Club.

## Rescues and counterattacks

Each of the 13 missions has two distress calls. Follow the numbered signal, hold position in the ring for 1.4 seconds and keep fighting. Two standing players can winch in half the time. The gauge drains when everyone leaves. An active rescue ends when the air runs out or you enter the next sealed encounter. Each recovery restores 12% health and 12 special charge to standing teammates.

The first rescue unlocks an interceptor. Parry, evade a hit or reflect a shot with the ship's screen, then land a counterattack within 2.5 seconds. A marked target draws a flyby. **Journal → Rescue wing** lists each crew by mission, its dispatch and the next upgrade. Rescues count immediately and become permanent on extraction. Replay a mission to pick up a missing call. Each crew counts once.

| Crews saved | Wing upgrade |
| --- | --- |
| 1 | Counterattack calls fire support |
| 4 | The pass clears enemy shots near its target |
| 8 | Cooldown falls from 12 to 8 seconds |
| 14 | A second interceptor adds 50% damage |
| 20 | Each pass grants 8 special charge to standing pilots |
| 26 | Gold flight restores 5% health to standing pilots |

Finish a mission for a star. Earn another for saving both crews in that run, plus one for avoiding a party wipe. Salvage pays per rescue and the pair earns a core. The journal retains the fastest clear at your best rating. At roll call each player votes for a standing order. Field medicine adds one repair, First strike adds 15% damage above 70% health, and Overdrive accelerates special and Dawn Cannon charging by 30%. The most votes win. A tie favours the helm, then seat order. With no votes after 60 seconds the crew takes Field medicine.

## Settings

Switch tabs with Page Up and Page Down, the controller shoulders or the tab names. Your display preferences stay on this device. Changing difficulty affects the voyage. Restoring a tab leaves the others alone.

| Tab | Options |
| --- | --- |
| Gameplay | Difficulty, control bindings, hints, objective markers, damage numbers, crew names and battle close-ups |
| Display | Full screen where supported, frame limit, FPS counter, brightness, resolution, AMD FSR 1 and frame generation |
| Graphics | Quality presets, MSAA, shadows, screen-space ray tracing, bloom, film grain, vignette and chromatic aberration |
| Audio | Master, music, effects, voices, music level during speech and sound checks |
| Accessibility | Subtitles and their background, reduced motion, shake, flashes and colour contrast |

The preview shows the ship at the title screen and the current scene during play. Auto shows films at full resolution. During gameplay it lowers the render resolution under sustained load and restores it once the frame rate stabilizes. AMD FSR 1 upscales a lower-resolution image and offers adjustable sharpening. The optional 2× mode uses GPU motion estimates to insert an intermediate image and adds one refresh of delay. Fast motion can reveal artifacts. The detailed counter shows rendered and generated rates separately. Game logic stays at 60 Hz.

Ray tracing uses depth visible to the camera for contact shadows and reflections. The browser renderer uses WebGL 2. It cannot call NVIDIA DLSS or dedicated ray-tracing cores. The [AMD FSR licence](public/credits/amd-fsr.txt) ships with the game.

## Aboard Orihime

Esc or Start opens the voyage menu. Loadout and training unlock after the first Mars extraction. The Journal and Star chart appear as the crew gains access. Back returns to the previous page. In local play the menu pauses the game. Online the rest of the crew can keep playing.

- **Deck plan** appears when you pause. Select a room to lay a route to its station. The line follows walkable floors and clears on arrival. Select it again to cancel. In a mission the map shows the live party, threats, salvage and active calls.
- **Conversations** use E, Enter, A or a tap to advance. Replay repeats the current line. Auto waits for your answer. Leave with Esc or B to return without committing. Inspect the memorial, observation window, fighter canopies and notice board for narrated details.
- **Engine Workshop** on the lower left deck has the bench for ship and equipment upgrades. Speak to Mira for access if she is aboard as a crew member.
- **Training Deck** on the lower right lets you spend scrap on stats. In the field, open Loadout by a safe beacon to train.
- **Airlock Club** opens after the Moon. Browse all 78 tracks by style, star favourites on this device and seek on the waveform. Space or X plays and pauses. Page Up and Page Down or the controller shoulders move through the list. Leaving the club restores the ship's score.
- **Journal** keeps the voyage in order, tracks crew requests and locates their destinations. After the Rim, start a repeat voyage here.
- **Star chart** shows where you can go. Scroll or pinch out through Sol, the local stars, the Milky Way and the Local Group. Drag to pan. Pick a world or a signal, then drag to orbit it. Use the + and − keys or the controller shoulders to change scale, and the right stick to pan or orbit. The Orihime marker finds the ship and the objective marker finds the next mission. You can survey the chart in the field and set a course aboard. Find a side mission's entrance on your first visit to unlock direct return trips.

## Voice continuity

[The cast roster](tools/audio/roster.json) assigns each character a studio and voice across every line of dialogue, radio call and cinematic. Captain Maro is Lily throughout. Run `pnpm cast` offline to check all 502 recordings against the script, the original performances, the installed audio and the timing sheet. Production builds run the same check. [Recording and remastering instructions](tools/audio/CREDITS.md#recording-dialogue) cover new lines and source verification.

## Checks and exports

See the [Blender workshop and tool review](docs/blender.md) for the eleven editable characters, source meshes, pose checks and the linked 3D tools. A normal game build uses the checked-in GLBs and needs no Blender installation.

With the dev server running, open [Crew portraits](http://localhost:5173/crew.html) to compare the illustrations with the live officer models. Select a flight officer and switch between the uniform, flight suit and starting field kit. [Captain Maro](http://localhost:5173/crew.html?id=maro) has a close-up and a full uniform view. [Commander Vane](http://localhost:5173/crew.html?id=vane) has a [Cover](http://localhost:5173/crew.html?id=vane&view=cover) pose matching the angle and gaze on the title illustration, [First light](http://localhost:5173/crew.html?id=vane&view=light), the duel stance and separate views of her [sword](http://localhost:5173/crew.html?id=vane&view=grip) and [parrying blade](http://localhost:5173/crew.html?id=vane&view=parry). Switch between **Portrait** and **Title art** without losing the angle of the live model. **In game** opens a paused close-up in the film. Drag or use the arrow keys to rotate. Pinch, scroll or use + and − to zoom. Press Home to reset. The split view button shows or hides the illustration. This development page never opens a player save. Run `node scripts/shots.ts portraits` to save all 21 comparisons and check the phone layout, keyboard zoom, pinch and drag controls.

Run `pnpm check` for type and simulation tests. The browser checks need the dev server running. `pnpm continuity` checks hand placement, eye lines, dish angles, pedestrians, the pursuit guns and the Strider’s controls. Use `pnpm shots` for the browser campaign, `node scripts/shots.ts arrival` to check the Mars landing, east battery, first exchange and shuttle pickup, `pnpm atlas` for chart navigation and diversions, and `pnpm pads` for local controllers. `pnpm settings` checks navigation and saved preferences on desktop and mobile. `pnpm graphics` compares GPU output across modes and checks the frames where the expanding ribbons used to flash. Set `RIBBONS=1` for a full 504-frame scan at each of 1080p, 1440p and 4K. All dialogue and music ship with the game. Playing it requires no audio service credentials.

Run individual browser checks for the [three-act menu](scripts/acts.ts), [act openings](scripts/entrances.ts), [officer file](scripts/roster.ts), [outfitting](scripts/fitting.ts), [talk and shared controls](scripts/dialogue.ts), [Airlock Club](scripts/club.ts), [film archive](scripts/films.ts), [opening](scripts/opening.ts), [distress calls](scripts/rescue.ts), [interceptor flybys](scripts/support.ts) and [deck plan and rescue journal](scripts/survey.ts) using the matching Node script, for example `node scripts/dialogue.ts`. These runs use isolated Chrome profiles.

Use `node scripts/controlGuide.ts` to check control layouts and rebindings, `node scripts/machines.ts` to check the moving vehicle rigs, `node scripts/simulator.ts` for a full controller run and mobile retry controls, and `node scripts/instruments.ts` to test cooldowns and the four-player display. After building the normal, artifact and phone editions, `node scripts/launch.ts` checks mesh download recovery, film playback and actual combat in each build.

With Chrome, FFmpeg and the dev server running, `node scripts/reel.ts` renders the animated title and 185-second opening to `shots/Orihime-Title.mp4` and `shots/Orihime-Opening.mp4`. It draws each frame at 1080p60 and mixes the original voices, score and effects offline. Long films include the same chapter marks as the in-game replays, even for a partial export. Edit the start times and preview frames in `src/story/replay.ts`. Run `node scripts/stills.ts --scenes` to refresh the previews or add a film ID to refresh just that one. The exporter probes NVENC and falls back to x264. Set `REEL_CPU=1` to choose x264 or `REEL_MIX=1` to save just the stereo mix. Set `REEL_TAG=185` to append `-185` to a new cut’s filename so you can keep a previous export open. To review a single shot, `node scripts/reel.ts opening 161.65 5` renders the forward battery firing. Preview any film by scene ID. `node scripts/reel.ts forgeIn atGate firstCut forgeOut` renders the approach, confrontation, salute and aftermath. `node scripts/reel.ts reefIn reefOut` renders the failed jump and the relief of the watch. `node scripts/nightforge.ts --watch` takes a three-key test party through the gate and checks the whole aftermath in real time. It advances the fight with the test harness. `node scripts/liveCast.ts` checks faces and hand contact through the films. `node scripts/hands.ts` checks grip and finger placement against the actual bench, sleeve, rail, wheel, sword, pen and paper as the actors move.

Use `node scripts/nightforge.ts --reunion --party` to test the approach to Vane with a second player and `node scripts/landing.ts` to check the four weapon grips during the duel and the handoff into the film. `node scripts/rehearsal.ts` compares the geometry prepared in the background with the original models, vertex by vertex, and checks skipping and restarting during loading. Run `node scripts/closeups.ts` and `node scripts/closeups.ts --touch` to check the four direct links, controls, audio synchronization and return to the chapter.

`pnpm profile` measures the opening in Chrome with frame generation off. It reports frame intervals, missed refreshes and draw calls for each shot. It separates CPU use while loading sets and audio from CPU use during playback. The slowest frames include samples for the complete machine and for the game’s own Chrome processes. A separate table groups frame rates and pauses by system CPU use. The animation step report shows how far the camera advanced during regular 60 Hz refreshes. The default is 1920 × 1080 at native resolution. Set `WIDTH`, `HEIGHT`, `SCALE` or `TRACE_FILE` to change the test or save the raw samples. Set `GPU_TIME=1` to time every eighth draw with a WebGL timer query where supported.

`node scripts/opening.ts` plays the actual film in Chrome through the handoff at Saturn. It holds the picture across the first spoken word, checks the actual voice waveform, then skips ahead of queued sounds. It checks that all 30 lines start at the beginning of their recordings and stay synchronized with the score. It also covers subtitles, per-frame gun alignment and the campaign save. Set `NO_STILLS=1` for a frame-time run without screenshots. `node scripts/insignia.ts` rebuilds the app icons from `src/client/art/insignia.svg`.

`docs/hosting.md` covers putting it on the internet, `docs/design.md` has the design, `CLAUDE.md` the code layout, and `tools/audio/CREDITS.md` how the voices, score and club tracks were made. The 1930s cartoon game this began as, *Silk*, has its own repo: https://github.com/ChristopherVR/silk.
