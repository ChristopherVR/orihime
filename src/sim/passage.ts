/** Two playable encounters on the way to the forge. The host owns all
 * positions, damage and switch timing, just as in a regular room. */
import { clamp, dist } from './math.ts';
import { Btn, type HeroId, type PlayerInput } from './types.ts';

export const RED_SIGNAL = ['underRed','redRun','passengerList'] as const;
export const BLUE_SIGNAL = ['twoKnocks','blueRun','inTow'] as const;
export type PassageId = 'redRun' | 'blueRun';
export const isPassage = (id:string):id is PassageId=>id==='redRun'||id==='blueRun';
type Member={id:number;hero:HeroId};
export interface Runner extends Member {
  x:number; y:number; dx:number; dy:number; face:number;
  pressed:number; mx:number; my:number;
  stride:number; swing:number; leap:number; recoil:number; guard:number; invincible:number;
  hp:number; fired:number; rescue:number;
}
export interface Target {
  id:number; x:number; y:number; dx:number; dy:number;
  /** Seconds are kept as whole simulation ticks, including the attack windup. */
  age:number; hit:number; type:'drone'|'shell'|'flare'|'shot';
}

export interface Passage {
  kind:PassageId;
  crew:Runner[];
  time:number;
  phase:number;
  age:number;
  complete:number;
  restarts:number;
  heat:number;
  progress:number;
  enemies:Target[];
  serial:number;
  saves:number;
  vaneX:number; vaneY:number; vaneCut:number; vaneRun:number;
  /** Tick when the crew and Vane reach the points. */
  signal?:number;
  lastHit:number; lastBlock:number;
}

export const RAIL={
  length:2740, gaps:[657,1340,2021], edge:46, leap:46, speed:4.27,
  /** Release the carriage brake, lift the spar, then throw the points. */
  tasks:[{x:2589,hold:78},{x:395,hold:124},{x:2237,hold:55}],
  cars:[[-125,611],[703,1294],[1386,1975],[2067,2901]],
  beat:138, second:39,
} as const;
export const ESCORT={
  length:3, left:-251,right:264,top:157, bottom:-157, ferry:-332,
  salvo:6, safe:4, recharge:88, shield:39, cooldown:90,
} as const;
export const PASSAGE_HEALTH=6;
const cap=PASSAGE_HEALTH;
const move=(a:number,b:number,step:number)=>a+clamp(b-a,-step,step);
const start=(hero:Member,i:number,train:boolean,x:number):Runner=>({
  id:hero.id,hero:hero.hero,x:train?x+40*i:-106-44*i,y:train?0:[0,-76,76,-127][i]??0,dx:0,dy:0,
  face:1,pressed:0,mx:0,my:0,stride:0,swing:0,leap:0,recoil:0,guard:0,
  invincible:0,hp:cap,fired:0,rescue:0,
});

export function newPassage(kind:PassageId):Passage {
  const rail=kind==='redRun';
  return {kind,crew:[],time:0,phase:0,age:0,complete:0,restarts:0,heat:cap,progress:0,
    enemies:[],serial:0,saves:0,vaneX:rail?308:-72,vaneY:rail?0:118,vaneCut:0,vaneRun:0,lastHit:-500,lastBlock:-500};
}

export const railTask=(p:Passage)=>RAIL.tasks[p.phase]??RAIL.tasks[2];
export const atBrake=(p:Passage,a:Runner)=>Math.abs(a.x-railTask(p).x)<89 && !a.leap;
export const railBeat=(p:Passage)=>p.signal===undefined?-1:(p.time-p.signal)%RAIL.beat;
/** After the two knocks the points are unlocked for one long beat. */
export const pointsFree=(p:Passage)=>p.phase!==2 || railBeat(p)>=RAIL.second;
export const flying=(t:number)=>4*(t/RAIL.leap)*(1-t/RAIL.leap);
const gapAt=(x:number)=>RAIL.gaps.find(c=>Math.abs(x-c)<RAIL.edge);
const trainStart=(phase:number)=>[124,2482,445][phase]??445;
const speed=(p:Passage)=>p.phase===1?-1:1;
const drive=(i:number)=>i&(Btn.Attack|Btn.Shoot|Btn.Heavy|Btn.Special);
const active=(u:Runner)=>!u.recoil&&u.hp>0;
export const tenderY=(p:Passage)=>72*Math.sin(p.time*.0046+.13)+16*Math.sin(p.time*.011);
export const canMend=(p:Passage,u:Runner)=>dist(u.x,u.y,ESCORT.ferry+26,tenderY(p))<135;

