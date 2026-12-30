# Audio credits and licences

The game ships the rendered files in `public/audio`. All dialogue, music and effects were made for Orihime. The speech pipelines share the same script and timing index.

## Opening and title

- **Roll Call.** OpenAI Sound performed the new orchestral debrief theme, locator pings and retrieval mechanism. `rescue.py` makes the music loop, splits contact from capture and edits five cues for arrival, winching, docking, signal loss and confirming an order. The private masters in `tools/.cache/score` are `rollcall.wav`, `locator.wav` and `winch.wav`.
- **Rescue wing.** `sortie.wav` and `sight.wav` are original OpenAI Sound flyby and target cue masters. `rescue.py` layers a low pass under the jet and mixes the two-note prompt with the winch latch.

- **Voices.** The opening cast continues through the voyage. ElevenLabs premade voices on `eleven_v4` perform 432 lines. Lily voices Captain Maro, Charlie voices Kaito, Matilda voices Mira and Laura voices Juno. George narrates. Brian, Daniel, Eric, River and Sarah play Adeyemi, Elias, Reyes, PIP and Ilma. [The roster](roster.json) holds the model and voice identifiers. Pronunciation and performance directions live in `eleven.py`.
- **Music.** OpenAI Sound generated the original symphonic recordings. The title plays `northstar` in Act I, `embers` in Act II and `laststar` in Act III. OpenAI Sound generated the two later instrumental themes for Vane and Maro. `python tools/audio/titles.py` masters the original stereo sessions into 94- and 85-second loops, balancing the solos, overlapping the sustained strings and matching the opening theme's playback level. The 185-second `overture` joins the coastal sunrise, Mercury, the freezing Earth and the Saturn salute to the original fighter launch and battle. `suite.py` masters the following movements, including separate downbeats for gameplay after a film or skip. The 13.36-second `contact` cue scores the landing, Strider dodge and return fire. `wardens` carries the rest of the piece into combat.
- **Effects.** Sound also produced `flyby`, `hull`, `burn`, `quay`, `telemetry` and `infall`. `opening.py` synthesizes the loom machinery, wind and District 6 market ambience. It layers the Sound recordings `flurry` and `glasshouse` into the footsteps on the ice and the pumps winding down in the growing hall. `decks.py` makes the two bridge ambiences, the Penelope’s general quarters and distress alarms and debris falling into the crater on Mars. `src/story/edit.ts` places the effects and dialogue. `src/client/audio.ts` mixes them with the score.
- **Combat.** `arsenal.py` cuts twelve original OpenAI Sound recordings into stereo gunfire, charges, machinery, explosions, blade and shield impacts. During the Saturn escape, the dreadnought’s charge and firing burst use separate cuts of the same takes as the film. The charge rises for the 84 ticks between the first visible warning and the beam. The script uses NumPy, SciPy, SoundFile and FFmpeg. Keep the WAVs and their receipt files in the private `tools/.cache/score` directory. Run `python tools/audio/arsenal.py` to remaster all takes from those sources. The numbered files are alternate takes rotated by `src/client/arsenal.ts`. The game loads the finished files directly.
- **Jump drive.** OpenAI Sound generated the score and mechanical effects. `transit.py` mixes the orchestral cue to the jump clock, including the fold at tick 850 and emergence at 1110. The coupling, turbine, player feedback, fold and arrival use separate effects so they respond to input and skip correctly.

| Recording | Film and gameplay masters |
| --- | --- |
| First Light, Rendezvous at Saturn | `overture` |
| Vanguard | `vanguard` |
| Dreadnought | `dreadnought`, `standfast` |
| Lifeline | `lifeline`, `breakout` |
| Redfall | `redfall`, `lys` |
| Outpost | `outpost`, `contact`, `wardens` |
| Homecoming | `drydock`, `icebreak` |
| Crossing | `transit` |
| Drive | `warp`, `loom`, `knot`, `fold`, `unfold` |

The provider-generated assets follow the respective provider terms. The open source licence column below covers the tools and libraries used in the other production work.

## Local production

