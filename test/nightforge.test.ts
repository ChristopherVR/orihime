import { expect,test } from 'vitest';
import { courtAngle, groundFrame } from '../src/client/framing.ts';
import { damageEnemy,isTargetable } from '../src/sim/combat.ts';
import { Btn } from '../src/sim/types.ts';
import { yieldedVane } from '../src/sim/parley.ts';
import { cleanProfile } from '../src/net/protocol.ts';
import { act, addPlayer } from '../src/sim/world.ts';
import { stepPlayer } from '../src/sim/player.ts';
import { DUEL_SPACE, envOf } from '../src/sim/zone.ts';
import { enter,input,party,run } from './helpers.ts';

test('both duelists fit between the boss bar and the lower controls in perspective',()=>{
  for(const pitch of [.6,.79,.87]) for(const fov of [28,53]) {
    const lens=groundFrame(pitch,fov);
    for(const span of [0,300,600,851,1200]) for(const tall of [141,175,240]){
      const h=Math.max(796,lens.size(span,tall));
      for(const target of [-980,-130,270,1103]) {
        const z=lens.constrain(target,h,0,span,tall);
        // Independently project both extremes to screen coordinates.
        for(const height of [0,tall]) for(const y of [0,span]){
          const depth=h/(2*Math.tan(fov*Math.PI/360))-(y-z)*Math.cos(pitch)-height*Math.sin(pitch);
          const up=(y-z)*Math.sin(pitch)-height*Math.cos(pitch);
          const row=.5+up/(2*depth*Math.tan(fov*Math.PI/360));
          expect(row).toBeGreaterThan(.155);
          expect(row).toBeLessThan(.833);
        }
      }
    }
  }
});

test('Vane yields once, stays for both players and appears in the handoff',()=>{
  const {w,ps}=party('nightforge',['mira','juno']);
  enter(w,3);
  run(w,1);
  expect(w.scene?.id).toBe('firstCut');
  const vane=w.enemies.find(e=>e.kind==='tessaly')!;
  const hp=ps.map(p=>p.hp);
  act(w,ps[0]!.id,{a:'ready',scene:'firstCut'});
  run(w,480);
  expect(w.scene?.ready).toEqual([ps[0]!.id]);
  expect(ps.map(p=>p.hp)).toEqual(hp);
  expect(vane.state).toBe('wake');
  expect(w.events.some(e=>e.e==='radio' && e.id==='forgeVane')).toBe(false);
  act(w,ps[1]!.id,{a:'ready',scene:'firstCut'});
  run(w,1);
  expect(w.scene).toBeNull();
  expect(w.campaign.seen).toContain('firstCut');
  Object.assign(vane,{state:'active',phase:3,move:'slash'});
  w.events.length=0;
  damageEnemy(w,vane,999999,1000,ps[0]!,ps[0]!);
  run(w,320);
  expect(isTargetable(vane)).toBe(false);
  expect(w.enemies).toContain(vane);
  expect(vane.t).toBe(60);
  expect(w.events.filter(e=>e.e==='bladeFall')).toHaveLength(1);
  expect(w.events.filter(e=>e.e==='victory')).toHaveLength(1);
  expect(w.events.filter(e=>e.e==='poof'||e.e==='boom')).toHaveLength(0);
  expect(w.done).toBe(15);
  expect(w.complete).toBe(true);
  // North is a dead end for now. We have to hear her before we leave.
  ps.forEach(p=>Object.assign(p,{x:0,y:-2580}));
  run(w,3,()=>({buttons:Btn.Interact}));
  expect(w.scene).toBeNull();
  run(w,1);
  const lead=ps[0]!,mate=ps[1]!;
  Object.assign(lead,{x:vane.x+102,y:vane.y});
  const use=(p:typeof lead)=>({buttons:p===lead?Btn.Interact:0});
  run(w,1,use);
  expect(w.scene).toBeNull();
  Object.assign(mate,{x:vane.x-102,y:vane.y});
  run(w,12,use);
  expect(w.scene).toBeNull(); // Holding Creep can't confirm a conversation.
  run(w,1);
  run(w,1,use);
  expect(w.scene?.id).toBe('forgeOut');
  expect(w.scene?.queue[0]).toBe('rollCall');
});

test('resting after the duel preserves the invitation, loot and blade state',()=>{
  const {w,ps}=party('nightforge',['kaito']);
  const p=ps[0]!;
  enter(w,3);
  run(w,1);
  act(w,p.id,{a:'ready',scene:'firstCut'});
  run(w,1);
  const v=w.enemies.find(e=>e.kind==='tessaly')!;
  Object.assign(v,{state:'active',phase:3,move:'slash'});
  damageEnemy(w,v,999999,1000,p,p);
  run(w,1);
  Object.assign(p,{x:v.x+114,y:v.y});
  const use=()=>({buttons:Btn.Interact});
  run(w,90,use);
  expect(w.scene).toBeNull();
  Object.assign(p,{x:88,y:-734});
  run(w,1);
  run(w,1,use);
  expect(w.lamp).toBe(2);
  expect(yieldedVane(w)).toBe(v);
  expect(v.t).toBe(60);
  expect(w.events.filter(e=>e.e==='bladeFall')).toHaveLength(1);
  Object.assign(p,{x:1680,y:820});
  run(w,1);
  expect(w.chests&1).toBe(1);
  Object.assign(p,{x:v.x+109,y:v.y});
  run(w,1,use);
  expect(w.scene?.id).toBe('forgeOut');
  expect(w.campaign.done.filter(s=>s==='nightforge')).toHaveLength(1);
});

