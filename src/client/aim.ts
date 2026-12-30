import { cloaked } from './mirage.ts';
import type { EnemyView } from '../net/protocol.ts';
import { isBoss } from '../sim/data.ts';
import type { Player } from '../sim/types.ts';

type Foe = Pick<EnemyView, 'id' | 'kind' | 'x' | 'y' | 'state' | 'phase'>;
type Me = Pick<Player, 'x' | 'y' | 'craft' | 'state'>;

/** How far a thumb player's aim reaches out by itself, in world units. */
const REACH = { idle: 380, swing: 260, gun: 640, craft: 1150 };

/**
 * Thumbs cannot steer, dodge and point at once, so a touch player faces the nearest enemy. Like any aim it is only
 * input: the server treats it as it would a mouse. Sleeping enemies are left alone until the player attacks, which
 * keeps sneaking possible. `last` is the enemy aimed at before; staying with it stops the aim from flickering.
 */
export function autoAim(me: Me, foes: readonly Foe[], doing: 'idle' | 'swing' | 'gun', last: number): Foe | null {
  const reach = me.craft === 'foot' ? REACH[doing] : REACH.craft;
  let best: Foe | null = null;
  let score = Infinity;
  for (const e of foes) {
    // The cloaked hunter has to be found by eye.
    if (cloaked(e)) continue;
    if (e.state === 'dead' || e.state === 'plead' || (e.state === 'sleep' && doing === 'idle')) continue;
    const d = Math.hypot(e.x - me.x, e.y - me.y);
    // The Dawn Cannon turns slowly and is meant for the biggest thing out there, however far.
    const great = me.state === 'charge' && isBoss(e.kind);
    if (d > reach && !great) continue;
    const s = great ? d - 1e5 : d * (e.id === last ? 0.75 : 1);
    if (s < score) [best, score] = [e, s];
  }
  return best;
}