| Used for | Tool | Licence | Checked at |
| --- | --- | --- | --- |
| Ten lines for Vael and Corvane, and the reference takes in `cast/` | Qwen3-TTS 1.7B by the Qwen team. VoiceDesign creates each voice from the description in `actors.ts` and Base performs with it | Apache-2.0 | github.com/QwenLM/Qwen3-TTS |
| Checking the words of each take (nothing of it ships) | Whisper small.en by OpenAI, through faster-whisper | MIT | github.com/SYSTRAN/faster-whisper |
| Orchestral tracks rendered from the notation in `score.py` | MuseScore_General 0.2 soundfont, see below | MIT | ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General |
| Sampled instruments in `club1-3`, `skirmish`, `swarm`, `pursuit` | FluidR3 GM soundfont, copyright (c) 2000-2002, 2008 Frank Wen | MIT | github.com/pianobooster/fluid-soundfont |
| Writing `club1-3`, `skirmish`, `swarm`, `pursuit` | Strudel | AGPL-3.0-or-later | codeberg.org/uzu/strudel |
| Other effects (`sfx/`) and electronic instruments | `sfx.py`, `strudel/render.py` | this project | |

**Strudel stays out of the game.** It is used offline to write patterns; the game ships only the rendered audio. Its packages live in `strudel/package.json`, never in the game's own dependencies, because bundling AGPL code would put the whole game under that licence. Strudel's sample packs are not used either, since their licences are mixed: every drum and synth is generated by `render.py`.

MuseScore_General's licence file asks for these notices: FluidR3 (original version) by Frank Wen, copyright (c) 2000-02. Mono conversion (FluidR3Mono) by Michael Cowgill, copyright (c) 2014-17. Adaptation for MuseScore_General.sf2 by S. Christian Collins, copyright (c) 2018-19. Temple blocks by Ethan Winer, copyright (c) 2002. Drumline cymbals by Michael Schorsch, copyright (c) 2016. Neither soundfont is in this repository.

## Recording dialogue

The same actor plays each role on the bridge, over the radio, in conversations and in the film archive. The [cast roster](roster.json) binds the 13 roles to their studios, models and voice IDs or original references. The game uses the checked-in Opus masters. No recording account, private session, TTS service or GPU is needed to verify the cast or play a line.

1. Run `pnpm cast` from the project root. The offline release check verifies the role, script, delivery, master bytes and duration of all 502 recordings. It also runs in Vite builds. A replacement voice ID, altered reference, duplicate source shared across actors or substituted master fails the check.
2. Write the cue in `src/story`. Preserve the shot’s `take` number if you change only the camera edit. `node tools/audio/actors.ts` checks the previous casting against the roster before printing the new script. Change direction in the assigned studio without changing the actor.
3. For ElevenLabs roles, `python tools/audio/eleven.py` is a dry run. Limit it to the intended line IDs. Recording uses the signed-in ElevenLabs CLI and requires an explicit `--credits N` cap for that invocation. Review the raw WAV before running `python tools/audio/eleven.py <line-id> --install`. Installation spends no credits. The private WAV and its receipt stay in `tools/.cache/eleven`. The lock records the request, source digest and final master digest. If a source fails, restore that take from the studio backup. A renamed WAV cannot establish its identity.
4. For Vane, keep the original `Vane-register` session as the reference. Sound performed all 60 lines, including the continuations `Vane-reckoning` and `Vane-cinders`. `lastbell.py` and `passage.py` require the pinned session hashes before cutting dialogue. Vael and Corvane use Qwen3 with their original calm speaker embeddings. Their six local expression guides are pinned separately. `voices.py lines` preserves the other studios’ takes.
5. Set `RHUBARB` to the Rhubarb executable, then run `node tools/audio/visemes.ts` and `pnpm check`. With the game running, review the revised scene in context and run `node scripts/liveCast.ts`. Keep the voice track, timing table, mouth shapes and updated locks together.

## Reprinting the score

Run `python tools/audio/opening.py`, `python tools/audio/suite.py` and `python tools/audio/transit.py` only when remastering the local studio WAVs in `tools/.cache/score`. The game and exporter use the checked-in masters directly.

```sh
python tools/audio/voices.py lines                      # local roles only, new and changed lines
python tools/audio/score.py check                       # clashes and lengths, needs no soundfont
python tools/audio/score.py <MuseScore_General.sf2>     # renders what changed
python tools/audio/sfx.py
cd tools/audio/strudel && npm install && node export.mjs && python render.py <FluidR3_GM.sf2>
```

Python needs `tinysoundfont soundfile numpy` for the music, and `qwen-tts faster-whisper librosa` with a CUDA build of `torch` for the voices, which also want a graphics card with 6 GB free and about 10 GB of disk for the models (kept in `tools/.cache/hf`). `ffmpeg` must be on the path.

## Closing film and mouth animation