test('new crew join the conversation from inside the court, even at the rim',()=>{
  for(const radius of [0,334,404,595])for(let i=0;i<12;i++){
    const {w,ps:[pilot]}=party('nightforge',['kaito']);
    enter(w,3);
    run(w,1);
    act(w,pilot!.id,{a:'ready',scene:'firstCut'});
    run(w,1);
    const v=w.enemies.find(e=>e.kind==='tessaly')!;
    Object.assign(v,{state:'active',phase:3,move:'slash'});
    damageEnemy(w,v,999999,0,pilot!,pilot!);
    run(w,1);
    Object.assign(v,{x:radius*Math.sin(i*Math.PI/6),y:-1500+radius*Math.cos(i*Math.PI/6)});
    const occupied=[];
    for(const hero of ['mira','juno','kaito']){
      const p=addPlayer(w,cleanProfile({hero}))!;
      expect(Math.hypot(p.x-v.x,p.y-v.y)).toBeCloseTo(248);
      expect(Math.hypot(p.x,p.y+1500)).toBeLessThanOrEqual(596);
      for(const other of occupied)expect(Math.hypot(p.x-other.x,p.y-other.y)).toBeGreaterThan(65);
      occupied.push(p);
    }
  }
});

test('both seats can pass the kneeling duelist without walking through her',()=>{
  const {w,ps}=party('nightforge',['kaito','mira']);
  const court={...w,active:-1,done:15};
  for(const center of [-1720,-2092]){
    const v={x:0,y:center,kind:'tessaly',state:'dead'} as const;
    const env=envOf({...court,enemies:[v]});
    expect(envOf({...court,enemies:[]}).kneeling).toBeUndefined();
    expect(envOf({...court,enemies:[{...v,state:'stagger'}]}).kneeling).toBeUndefined();
    for(const [i,p] of ps.entries()){
      Object.assign(p,{x:0,y:center+160});
      let nearest=Infinity;
      for(let tick=1;tick<=104;tick++){
        stepPlayer(p,input({my:-1,seq:tick}),env);
        nearest=Math.min(nearest,Math.hypot(p.x-v.x,p.y-v.y));
      }
      expect(nearest).toBeGreaterThan(43.9);
      expect(p.y).toBeLessThan(v.y-84);
      expect(p.x*(i?-1:1)).toBeGreaterThan(43.9);
    }
  }
});

test('the finishing lunge recovers a boot length at a time even at the edge of the court',()=>{
  const {w,ps:[player]}=party('nightforge',['kaito']);
  const p=player!;
  let minGap=Infinity,maxStep=0,outer=0;
  for(const radius of [0,550,581,592])for(let i=0;i<12;i++)for(const d of [0,17,50,92]){
    const a=i*Math.PI/6;
    const x=radius*Math.sin(a),y=radius*Math.cos(a)-1500;
    const at={x,y,kind:'tessaly',state:'dead'} as const;
    const env=envOf({...w,active:-1,done:15,enemies:[at]});
    const step=Math.min(d,598-radius);
    Object.assign(p,{x:x+Math.sin(a)*step,y:y+Math.cos(a)*step,state:'heavy',t:18,dx:-Math.sin(a),dy:-Math.cos(a),kx:0,ky:0});
    for(let tick=0;tick<60;tick++){
      const [u,v]=[p.x,p.y];
      stepPlayer(p,input({seq:tick}),env);
      maxStep=Math.max(maxStep,Math.hypot(p.x-u,p.y-v));
      outer=Math.max(outer,Math.hypot(p.x,p.y+1500));
    }
    minGap=Math.min(minGap,Math.hypot(p.x-x,p.y-y));
  }
  expect(maxStep).toBeLessThan(3.55);
  expect(minGap).toBeGreaterThan(DUEL_SPACE-.1);
  expect(outer).toBeLessThan(598.01);
});

test('court cameras keep both silhouettes apart and stay clear of the north grille',()=>{
  const room={x:0,y:-1500,r:620};
  let shotCount=0,central=0,blocked=0,least=1;
  for(const r of [0,250,475,576])for(let i=0;i<36;i++)for(let j=0;j<36;j++) {
    const a=i*Math.PI/18,b=j*Math.PI/18;
    const v={x:r*Math.cos(a),y:room.y+r*Math.sin(a)};
    const p={x:v.x+DUEL_SPACE*Math.cos(b),y:v.y+DUEL_SPACE*Math.sin(b)};
    if(Math.hypot(p.x,p.y-room.y)>598)continue;
    const end=courtAngle(v,p,room);
    if(end===null)continue;
    shotCount++;
    if(!r)central++;
    least=Math.min(least,Math.abs(Math.cos(b+end)));
    for(let k=0;k<=40;k++){
      const angle=end*k/40;
      const d=235+.82*DUEL_SPACE*Math.abs(Math.sin(b+angle));
      const x=(p.x+v.x)*.5+d*Math.sin(angle);
      const z=(p.y+v.y)*.5-room.y+d*Math.cos(angle);
      if(z<-120 && Math.hypot(x,z)>room.r)blocked++;
    }
  }
  expect(central).toBe(36**2);
  expect(shotCount).toBeGreaterThan(3100);
  expect(least).toBeGreaterThan(.81);
  expect(blocked).toBe(0);
});
