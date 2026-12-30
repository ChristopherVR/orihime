import { STAGES } from './stages.ts';
import type { Mission } from './rescue.ts';
import type { BossKind, Craft, World } from './types.ts';
import { MAX_PART, type Bag } from './items.ts';

export interface Rematch {
  boss: BossKind;
  stage: Mission;
  room: number;
  craft: Craft;
  title: string;
  station: string;
  start: [number,number];
  seconds: number;
  /** Gold requires the silver condition as well as the target below. */
  par: number;
  advice: string;
}

const stations:Record<Craft,string>={ ship:'Battleship',strider:'Strider',skiff:'Sand skiff',wing:'Interceptor',foot:'On foot' };
function match(boss:BossKind,stage:Mission,craft:Craft,title:string,par:number,advice:string):Rematch {
  const rooms=STAGES[stage].rooms;
  // Carrion also appears in the survival mission. Always load the actual
  // confrontation, including her turrets, escorts and the stage weather.
  const room=rooms.findIndex(r=>!r.siege && r.waves[0]?.some(e=>e.k===boss));
  const area=rooms[room]!.area;
  const start:[number,number]=area.kind==='rect'
    ? craft==='ship' ? [area.x0+470,0] : [(area.x0+area.x1)/2,area.y1-160]
    : craft==='ship' ? [area.x-area.r*.53,area.y] : [area.x,area.y+area.r*.46];
  return {boss,stage,room,craft,title,station:stations[craft],start,seconds:Math.max(120,par*2),par,advice};
}

/** Standalone exhibition bouts. No dialogue, voyage routes or secret
 * destinations are added to the player's log on a simulator win. */
export const REMATCHES=[
  match('warden','mars','strider','Twin Wardens',35,'Keep both in view. Jump the first cut and deflect the pink return.'),
  match('walker','harbor','foot','Bulwark',50,'Step past the raised foot. Use heavy blows to break its guard.'),
  match('picket','moon','ship','Harrow',45,'Cross its bow during a broadside. Line up the Dawn Cannon.'),
  match('carrion','jupiter','ship','Carrion',55,'Silence the four guns mounted on the hull. Watch for lightning.'),
  match('tessaly','nightforge','foot','Tessaly Vane',60,'Watch her off hand on the second cut. Parry when both blades flash.'),
  match('mirage','reef','ship','Mirage',45,'Track the wake when it cloaks. Dash across the torpedo line.'),
  match('burrower','kharis','skiff','Burrower',60,'Keep moving when it dives. Ram the flank after it surfaces.'),
  match('sovereign','kharis','foot','Glass Sovereign',60,'Circle with the turning beams. Cut through the smaller crabs first.'),
  match('leviathan','choir','ship','The Choir',95,'Listen for the change of song. Release both weapons and wait.'),
  match('noctuary','gate','ship','Noctuary',50,'Save the dash for its charge. Open fire as it banks away.'),
  match('baron','box','foot','Pincushion',60,'Dodge across the line of pins. Strike at the end of a roll.'),
  match('loader','penelope','foot','Loader Nine',50,'Sidestep the swinging claw. Keep the wraiths in the light.'),
  match('lantern','vault','ship','Lamplighter',30,'Fly with the rotating rays. Dash to the next gap when they close.'),
];

/** Match equipment to the mission. Only ever called on the new, private
 * simulator world. All four officers retain their individual weapons. */
export function outfitForMatch(w:World,c:Rematch) {
  const p=w.players[0]!;
  const rank=STAGES[c.stage].level;
  const plus=Math.min(MAX_PART,Math.floor(rank/2));
  if (c.craft==='ship') w.campaign.ship={hull:plus,guns:plus,missiles:plus,cannon:plus,engine:plus};
  p.stats = equipForRank(w.bags.get(p.id)!,rank);
  [p.dx,p.dy]=c.craft==='ship'?[1,0]:[0,-1];
}

export function equipForRank(bag:Bag,rank:number) {
  const plus=Math.min(MAX_PART,Math.floor(rank/2));
  for(const item of bag.items) {
    item.level=rank;
    item.plus=plus;
    item.rarity=rank>=6 ? 2 : 1;
  }
  const stat=Math.floor(rank*.66);
  return {vigor:stat,grit:stat,aim:stat,edge:stat};
}
