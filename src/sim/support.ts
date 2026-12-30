import { isStanding } from './player.ts';
import { SIGNALS, rescuedCount, type Mission, type RecordBook } from './rescue.ts';
import { STAGES, type StageId } from './stages.ts';
import { TICK_RATE, type Enemy, type Player, type World } from './types.ts';

/** A successful defence opens a brief window for the pilot's next attack.
 * Each seat has its own window. All hands contribute to the same wing. */
export const COUNTER_TIME = TICK_RATE * 2.5;
export const OVERHEAD = 33;
export const DEPARTED = OVERHEAD + 50;
export const WING_REWARDS = [
  { at:1, name:'Fire support', detail:'Evade a hit, parry or reflect. Strike back within 2.5s to call a flyby.' },
  { at:4, name:'Chaff', detail:'The flyby clears enemy shots around the target.' },
  { at:8, name:'Rapid launch', detail:'Cut the wait between flybys from 12s to 8s.' },
  { at:14, name:'Paired sortie', detail:'A second interceptor joins the pass for 50% more damage.' },
  { at:20, name:'Power transfer', detail:'Every flyby gives each standing pilot 8 special charge.' },
  { at:26, name:'Golden wings', detail:'The gold flight repairs 5% of each standing pilot’s health.' },
] as const;
export const ALL_CREWS = Object.keys(SIGNALS).length*2;
export const recovered = (book: RecordBook) =>
  Object.values(book).reduce((n,v) => n + rescuedCount(v.signals), 0);

/** Current rescues take effect on the spot. Extraction records each identity
 * once, so repeating a route or a second playthrough cannot farm ranks. */
export function wingSize(book: RecordBook, stage: StageId, mask:number) {
  return recovered(book) + (stage==='orihime' ? 0 : rescuedCount(mask & ~(book[stage]?.signals ?? 0)));
}
export function wingRank(size:number) {
  return WING_REWARDS.filter(r=>size>=r.at).length;
}
export const flybyRadius = (stage:StageId) => STAGES[stage].mode==='space' ? 230 : 143;
export const wingWait = (rank:number) => (rank>=3 ? 8 : 12) * TICK_RATE;

export interface Flyby {
  x:number;
  y:number;
  target:number;
  angle:number;
  age:number;
  rank:number;
  name:string;
}
export interface Support {
  window:number;
  /** Only shots created after the save count. */
  firstShot:number;
  cooldown:number;
  flight?:Flyby;
}

export function cover(w: World, p:Player) {
  if(w.stage==='orihime' || w.wipe || !isStanding(p)) return;
  const {support,signals} = w.sortie;
  const seat = support[p.id];
  if(seat?.cooldown || seat?.window || !wingSize(w.campaign.records,w.stage,signals)) return;
  support[p.id] = { window:COUNTER_TIME, firstShot:w.nextId, cooldown:0 };
  w.events.push({ e:'cover', x:p.x, y:p.y, who:p.id });
}

function callsign(w:World, slot:number) {
  const pilots:string[]=[];
  for(const id of Object.keys(SIGNALS) as Mission[]) {
    const live = w.stage===id ? w.sortie.signals : 0;
    const mask=(w.campaign.records[id]?.signals ?? 0) | live;
    for(const [i,signal] of SIGNALS[id].entries()) if(mask & (1<<i)) pilots.push(signal.name);
  }
  return pilots[(slot+w.sortie.flybys)%pilots.length]!;
}

/** Mark a single impact, even when a sword swing hits several enemies. */
export function lockOn(w: World, p:Player|null, e:Enemy, shotId?:number) {
  if(!p || !isStanding(p)) return;
  const seat=w.sortie.support[p.id];
  if(!seat?.window || (shotId!==undefined && shotId<seat.firstShot)) return;
  const rank=wingRank(wingSize(w.campaign.records,w.stage,w.sortie.signals));
  if(!rank) return;
  const angle=Math.atan2(e.y-p.y,e.x-p.x) + (p.slot%2 ? -.58 : .58);
  seat.window=0;
  seat.cooldown=wingWait(rank);
  seat.flight={x:e.x,y:e.y,target:e.id,angle,age:0,rank,name:callsign(w,p.slot)};
  w.sortie.flybys++;
  w.events.push({ e:'incoming',x:e.x,y:e.y,who:p.id,name:seat.flight.name });
}
