import { baseOf, MAX_LEVEL, type BaseId, type Item } from './items.ts';
import type { Mission } from './rescue.ts';
import { STAGES } from './stages.ts';
import type { Campaign } from './types.ts';

type Bonus=Item['affixes'][number][0];
export const PRINTS: Record<Mission,{base:BaseId, bonuses:[Bonus,Bonus]}> = {
  saturn:     {base:'lancer',       bonuses:['gun','poise']},
  mars:       {base:'kit',          bonuses:['hp','heal']},
  harbor:     {base:'coldrepeater', bonuses:['gun','meter']},
  moon:       {base:'mirrorgun',    bonuses:['gun','crit']},
  jupiter:    {base:'anvil',        bonuses:['melee','stamina']},
  nightforge: {base:'duskblade',    bonuses:['melee','roll']},
  reef:       {base:'hungry',       bonuses:['leech','stamina']},
  kharis:     {base:'glasspike',    bonuses:['melee','speed']},
  choir:      {base:'capacitor',    bonuses:['meter','regen']},
  gate:       {base:'voidsuit',     bonuses:['armor','roll']},
  box:        {base:'spool',        bonuses:['stamina','meter']},
  penelope:   {base:'tag',          bonuses:['hp','armor']},
  vault:      {base:'lamp',         bonuses:['crit','poise']},
};

export const FINISHES = ['original','edge','guard','drive'] as const;
export type Finish = typeof FINISHES[number];
export const FINISH_NAMES:Record<Finish,string>={original:'Original',edge:'Precision',guard:'Guard',drive:'Drive'};
export const PLAN_IDS = Object.keys(PRINTS) as Mission[];

/** Either crew brings the drawing. The other knows how to tune the design.
 * No separate unlock flags to lose when crews merge their logbooks online. */
export function planRank(c:Pick<Campaign,'records'>,mission:Mission) {
  const bits=c.records[mission]?.signals ?? 0;
  return bits===3 ? 2 : bits ? 1 : 0;
}
export function planCount(c:Pick<Campaign,'records'>) {
  return PLAN_IDS.filter(id=>planRank(c,id)>0).length;
}
const trims:Record<Exclude<Finish,'original'>,Bonus[]>={
  edge:['crit','poise','leech'],guard:['hp','armor','heal'],drive:['speed','regen','meter'],
};

/** The bench and the authority use the same deterministic quote. Cost stays
 * above salvage value. The player can come back for an earlier pattern at
 * the level of their furthest clear. The best random drops still outclass it. */
export function quote(c:Pick<Campaign,'done'|'loop'|'records'>,mission:Mission,finish:Finish) {
  const rank=planRank(c,mission);
  const {base,bonuses}=PRINTS[mission];
  const tuned=finish!=='original';
  const tier=Math.max(2,baseOf(base).min??0);
  const level=Math.min(MAX_LEVEL,Math.max(1,...c.done.map(id=>STAGES[id].level))+8*c.loop);
  const affixes:Item['affixes']=bonuses.map(key=>[key,.6]);
  if(tier===3)affixes.push(['roll',.6]);
  if(tuned)affixes.push([trims[finish].find(key=>!affixes.some(a=>a[0]===key))!,.78]);
  const item:Item={uid:0,base,level,rarity:affixes.length,plus:0,affixes};
  const cost={scrap:140+level*22+115*(item.rarity-2),cores:item.rarity-2};
  return {rank,cost,item,unlocked:rank>0 && (!tuned || rank===2)};
}
