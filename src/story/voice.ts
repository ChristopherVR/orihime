import { RADIO } from './radio.ts';
import { SCENES, type Line, type Scene } from './scenes.ts';

/** Every spoken line with the file name its recording lives under. */
export function allLines(): { id: string; line: Line }[] {
  const out: { id: string; line: Line }[] = [];
  for (const [id, scene] of Object.entries(SCENES as Record<string, Scene>)) {
    scene.shots.forEach((shot, s) => shot.lines?.forEach((line, l) => out.push({ id: sceneLine(id, s, l), line })));
  }
  for (const [id, lines] of Object.entries(RADIO as Record<string, Line[]>)) lines.forEach((line, l) => out.push({ id: radioLine(id, l), line }));
  return out;
}
export const sceneLine = (scene: string, shot: number, line: number) => `${scene}-${shot}-${line}`;
export const radioLine = (radio: string, line: number) => `r-${radio}-${line}`;

/** Rough length when a recording is missing, so cinematics still pace correctly. */
export const readingTime = (text: string) => 0.9 + text.length * 0.062;
