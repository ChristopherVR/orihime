import { HEROES } from '../sim/items.ts';
import { specialCost } from '../sim/player.ts';
import { STAGES, type StageId } from '../sim/stages.ts';
import type { Player } from '../sim/types.ts';

const quick = { kaito: 'Lance', mira: 'Shock', juno: 'Swarm', reyes: 'Field' };
const technique = { kaito: 'Piercing lance', mira: 'Hull-breaker', juno: HEROES.juno.special, reyes: HEROES.reyes.special };
/** The Magpie spends half a bar to launch every missile. The Orihime
 * spends a whole bar, then needs a few seconds to charge the cannon. */
export function specialOf(p: Player) {
  const at = specialCost(p);
  if (p.craft !== 'ship') return { name: technique[p.hero], short: quick[p.hero], at };
  return p.d.cannon ? { name: 'Dawn Cannon', short: 'Cannon', at } : { name: 'Full salvo', short: 'Salvo', at };
}
export const shipName = (stage: StageId): string => (STAGES[stage].vessel === 'magpie' ? 'The Magpie' : 'ISV Orihime');
