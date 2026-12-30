import { TALK_IDS, talkOf, type LookId, type TalkId } from '../story/talks.ts';
import type { CastId } from '../story/cast.ts';
import type { StageId } from './stages.ts';
import type { Campaign, HeroId, ShipPart } from './types.ts';

/** What an errand counts. `told`: people spoken to about it. `done`: the mission named in `at`, finished. */
export type Deed = 'rocks' | 'fighters' | 'parries' | 'caches' | 'told' | 'done';
export interface Errand {
  name: string;
  who: CastId;
  /** For the journal: what to do, and where. */
  what: string;
  deed: Deed;
  n: number;
  at?: StageId;
  /** Everyone aboard is paid. `find` is the least rarity of something for the bag. */
  pays: { scrap: number; cores: number; find?: number; part?: ShipPart };
  /** What to call it beyond the numbers. */
  gift: string;
}

export const ERRANDS = {
  iron: { name: 'Star Iron', who: 'mira', what: 'Break open asteroids for the iron inside. Shoot them, or burn straight into them.', deed: 'rocks', n: 6, pays: { scrap: 150, cores: 1, part: 'guns' }, gift: 'Rebored main guns' },
  tonic: { name: 'Mostly Honey', who: 'reyes', what: 'Take the doctor\'s tonic to two people aboard, and see that they drink it.', deed: 'told', n: 2, pays: { scrap: 200, cores: 1, find: 1 }, gift: 'A field kit' },
  wager: { name: 'Twenty, Out Loud', who: 'juno', what: 'Bring down twenty Regency fighters, in the ship or on her wing.', deed: 'fighters', n: 20, pays: { scrap: 250, cores: 1, find: 2 }, gift: 'Something she was saving' },
  edge: { name: 'Somebody Who Waits', who: 'kaito', what: 'Turn aside twelve magenta blows.', deed: 'parries', n: 12, pays: { scrap: 250, cores: 1, find: 2 }, gift: 'His father\'s' },
  music: { name: 'The Name of the Tune', who: 'pip', what: 'Go back to the Red Relay on Mars. In the west yard there is a cracked wall with music behind it.', deed: 'done', n: 1, at: 'box', pays: { scrap: 300, cores: 2 }, gift: 'A record for the club' },
  penelope: { name: 'A Light on the Left', who: 'maro', what: 'Follow the beacon at Jupiter, low in the clouds south of the wrecks, and find out how the Penelope ended.', deed: 'done', n: 1, at: 'penelope', pays: { scrap: 400, cores: 2, find: 3, part: 'cannon' }, gift: 'What was meant for Elias' },
  names: { name: 'The Whole Bill', who: 'reyes', what: 'Open three caches in the Reef of Ships, and bring back whatever is written down.', deed: 'caches', n: 3, at: 'reef', pays: { scrap: 500, cores: 2, find: 2 }, gift: 'The doctor\'s thanks' },
  comet: { name: 'Comets Do Not Park', who: 'pip', what: 'In the Choir, look north of the middle reach for a comet that is not moving.', deed: 'done', n: 1, at: 'vault', pays: { scrap: 600, cores: 3, part: 'engine' }, gift: 'Weaver bearings for the engines' },
} satisfies Record<string, Errand>;
export type ErrandId = keyof typeof ERRANDS;
export const ERRAND_IDS = Object.keys(ERRANDS) as ErrandId[];
export const errandOf = (id: ErrandId): Errand => ERRANDS[id];

type Voyage = Pick<Campaign, 'done' | 'told' | 'errands'> & Partial<Pick<Campaign,'loop'|'seen'>>;
/** Under way and not yet finished. */
export const isOpen = (c: Voyage, id: ErrandId) => c.errands[id] !== undefined && c.errands[id] < errandOf(id).n;
/** Finished, and the person who asked has not heard yet. */
export const isRipe = (c: Voyage, id: ErrandId) => (c.errands[id] ?? 0) >= errandOf(id).n && !isPaid(c, id);
const isPaid = (c: Voyage, id: ErrandId) => TALK_IDS.some((t) => talkOf(t).ends === id && c.told[t] !== undefined);
export { isPaid };

function ready(c: Voyage, id: TalkId): boolean {
  const t = talkOf(id);
  if (!t.idle && c.told[id] !== undefined) return false;
  if (t.saw && !c.seen?.includes(t.saw)) return false;
  if (t.before && c.done.includes(t.before)) return false;
  if (t.needs?.some((s) => !c.done.includes(s))) return false;
  if (t.after?.some((a) => c.told[a as TalkId] === undefined)) return false;
  if (t.chose && c.told[t.chose[0] as TalkId] !== t.chose[1]) return false;
  if (t.counts && !isOpen(c, t.counts)) return false;
  return !t.ends || isRipe(c, t.ends);
}
/** What somebody (or something) aboard has to say now. */
export const talkFor = (c: Voyage, at: { who?: CastId; look?: LookId }): TalkId | null =>
  TALK_IDS.find((id) => (at.look ? talkOf(id).look === at.look : !talkOf(id).look && talkOf(id).who === at.who) && ready(c, id)) ?? null;
/** They have something new to say. */
export const hasNews = (c: Voyage, at: { who?: CastId; look?: LookId }): boolean => {
  const id = talkFor(c, at);
  return !!id && (!talkOf(id).idle || (!!at.look && c.told[id] === undefined));
};

/** Parts of the interface that wait for the story to reach them. */
export type Feature = 'gear' | 'training' | 'days' | 'chart' | 'workshop' | 'journal' | 'jukebox';
export const FEATURES: Record<Feature, string> = {
  gear: 'Loadout', training: 'Training', days: 'Earth\'s calendar', chart: 'Star chart', workshop: 'Ship workshop', journal: 'Journal', jukebox: 'Jukebox',
};
/** What stands between you and each of them, for anybody who asks early. */
export const LOCKED: Record<Feature, string> = {
  gear: 'Loadout unlocks after extraction from Mars.', training: 'Training opens after extraction from Mars.', days: '',
  chart: 'Captain Maro has the chart. Go and say hello first.', workshop: 'Mira has the keys to the workshop. Go and say hello first.',
  journal: 'Speak to the captain for the voyage log or accept a crew request.', jukebox: 'The jukebox comes online after the Moon.',
};
/** `crew`: the heroes being played, who are not standing about waiting to be spoken to. */
export function isUnlocked(c: Voyage, f: Feature, crew: HeroId[] = []): boolean {
  // Whoever has been all the way round once knows their way about
  if (c.loop) return true;
  const been = (s: StageId) => c.done.includes(s);
  switch (f) {
    case 'gear': case 'training':
    case 'days': return been('mars');
    case 'chart': return been('harbor') && (c.told.maro1 !== undefined || been('moon'));
    case 'workshop': return been('harbor') && (c.told.mira1 !== undefined || crew.includes('mira') || been('moon'));
    case 'journal': return Object.keys(c.errands).length > 0 || isUnlocked(c,'chart',crew);
    case 'jukebox': return been('moon');
  }
}
