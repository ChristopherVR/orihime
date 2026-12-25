import type { CastId } from './cast.ts';

/** Film sets a shot can use; each is built in client/three/stages.ts. */
export type ShotArt =
  | 'sunDim' | 'pall' | 'earthIce' | 'harbor' | 'council' | 'capsule' | 'shipIce' | 'launch' | 'bridge' | 'closeup' | 'flyby' | 'cannon'
  | 'fire' | 'stitch' | 'throne' | 'enemyBridge' | 'enemyFleet' | 'forge' | 'forgeFall' | 'sunrise' | 'desert' | 'choir' | 'galaxy'
  | 'crossing' | 'grave' | 'box' | 'derelict' | 'vault' | 'title' | 'mess' | 'reef'
  | 'saturnLine' | 'warBridge' | 'gunnery' | 'broadside' | 'struck' | 'carrionFire' | 'fleetDies' | 'loom'
  | 'magpie' | 'magpieAfter' | 'scramble' | 'tether' | 'turnAway' | 'alone' | 'marsOrbit' | 'homeward' | 'raid';

export interface Line {
  who: CastId;
  text: string;
  /**
   * How it is played. `feel` sets the face. `cut` sets the camera: `tight` on the face, `eyes` for a strip across the
   * eyes, `wide` to stay on the picture, `open` to start on the face and go back to the picture halfway.
   */
  how?: { feel?: 'calm' | 'stern' | 'shout' | 'sad' | 'shock' | 'warm'; cut?: 'tight' | 'eyes' | 'wide' | 'open' };
}
export interface Shot {
  art: ShotArt;
  /** Who the shot is about, for closeups. */
  on?: CastId;
  /** Seconds to hold with no dialogue, or extra time after it. */
  hold?: number;
  /** Slow camera move: start and end [x, y, zoom], in frame widths. */
  move?: [[number, number, number], [number, number, number]];
  caption?: string;
  lines?: Line[];
}
export interface Scene {
  music: MusicId;
  shots: Shot[];
}
export type MusicId =
  | 'theme' | 'sunrise' | 'finale' | 'home' | 'duel' | 'boss' | 'lament' | 'lament_run' | 'menace' | 'menace_siege' | 'menace_rematch' | 'saturn' | 'saturn_fight' | 'mars' | 'mars_fight'
  | 'harbor' | 'harbor_fight' | 'moon' | 'moon_fight' | 'jupiter' | 'jupiter_fight' | 'forge' | 'forge_fight' | 'reef' | 'reef_fight' | 'glass' | 'glass_fight' | 'choir' | 'choir_fight' | 'choir_heart'
  | 'gate' | 'gate_fight' | 'gate_duel' | 'toybox' | 'toybox_fight' | 'penelope' | 'penelope_fight' | 'wonder' | 'wonder_fight';

const say = (who: CastId, text: string, feel?: NonNullable<Line['how']>['feel'], cut?: NonNullable<Line['how']>['cut']): Line => ({ who, text, how: { feel, cut } });
const IN: Shot['move'] = [[0, 0, 1], [0, 0, 1.14]];
const OUT: Shot['move'] = [[0, 0, 1.16], [0, 0, 1]];
const PAN: Shot['move'] = [[-0.05, 0, 1.12], [0.05, 0, 1.12]];
const RISE: Shot['move'] = [[0, 0.05, 1.12], [0, -0.05, 1.12]];