function target(p:Passage,type:Target['type'],x:number,y:number,dx=0,dy=0){
  p.enemies.push({id:++p.serial,type,x,y,dx,dy,age:0,hit:0});
}
function destroy(p:Passage,q:Target,volley:boolean) {
  q.hit=1;
  if(volley)p.lastBlock=p.time;
}
function next(p:Passage){
  p.age=p.progress=0;
  for(const q of p.enemies)if(!q.hit)destroy(p,q,false);
  if(++p.phase===3){p.complete=1;return;}
  if(p.kind==='blueRun')p.heat=Math.min(cap,p.heat+1);
  for(const a of p.crew)a.hp=cap;
}
function retry(p:Passage) {
  p.age=p.progress=0;p.heat=cap;p.enemies=[];p.restarts++;
  delete p.signal;
  p.crew=p.crew.map((a,i)=>start(a,i,p.kind==='redRun',trainStart(p.phase)));
  p.lastHit=p.time;
  p.vaneCut=0;
}
function wound(p:Passage,a:Runner){
  if(a.invincible)return;
  a.hp--;
  a.invincible=77;
  a.recoil=19;
  p.lastHit=p.time;
  if(a.hp===0)a.rescue=116;
}

/** Walk right up to an edge safely. A jump has a committed take-off,
 * a little midair control, and a much larger landing window than a foot. */
function run(p:Passage,u:Runner,pressed:number) {
  const onLever=atBrake(p,u)&&!!(u.pressed&Btn.Interact);
  if(pressed&Btn.Dodge&&!u.leap&&active(u)){
    u.face=Math.sign(u.mx)||u.face;
    u.leap=RAIL.leap;
    u.swing=0;
  }
  if(!onLever&&!u.leap&&active(u)&&drive(u.pressed)&&!u.swing)u.swing=31;
  if(u.leap){
    u.dx=u.face*5.46+u.mx*.68;
    u.y=118*flying(--u.leap);
  }else{
    const goal=railTask(p).x;
    const orient=goal>=u.x?1:-1;
    const mx=onLever?clamp((goal-33*orient-u.x)/8,-1,1):!active(u)?0:u.mx;
    u.dx=move(u.dx,mx*(u.swing>12?2.94:RAIL.speed),.83);
    if(mx)u.face=Math.sign(mx);
    if(onLever)u.face=orient;
  }
  u.x=clamp(u.x+u.dx,25,RAIL.length-26);
  const gap=gapAt(u.x);
  if(gap&&!u.leap){
    u.x=gap+RAIL.edge*(Math.sign(u.x-gap)||u.face);
    u.dx=0;
  }
  u.stride+=Math.abs(u.dx);
}

