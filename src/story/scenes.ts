import type { CastId } from './cast.ts';

/** Paintings a shot can use; each has a draw function in client/art/shots.ts. */
export type ShotArt =
  | 'sunDim' | 'earthIce' | 'harbor' | 'council' | 'capsule' | 'shipIce' | 'launch' | 'bridge' | 'closeup' | 'flyby' | 'cannon'
  | 'fire' | 'stitch' | 'throne' | 'enemyBridge' | 'enemyFleet' | 'forge' | 'forgeFall' | 'sunrise' | 'desert' | 'choir' | 'galaxy'
  | 'crossing' | 'grave' | 'box' | 'derelict' | 'vault' | 'title' | 'mess' | 'reef';

export interface Line {
  who: CastId;
  text: string;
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
  | 'theme' | 'march' | 'lament' | 'menace' | 'wonder' | 'explore' | 'forge' | 'battle' | 'boss' | 'duel' | 'choir' | 'hub' | 'toybox' | 'finale';

const say = (who: CastId, text: string): Line => ({ who, text });
const IN: Shot['move'] = [[0, 0, 1], [0, 0, 1.14]];
const OUT: Shot['move'] = [[0, 0, 1.16], [0, 0, 1]];
const PAN: Shot['move'] = [[-0.05, 0, 1.12], [0.05, 0, 1.12]];
const RISE: Shot['move'] = [[0, 0.05, 1.12], [0, -0.05, 1.12]];

export const SCENES = {
  prologue: {
    music: 'lament',
    shots: [
      { art: 'sunDim', move: IN, caption: 'The year 2214', lines: [say('narrator', 'In the spring of 2214, the sun began to go out.')] },
      { art: 'sunDim', move: OUT, lines: [
        say('narrator', 'It was not dying. It was being covered. Thread by thread, someone was weaving a shroud around it.'),
        say('narrator', 'We called it the Pall.')] },
      { art: 'earthIce', move: PAN, lines: [
        say('narrator', 'The oceans froze from the poles inward. Nine cities went underground. The rest went quiet.'),
        say('narrator', 'The fleet we sent to cut the Pall away did not come home.')] },
      { art: 'council', move: IN, lines: [
        say('adeyemi', 'Four hundred and twelve days. After that there is not enough light left to grow a blade of grass.'),
        say('maro', 'Then we had better stop counting, and leave.')] },
      { art: 'capsule', move: IN, lines: [
        say('narrator', 'One thing had reached us from outside. A capsule, no larger than a child\'s coffin, that fell on Mars.'),
        say('narrator', 'Half its message was a blueprint for an engine. The other half was missing.')] },
      { art: 'shipIce', move: RISE, lines: [
        say('narrator', 'So under the ice of a dead harbor, where no one would think to look, we built a ship.'),
        say('narrator', 'We named her for the star that weaves. Orihime.')] },
    ],
  },
  launch: {
    music: 'theme',
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('mira', 'Reactor is lit. She is grumbling, but she is lit.'),
        say('kaito', 'Contacts overhead, Captain. They have found the harbor.'),
        say('maro', 'Then they are in time to wave us off. All hands, stations.')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Engineer. Break the ice.')] },
      { art: 'launch', hold: 3.5, move: RISE },
      { art: 'launch', move: OUT, lines: [say('juno', 'Look at her. Look at her go!')] },
      { art: 'flyby', hold: 1.5, move: PAN, lines: [
        say('adeyemi', 'Orihime, this is Earth. Everyone who can stand is standing. Come back to us.'),
        say('maro', 'Keep a lamp in the window, Director.')] },
      { art: 'title', hold: 4 },
    ],
  },
  dawn: {
    music: 'march',
    shots: [
      { art: 'bridge', move: IN, lines: [
        say('kaito', 'That is no warship. It is a mountain with engines. If it hits the ice, there is no Earth to come back to.'),
        say('mira', 'We have one thing aboard that is bigger than a mountain. Nobody has ever fired it.'),
        say('maro', 'Then nobody has ever missed. Prepare the Dawn Cannon.')] },
      { art: 'cannon', move: IN, lines: [
        say('mira', 'All power to the bow. Lights, heat, everything. Eighty percent. One hundred. One hundred and twenty!'),
        say('kaito', 'Target on the cross. Shields down for the glare.')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Fire.')] },
      { art: 'fire', hold: 4, move: OUT },
      { art: 'closeup', on: 'juno', lines: [say('juno', 'It is gone. The whole mountain is just... gone.')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Remember how that felt. All of you. I never want it to feel like nothing.')] },
    ],
  },
  message: {
    music: 'wonder',
    shots: [
      { art: 'capsule', move: IN, lines: [say('reyes', 'It is the missing half. Careful. It is warm, like something asleep.')] },
      { art: 'closeup', on: 'ilma', lines: [
        say('ilma', 'People of the small blue world. I am Ilma, of Lys, and I am the last of those who weave.'),
        say('ilma', 'The Pall was ours. We made it to shelter dying suns. The Regency stole it, and uses it to put out living ones.')] },
      { art: 'galaxy', move: IN, lines: [
        say('ilma', 'I can teach you to unpick it. But I cannot leave this place. You must come to me.'),
        say('kaito', 'Where is she?'),
        say('pip', 'Andromeda galaxy. Two and a half million light years. I have packed a sandwich.')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Two and a half million. Well. Nobody promised us it was near.')] },
    ],
  },
  carrionIn: {
    music: 'menace',
    shots: [
      { art: 'enemyFleet', move: PAN, lines: [
        say('kaito', 'That ship. That is the one that broke the fleet at Saturn.'),
        say('mira', 'My brother was at Saturn.')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'So was my son. We will do this properly. Turrets first, then the heart.')] },
    ],
  },
  carrionOut: {
    music: 'lament',
    shots: [
      { art: 'grave', move: OUT, lines: [
        say('juno', 'She is going down into the storm. All of her.'),
        say('reyes', 'There were eight hundred people aboard that thing.'),
        say('kaito', 'There were eleven thousand aboard ours.'),
        say('reyes', 'I know, lad. I am only saying that I can count both.')] },
      { art: 'throne', move: IN, lines: [
        say('vael', 'A single ship. They have sent a single ship.'),
        say('corvane', 'It has sunk the Carrion, Regent.'),
        say('vael', 'Then it is a single ship with good luck. Tell Commander Vane to finish it at the Nightforge.')] },
    ],
  },
  forgeIn: {
    music: 'menace',
    shots: [
      { art: 'forge', move: IN, caption: '383 days left', lines: [
        say('mira', 'There it is. The Nightforge. Every thread of the Pall is spun right there, in Pluto\'s shadow.'),
        say('maro', 'Our guns cannot reach it through that shield. Somebody has to go and knock.'),
        say('kaito', 'I will go.'),
        say('juno', 'You will get lost. I will go too.')] },
    ],
  },
  forgeOut: {
    music: 'theme',
    shots: [
      { art: 'closeup', on: 'tessaly', lines: [
        say('tessaly', 'You think we are monsters. Our sun went out first, you know. Nobody came for us.'),
        say('kaito', 'Then come with us. Get up. The roof is coming down.'),
        say('tessaly', 'Run, little soldier. Somebody ought to.')] },
      { art: 'forgeFall', hold: 2.5, move: OUT },
      { art: 'sunrise', move: RISE, lines: [
        say('adeyemi', 'Orihime. There is a crack in the Pall. It is only a crack, but there is sunlight on the harbor. There are children out on the ice.'),
        say('adeyemi', 'It will close again in a year. You have bought us a year.')] },
      { art: 'closeup', on: 'maro', lines: [say('maro', 'Then let us go and buy the rest. Engineer, the first stitch.')] },
      { art: 'stitch', hold: 4, move: IN, lines: [say('mira', 'Folding space in three. Two. One. Pull the thread!')] },
    ],
  },
  reefIn: {
    music: 'menace',
    shots: [
      { art: 'flyby', move: PAN, caption: '371 days left', lines: [
        say('mira', 'We came out of the fold forty light years short. The drive is sulking, and I do not blame it.'),
        say('juno', 'Captain, there is something out here. There are a lot of somethings.')] },
      { art: 'reef', move: IN, lines: [
        say('kaito', 'Ships. Hundreds of ships, from a dozen worlds. And every one of them was hit from behind.'),
        say('maro', 'Then something here is very good at waiting. Action stations. And let us all keep our voices down.')] },
    ],
  },
  reefOut: {
    music: 'lament',
    shots: [
      { art: 'reef', move: OUT, lines: [
        say('juno', 'One crew. It was one crew, alone out here, all this time.'),
        say('maro', 'Somebody ordered them to wait, and then forgot them. Log the names of the dead. Theirs too.')] },
      { art: 'bridge', move: IN, lines: [
        say('mira', 'The drive is awake, but its lens is cracked. We will not make another stitch without new crystal.'),
        say('reyes', 'There is a desert world close by that glitters from orbit. I would start there.')] },
    ],
  },
  glassIn: {
    music: 'wonder',
    shots: [
      { art: 'desert', move: PAN, caption: '352 days left', lines: [
        say('juno', 'Another sun. We are standing under another sun.'),
        say('reyes', 'The drive needs lens crystal, and that desert is made of it. So is whatever is moving under the sand.')] },
      { art: 'mess', move: IN, lines: [
        say('pip', 'Statistically, someone will be eaten. I have started a list.'),
        say('mira', 'Take your name off the top and carry the drill, Pip.')] },
    ],
  },
  glassOut: {
    music: 'wonder',
    shots: [
      { art: 'desert', move: OUT, lines: [
        say('kaito', 'It was not guarding the crystal. It was guarding those. They are eggs.'),
        say('reyes', 'Leave them the shade. We have what we came for.')] },
      { art: 'closeup', on: 'maro', lines: [
        say('maro', 'Doctor. How long?'),
        say('reyes', 'If you rest, a year. If you do not rest, less.'),
        say('maro', 'A year is what everyone has. Not a word to the crew.')] },
    ],
  },
  choirIn: {
    music: 'choir',
    shots: [
      { art: 'choir', move: IN, caption: '330 days left', lines: [
        say('pip', 'The nebula is singing. I do not have a setting for that.'),
        say('juno', 'I have lost two buoys in there. They did not break. They just stopped answering.'),
        say('maro', 'It is the only road to the Rim. Quietly, then. Rig for silent running.')] },
    ],
  },
  choirOut: {
    music: 'lament',
    shots: [
      { art: 'choir', move: OUT, lines: [
        say('reyes', 'It was not hunting us. It was calling. All this time it thought there might be another one.'),
        say('juno', 'It let us go, in the end. Did you hear? It changed the song.')] },
      { art: 'enemyBridge', move: IN, lines: [
        say('corvane', 'They came through the Choir alive. I should have liked to meet this captain in a better century.'),
        say('corvane', 'Bring the Rim Fleet about. We will wait for her at the Gate, and we will not insult her by hiding.')] },
    ],
  },
  gateIn: {
    music: 'menace',
    shots: [
      { art: 'enemyFleet', move: IN, caption: '309 days left', lines: [
        say('corvane', 'Captain of the Orihime. I am Corvane. Behind me is the last star of your galaxy. I am ordered to see you never pass it.'),
        say('maro', 'General. I have a sun to fetch. Will you stand aside?'),
        say('corvane', 'I cannot. I think you knew that.'),
        say('maro', 'I did. It seemed polite to ask.')] },
      { art: 'bridge', move: IN, lines: [say('maro', 'All hands. This is the last wall. On the other side of it there is nothing at all, and we are going through that too.')] },
    ],
  },
  gateOut: {
    music: 'lament',
    shots: [
      { art: 'enemyBridge', move: OUT, lines: [
        say('corvane', 'Well fought. The Regent will tell my people that I failed. Tell yours that I did not mind losing to you.'),
        say('maro', 'I will tell them your name, General.')] },
      { art: 'grave', hold: 3, move: OUT },
    ],
  },
  crossing: {
    music: 'finale',
    shots: [
      { art: 'mess', move: IN, lines: [
        say('pip', 'Last call before we leave the galaxy. One minute each. The queue is very long.'),
        say('mira', 'Mama? It is me. Yes, I am eating.'),
        say('kaito', 'There is nobody on my list. I will just listen, if that is all right.'),
        say('juno', 'Then come and shout at my sisters with me. There are five of them. They will adore you.')] },
      { art: 'closeup', on: 'adeyemi', lines: [
        say('adeyemi', 'Captain. Three hundred and one days. The lamp is still in the window.'),
        say('maro', 'I can see it from here, old friend.')] },
      { art: 'crossing', move: OUT, lines: [
        say('narrator', 'Behind them lay every place a human being had ever stood. Ahead there was only the dark, and one small light in it.')] },
      { art: 'stitch', hold: 3.5, move: IN, lines: [say('maro', 'Take us out, Engineer. All the way out.')] },
      { art: 'galaxy', hold: 2, move: OUT, caption: 'End of Act One', lines: [
        say('narrator', 'Two and a half million light years remain. Orihime, sail on. Three hundred and one days.')] },
      { art: 'title', hold: 5 },
    ],
  },
  secretBox: {
    music: 'toybox',
    shots: [
      { art: 'box', move: IN, lines: [
        say('pip', 'It is a music box. Somebody carried this all the way to Mars.'),
        say('juno', 'Why does the tune make me feel so small?'),
        say('kaito', 'Juno. I do not think we are getting bigger. I think the box is.')] },
    ],
  },
  secretPenelope: {
    music: 'lament',
    shots: [
      { art: 'derelict', move: PAN, lines: [
        say('kaito', 'Hull reads Penelope. She was lost at Saturn with all hands.'),
        say('maro', 'My son was her first officer. I would like to know what he was doing, at the end. If you would.')] },
    ],
  },
  penelopeLog: {
    music: 'lament',
    shots: [
      { art: 'derelict', move: IN, lines: [
        say('reyes', 'The log runs nine more hours after the reactor died. He got forty people into the boats, and then he went back for the cook.'),
        say('maro', 'Yes. That is him. Thank you. Bring the log home.')] },
    ],
  },
  secretVault: {
    music: 'wonder',
    shots: [
      { art: 'vault', move: IN, lines: [
        say('mira', 'It is hollow. The whole comet is hollow, and somebody left the lights on.'),
        say('pip', 'Weaver script. It says: take what you need, and leave a light for the next.')] },
    ],
  },
} satisfies Record<string, Scene>;

export type SceneId = keyof typeof SCENES;
export const sceneOf = (id: SceneId): Scene => SCENES[id];
