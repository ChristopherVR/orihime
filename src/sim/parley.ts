import { dist } from './math.ts';
import { isStanding } from './player.ts';
import { Btn, TICK_RATE, type Enemy, type Player, type PlayerInput, type World } from './types.ts';

type Position = Pick<Enemy,'x'|'y'>;
type Duelist = Position & Pick<Enemy,'kind'|'state'|'t'>;

/** At the end of the duel, the encounter follows her actual landing spot.
 * A late joiner sees the same invitation as the person who landed the hit. */
export function yieldedVane<T extends Duelist>(w: Pick<World,'stage'|'complete'> & { enemies: T[] }) {
  if (w.stage === 'nightforge' && w.complete) return w.enemies.find(e => e.kind === 'tessaly' && e.state === 'dead');
}

export const besideVane = (p: Position, v: Position) => dist(p.x,p.y,v.x,v.y) < 166;
export const gathered = (party: Player[], v: Position) => party.every(p => !isStanding(p) || besideVane(p,v));
export const settled = (v: Duelist) => v.t >= TICK_RATE;

/** Use is also the key for creeping and reviving. Require a fresh press
 * once the blade has settled. Account for batched inputs on the server. */
export function asksToSpeak(players: Player[], inputs: Map<number, PlayerInput[]>, vane: Duelist) {
  if (!settled(vane) || !gathered(players,vane)) return false;
  return players.some(p => {
    if (p.state !== 'free' || players.some(q => q.state === 'down' && dist(q.x,q.y,p.x,p.y) < 100)) return false;
    let held = p.prevButtons;
    for (const { buttons } of inputs.get(p.id) ?? []) {
      if ((buttons & ~held) & Btn.Interact) return true;
      held = buttons;
    }
    return false;
  });
}
