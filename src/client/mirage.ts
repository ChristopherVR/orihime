import type { EnemyView } from '../net/protocol.ts';

type Contact = Pick<EnemyView,'kind'|'state'|'phase'>;

/** The same state governs the reticle, touch lock and hull. The first
 * fracture leaks light. The second exposes the whole ship to targeting. */
export function cloaked(e:Contact):boolean {
  return e.kind==='mirage' && e.phase<3 && (e.state==='stalk'||e.state==='recover');
}

export function silhouette(e:Contact,t:number):number {
  if(!cloaked(e))return 1;
  return e.phase===2 ? .41+.105*Math.sin(5*t)+.053*Math.sin(9*t) : .14+.08*Math.sin(9*t);
}
