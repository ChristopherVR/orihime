import type { World } from './types.ts';
import { dist } from './math.ts';

/** The spare cell on the tug is only available if you launch it early.
 * Each intact passage across a Jovian battery brings another one aboard. */
export const reliefCells=(c:World['campaign'])=>(c.convoy??0)+Number(!!c.tug);
export const RELIEF_RANGE=132;
export const TRANSFER_TICKS=63;
export const TUG={kind:'tug',x:78,y:-369} as const;
export const MAINS={kind:'mains',x:97,y:-353} as const;
export const wards=['Infirmary','Lower school','South tenements','Dock shelters'];
type Route=Pick<World,'campaign'|'stage'|'sortie'|'done'|'active'>;

export function terminal(w:Route) {
  if(w.active>=0)return;
  if(w.stage==='harbor'&&(w.done&1)&&!(w.done&2)&&w.campaign.seen.includes('passengerList')&&!w.campaign.tug)return TUG;
  if(w.stage==='nightforge'&&w.done===7&&w.sortie.bank===undefined&&reliefCells(w.campaign))return MAINS;
}
export function beside(w:Route,p:{x:number;y:number}){
  const target=terminal(w);
  return target&&dist(target.x,target.y,p.x,p.y)<RELIEF_RANGE?target:undefined;
}
export const districtSummary=(cells:number)=>cells===1?'Infirmary heat restored':`${cells} districts heated`;
