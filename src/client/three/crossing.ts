/** A live set on the same camera and lighting pipeline as the preceding
 * film. All moving objects come from the interpolated host snapshot. */
import * as THREE from 'three';
import { angleDiff, clamp } from '../../sim/math.ts';
import { atBrake, canMend, ESCORT, flying, railBeat, railTask, RAIL, shielding, tenderY, type Passage, type Runner, type Target } from '../../sim/passage.ts';
import { Btn, type HeroId } from '../../sim/types.ts';
import { calm } from '../presentation.ts';
import { ferry, jupiter } from './armistice.ts';
import { brass, contact, ease, ink, lamp, navy } from './lastWatch.ts';
import { person, type Figure3, type Anim } from './people.ts';
import { capstan, drone, railway, valley } from './railway.ts';
import { VESSELS, wing } from './ships.ts';
import { stageSet, type FilmSet } from './stages.ts';
import type { Screen } from './screen.ts';
import type { V3 } from './toon.ts';

const {PI,sin,cos,min,max,abs}=Math;
const red='#ff5637', ice='#63f1ff',rose='#f1397b';
const colors={kaito:'#db2637',mira:'#eea417',juno:'#1caa9c',reyes:'#7e71db'};
const weapon={kaito:'sabre',mira:'maul',juno:'claws',reyes:'pike'} as const;
type Draw=(p:Passage,t:number,dt:number,aspect:number)=>void;

function line(s:FilmSet,key:string,color:string,width:number) {
  const bar=s.make(key,g=>g.box(1,width,width,color,{at:[.5,0,0],r:0,glow:1.74}));
  bar.visible=false;
  const end=new THREE.Vector3(),forward=new THREE.Vector3(1,0,0);
  return (on:boolean,a:V3,b:V3)=>{
    bar.visible=on;
    if(!on)return;
    bar.position.set(...a);
    end.set(...b).sub(bar.position);
    bar.scale.x=end.length();
    bar.quaternion.setFromUnitVectors(forward,end.normalize());
  };
}

function burst(s:FilmSet) {
  const puff=s.make('Airburst',k=>{
    for(let i=0;i<12;i++){
      const a=i*2.4;
      k.box(18,2.52,2.52,i%3?lamp:red,{at:[42*cos(a),42*sin(a),i],rot:[0,0,a],glow:1.91});
    }
  });
  const star=s.glow('#ff9d52',109,1,0,0,0);
  const round=s.make('Airburst ring',k=>k.torus(33,1.71,'#ffdca3',{n:29,glow:1.76}));
  return (q?:Target)=>{
    const on=!!q?.hit&&q.type!=='shot';
    puff.visible=round.visible=star.visible=on;
    if(!on)return;
    const age=q!.hit/24;
    puff.position.set(q!.x,q!.y,33);
    puff.scale.setScalar(.27+1.47*age);
    puff.rotation.z=age*.61;
    round.position.copy(puff.position);
    round.scale.set(2.38*age,2.38*age,1);
    round.visible=age<.57;
    star.position.copy(puff.position);
    star.scale.setScalar(215*(1-age));
    star.material.opacity=1-age;
  };
}

/** Bounded by the maximum number simultaneously alive. An explosion
 * continues in the slot of its projectile for its last 24 ticks. */