function train(p:Passage,rank:number){
  const task=railTask(p);
  const able=p.crew.filter(u=>u.hp>0);
  if(!able.length){retry(p);return;}
  const closest=able.reduce((a,b)=>Math.abs(b.x-task.x)<Math.abs(a.x-task.x)?b:a);
  const holding=p.crew.find(a=>atBrake(p,a)&&active(a)&&(a.pressed&Btn.Interact));
  // She reaches the other brake first. A falling spar pins her to the
  // rear carriage until the crew winds the damaged lifting gear back up.
  const previous=p.vaneX;
  const goal=p.phase===2?2418:p.phase===0&&p.age<172?clamp(closest.x+149,300,924):275;
  p.vaneX=move(previous,goal,p.phase===2?5.7:4.92);
  p.vaneRun+=Math.abs(p.vaneX-previous);
  const reach=RAIL.gaps.reduce((f,c)=>Math.min(f,Math.abs(c-p.vaneX)),Infinity);
  p.vaneY=101*Math.max(0,1-(reach/133)**2);

  const freq=(p.phase===1?173:209)-rank*12;
  if(p.age===72||p.age>72&&(p.age-72)%freq===0){
    const from=clamp(closest.x+speed(p)*613,46,RAIL.length-32);
    target(p,'drone',from,184);
    if(p.phase===2||p.crew.length>1)target(p,'drone',clamp(closest.x-speed(p)*463,62,2650),167);
  }
  for(const q of p.enemies){
    if(q.hit)continue;
    const a=able.reduce((u,v)=>Math.abs(u.x-q.x)<Math.abs(v.x-q.x)?u:v);
    const delta=a.x-q.x;
    q.dx=move(q.dx,clamp(delta*.095,-6.64,6.64),.48);
    q.x+=q.dx;
    q.y=move(q.y,Math.abs(delta)<187?64+Math.sin(.12*q.age)*9:134+Math.sin(.08*q.age)*12,3.63);
    const canHit=(u:Runner)=>Math.abs(u.x-q.x)<165&&Math.abs(u.y+67-q.y)<76&&u.swing>=8&&u.swing<=26;
    if(p.crew.some(canHit)){
      destroy(p,q,true);
    }else if(p.phase!==1&&Math.abs(q.x-p.vaneX)<139&&q.y<143&&p.vaneCut<=0){
      p.vaneCut=96;
      destroy(p,q,true);
    }else if(Math.abs(delta)<53&&q.y<87&&a.y<43&&!a.invincible&&q.age>51){
      destroy(p,q,false);
      wound(p,a);
    }else if(q.age>615)destroy(p,q,false);
  }
  if(p.crew.every(u=>u.hp<=0)){retry(p);return;}
  if(p.phase===2&&p.signal===undefined&&p.vaneX>=2416&&Math.abs(task.x-closest.x)<148){
    p.signal=p.time+13;
  }
  if(holding&&pointsFree(p)){
    p.progress+=1;
    if(p.progress>=task.hold) {
      if(p.phase===2)p.saves=1;
      next(p);
    }
  }else if(!holding||p.phase===2)p.progress=Math.max(0,p.progress-2);
}

function fly(p:Passage,u:Runner,pressed:number){
  if(!u.guard&&(pressed&(Btn.Parry|Btn.Dodge)))u.guard=ESCORT.cooldown;
  const brake=(u.pressed&Btn.Interact)&&canMend(p,u);
  u.dx=move(u.dx,active(u)&&!brake?u.mx*5.4:0,.85);
  u.dy=move(u.dy,active(u)&&!brake?-u.my*4.55:0,.84);
  u.x=clamp(u.x+u.dx,ESCORT.left,ESCORT.right);
  u.y=clamp(u.y+u.dy,ESCORT.bottom,ESCORT.top);
  if(!u.fired&&drive(u.pressed)&&active(u)){
    u.fired=15;
    target(p,'shot',u.x+45,u.y,13,0);
  }
}

export const shielding=(u:Runner)=>u.guard>ESCORT.cooldown-ESCORT.shield;
export const salvoSpacing=(p:Passage,rank:number)=>111-13*p.phase-rank*6;
export const laneY=(p:Passage,n:number)=>[-121,68,-27,122,-82,28][(n*5+2*p.phase)%6]!;
export const repairWindow=(p:Passage,rank:number)=>p.age-78-salvoSpacing(p,rank)*ESCORT.salvo;