export const SCENES = {
  /** Cold open. The first mission begins where it ends. */
  saturn: {
    music: 'saturn',
    shots: [
      { art: 'saturnLine', move: PAN, hold: 1.4, caption: 'Saturn\nThe third year of the dark', lines: [say('narrator', 'In the third year of the dark, Earth sent everything that could still fly.')] },
      { art: 'magpie', move: IN, lines: [
        say('kaito', 'Contacts, bearing green forty. One large, thirty small. No. Sixty small.', 'shock'),
        say('maro', 'Then nobody will have trouble finding something to hit. Open a line to the Penelope.', 'stern', 'tight')] },
      { art: 'warBridge', move: IN, lines: [
        say('elias', 'Penelope here, holding your left. Good morning, Mother.', 'warm'),
        say('maro', 'Captain, on this channel, First Officer.', 'stern'),
        say('elias', 'Good morning, Captain Mother.', 'warm', 'tight')] },
      { art: 'scramble', hold: 2, lines: [say('juno', 'Wing is away! Stay on my tail, and stay out of the ice!', 'shout', 'open')] },
      { art: 'gunnery', hold: 1.7, lines: [say('maro', 'All ships, on my mark. Mark!', 'shout', 'open')] },
      { art: 'broadside', hold: 3.2 },
    ],
  },
  /** Halfway through the first battle: what they came to stop arrives. */
  carrionCome: {
    music: 'menace',
    shots: [
      { art: 'struck', hold: 1, lines: [
        say('juno', 'What is that? Captain, what is that?', 'shock', 'wide'),
        say('kaito', 'Every gun in the fleet is on her. There is not a mark.', 'shock')] },
      { art: 'carrionFire', hold: 3.1 },
      { art: 'fleetDies', hold: 3.4 },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'All ships, scatter. Keep moving, and keep each other alive.', 'shout', 'tight')] },
    ],
  },
  /** The line is gone. Somebody has to stay so that somebody can leave. */
  rearguard: {
    music: 'lament',
    shots: [
      { art: 'magpie', move: IN, lines: [
        say('kaito', 'That was the Ardent. Captain, there are two of us left.', 'sad', 'open'),
        say('maro', 'Then we are leaving. Penelope, form up on me.', 'stern')] },
      { art: 'warBridge', move: IN, lines: [
        say('elias', 'We cannot, Captain. Our engines went with the stern. What I do have is two miles of towing cable, and a very large hook.', 'warm', 'open'),
        say('maro', 'Elias. No.', 'shock', 'tight')] },
      { art: 'tether', hold: 3.4, lines: [say('elias', 'All lines, away!', 'shout', 'open')] },
      { art: 'closeup', on: 'elias', lines: [say('elias', 'There. Now she has to drag me wherever she goes. Take them home, Mother. Somebody has to remember how she kills.', 'sad', 'tight')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Helm. Full burn for home. Nobody look back.', 'sad', 'eyes')] },
      { art: 'turnAway', hold: 2.6, move: OUT },
    ],
  },
  /** After the escape. */
  alone: {
    music: 'lament',
    shots: [
      { art: 'alone', hold: 3, move: OUT, lines: [say('narrator', 'Thirty one ships went out to Saturn. One came back.')] },
      { art: 'magpieAfter', move: IN, lines: [
        say('reyes', 'Forty in sick bay. I am using the mess tables.', 'sad'),
        say('mira', 'One engine. Air for nine days. I can make it ten if nobody sings.', 'stern'),
        say('maro', 'Set a course for Earth.', 'sad', 'tight')] },
    ],
  },
  prologue: {
    music: 'mars',
    shots: [
      { art: 'sunDim', move: IN, caption: 'The year 2214', lines: [
        say('narrator', 'Three years before, the sun had begun to go out. It was not dying. It was being covered.'),
        say('narrator', 'Thread by thread, someone was weaving a shroud around it. We called it the Pall.')] },
      { art: 'earthIce', move: PAN, lines: [say('narrator', 'The oceans froze from the poles inward. Nine cities went underground. The rest went quiet.')] },
      { art: 'capsule', move: IN, lines: [
        say('narrator', 'One thing had reached us from outside. Half a capsule, no larger than a child\'s coffin.'),
        say('narrator', 'It carried half a blueprint, for an engine that could cross between the stars. The other half was never found.')] },
      { art: 'marsOrbit', move: PAN, hold: 1, lines: [
        say('pip', 'Captain, I am receiving a signal from Mars. It is very faint, and extremely polite.', 'calm', 'wide'),
        say('reyes', 'I know that call. I have listened to its twin for two years. That is the other half.', 'shock'),
        say('mira', 'We have one engine, no guns, and nine days of air.', 'stern'),
        say('maro', 'And it is on our way. Take us down.', 'stern', 'tight')] },
    ],
  },
  /** Home, with the missing half aboard. */
  homecoming: {
    music: 'harbor',
    shots: [
      { art: 'homeward', move: IN, hold: 1.2, caption: 'Earth\nTwelve days later', lines: [say('juno', 'It used to be blue. I keep telling people that.', 'sad', 'wide')] },
      { art: 'council', move: IN, lines: [
        say('adeyemi', 'Four hundred and twelve days. After that there is not enough light left to grow a blade of grass.', 'stern'),
        say('maro', 'Then we had better stop counting, and leave.', 'stern')] },
      { art: 'loom', move: IN, lines: [
        say('mira', 'It folds space like cloth, and puts a stitch through it. That is the theory. I have read the whole blueprint forty times.', 'calm', 'open'),
        say('maro', 'And?', 'stern'),
        say('mira', 'And I would like to read it once more.', 'warm', 'tight')] },
      { art: 'shipIce', move: RISE, lines: [
        say('narrator', 'So under the ice of a dead harbor, where no one would think to look, we had built a ship to carry it.'),
        say('narrator', 'We named her for the star that weaves. Orihime.')] },
      { art: 'raid', hold: 1.6, move: PAN, lines: [
        say('kaito', 'They followed us home. Troopships, coming down through the snow!', 'shout'),
        say('maro', 'Then we shall have to walk to our ship. Bring your swords.', 'stern', 'tight')] },
    ],
  },
  launch: {
    music: 'theme',
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('mira', 'Reactor is lit. She is grumbling, but she is lit.', 'warm'),
        say('kaito', 'More of them overhead, Captain. A whole wing.', 'shock'),
        say('maro', 'Then they are in time to wave us off. All hands, stations.', 'stern', 'tight')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Engineer. Break the ice.', 'stern', 'eyes')] },
      { art: 'launch', hold: 3.5, move: RISE },
      { art: 'launch', move: OUT, lines: [say('juno', 'Look at her. Look at her go!', 'warm')] },
      { art: 'flyby', hold: 1.5, move: PAN, lines: [
        say('adeyemi', 'Orihime, this is Earth. Everyone who can stand is standing. Come back to us.', 'sad'),
        say('maro', 'Keep a lamp in the window, Director.', 'warm')] },
      { art: 'title', hold: 4 },
    ],
  },
  dawn: {
    music: 'moon',
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('kaito', 'That is no warship. It is a mountain with engines. If it hits the ice, there is no Earth to come back to.', 'shock'),
        say('mira', 'We have one thing aboard that is bigger than a mountain. Nobody has ever fired it.', 'stern'),
        say('maro', 'Then nobody has ever missed. Prepare the Dawn Cannon.', 'stern', 'tight')] },
      { art: 'cannon', move: IN, lines: [
        say('mira', 'All power to the bow. Lights, heat, everything. Eighty percent. One hundred. One hundred and twenty!', 'shout', 'wide'),
        say('kaito', 'Target on the cross. Shields down for the glare.', 'stern')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Fire.', 'stern', 'eyes')] },
      { art: 'fire', hold: 4, move: OUT },
      { art: 'closeup', on: 'juno', lines: [say('juno', 'It is gone. The whole mountain is just... gone.', 'shock')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Remember how that felt. All of you. I never want it to feel like nothing.', 'sad', 'tight')] },
    ],
  },
  /** Before the first course that needs the loom. The jump itself follows, and the crew fly it. */
  firstJump: {
    music: 'wonder',
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('mira', 'The loom is warm, Captain. The last thing we sent through one was a probe. We are still finding pieces of it.', 'warm'),
        say('maro', 'Then we shall be more careful than the probe.', 'calm')] },
      { art: 'loom', move: PAN, lines: [
        say('mira', 'We call it a tacking stitch. Short, loose, and you do not look at it too closely. Jupiter is on the other side.', 'calm'),
        say('juno', 'And if it comes undone?', 'shock'),
        say('mira', 'Then nobody aboard will ever be late for anything again.', 'warm', 'tight')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'All hands to the thread. We pull together, or we do not go. Engineer, start the loom.', 'stern', 'tight')] },
    ],
  },
  /** Played by client/jump.ts, which knows where the ship is bound. */
  jump: { music: 'wonder', shots: [] },
  message: {
    music: 'wonder',
    shots: [
      { art: 'capsule', move: IN, lines: [say('reyes', 'It is the missing half. Careful. It is warm, like something asleep.', 'calm')] },
      { art: 'closeup', on: 'ilma', lines: [
        say('ilma', 'People of the small blue world. I am Ilma, of Lys, and I am the last of those who weave.', 'sad'),
        say('ilma', 'The Pall was ours. We made it to shelter dying suns. The Regency stole it, and uses it to put out living ones.', 'sad')] },
      { art: 'galaxy', move: IN, lines: [
        say('ilma', 'I can teach you to unpick it. But I cannot leave this place. You must come to me.', 'sad', 'wide'),
        say('kaito', 'Where is she?', 'shock'),
        say('pip', 'Andromeda galaxy. Two and a half million light years. I have packed a sandwich.', 'warm')] },
      { art: 'closeup', on: 'maro', lines: [
        say('maro', 'Two and a half million. Well. Nobody promised us it was near.', 'warm'),
        say('mira', 'I can finish the engine now. But the Magpie will never carry it.', 'stern'),
        say('maro', 'No. But I know of a ship that will.', 'warm', 'tight')] },
    ],
  },
  carrionIn: {
    music: 'menace',
    shots: [
      { art: 'enemyFleet', move: PAN, lines: [
        say('kaito', 'There she is. She still has the Penelope\'s lines hanging from her jaw.', 'stern'),
        say('mira', 'My brother was aboard the Ardent.', 'sad', 'tight')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Then this is for the Ardent, and for the Penelope. We will do it properly. Turrets first, then the heart.', 'stern', 'eyes')] },
    ],
  },
  carrionOut: {
    music: 'lament',
    shots: [
      { art: 'grave', move: OUT, lines: [
        say('juno', 'She is going down into the storm. All of her.', 'shock', 'wide'),
        say('reyes', 'There were eight hundred people aboard that thing.', 'sad'),
        say('kaito', 'There were eleven thousand aboard ours.', 'stern', 'tight'),
        say('reyes', 'I know, lad. I am only saying that I can count both.', 'sad')] },
      { art: 'throne', move: IN, lines: [
        say('vael', 'A single ship. They have sent a single ship.', 'calm'),
        say('corvane', 'It has sunk the Carrion, Regent.', 'stern'),
        say('vael', 'Then it is a single ship with good luck. Tell Commander Vane to finish it at the Nightforge.', 'stern', 'tight')] },
    ],
  },
  forgeIn: {
    music: 'forge',
    shots: [
      { art: 'forge', move: IN, caption: '383 days left', lines: [
        say('mira', 'There it is. The Nightforge. Every thread of the Pall is spun right there, in Pluto\'s shadow.', 'stern'),
        say('maro', 'Our guns cannot reach it through that shield. Somebody has to go and knock.', 'stern'),
        say('kaito', 'I will go.', 'stern', 'tight'),
        say('juno', 'You will get lost. I will go too.', 'warm')] },
    ],
  },
  forgeOut: {
    music: 'sunrise',
    shots: [
      { art: 'closeup', on: 'tessaly', lines: [
        say('tessaly', 'You think we are monsters. Our sun went out first, you know. Nobody came for us.', 'sad'),
        say('kaito', 'Then come with us. Get up. The roof is coming down.', 'shout'),
        say('tessaly', 'Run, little soldier. Somebody ought to.', 'sad', 'tight')] },
      { art: 'forgeFall', hold: 2.5, move: OUT },
      { art: 'sunrise', move: RISE, lines: [
        say('adeyemi', 'Orihime. There is a crack in the Pall. It is only a crack, but there is sunlight on the harbor. There are children out on the ice.', 'warm'),
        say('adeyemi', 'It will close again in a year. You have bought us a year.', 'warm')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Then let us go and buy the rest. Engineer, the first stitch.', 'stern')] },
      { art: 'stitch', hold: 4, move: IN, lines: [say('mira', 'Folding space in three. Two. One. Pull the thread!', 'shout')] },
    ],
  },
  reefIn: {
    music: 'reef',
    shots: [
      { art: 'flyby', move: PAN, caption: '371 days left', lines: [
        say('mira', 'We came out of the fold forty light years short. The drive is sulking, and I do not blame it.', 'calm'),
        say('juno', 'Captain, there is something out here. There are a lot of somethings.', 'shock')] },
      { art: 'reef', move: IN, lines: [
        say('kaito', 'Ships. Hundreds of ships, from a dozen worlds. And every one of them was hit from behind.', 'shock'),
        say('maro', 'Then something here is very good at waiting. Action stations. And let us all keep our voices down.', 'stern')] },
    ],
  },
  reefOut: {
    music: 'lament',
    shots: [
      { art: 'reef', move: OUT, lines: [
        say('juno', 'One crew. It was one crew, alone out here, all this time.', 'sad'),
        say('maro', 'Somebody ordered them to wait, and then forgot them. Log the names of the dead. Theirs too.', 'sad', 'tight')] },
      { art: 'bridge', move: IN, lines: [
        say('mira', 'The drive is awake, but its lens is cracked. We will not make another stitch without new crystal.', 'stern'),
        say('reyes', 'There is a desert world close by that glitters from orbit. I would start there.', 'calm')] },
    ],
  },
  glassIn: {
    music: 'glass',
    shots: [
      { art: 'desert', move: PAN, caption: '352 days left', lines: [
        say('juno', 'Another sun. We are standing under another sun.', 'warm'),
        say('reyes', 'The drive needs lens crystal, and that desert is made of it. So is whatever is moving under the sand.', 'stern')] },
      { art: 'mess', move: IN, lines: [
        say('pip', 'Statistically, someone will be eaten. I have started a list.', 'calm'),
        say('mira', 'Take your name off the top and carry the drill, Pip.', 'warm')] },
    ],
  },
  glassOut: {
    music: 'lament',
    shots: [
      { art: 'desert', move: OUT, lines: [
        say('kaito', 'It was not guarding the crystal. It was guarding those. They are eggs.', 'sad'),
        say('reyes', 'Leave them the shade. We have what we came for.', 'warm')] },
      { art: 'closeup', on: 'maro', lines: [
        say('maro', 'Doctor. How long?', 'stern'),
        say('reyes', 'If you rest, a year. If you do not rest, less.', 'sad'),
        say('maro', 'A year is what everyone has. Not a word to the crew.', 'stern', 'tight')] },
    ],
  },
  choirIn: {
    music: 'choir',
    shots: [
      { art: 'choir', move: IN, caption: '330 days left', lines: [
        say('pip', 'The nebula is singing. I do not have a setting for that.', 'calm'),
        say('juno', 'I have lost two buoys in there. They did not break. They just stopped answering.', 'shock'),
        say('maro', 'It is the only road to the Rim. Quietly, then. Rig for silent running.', 'stern')] },
    ],
  },
  choirOut: {
    music: 'choir',
    shots: [
      { art: 'choir', move: OUT, lines: [
        say('reyes', 'It was not hunting us. It was calling. All this time it thought there might be another one.', 'sad'),
        say('juno', 'It let us go, in the end. Did you hear? It changed the song.', 'sad', 'tight')] },
      { art: 'enemyBridge', move: IN, lines: [
        say('corvane', 'They came through the Choir alive. I should have liked to meet this captain in a better century.', 'calm'),
        say('corvane', 'Bring the Rim Fleet about. We will wait for her at the Gate, and we will not insult her by hiding.', 'stern', 'tight')] },
    ],
  },
  gateIn: {
    music: 'gate',
    shots: [
      { art: 'enemyFleet', move: IN, caption: '309 days left', lines: [
        say('corvane', 'Captain of the Orihime. I am Corvane. Behind me is the last star of your galaxy. I am ordered to see you never pass it.', 'stern'),
        say('maro', 'General. I have a sun to fetch. Will you stand aside?', 'stern'),
        say('corvane', 'I cannot. I think you knew that.', 'sad'),
        say('maro', 'I did. It seemed polite to ask.', 'warm', 'tight')] },
      { art: 'bridge', move: IN, lines: [say('maro', 'All hands. This is the last wall. On the other side of it there is nothing at all, and we are going through that too.', 'stern', 'open')] },
    ],
  },
  gateOut: {
    music: 'gate',
    shots: [
      { art: 'enemyBridge', move: OUT, lines: [
        say('corvane', 'Well fought. The Regent will tell my people that I failed. Tell yours that I did not mind losing to you.', 'sad'),
        say('maro', 'I will tell them your name, General.', 'sad')] },
      { art: 'grave', hold: 3, move: OUT },
    ],
  },
  crossing: {
    music: 'finale',
    shots: [
      { art: 'mess', move: IN, lines: [
        say('pip', 'Last call before we leave the galaxy. One minute each. The queue is very long.', 'calm'),
        say('mira', 'Mama? It is me. Yes, I am eating.', 'warm'),
        say('kaito', 'There is nobody on my list. I will just listen, if that is all right.', 'sad'),
        say('juno', 'Then come and shout at my sisters with me. There are five of them. They will adore you.', 'warm')] },
      { art: 'closeup', on: 'adeyemi', lines: [
        say('adeyemi', 'Captain. Three hundred and one days. The lamp is still in the window.', 'warm'),
        say('maro', 'I can see it from here, old friend.', 'sad', 'tight')] },
      { art: 'crossing', move: OUT, lines: [
        say('narrator', 'Behind them lay every place a human being had ever stood. Ahead there was only the dark, and one small light in it.')] },
      { art: 'stitch', hold: 3.5, move: IN, lines: [say('maro', 'Take us out, Engineer. All the way out.', 'stern')] },
      { art: 'galaxy', hold: 2, move: OUT, caption: 'End of Act One', lines: [
        say('narrator', 'Two and a half million light years remain. Orihime, sail on. Three hundred and one days.')] },
      { art: 'title', hold: 5 },
    ],
  },
  secretBox: {
    music: 'toybox',
    shots: [
      { art: 'box', move: IN, lines: [
        say('pip', 'It is a music box. Somebody carried this all the way to Mars.', 'calm'),
        say('juno', 'Why does the tune make me feel so small?', 'shock'),
        say('kaito', 'Juno. I do not think we are getting bigger. I think the box is.', 'shock', 'tight')] },
    ],
  },
  secretPenelope: {
    music: 'penelope',
    shots: [
      { art: 'derelict', move: PAN, lines: [
        say('kaito', 'Hull reads Penelope. The Carrion dragged her here, and then cut her loose.', 'sad'),
        say('maro', 'I would like to know what my son was doing, at the end. If you would.', 'sad', 'tight')] },
    ],
  },
  penelopeLog: {
    music: 'lament',
    shots: [
      { art: 'derelict', move: IN, lines: [
        say('reyes', 'The log runs nine more hours after the reactor died. He got forty people into the boats, and then he went back for the cook.', 'sad'),
        say('maro', 'Yes. That is him. Thank you. Bring the log home.', 'sad', 'tight')] },
    ],
  },
  secretVault: {
    music: 'wonder',
    shots: [
      { art: 'vault', move: IN, lines: [
        say('mira', 'It is hollow. The whole comet is hollow, and somebody left the lights on.', 'warm'),
        say('pip', 'Weaver script. It says: take what you need, and leave a light for the next.', 'calm')] },
    ],
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof SCENES;
export const sceneOf = (id: SceneId): Scene => SCENES[id];
