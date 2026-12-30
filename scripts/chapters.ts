import { FILMS, type FilmId } from '../src/story/films.ts';
import { programme } from '../src/story/replay.ts';
import type { SceneId } from '../src/story/scenes.ts';

/** Give local screenings the same chapter stops as the in-game index. */
export function chapterTrack(name: SceneId | 'title', start: number, length: number): string | null {
  const id = name as FilmId;
  const stops = programme[id]?.filter(([from],i,a) => from < start+length && (a[i+1]?.[0] ?? Infinity) > start);
  if (!stops?.length) return null;
  const escape = (s: string) => s.replace(/[\\;=#\n]/g, '\\$&');
  const ms = (t: number) => Math.round(Math.max(0,t-start)*1000);
  return [';FFMETADATA1', 'title='+escape(FILMS[id][1]),'album=Orihime',...stops.flatMap(([from,,title],i) => [
    '[CHAPTER]','TIMEBASE=1/1000','START='+ms(from),'END='+ms(stops[i+1]?.[0] ?? start+length),'title='+escape(title),
  ]),''].join('\n');
}
