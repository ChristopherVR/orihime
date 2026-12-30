import { CAST } from './cast.ts';
import { RADIO } from './radio.ts';
import { SCENES, type Line, type Scene } from './scenes.ts';
import { TALK_IDS, talkOf } from './talks.ts';

/** The room may change, the actor does not. All instruments and lock
 * checks use the same routing for the ship-to-ship filter. */
export function delivery(id:string,who:Line['who']):string {
  const fx=(CAST[who] as {fx?:string}).fx;
  return fx??((id.startsWith('r-')&&!id.startsWith('r-hub')&&who!=='tessaly')||id.startsWith('marsContact-')?'comms':'');
}

/** Every spoken line with the file name its recording lives under. */
export function allLines(): { id: string; line: Line }[] {
  const out: { id: string; line: Line }[] = [];
  for (const [id, scene] of Object.entries(SCENES as Record<string, Scene>)) {
    if (scene.recordings) continue;
    scene.shots.forEach((shot, s) => shot.lines?.forEach((line, l) => out.push({ id: sceneLine(id, s, l), line })));
  }
  for (const [id, lines] of Object.entries(RADIO as Record<string, Line[]>)) lines.forEach((line, l) => out.push({ id: radioLine(id, l), line }));
  for (const id of TALK_IDS) {
    const t = talkOf(id);
    t.lines.forEach((line, l) => out.push({ id: talkLine(id, l), line }));
    t.ask?.forEach((a, pick) => a.lines.forEach((line, l) => out.push({ id: talkLine(id, l, pick), line })));
  }
  return out;
}
/** `pick` is the answer it follows, if any. */
export const talkLine = (talk: string, line: number, pick = -1) => (pick < 0 ? `t-${talk}-${line}` : `t-${talk}-${'ab'[pick]}${line}`);
export const sceneLine = (scene: string, shot: number, line: number) => {
  const edit = (SCENES as Record<string, Scene>)[scene];
  const slate = edit?.shots[shot]?.take ?? shot;
  return `${edit?.recordings ?? scene}-${slate}-${line}`;
};
export const radioLine = (radio: string, line: number) => `r-${radio}-${line}`;

/** Rough length when a recording is missing, so cinematics still pace correctly. */
export const readingTime = (text: string) => 0.9 + text.length * 0.062;
