import type { StageId } from '../sim/stages.ts';
import type { Campaign } from '../sim/types.ts';
import { ACTS, currentAct, finale } from './acts.ts';

/** Seconds in the two recorded performances. The close lens cuts to the
 * wide shot as the strings enter. Both the sky and the lettering take
 * their cue from the same orchestral accent. */
export const ENTRANCES = {
  actTwo:   { from: finale(ACTS[0]), act: ACTS[1], departure: 'Leaving Luna', cut: 4.93, accent: 10.67, release: 15.64, end: 18.8 },
  actThree: { from: finale(ACTS[1]), act: ACTS[2], departure: 'Beyond Pluto', cut: 5.52, accent: 11.81, release: 17.22, end: 20.8 },
} as const;
export type EntranceId = keyof typeof ENTRANCES;
export const ENTRANCE_IDS = Object.keys(ENTRANCES) as EntranceId[];
export const isEntrance = (id: unknown): id is EntranceId => ENTRANCE_IDS.some(key => key === id);
export const entranceAfter = (stage: StageId) => ENTRANCE_IDS.find(id => ENTRANCES[id].from === stage);

/** Only an unfinished handoff can restart on load. An older save or a
 * visit back to a cleared world must still land directly on the ship. */
export function pendingEntrance(c: Pick<Campaign,'done'>, id: unknown): EntranceId | undefined {
  if (!isEntrance(id)) return;
  const { from, act } = ENTRANCES[id];
  if (c.done.includes(from) && currentAct(c) === act && !act.missions.some(m => c.done.includes(m))) return id;
}
