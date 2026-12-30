/** A pilot for full play-throughs. Reads only the player's view of the
 * active encounter. No teleports, invulnerability or advance-scene calls. */
import { atBrake, canMend, PASSAGE_HEALTH, RAIL, railTask, repairWindow, tenderY, type Passage } from '../src/sim/passage.ts';
import { Btn } from '../src/sim/types.ts';

export function crossing(p:Passage,id:number,rank:number){
  const u=p.crew.find(c=>c.id===id);
  if(!u||p.complete)return {};
  if(p.kind==='redRun'){
    if(atBrake(p,u))return {buttons:Btn.Interact};
    const mx=Math.sign(railTask(p).x-u.x);
    const jump=RAIL.gaps.some(c=>(c-u.x)*mx>0&&(c-u.x)*mx<109);
    return {mx,buttons:jump&&!u.leap?Btn.Dodge:Btn.Attack};
  }
  const seat=p.crew.indexOf(u);
  const volley=p.enemies.filter(q=>q.type!=='shot'&&!q.hit&&q.x>u.x-75).sort((a,b)=>a.x-b.x);
  const q=volley[seat%2]??volley[0];
  const repair=(!q||seat>1)&&p.heat<PASSAGE_HEALTH&&(p.heat<=3||repairWindow(p,rank)>0||seat>1);
  const x=repair?-232:seat%2?111:35;
  const y=repair?tenderY(p):q?.y??0;
  const guard=q?.type==='flare'&&Math.abs(q.x-u.x)<87&&Math.abs(q.y-u.y)<71;
  const aim=(delta:number)=>Math.abs(delta)<14?0:Math.sign(delta);
  return {mx:aim(x-u.x),my:aim(u.y-y),buttons:Btn.Attack|
    (repair&&canMend(p,u)?Btn.Interact:0)|(guard?Btn.Parry:0)};
}