function ordnance(s:FilmSet,train:boolean){
  const objects:Array<(q?:Target)=>void>=[];
  const add=()=>{
    const fighter=train?drone(s):null;
    const shot=train?null:s.make('Covering fire',k=>{
      k.box(48,3.9,4,lamp,{glow:1.97});
      k.box(17,5.2,5,'#fefefa',{at:[13,0,0],glow:2.2});
    });
    const rocket=train?null:s.make('Incoming rocket',k=>{
      k.loft([[-29,1,-1,1],[-9,9,-9,9],[16,9,-9,9],[21,3,-3,3]],'#a92432');
      k.loft([[-30,1,-1,1],[-9,9.4,-9.4,9.4],[-4,9.4,-9.4,9.4]],red,{glow:2.2});
      k.box(31,4,4,lamp,{at:[27,0,0],glow:2.27,r:0});
      for(const i of [-1,1])k.box(14,16,4,brass,{rot:[0,0,-i*.42],at:[11,10*i,0]});
    });
    const flare=train?null:s.make('Arc shell',k=>{
      k.ball(12,12,12,ice,{glow:2.02,n:9});
      k.torus(21,2,ice,{glow:1.97,n:24});
      k.torus(16,2.55,navy,{n:21});
      for(let j=0;j<4;j++)k.box(11,4,6,ice,{at:[21*cos(j*PI/2),21*sin(j*PI/2),0],rot:[0,0,j*PI/2],glow:1.91});
    });
    const flame=s.glow(red,89,.83,0,0,0);
    const pop=burst(s);
    return (q?:Target)=>{
      pop(q);
      const live=q&&!q.hit;
      if(fighter)fighter.visible=!!live;
      if(shot)shot.visible=!!live&&q.type==='shot';
      if(rocket)rocket.visible=!!live&&q.type==='shell';
      if(flare)flare.visible=!!live&&q.type==='flare';
      flame.visible=!!live;
      if(!q||!live)return;
      const m=fighter??(q.type==='shot'?shot:q.type==='shell'?rocket:flare)!;
      m.position.set(q.x,q.y,6);
      m.rotation.z=fighter?.visible ? .28*sin(q.age*.084):q.type==='flare'?q.age*.096:Math.atan2(-q.dy,abs(q.dx));
      flame.position.set(q.x,q.y,23);
      flame.material.color.set(q.type==='shot'?lamp:q.type==='flare'?ice:red);
      flame.scale.setScalar(q.type==='shot'?48:97+15*sin(q.age*.41));
    };
  };
  return (p:Passage)=>{
    while(objects.length<p.enemies.length)objects.push(add());
    objects.forEach((draw,i)=>draw(p.enemies[i]));
  };
}

function actor(s:FilmSet,id:HeroId|'tessaly',bare=false){
  const f=person(id,{
    arm:bare?'none':id==='tessaly'?'twin':weapon[id],
    ...(id==='tessaly'?{cape:'#af2541'}:{scarf:colors[id]}),
  });
  s.add(f.root);
  s.people.push({f,name:id,anim:'idle',free:true});
  f.speak('stern',0,false);
  return f;
}
function turn(f:Figure3,face:number,dt:number) {
  const yaw=face>0?-.126:-PI+.126;
  const current=f.root.rotation.y;
  f.root.rotation.y=current+angleDiff(current,yaw)*min(1,dt*22);
}
function reach(s:FilmSet,id:HeroId) {
  const f=actor(s,id);
  const handle=s.make('East line winch • handrail',g=>{
    g.tube(2.16,2.16,53,brass,{rot:[PI/2,0,0]});
    g.box(5,3,39,ink,{at:[0,-3,-5]});
    g.limb([0,0,-27],[0,-8,-39],2.5,2.9,navy);
  });
  handle.visible=false;
  let operative:Figure3|undefined;
  const shadow=s.add(new THREE.Group());
  contact(s,shadow,0,0,35,18,.44);
  const hit=s.glow('#ff4928',173,.43,0,0,0);
  const hide=()=>{
    f.root.visible=shadow.visible=handle.visible=hit.visible=false;
    if(operative)operative.root.visible=false;
  };
  return {hide,draw:(p:Passage,u:Runner,i:number,t:number,dt:number)=>{
    const task=railTask(p);
    const use=!p.complete&&atBrake(p,u)&&!!(u.pressed&Btn.Interact)&&!u.recoil&&u.hp>0&&abs(abs(u.x-task.x)-33)<6;
    const z=22-i*19;
    const walk=min(1,abs(u.dx)/4.21);
    const leap=!!u.leap;
    const anim:Anim=use?'brace':!u.hp?'down':u.recoil?'hurt':leap?'leap':u.swing?'idle':walk>.15?'run':'idle';
    const g=use?(operative??=actor(s,id,true)):f;
    g.root.visible=true;
    if(use){
      g.root.rotation.y=u.face>0?0:-PI;
      handle.visible=true;
      handle.position.set(task.x,66+5*sin(p.progress*.14),z);
      handle.rotation.y=g.root.rotation.y;
    }else turn(g,u.face,dt);
    g.root.position.set(u.x,u.y,z);
    g.wind=.42+.14*sin(t*2);
    const kind=anim==='leap'?1-u.leap/RAIL.leap:anim==='hurt'?1-u.recoil/19:0;
    const striking=u.swing&&!use&&!leap&&!u.recoil&&u.hp>0;
    g.play(anim,kind,t,dt,anim==='run'?walk:0,'stern',
      striking?{index:0,tick:(31-u.swing)*.9,heavy:false,trace:!calm}:undefined);
    g.speak(!u.hp?'sad':'stern',0,!u.hp||u.recoil>15||t%4<.09);
    if(use)g.braceAt(handle);
    if(leap)g.holdDirection(0,.23*cos(kind*PI),-.064*sin(PI*kind));
    shadow.visible=!RAIL.gaps.some(x=>abs(x-u.x)<RAIL.edge);
    shadow.position.set(u.x,0,z);
    shadow.scale.setScalar(1-.43*flying(u.leap));
    hit.visible=u.recoil>0;
    hit.position.set(u.x,65+u.y,z+31);
    hit.material.opacity=u.recoil/24;
  }};
}