- **Act openings.** OpenAI Sound performed *Earthset* (18.8 seconds) and *Beyond Pluto* (20.8 seconds). Master the original stereo takes with `python tools/audio/entrances.py`. The game plays `earthset.ogg` and `solitude.ogg` once. The title reveals follow the orchestra at 10.67 and 11.81 seconds respectively. The two knocks in the wreckage use the same timing and effects as the ferry signal. The private studio takes and continuation files stay outside the game.
- **Three Hundred and One Days.** OpenAI Sound performed the original instrumental recording for the end of Act III (76 seconds). `python tools/audio/afterglow.py` prints the stereo performance at the level of the title, keeping the original piano pickup and final decay. The local master and continuation data are `tools/.cache/score/afterglow.wav` and `afterglow.dat`. Only the Opus print is needed for playback.
- **Dialogue animation.** [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) by Daniel S. Wolf, v1.14.0 (MIT), is used offline with the dialogue scripts and the finished voice tracks. `tools/audio/visemes.ts` converts that analysis to the mouth timing table in `src/story/visemes.json`. The game ships the table and its own drawings. Set `RHUBARB` to the path of the executable to rebuild it with Node and FFmpeg.
- **Final call effects.** `python tools/audio/tuning.py` synthesizes the contact crackle and carrier on the Earth receiver, and shapes a short tail from the original ice wind for the night at the observatory.
- **The Choir.** The two isolated whale calls were generated for Orihime with OpenAI Sound. The masters and continuation files are `tools/.cache/score/choir-call.{wav,dat}` and `choir-reply.{wav,dat}`. `python tools/audio/choir.py` conforms them to the scene, synthesizes the rising and falling survey-buoy acknowledgements and prints the low dodge and high parry signals. All six effects ship in `public/audio/sfx`.

## Nightforge

- **The two rescues.** `passage.py` cuts two original OpenAI Sound performances, `Across-the-Salt` and `The-Last-Thirteen`, into six movements. Each pair of films has a playable middle movement, the train escape on Mars and the battery run at Jupiter. Vane’s rail knocks and Kaito’s answer use the same two strikes from `Steam-Chest`. The last strokes of the pen use fragments of `Paper-and-Wool` timed to the nib.
- **Inside the Shield.** `inside.py` edits the prelude and patrol from `Pluto-shadow` and times the alarm loop from `Hammer-dark` to the patrol. `Upper-Gate` underscores the meeting before the duel. The first 12.12 seconds of `Vanes-Lesson` score the salute, then playback continues into combat. `vane-steel` supplies the blades.
- **Keep My Place.** The fight’s dialogue edit uses `praat-parselmouth==0.4.7` to bring Vane’s projected lines into her speaking range. `lastbell.py` joins four continuous orchestral movements by OpenAI Sound. `Black-Tide` accompanies the crossing, `The-Regent` the order to blot out Earth’s sun, `Hold-Fast` the escape and `February-Sun` the coda. `Port-Ice` gives the ferry its engines, ice and horn. `Steam-Chest` supplies the valve, breaking steel and two hull knocks. `Spent-Steel` supplies the falling blade, `Paper-and-Wool` the letter, `South-Quay` the sea, and `quay-feet`, `kiln`, `wind-off-pier` and `bronze-bell` the harbor and gate.
- **Nightforge collapse.** `forge.py` layers the Sound performances `blade-falls`, `truss`, `slag` and `forge-falls` for the impacts, rockfall and implosion. The private masters and continuation data stay in `tools/.cache/score`.

## The ship and the Reef

- **Aboard Orihime.** `wardroom.py` joins the pickup and room sound of the repeat for the 32-bar homecoming theme.
- **The Dawn Cannon.** `luna.py` prints `Three-Seconds`, the orchestral performance over District Six, and the flight controls. The gauge crosses the stop three seconds before recoil.
- **The Long Watch.** `watch.py` prints `Field-of-Sails` for the failed jump. `wardroom.py` keeps the 95-second navigation and combat loops from `Long-Watch` and `Running-Reef` in time, tunes `depth-call` to A and F sharp and cuts the passing wake from `wake-line`.
- **Orders.** `We-Have-the-Channel` accompanies the last transmission. `watch.py` uses `relay-key` and a pair of tuned confirmation tones at the comms control. `Helm-pressure`, `drive` and filtered air supply the paired door motors. Four individual boot sounds from `quay-feet` follow Mira’s steps. The film and the live 3D set use the timings in `src/story/reef.ts`.
