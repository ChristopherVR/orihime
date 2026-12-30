import type { StageId } from '../sim/stages.ts';
import type { MusicId } from './scenes.ts';
import type { Campaign } from '../sim/types.ts';

export interface Act {
  label: string;
  title: string;
  route: string;
  theme: MusicId;
  missions: readonly StageId[];
  detour: StageId;
}

export const ACTS = [
  { label: 'Act I', title: 'The First Stitch', route: 'Saturn to Luna', theme: 'northstar',
    missions: ['saturn', 'mars', 'harbor', 'moon'], detour: 'box' },
  { label: 'Act II', title: 'The Nightforge', route: 'Jupiter to Pluto', theme: 'embers',
    missions: ['jupiter', 'nightforge'], detour: 'penelope' },
  { label: 'Act III', title: 'The Last Star', route: 'The Reef to the Rim', theme: 'laststar',
    missions: ['reef', 'kharis', 'choir', 'gate'], detour: 'vault' },
] as const satisfies readonly Act[];

export const finale = (act: Act): StageId => act.missions[act.missions.length - 1]!;
export const VOYAGE_END = finale(ACTS[2]);

/** Completion belongs to the story route. Revisiting a planet or a hidden
 * landing changes the ship's berth but never rewinds the title screen. */
export function currentAct(c: Pick<Campaign, 'done'> | null): Act {
  if (!c) return ACTS[0];
  // Older or co-op logs can contain a later mission without every preceding stop.
  const i = ACTS.findLastIndex(act => act.missions.some(stage => c.done.includes(stage)));
  const act = ACTS[i];
  if (!act) return ACTS[0];
  return c.done.includes(finale(act)) ? ACTS[i + 1] ?? act : act;
}

export function actOf(stage: StageId): Act | undefined {
  return ACTS.find((act: Act) => act.missions.includes(stage) || act.detour === stage);
}
