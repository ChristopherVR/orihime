import type { ErrandId } from '../sim/errands.ts';
import type { StageId } from '../sim/stages.ts';
import type { CastId } from './cast.ts';
import type { Line, SceneId } from './scenes.ts';

/** Things aboard worth stopping to look at. */
export type LookId = 'wall' | 'window' | 'wings' | 'board';
type Feel = NonNullable<NonNullable<Line['how']>['feel']>;

/** One conversation aboard ship. `talkFor` in sim/errands.ts picks which one somebody has for you. */
export interface Talk {
  who: CastId;
  look?: LookId;
  /** Missions that must be behind you. */
  needs?: StageId[];
  /** A current event expires as soon as this mission is behind you. */
  before?: StageId;
  /** A mission clear from an older save may predate this encounter. */
  saw?: SceneId;
  /** Conversations that must have happened. */
  after?: string[];
  /** Only if this answer was given back then. */
  chose?: [string, number];
  lines: Line[];
  /** What you can say back, and what it gets you. Both ways lead on. */
  ask?: { say: string; lines: Line[] }[];
  /** Sets an errand going. */
  gives?: ErrandId;
  /** Only while this errand is still open, and counts toward it. */
  counts?: ErrandId;
  /** Only once this errand is done, and pays for it. */
  ends?: ErrandId;
  /** Can be had again and again. */
  idle?: boolean;
}

const say = (who: CastId) => (feel: Feel, text: string): Line => ({ who, text, how: { feel } });
const [maro, mira, reyes, juno, kaito, pip, ilma, sees] = [say('maro'), say('mira'), say('reyes'), say('juno'), say('kaito'), say('pip'), say('ilma'), say('narrator')];

