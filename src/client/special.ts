import { PLAYER } from '../sim/data.ts';
import { STAGES, type StageId } from '../sim/stages.ts';
import type { Player } from '../sim/types.ts';

/** What the special is where you are standing, and how much charge it takes. The old Magpie has no Dawn Cannon, only every gun at once. */
export function specialOf(p: Player, stage: StageId): { name: string; short: string; at: number } {
  if (p.craft !== 'ship') return { name: 'Special', short: 'Special', at: PLAYER.special.meter };
  return STAGES[stage].vessel === 'magpie' ? { name: 'Full salvo', short: 'Salvo', at: 50 } : { name: 'Dawn Cannon', short: 'Cannon', at: 100 };
}
export const shipName = (stage: StageId): string => (STAGES[stage].vessel === 'magpie' ? 'The Magpie' : 'ISV Orihime');