function roof(s:FilmSet):Draw {
  valley(s);
  railway(s);
  s.gate=1.56;
  s.lights.sun.castShadow=false;
  const controls=RAIL.tasks.map((_,i)=>capstan(s,i));
  const party=new Map<number,ReturnType<typeof reach>>();
  const v=actor(s,'tessaly');
  const shade=s.add(new THREE.Group());
  contact(s,shade,0,0,30,19,.43);
  const beam=s.make('Collapsed signal gantry',g=>{
    g.box(280,14,14,navy,{r:1});
    g.box(280,5,17,brass,{at:[0,8,0],r:1});
    for(let i=0;i<14;i++)g.box(6,17,18,i%2?lamp:ink,{at:[i*18-124,0,0],rot:[0,0,.41],r:0});
    g.box(46,64,15,ink,{at:[-119,32,0]});
    for(let j=0;j<2;j++)g.ball(10,10,5,j?red:brass,{at:[-119,19+j*24,8],glow:j?1.76:0,n:10});
  },264,46,35);
  const cable=line(s,'Lift chain',brass,3);
  const volley=ordnance(s,true);
  let last=0;
  return (p,t,dt,aspect)=>{
    const task=railTask(p);
    const open=p.phase===0?1:p.phase===1?1-ease(p.age,12,78)+.76*p.progress/task.hold:1;
    beam.visible=p.phase===1||p.phase===2&&p.age<92;
    beam.position.set(243,41+357*open,37);
    beam.rotation.z=-.18-.57*open;
    cable(beam.visible,[395,67,-29],[beam.position.x-112,beam.position.y+18,37]);
    const beat=railBeat(p);
    controls.forEach(({wheel,star,ring},i)=>{
      ring.visible=p.phase===i;
      star.visible=i===p.phase;
      star.material.opacity=beat>=0?.48+.52*Number(beat<12||beat>=RAIL.second&&beat<RAIL.second+15):.74;
      wheel.rotation.z=i===p.phase?-8*p.progress/task.hold:i<p.phase?-8:0;
    });
    const speed=dt?abs(p.vaneX-last)/dt:0;
    const pinned=p.phase===1;
    const attacking=p.vaneCut>63&&!pinned;
    turn(v,p.vaneX<last? -1:1,dt);
    last=p.vaneX;
    v.root.position.set(p.vaneX,p.vaneY,-24);
    v.wind=.22;
    const anim:Anim=pinned?'down':attacking?(p.vaneCut>87?'wind':'cut'):p.vaneY>0?'leap':speed>23?'run':'idle';
    v.play(anim,anim==='leap'?.51:attacking?(96-p.vaneCut)/33:0,t,dt,anim==='run'?1:0,'stern');
    if(pinned)v.kneel(.36+.067*sin(t*5),.092,0);
    v.speak(pinned?'sad':'stern',0,t%3<.14);
    shade.position.set(p.vaneX,0,-24);
    shade.visible=p.vaneY<57;
    for(const hero of party.values())hero.hide();
    p.crew.forEach((u,i)=>{
      if(!party.has(u.id))party.set(u.id,reach(s,u.hero));
      party.get(u.id)!.draw(p,u,i,t,dt);
    });
    volley(p);
    const x=p.crew.length?p.crew.map(u=>u.x):[124];
    const lo=min(...x),hi=max(...x);
    const center=(lo+hi)*.5+clamp((task.x-(lo+hi)*.5)*.4,-113,113);
    const span=max(506,(hi-lo+527)/max(aspect,s.gate));
    const d=span*1.686;
    const y=52+(calm?0:1.5*sin(t*19));
    const eye:V3=[center,y+.172*d,d],aim:V3=[center,y,0];
    s.cam(eye,eye,aim,aim,33);
  };
}

