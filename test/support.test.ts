import { expect, test } from 'vitest';
import { snapshot } from '../src/net/room.ts';
import { hitPlayer, resolvePlayer, shoot, stepPending, stepShot, stepSupport } from '../src/sim/combat.ts';
import { swingOf } from '../src/sim/data.ts';
import { extract, SIGNALS, type Mission } from '../src/sim/rescue.ts';
import { ALL_CREWS, COUNTER_TIME, OVERHEAD, recovered, wingRank, wingSize, wingWait } from '../src/sim/support.ts';
import { loadStage, parkPlayer, playScenes, spawnEnemy } from '../src/sim/world.ts';
import { party, run } from './helpers.ts';

const hit = { damage:8, knock:0, parryable:true, enemy:0, x:25, y:0 };

function sortie() {
  const {w,ps} = party('harbor',['juno','reyes']);
  w.enemies=[];
  const p=ps[0]!, q=ps[1]!;
  Object.assign(p,{x:0,y:0,dx:1,dy:0,iframes:0});
  const e=spawnEnemy(w,'shield',56,0,0);
  e.state='stalk';
  const defence=()=>{
    Object.assign(p,{state:'dodge',t:4});
    hitPlayer(w,p,hit);
  };
  const counter=()=>{
    Object.assign(p,{state:'attack',swing:p.swing+1});
    p.t=swingOf(p).windup;
    resolvePlayer(w,p);
  };
  const advance=(ticks:number)=>{ for(let i=0;i<ticks;i++) stepSupport(w); };
  return {w,p,q,e,defence,counter,advance};
}

test('a live rescue unlocks support, never counts twice, and is recorded on extraction',()=>{
  const {w,p,defence} = sortie();
  defence();
  expect(w.sortie.support[p.id]).toBeUndefined();
  w.sortie.signals=2;
  defence();
  expect(w.sortie.support[p.id]?.window).toEqual(COUNTER_TIME);
  expect(wingSize(w.campaign.records,w.stage,2)).toEqual(1);
  extract(w);
  expect(wingSize(w.campaign.records,w.stage,2)).toEqual(1);
  expect(wingSize(w.campaign.records,w.stage,3)).toEqual(2);
  loadStage(w,'saturn');
  expect(w.sortie.support).toEqual({});
  expect(wingSize(w.campaign.records,w.stage,2)).toBe(2);
});

test('counter windows cannot be extended by standing in a beam and only one wing answers a multi-hit swing',()=>{
  const {w,p,q,e,defence,counter,advance}=sortie();
  w.sortie.signals=1;
  const other=spawnEnemy(w,'lancer',59,21,0);
  other.state='stalk';
  defence();
  advance(12);
  defence();
  expect(w.sortie.support[p.id]?.window).toEqual(COUNTER_TIME-12);
  expect(w.sortie.support[q.id]).toBeUndefined();
  expect(w.events.filter(e=>e.e==='cover')).toHaveLength(1);
  counter();
  const seat=w.sortie.support[p.id]!;
  expect(seat.flight).toMatchObject({target:e.id,age:0,rank:1,name:'Ice tug 03'});
  expect(snapshot(w).sortie.flybys).toBe(1);
  const hp=e.hp;
  e.x+=47;
  advance(OVERHEAD-1);
  expect(e.hp).toBe(hp);
  expect(seat.flight?.x).toBe(e.x);
  advance(1);
  expect(e.hp).toBeLessThan(hp);
  expect(w.events.filter(e=>e.e==='flyby')).toHaveLength(1);
  defence();
  expect(seat.window).toBe(0);
  advance(wingWait(1)-OVERHEAD);
  expect(seat.flight).toBeUndefined();
  defence();
  expect(w.sortie.support[p.id]?.window).toBe(COUNTER_TIME);
});

test('a genuine defence counts in the grace period, charge expires, films stop the clock',()=>{
  const {w,p,advance,counter}=sortie();
  w.sortie.signals=1;
  p.grace=4;
  hitPlayer(w,p,hit);
  expect(p.pending).toBeTruthy();
  p.state='parry';
  p.t=1;
  stepPending(w,p);
  expect(p.pending).toBeNull();
  playScenes(w,['alone'],null);
  run(w,40);
  expect(w.sortie.support[p.id]?.window).toBe(COUNTER_TIME);
  w.scene=null;
  advance(COUNTER_TIME);
  counter();
  expect(w.sortie.flybys).toBe(0);
});

test('the screen opens a window, but returned fire and earlier projectiles cannot spend it',()=>{
  const {w,ps}=party('saturn',['kaito']);
  const p=ps[0]!;
  w.sortie.signals=1;
  w.enemies=[];
  Object.assign(p,{x:0,y:0,t:3,state:'parry'});
  const e=spawnEnemy(w,'bomber',126,0,0);
  shoot(w,e,Math.PI,1100);
  const bolt=w.shots[0]!;
  expect(stepShot(w,bolt)).toBe(true);
  expect(bolt.owner).toBe(p.id);
  expect(w.sortie.support[p.id]?.window).toBe(COUNTER_TIME);
  stepShot(w,bolt);
  expect(w.sortie.flybys).toBe(0);
  shoot(w,e,0,12,{owner:p.id});
  stepShot(w,w.shots.at(-1)!);
  expect(w.sortie.flybys).toBe(1);
  parkPlayer(w,p.id);
  expect(w.sortie.support[p.id]).toBeUndefined();
});

test('paired pass uses actual roster, clears only hostile shots and helps standing allies',()=>{
  const {w,q,e,defence,counter,advance}=sortie();
  for(const id of Object.keys(SIGNALS) as Mission[]) w.campaign.records[id]={stars:3,signals:3,clears:1,ticks:600};
  expect(recovered(w.campaign.records)).toBe(ALL_CREWS);
  expect([0,1,3,4,8,14,20,26].map(wingRank)).toEqual([0,1,1,2,3,4,5,6]);
  expect(wingWait(3)).toBe(480);
  const asleep=spawnEnemy(w,'trooper',9,74,0);
  q.hp=12;
  shoot(w,e,0,100);
  shoot(w,e,0,100,{owner:q.id});
  shoot(w,e,0,100,{ox:390});
  defence();
  counter();
  e.hp=0;
  advance(OVERHEAD);
  expect(w.shots.map(b=>b.owner)).toEqual([q.id,0]);
  expect(asleep.hp).toEqual(asleep.maxHp);
  expect(q.hp).toBe(12+Math.round(q.d.maxHp*.05));
  expect(q.meter).toBe(8);
});
