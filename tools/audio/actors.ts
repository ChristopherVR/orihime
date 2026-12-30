import { verifyRoster } from '../../scripts/cast.ts';
import { type CastId } from '../../src/story/cast.ts';
import { allLines, delivery } from '../../src/story/voice.ts';

/** Local audition descriptions and pitch ranges. roster.json selects
 * every actor. Neither the voice ID nor the model is inferred from
 * these descriptions or from a line's emotional direction. */
interface Actor { voice: string; pitch: [number, number] }
const ACTORS: Record<CastId, Actor> = {
  narrator: { voice: 'A man in his sixties with a deep, quiet, velvety baritone and a gentle British accent. An old storyteller by a fire, unhurried, every word given room.', pitch: [75, 135] },
  maro: { voice: 'A woman of sixty-five with a low, dry, weathered contralto and a cultured British accent. A veteran ship\'s captain: unhurried, quietly commanding, wry, tired but unbending.', pitch: [130, 215] },
  kaito: { voice: 'A man of twenty-four with a clear, light tenor and a neutral American accent. An earnest, disciplined young officer, precise and a little too serious.', pitch: [100, 190] },
  mira: { voice: 'A woman of thirty-one with a bright, slightly husky mezzo voice and a soft Scandinavian lilt. A clever, sardonic ship\'s engineer who has not slept enough.', pitch: [160, 260] },
  juno: { voice: 'A woman of twenty-three with a lively, warm, resonant voice and a light Nigerian-British accent. A fearless fighter pilot, quick, playful and full of energy.', pitch: [170, 290] },
  reyes: { voice: 'A man of forty-five with a soft, warm, slightly gravelly baritone and a gentle Spanish accent. A tired, kind ship\'s doctor who has seen too much and still jokes.', pitch: [80, 160] },
  pip: { voice: 'A small, high, androgynous, neat little voice with crisp British diction. A fussy, endearing ship\'s robot: polite, deadpan, slightly sing-song.', pitch: [170, 340] },
  adeyemi: { voice: 'A man of seventy with a very deep, slow, resonant bass and a dignified West African accent. A weary leader who has carried a dying world for years.', pitch: [65, 130] },
  elias: { voice: 'A man of thirty with a warm, open, cheerful baritone and a cultured British accent. A brave young first officer who hides fear with a smile.', pitch: [85, 165] },
  ilma: { voice: 'A young woman with a clear, airy, silvery soprano and a faint accent nobody could place. Slow, tender and otherworldly, like somebody speaking from the far side of a dream.', pitch: [185, 320] },
  vael: { voice: 'A man of fifty with a deep, silken, cold bass-baritone and aristocratic British diction. An emperor who has never needed to raise his voice.', pitch: [65, 130] },
  corvane: { voice: 'A man of sixty with a rough, noble, resonant baritone and a faint Eastern European accent. An honourable old general, grave, courteous and weary of war.', pitch: [70, 145] },
  tessaly: { voice: 'A woman of thirty-five with a cool, sharp, smoky alto and clipped British diction. A proud duellist and commander, amused and dangerous.', pitch: [145, 245] },
};

export type Feel = 'calm' | 'stern' | 'shout' | 'sad' | 'shock' | 'warm';
/** What each feeling asks of the actor, and something to say while feeling it. */
const FEELS: Record<Feel, { play: string; say: string }> = {
  calm: { play: 'Speaking calmly and naturally to someone nearby, relaxed, conversational, with small natural pauses.', say: 'I went down to look at it myself this morning. It is older than any of us, you know. Nobody could tell me who put it there, or why they left it running.' },
  stern: { play: 'Firm, low and controlled, with quiet authority and tension underneath. Clipped phrases. Never shouting.', say: 'Listen to me. We hold this position until the last boat is away. Nobody moves before I give the word, and nobody is left behind. Is that understood?' },
  shout: { play: 'Shouting over the roar of a battle, urgent, breathless, full of adrenaline, voice raised and pushed hard.', say: 'They are coming round behind us! All hands, get down! Hold on to something, and do not let go! Now, now, go!' },
  sad: { play: 'Quiet, heavy with grief, close to tears but holding it in. Slow, breathy, with the voice catching slightly.', say: 'I kept his letters. All of them. I thought that one day we would read them together, and laugh. I still set out two cups in the morning.' },
  shock: { play: 'Alarmed and disbelieving, a sharp breath in, words tumbling out quickly, tense and frightened.', say: 'Wait. Wait, that cannot be right. It was not there a moment ago. Oh no. Look at the size of it. It is still coming!' },
  warm: { play: 'Warm, amused and affectionate, with a smile that can be heard, gently teasing an old friend.', say: 'Well, look at you. I told them you would come back, and nobody believed me. Sit down, sit down. You have to hear what happened while you were gone.' },
};

// All three studios get the same script. Catch a recast before any
// requests leave the workstation, even when all the words have changed.
verifyRoster();
const lines = allLines().map(({ id, line }) => ({
  id, who: line.who, text: line.text, feel: line.how?.feel ?? 'calm',
  fx: delivery(id,line.who),
}));
console.log(JSON.stringify({ actors: ACTORS, feels: FEELS, lines }));