function orbit(s:FilmSet):Draw {
  jupiter(s,true);
  const boat=ferry(s,ESCORT.ferry,0,-16,.093,.9);
  boat.rotation.x=.27;
  const trail=ordnance(s,false);
  const escort=s.craft(VESSELS.fighter!(),-100,122,-11,.05,1.18);
  const fire=line(s,'Starboard interception',rose,2.8);
  const marker=s.make('Vane pennant',k=>k.slab([[-9,4],[0,-4],[9,4],[0,10]],1,rose,{glow:1.29}));
  const flash=s.glow(red,192,.87,0,0,0);
  const screen=s.make('Ferry shield warning',k=>{
    for(const a of [0,1,2,3])k.torus(94,1.68,ice,{rot:[0,0,a*PI*.5+.2],arc:PI*.38,n:15,glow:1.57});
  });
  const ships=Array.from({length:4},(_,i)=>{
    const hull=s.craft(wing(Object.values(colors)[i]!),0,0,23-i*7,0,1.18);
    const guard=s.make('Projected shield',k=>{
      k.torus(102,2.01,ice,{glow:1.9,n:68});
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        k.torus(97,4.33,ice,{rot:[0,0,a],arc:.81,n:15,glow:1.71});
      }
    });
    const dock=line(s,'Emergency tow',ice,3.75);
    const glow=s.glow('#77ebff',147,.47,0,0,40);
    return {hull,guard,dock,glow};
  });
  const guns=Array.from({length:4},(_,i)=>{
    const o=s.craft(VESSELS.platform!(),480+i*310,-81+i*85,-1166,2.76,2.06);
    o.rotation.x=.48;
    return o;
  });
  return (p,t)=>{
    trail(p);
    const y=tenderY(p);
    boat.position.y=y;
    boat.position.x=ESCORT.ferry+.069*p.complete**2;
    const impact=max(0,1-(p.time-p.lastHit)/32);
    flash.visible=!!impact;
    flash.position.set(ESCORT.ferry+51,y,40);
    flash.material.opacity=impact*.9;
    boat.rotation.z=.054*sin(t*1.01)+impact*.31;
    screen.position.set(ESCORT.ferry,y,8);
    screen.rotation.z=.91*t;
    screen.visible=p.heat<6;
    marker.position.set(p.vaneX,p.vaneY+31,25);
    escort.position.set(p.vaneX,p.vaneY,-19);
    escort.rotation.x=.66+.33*sin(t*3.1);
    const block=p.enemies.find(q=>q.hit&&q.hit<13&&q.type!=='shot'&&q.x<15);
    fire(!!block&&p.vaneCut>298,[p.vaneX+35,p.vaneY,-5],[block?.x??0,block?.y??0,9]);
    guns.forEach((o,i)=>{
      o.position.x=((2851+i*571-57*t)%2284+2284)%2284-1170;
      o.position.y=165+123*cos(.73*t+i)+i%2*83;
      o.rotation.z=.33*sin(t*.65+i);
    });
    ships.forEach(({hull,guard,dock,glow},i)=>{
      const u=p.crew[i];
      hull.visible=!!u;
      guard.visible=glow.visible=false;
      const repair=!!u&&canMend(p,u)&&p.heat<6&&!!(u.pressed&Btn.Interact);
      dock(repair,[u?.x??0,u?.y??0,8],[ESCORT.ferry+42,y,4]);
      if(!u)return;
      hull.position.set(u.x,u.y,25-i*7);
      hull.rotation.z=.082*u.dy;
      hull.rotation.x=.81+.11*u.dy+.074*sin(t*3);
      guard.visible=glow.visible=shielding(u);
      guard.position.copy(hull.position);
      guard.rotation.z=t*3;
      glow.position.set(u.x,u.y,76);
    });
    const eye:V3=[26,9,1024];
    s.cam(eye,eye,[26,0,0],[26,0,0],30);
  };
}

export function crossingSet(p:Passage) {
  let draw!:Draw;
  const set=stageSet(s=>{draw=p.kind==='redRun'?roof(s):orbit(s);});
  const pt=new THREE.Vector3();
  return {
    set,
    point(x:number,y:number,z=0) {
      pt.set(x,y,z).project(set.camera);
      return {x:50*(pt.x+1),y:50*(1-pt.y)};
    },
    render(screen:Screen,state:Passage,dt:number){
      const t=state.time/60;
      set.pose({t,k:0,speaker:null,mouth:0,blink:false},dt);
      draw(state,t,dt,screen.aspect);
      set.frame(0,[0,0,1],screen.aspect,t,calm);
      screen.glow(1);
      set.dress(screen,t,0,calm);
      screen.render(set.scene,set.camera,t);
    },
  };
}
