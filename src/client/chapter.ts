import { BLUE_SIGNAL, RED_SIGNAL } from '../sim/passage.ts';
import { cleanProfile } from '../net/protocol.ts';
import { HEROES } from '../sim/items.ts';
import { equipForRank } from '../sim/rematches.ts';
import { STAGES } from '../sim/stages.ts';
import type { Campaign, HeroId, World } from '../sim/types.ts';
import { loadStage, newCampaign, playScenes } from '../sim/world.ts';

export type ChapterStart = 'history' | 'approach' | 'duel';
export interface ChapterChoice { hero:HeroId; difficulty:number }

/** A rehearsal owns all its progress, including the gear of players who
 * join on the couch. It never needs to open or restore a voyage slot. */
export function chapterProfile(hero: HeroId) {
  const p = cleanProfile({ hero, name:HEROES[hero].name });
  p.stats = equipForRank(p.bag,STAGES.nightforge.level);
  return p;
}
export function chapterCampaign(difficulty:number):Campaign {
  return { ...newCampaign(), done:['saturn','mars','harbor','moon','jupiter'], difficulty };
}

/** Run before the first local snapshot. The court door is a genuine
 * checkpoint so a lost duel doesn't start back at the shuttle. */
export function startChapter(w:World, point:ChapterStart) {
  w.standalone=true;
  w.events=[];
  const st=STAGES.nightforge;
  if (point==='history') return playScenes(w,[...RED_SIGNAL,...BLUE_SIGNAL,st.intro],'nightforge');
  if (point==='approach') {
    // Start at Pluto assumes the meetings happened, but the player has
    // earned no spare cells. Only the duel shortcut omits the parley.
    for (const id of ['passengerList','inTow'] as const) {
      if (!w.campaign.seen.includes(id)) w.campaign.seen.push(id);
    }
    return playScenes(w,[st.intro],'nightforge');
  }
  loadStage(w,'nightforge');
  w.events=[];
  // The side rooms are already behind the sealed doors.
  for (const call of w.sortie.calls) call.left=0;
  w.done=(1<<st.rooms.findIndex(r=>r.goal))-1;
  w.lamp=st.lamps.length-1;
}