function convoy(p:Passage,rank:number){
  const interval=salvoSpacing(p,rank);
  const volley=Math.floor((p.age-78)/interval);
  const tail=repairWindow(p,rank);
  const escortY=tenderY(p);
  if(p.age>=78&&volley<ESCORT.salvo&&(p.age-78)%interval===0){
    const y=laneY(p,volley);
    target(p,volley===2||volley===5?'flare':'shell',438,y,-3.68-p.phase*.37-rank*.18);
    if(p.crew.length>1)target(p,'shell',647,-y,-4);
  }
  // Vane covers one blind spot, then has to wait for her cannon to cool.
  const protect=p.enemies.find(q=>!q.hit&&q.type!=='shot'&&q.x<54&&q.age>61);
  p.vaneX=-139+47*Math.cos(.023*p.age);
  p.vaneY=move(p.vaneY,!p.vaneCut&&protect?protect.y:escortY-54,4.6);
  const repaired=p.crew.some(a=>canMend(p,a)&&!!(a.pressed&Btn.Interact)&&active(a));
  if(repaired&&p.heat<cap) {
    if(++p.progress>=ESCORT.recharge){p.heat++;p.progress=0;}
  }else p.progress=Math.max(0,p.progress-2);
  for(const q of p.enemies){
    if(q.hit)continue;
    q.x+=q.dx;
    if(q.type==='shot'){
      if(q.x>557)destroy(p,q,false);
      continue;
    }
    q.dy=clamp((escortY-q.y)*.081,-3.9,3.9)*clamp((0-q.x)/186,0,1);
    q.y+=q.dy;
    const shot=q.type==='shell'&&p.enemies.find(b=>!b.hit&&b.type==='shot'&&dist(b.x,b.y,q.x,q.y)<37);
    if(shot){
      destroy(p,shot,false);destroy(p,q,true);
    }else if(p.crew.some(u=>shielding(u)&&dist(u.x,u.y,q.x,q.y)<116)){
      destroy(p,q,true);
    }else if(q.x<p.vaneX+82&&Math.abs(q.y-p.vaneY)<63&&!p.vaneCut){
      p.vaneCut=312;
      destroy(p,q,true);
    }else if(q.x<ESCORT.ferry+65){
      p.heat--;p.lastHit=p.time;
      destroy(p,q,false);
      if(p.heat<=0){retry(p);return;}
    }
  }
  if(tail>88 && !p.enemies.some(q=>q.type!=='shot'&&!q.hit)){
    // Three batteries, one per crossing. Damaged batteries can be rebuilt
    // before departure by moving alongside and feeding power to the ship.
    // The transit gate needs four lit sections. Leave the ship drifting
    // in cover indefinitely until the player brings it back to power.
    if(p.heat===cap||(p.heat>=ESCORT.safe&&tail>415&&!repaired)){
      if(p.heat>=cap-1)p.saves++;
      next(p);
    }
  }
}

export function stepPassage(p:Passage,party:Member[],inputs:Map<number,PlayerInput[]>,rank=1) {
  if(p.complete){
    // Let the last impact clear and the formation coast through the gate.
    p.complete++;p.time++;p.age++;
    p.enemies=p.enemies.filter(q=>++q.hit<24);
    for(const u of p.crew){
      u.pressed=u.guard=u.fired=u.swing=u.recoil=0;
      if(p.kind==='blueRun'){
        u.dx=move(u.dx,9,.36);u.dy=move(u.dy,0,.3);
        u.x+=u.dx;u.y+=u.dy;
      } else {
        u.dx=0;
        if(u.leap)u.y=118*flying(--u.leap);
      }
    }
    if(p.kind==='blueRun')p.vaneX+=Math.min(8,p.age*.14);
    return;
  }
  if(!party.length)return;
  p.time++;p.age++;
  const trainMode=p.kind==='redRun';
  const first=p.crew.find(u=>party.some(m=>m.id===u.id));
  p.crew=party.map((a,i)=>p.crew.find(u=>u.id===a.id)??start(a,i,trainMode,first?.x??trainStart(p.phase)));
  p.enemies=p.enemies.filter(e=>e.hit<24);
  for(const q of p.enemies){q.age++;if(q.hit)q.hit++;}
  p.vaneCut=Math.max(0,p.vaneCut-1);
  for(const u of p.crew){
    const queue=inputs.get(u.id);
    let pressed=0;
    if(queue)for(const input of queue){
      pressed|=input.buttons&~u.pressed;
      u.pressed=input.buttons;u.mx=input.mx;u.my=input.my;
    }
    for(const k of ['swing','recoil','guard','invincible','fired'] as const)u[k]=Math.max(0,u[k]-1);
    if(u.rescue&&!--u.rescue){u.hp=cap;u.invincible=90;}
    if(trainMode)run(p,u,pressed);
    else fly(p,u,pressed);
  }
  if(trainMode)train(p,rank);
  else convoy(p,rank);
}