/** In the order they are offered. */
export const TALKS = {
  // ---------------------------------------------------------------- the doctor's round comes before anybody's own story
  tonicMaro: { who: 'maro', counts: 'tonic', lines: [maro('calm', 'The doctor sent you. Is it the honey one? Tell him I drank it. Stop looking at the plant.')] },
  tonicPip: { who: 'pip', counts: 'tonic', lines: [pip('calm', 'I cannot drink. I have, however, logged that I was thought of. Twice.')] },
  tonicJuno: { who: 'juno', counts: 'tonic', lines: [juno('warm', 'Sleep? I have a wing of nine, and six of them are nineteen. Give it here. Cheers. Oh, that is horrible.')] },
  tonicKaito: { who: 'kaito', counts: 'tonic', lines: [kaito('calm', 'Thank you. I do sleep. Just not when it is quiet.')] },

  // ---------------------------------------------------------------- Maro: a light on the left
  maro1: {
    who: 'maro',
    lines: [
      maro('warm', 'There you are. Welcome aboard, such as she is. Half the paint is still wet.'),
      maro('calm', 'Three hundred and eleven people sleep on this ship. I intend to know all their names by Jupiter.'),
      maro('stern', 'The helm is forward of us, and the chart is yours now. The picket over the Moon will not move itself.'),
    ],
    ask: [
      { say: 'Are you all right, Captain?', lines: [maro('calm', 'No. But I am upright, and that will do for today.')] },
      { say: 'We are ready.', lines: [maro('warm', 'Nobody is ready. Go anyway. That is the whole trick of it.')] },
    ],
  },
  maro2: {
    who: 'maro', needs: ['moon'], after: ['maro1'],
    lines: [
      maro('calm', 'I keep looking for a light on the left. The Penelope always sat on our left.'),
      maro('sad', 'Elias used to sign off with the weather. Clear skies, Mother. There is no weather out here. He thought that was very funny.'),
    ],
    ask: [
      { say: 'What was he like?', lines: [maro('warm', 'Late. Kind. A dreadful cook. He would have liked you, and he would have lost money to you at cards.')] },
      { say: 'I am sorry.', lines: [maro('sad', 'So am I. Every morning, before the coffee. Then I get up, because he would be insufferable if I did not.')] },
    ],
  },
  maro3: {
    who: 'maro', needs: ['jupiter'], after: ['maro2'], gives: 'penelope',
    lines: [
      maro('stern', 'There was a beacon under the storm, when we took the Carrion. One of our own codes.'),
      maro('sad', 'It is the Penelope\'s. I know it is. And I cannot order a crew down there for one old woman\'s sake.'),
    ],
    ask: [
      { say: 'Then do not order it. Ask.', lines: [maro('sad', 'Then I am asking. She lies low in the clouds, south of the wrecks. Bring me whatever there is.')] },
      { say: 'I will go.', lines: [maro('warm', 'You did not even let me finish. Low in the clouds, south of the wrecks. Be careful.')] },
    ],
  },
  maro4: {
    who: 'maro', ends: 'penelope',
    lines: [
      maro('sad', 'Forty people in the boats, and he went back for the cook. The cook lived, you know. He is two decks down, burning the rice.'),
      maro('warm', 'I asked him to make it the way Elias did. It was terrible. I had two bowls.'),
      maro('calm', 'Here. This was going to be his, when he had a ship of his own. You had better have it.'),
    ],
  },
  maro5: {
    who: 'maro', needs: ['kharis'], after: ['maro2'],
    lines: [
      maro('calm', 'Do not stand there being tactful. You have seen me hold on to the chair.'),
      maro('stern', 'The doctor gives me a year, if I sit down. I have never been any good at sitting down.'),
    ],
    ask: [
      { say: 'I will say nothing.', lines: [maro('warm', 'Good. Then there are three of us who know, and only one who nags.')] },
      { say: 'The crew should know.', lines: [maro('calm', 'They should. And they will, when there is something useful they can do about it. Let me choose the day.')] },
    ],
  },
  maro6: {
    who: 'maro', needs: ['choir'], after: ['maro5'], chose: ['maro5', 0],
    lines: [
      maro('warm', 'You kept your word. I noticed. I notice everything. It is the only part of me that still works.'),
      maro('stern', 'When I cannot stand this watch, somebody must. I have written down a name. I am not going to tell you whose.'),
    ],
  },
  maro7: {
    who: 'maro', needs: ['choir'], after: ['maro5'], chose: ['maro5', 1],
    lines: [
      maro('warm', 'I told them. This morning, at breakfast. You were right, and I disliked it a great deal.'),
      maro('sad', 'Nobody said a word. Then the cook brought me an orange. I do not know where he got it. I do not think I want to know.'),
    ],
  },

  // ---------------------------------------------------------------- Mira: the number two valve
  mira1: {
    who: 'mira',
    lines: [
      mira('warm', 'Mind the cable. And that one. That one will kill you, so mind it most.'),
      mira('calm', 'Bring me scrap and cores, and I will make this ship do things her builders would write to me about.'),
    ],
    ask: [
      { say: 'When did you last sleep?', lines: [mira('calm', 'What day is it? No, do not tell me. I was happy.')] },
      { say: 'What does she need most?', lines: [mira('stern', 'Guns, armor, engines, and a new coffee pot. In the other order.')] },
    ],
  },
  mira3: {
    who: 'mira', ends: 'iron',
    lines: [
      mira('warm', 'Oh, that is lovely. Listen to it ring. You cannot buy that. There is nobody left to buy it from.'),
      mira('calm', 'The main guns are rebored. Do not tell the captain how. She will ask you. Look stupid.'),
    ],
  },
  mira2: {
    who: 'mira', needs: ['moon'], after: ['mira1'], gives: 'iron',
    lines: [
      mira('calm', 'Those asteroids you keep hiding behind. Have you ever looked inside one? Star iron. It is older than the sun.'),
      mira('warm', 'Crack six of them open for me. Shoot them, ram them, shout at them. I am not particular.'),
    ],
    ask: [
      { say: 'And what do I get?', lines: [mira('warm', 'A bigger bang. I know my audience.')] },
      { say: 'With pleasure.', lines: [mira('warm', 'That is what worries me. Six. Not the whole belt.')] },
    ],
  },
  mira4: {
    who: 'mira', needs: ['jupiter'], after: ['mira1'],
    lines: [
      mira('sad', 'Jonas was on the Ardent. Engine room, same as me. We used to race each other at cleaning a valve.'),
      mira('sad', 'I watched the Carrion go down, and I waited to feel it. I just thought, that reactor was badly shielded. Somebody should have told them.'),
    ],
    ask: [
      { say: 'It does not have to feel like anything yet.', lines: [mira('sad', 'No. Right. Thank you. Pass me that spanner, and stay a minute.')] },
      { say: 'He would be proud of this ship.', lines: [mira('warm', 'He would say the welds are ugly. He would be right, too. Go away, you have made my eyes hurt.')] },
    ],
  },
  mira5: {
    who: 'mira', needs: ['choir'], after: ['mira4'],
    lines: [
      mira('warm', 'I cleaned the number two valve this morning. Four minutes, ten seconds. That is his record. That was his record.'),
      mira('calm', 'I put his name on the inside of the cover. Nobody will ever see it. But she will run a little better, I think.'),
    ],
  },

  // ---------------------------------------------------------------- Reyes: the whole bill
  reyes1: {
    who: 'reyes',
    lines: [
      reyes('warm', 'You again. Sit. Breathe. Other arm. You have two, I checked.'),
      reyes('calm', 'I have forty beds and one orange. I am keeping the orange for morale. Nobody is allowed to eat it.'),
    ],
    ask: [
      { say: 'Whose morale?', lines: [reyes('warm', 'Mine. Go on, out. You are healthy. It is upsetting the patients.')] },
      { say: 'How are they, really?', lines: [reyes('sad', 'Thirty will walk again. I am not going to round that number up for you.')] },
    ],
  },
  reyes3: {
    who: 'reyes', ends: 'tonic',
    lines: [
      reyes('warm', 'Two patients, and one plant. That is better than I hoped.'),
      reyes('calm', 'Take this. It is a better kit than the navy gives you. Do not ask where the navy thinks it is.'),
    ],
  },
  reyes2: {
    who: 'reyes', needs: ['moon'], after: ['reyes1'], gives: 'tonic',
    lines: [
      reyes('calm', 'Nobody on this ship sleeps. They think I do not notice, because I am awake too.'),
      reyes('warm', 'I have made a tonic. It is mostly honey. Take it round for me, to any two of them, and watch them drink it. They lie.'),
    ],
  },
  reyes6: {
    who: 'reyes', ends: 'names',
    lines: [
      reyes('sad', 'One hundred and six names. This one is a shopping list. Somebody was going to make soup.'),
      reyes('warm', 'I read them out in the mess, after supper. I thought people would leave. Nobody left.'),
    ],
  },
  reyes4: {
    who: 'reyes', needs: ['jupiter'], after: ['reyes1'],
    lines: [
      reyes('sad', 'I write them down, you know. Ours, and theirs when I can get them. Somebody should have the full count.'),
      reyes('calm', 'Eight hundred on the Carrion. I have eleven names. The radio operator was called Ansel. He talked about fishing.'),
    ],
    ask: [
      { say: 'Why theirs?', lines: [reyes('calm', 'Because one day somebody will ask what it cost, and I would like to hand them the whole bill.')] },
      { say: 'Does it help?', lines: [reyes('sad', 'No. But not doing it helps less.')] },
    ],
  },
  reyes5: {
    who: 'reyes', needs: ['nightforge'], after: ['reyes4'], gives: 'names',
    lines: [
      reyes('calm', 'There is a reef out there, made of forty wars\' worth of wrecks. There will be caches. Logs. Somebody\'s last letters.'),
      reyes('stern', 'If you open them, bring me whatever is written down. Three would be a start. The dead do not mind waiting, but I do.'),
    ],
  },

  // ---------------------------------------------------------------- Juno: five sisters, four wings
  juno1: {
    who: 'juno',
    lines: [
      juno('warm', 'Mind the paint, she is still tacky. I am naming the wings after my sisters. I have five sisters and four wings, so there has been a row.'),
      juno('calm', 'If you want to fly with me, bring a friend. The ship needs one of you at the wheel.'),
    ],
    ask: [
      { say: 'Which sister is missing out?', lines: [juno('warm', 'Adaeze. She will say she does not care. She will say it for about nine years.')] },
      { say: 'Which wing is fastest?', lines: [juno('warm', 'Mine. That is not bragging. I moved the good engine myself.')] },
    ],
  },
  juno3: {
    who: 'juno', ends: 'wager',
    lines: [
      juno('warm', 'Twenty! I have been asking the gunners to tell me you were cheating, and they will not.'),
      juno('warm', 'A bet is a bet. I was saving this for myself, so say thank you nicely.'),
    ],
  },
  juno2: {
    who: 'juno', needs: ['moon'], after: ['juno1'], gives: 'wager',
    lines: [
      juno('warm', 'I had four at the Moon. Somebody on the bridge counted three. Somebody on the bridge needs their eyes looked at.'),
      juno('warm', 'Here is the game. You get twenty fighters, and I owe you something nice. Until you do, you wash my wing.'),
    ],
    ask: [
      { say: 'Get the bucket ready. For you.', lines: [juno('warm', 'Oh, I like this one. Go on, then. Twenty. I will be counting.')] },
      { say: 'How do you keep count?', lines: [juno('calm', 'Out loud. It keeps the rest of it quiet.')] },
    ],
  },
  juno4: {
    who: 'juno', needs: ['nightforge'], after: ['juno1'],
    lines: [
      juno('calm', 'Can I tell you something, and you do not do the face?'),
      juno('sad', 'My hands shook, coming back from the forge. Not in the fight. After. I sat in the cockpit for an hour with the engine off.'),
    ],
    ask: [
      { say: 'Mine shake too.', lines: [juno('warm', 'Do they? Good. No, not good. You know what I mean. Stay a bit.')] },
      { say: 'You should tell the doctor.', lines: [juno('calm', 'I did. He showed me his. Then he gave me a biscuit. He is quite a good doctor.')] },
    ],
  },
  juno5: {
    who: 'juno', needs: ['choir'], after: ['juno4'],
    lines: [
      juno('warm', 'I recorded something for my sisters. It is eleven minutes long, and most of it is me telling them not to touch my room.'),
      juno('sad', 'At the end I said I would be home for Adaeze\'s birthday. That is in nine months. I have never once been on time for it.'),
    ],
  },

  // ---------------------------------------------------------------- Kaito: sixty one times
  passengerCopy: {
    who: 'kaito', needs: ['harbor'], saw: 'passengerList', before: 'jupiter',
    lines: [kaito('warm', 'Thirteen of them. There’s a little girl on here who’s got the same birthday as me.')],
    ask: [
      { say: 'Did the tug make it?', lines: [kaito('warm', 'The last one’s on board. I’m keeping the list till I can cross them off myself.')] },
      { say: 'Did you think of leaving Vane?', lines: [kaito('sad', 'I thought about it. How easy it would have been to leave her up on that roof.')] },
    ],
  },
  manifests: {
    who: 'kaito', needs: ['jupiter'], saw: 'inTow', before: 'nightforge',
    lines: [kaito('sad', 'A million seats. I’ve been through the manifest three times.')],
    ask: [
      { say: 'What if we left the guns behind?', lines: [kaito('stern', 'Even if we stripped every ship in the fleet, we’d still be short.')] },
      { say: 'Does Vane know?', lines: [kaito('sad', 'I’d tell her myself. I don’t think I can.')] },
    ],
  },
  kaito1: {
    who: 'kaito',
    lines: [
      kaito('stern', 'Tactical is manned. I have checked the plot four times. I will check it again when you leave.'),
      kaito('calm', 'You were at Saturn too. You do not have to say anything about it. I only wanted to say that I know.'),
    ],
    ask: [
      { say: 'How often have you run that battle?', lines: [kaito('sad', 'Sixty one times. We lose it every time. I am looking for the one where fewer of us do.')] },
      { say: 'Get some rest.', lines: [kaito('calm', 'After this watch. And the next one, probably.')] },
    ],
  },
  kaito3: {
    who: 'kaito', ends: 'edge',
    lines: [
      kaito('calm', 'Twelve. The last two were good. The others were lucky, but lucky counts.'),
      kaito('warm', 'This was my father\'s. No, take it. It has been in a locker for three years, and he would have hated that.'),
    ],
  },
  kaito2: {
    who: 'kaito', needs: ['moon'], after: ['kaito1'], gives: 'edge',
    lines: [
      kaito('calm', 'You strike first and think after. That works until you meet somebody who waits.'),
      kaito('stern', 'When the blow comes in magenta, do not step back. Turn it aside. Do that twelve times, where I can hear about it.'),
    ],
    ask: [
      { say: 'And if I miss?', lines: [kaito('calm', 'Then the doctor will hear about it instead.')] },
      { say: 'Who taught you?', lines: [kaito('warm', 'My father. He had a school, and eleven students, and a very bad roof. I still dream about the roof.')] },
    ],
  },
  kaito4: {
    who: 'kaito', needs: ['nightforge'], after: ['kaito1'],
    lines: [
      kaito('sad', 'Two knocks meant I was clear. I sat there with my fist against the hull. I couldn’t do it.'),
      kaito('stern', 'Then I saw the lights go out in the school. So I knocked.'),
    ],
    ask: [
      { say: 'You offered to take her place.', lines: [kaito('calm', 'She lifted my hand off the wheel. So gently. I keep thinking about that.')] },
      { say: 'And the school?', lines: [kaito('stern', 'It’s warm. I check every watch.')] },
    ],
  },
  kaito5: {
    who: 'kaito', needs: ['choir'], after: ['kaito4'],
    lines: [
      kaito('calm', 'There is a list for calls home, before we leave the galaxy. My name is on it. I did not put it there.'),
      kaito('warm', 'Somebody wrote underneath, talk to whoever you like. The spelling was very confident.'),
    ],
  },

  // ---------------------------------------------------------------- PIP-9: a feeling
  pip1: {
    who: 'pip',
    lines: [
      pip('calm', 'Welcome aboard. I am PIP-9. The other eight are a long story, and mostly about stairs.'),
      pip('calm', 'I have counted the stars. There are too many. I recommend fewer.'),
    ],
    ask: [
      { say: 'What happened to PIP-8?', lines: [pip('calm', 'Stairs.')] },
      { say: 'What do you do here?', lines: [pip('warm', 'I carry things, I know things, and I play the records. The last one is a secret. I have now told everyone.')] },
    ],
  },
  pip3: {
    who: 'pip', ends: 'music',
    lines: [
      pip('warm', 'It was a lullaby. I have played it one hundred and four times. Twice would have been sufficient, but I was having a feeling.'),
      pip('calm', 'I have put it in the club, for anybody who would like to feel three inches tall.'),
    ],
  },
  pip2: {
    who: 'pip', needs: ['moon'], after: ['pip1'], gives: 'music',
    lines: [
      pip('calm', 'On Mars, I heard music behind a wall. I mentioned it at the time. Nobody ever follows up.'),
      pip('calm', 'It is the west yard of the relay, the wall with the crack in it. A good strong shot should do. I would like to know the name of the tune.'),
    ],
  },
  pip5: {
    who: 'pip', ends: 'comet',
    lines: [
      pip('calm', 'It said to take what you need, and leave a light for the next. So I left one. It is my spare indicator lamp.'),
      pip('sad', 'It was my favorite. I did not say so at the time. I am saying so now.'),
    ],
  },
  pip4: {
    who: 'pip', needs: ['kharis'], after: ['pip1'], gives: 'comet',
    lines: [
      pip('calm', 'The nebula ahead of us sings. There is also a comet in it, and the comet is parked. Comets do not park.'),
      pip('calm', 'Look north of the middle reach. I would go myself, but I am needed here, for the records.'),
    ],
  },

  // ---------------------------------------------------------------- Ilma: warmth in a chair
  ilma1: {
    who: 'ilma',
    lines: [
      ilma('calm', 'You are standing very close to a machine that remembers me. Do not be afraid. It is only a little of me, left behind, like warmth in a chair.'),
      ilma('sad', 'The rest of me is a long way off. When you fold the sky, I feel it. A tug, on a thread.'),
    ],
    ask: [
      { say: 'Can you hear us?', lines: [ilma('warm', 'When your loom is still, a little. You sing in the corridors. You are all very flat.')] },
      { say: 'What happens when we jump?', lines: [ilma('calm', 'The sky is two pieces of cloth. You hold them together, and hope. That is all that weaving ever was.')] },
    ],
  },
  ilma2: {
    who: 'ilma', needs: ['nightforge'], after: ['ilma1'],
    lines: [
      ilma('sad', 'You tore the Pall. I felt it open. For one hour there was morning on your world, and I wept, and I do not know whether this part of me can weep.'),
      ilma('calm', 'We made it to be a blanket. It was for suns that were dying, so that their people could be warm a little longer. Please remember that we meant to be kind.'),
    ],
    ask: [
      { say: 'How did the Regency get it?', lines: [ilma('sad', 'They called to us when their own sun failed, and we came too late. So they took the loom, and swore that they would never again have to ask.')] },
      { say: 'We will remember.', lines: [ilma('warm', 'Thank you. It is a long time since anybody knew something kind about us.')] },
    ],
  },
  ilma3: {
    who: 'ilma', needs: ['choir'], after: ['ilma2'],
    lines: [
      ilma('warm', 'The great one in the nebula. I heard its song change, when you had gone by. It is not lonely in the same way now.'),
      ilma('sad', 'When you come to me, I will not look like this. It has been longer for me than I have told you. Come anyway.'),
    ],
  },

  // ---------------------------------------------------------------- when there is nothing new
  maroIdle: { who: 'maro', idle: true, lines: [maro('calm', 'I was younger than you when I first came out here. It has not got any smaller.')] },
  miraIdle: { who: 'mira', idle: true, lines: [mira('warm', 'Still here. Still holding it all together with wire and bad language.')] },
  reyesIdle: { who: 'reyes', idle: true, lines: [reyes('warm', 'You look tired. That is not a diagnosis. It is a uniform.')] },
  junoIdle: { who: 'juno', idle: true, lines: [juno('warm', 'Go on, then. The sky will not clear itself.')] },
  kaitoIdle: { who: 'kaito', idle: true, lines: [kaito('calm', 'There is nothing on the plot. I prefer it when there is something on the plot.')] },
  pipIdle: { who: 'pip', idle: true, lines: [pip('calm', 'I am humming. It helps the others. They have asked me to stop.')] },
  ilmaIdle: { who: 'ilma', idle: true, lines: [ilma('calm', 'I am still here. A little. Go gently.')] },

  // ---------------------------------------------------------------- things to look at
  wall2: { who: 'narrator', look: 'wall', needs: ['penelope'], idle: true, lines: [sees('sad', 'The lamp under the Penelope has been moved. It sits at the end of the row now, by itself, turned toward the bridge.')] },
  wall1: { who: 'narrator', look: 'wall', idle: true, lines: [sees('sad', 'Thirty one ships, eleven thousand names, and a small lamp under each ship. Somebody dusts them every morning. Nobody has seen who.')] },
  window1: { who: 'narrator', look: 'window', idle: true, lines: [sees('calm', 'Nothing out there is as near as it looks. You find the one yellow star, and put your thumb over it. Then you take your thumb away again.')] },
  wings1: { who: 'narrator', look: 'wings', idle: true, lines: [sees('calm', 'Four names, painted under the canopies by the same unsteady brush. Chidera. Ngozi. Ifeoma. Amara.')] },
  board1: { who: 'narrator', look: 'board', idle: true, lines: [sees('warm', 'Choir practice, cancelled. Lost, one glove, left. Found, one glove, left, not the same glove. Somebody has drawn a sun in the corner, and nobody has taken it down.')] },
} satisfies Record<string, Talk>;

export type TalkId = keyof typeof TALKS;
export const TALK_IDS = Object.keys(TALKS) as TalkId[];
export const talkOf = (id: TalkId): Talk => TALKS[id];
