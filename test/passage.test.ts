import { expect, test } from 'vitest';
import { talkFor } from '../src/sim/errands.ts';
import { cleanCampaign } from '../src/net/protocol.ts';
import { act, loadStage, playScenes } from '../src/sim/world.ts';
import { BLUE_SIGNAL, RED_SIGNAL, ESCORT, RAIL, newPassage, railBeat, stepPassage } from '../src/sim/passage.ts';
import { MAINS, TUG, TRANSFER_TICKS, reliefCells, terminal } from '../src/sim/relief.ts';
import { Btn, type HeroId } from '../src/sim/types.ts';
import { chapterCampaign, startChapter } from '../src/client/chapter.ts';
import { enter, input, party, run } from './helpers.ts';
import { crossing } from './formation.ts';

test.each([0,1,2])('the Mars brake, winch, two knocks and escort all work at rank %i',difficulty=>{
  const heroes:HeroId[]=['kaito','mira','reyes','juno'];
  for(const n of [1,2,4]){
    const {w,ps}=party('orihime',heroes.slice(0,n),chapterCampaign(difficulty));
    startChapter(w,'history');
    expect([w.scene!.id,...w.scene!.queue]).toEqual([...RED_SIGNAL,...BLUE_SIGNAL,'forgeIn']);
    const visited=new Set<string>();
    const flight=ps.map(p=>[p.x,p.y,p.hp]);
    let knocks=false;
    for(let i=0;i<5700&&w.scene;i++){
      const {id,passage}=w.scene;
      if(passage){
        visited.add(id+passage.phase);
        if(id==='redRun'&&passage.progress&&passage.phase===2&&railBeat(passage)>=RAIL.second)knocks=true;
      }else for(const p of ps)act(w,p.id,{a:'ready',scene:id});
      run(w,1,p=>passage?crossing(passage,p.id,difficulty):{});
      if(w.scene?.passage&&w.scene.passage.restarts)throw Error('Unexpected retry at '+i);
      if(w.scene&&w.stage==='orihime'&&i%1000===0)expect(ps.map(p=>[p.x,p.y,p.hp])).toEqual(flight);
    }
    expect([...visited]).toEqual(['redRun0','redRun1','redRun2','redRun3','blueRun0','blueRun1','blueRun2','blueRun3']);
    expect(knocks).toBe(true);
    expect(w.stage).toBe('nightforge');
    expect(w.campaign.convoy).toBe(3);
  }
});
test('a cleared battery leads to the train and a cleared storm to the ferry, then the original room resumes',()=>{
  for(const stage of ['mars','jupiter'] as const){
    const {w,ps}=party(stage,['kaito','juno'],{seen:['passengerList']});
    const index=stage==='mars'?1:0;
    enter(w,index);
    run(w,1);
    w.enemies=[];
    w.wave=40;
    run(w,1);
    const signals=stage==='mars'?RED_SIGNAL:BLUE_SIGNAL;
    expect([w.scene!.id,...w.scene!.queue]).toEqual(signals);
    const before=w.sortie.ticks;
    for(const scene of signals){
      act(w,ps[0]!.id,{a:'ready',scene});
      run(w,2);
      expect(w.scene!.id).toBe(scene);
      act(w,ps[1]!.id,{a:'ready',scene});
      run(w,1);
    }
    expect(w.scene).toBeNull();
    expect(w.stage).toBe(stage);
    expect(w.sortie.ticks).toBe(before);
    expect(w.campaign.convoy??0).toBe(0);
  }
});
test('a legacy voyage meets Vane before entering the duel, a returning crew keeps its best crossing',()=>{
  const {w,ps}=party('orihime',['kaito'],chapterCampaign(1));
  expect(act(w,ps[0]!.id,{a:'travel',to:'nightforge'})).toBeNull();
  expect(w.scene!.queue.slice(-7)).toEqual([...RED_SIGNAL,...BLUE_SIGNAL,'forgeIn']);
  w.campaign.convoy=3;
  playScenes(w,['blueRun'],null);
  act(w,ps[0]!.id,{a:'ready',scene:'blueRun'});
  run(w,1);
  expect(w.campaign.convoy).toBe(3);
});
test('no unattended finish, scene timeout, free batteries or air walking',()=>{
  const team=[{id:0,hero:'mira' as const}];
  for(const kind of ['redRun','blueRun'] as const){
    const p=newPassage(kind);
    for(let n=0;n<9000;n++)stepPassage(p,team,new Map([[0,[input({mx:1})]]]));
    expect(p.complete).toBe(0);
    expect(p.saves).toBe(0);
    if(kind==='redRun')expect(p.crew[0]!.x).toBeLessThanOrEqual(RAIL.gaps[0]-RAIL.edge);
    else expect(p.heat).toBeLessThan(ESCORT.safe);
  }
});
test('an early launch brings a spare cell and relief powers the settlement only once per visit',()=>{
  const {w,ps:[p]}=party('harbor',['kaito'],{seen:['passengerList'],convoy:3});
  const use=(frames=TRANSFER_TICKS)=>run(w,frames,()=>({buttons:Btn.Interact}));
  w.enemies=[];
  w.done=1;
  expect(terminal(w)).toBe(TUG);
  use();
  expect(w.campaign.tug).toBeUndefined();
  run(w,1);
  Object.assign(p!,{x:0,y:TUG.y});
  use();
  expect(w.campaign.tug).toBe(true);
  expect(w.events.some(e=>e.e==='radio'&&e.id==='rescueTug')).toBe(true);
  expect(reliefCells(cleanCampaign(w.campaign))).toBe(4);
  expect(terminal(w)).toBeUndefined();
  loadStage(w,'nightforge');
  w.enemies=[];
  w.done=7;
  expect(terminal(w)).toBe(MAINS);
  Object.assign(p!,{x:0,y:MAINS.y,prevButtons:0});
  use(TRANSFER_TICKS-1);
  expect(w.sortie.bank).toBeUndefined();
  run(w,1,()=>({buttons:Btn.Interact,mx:-1}));
  expect(w.sortie.transfer).toBeUndefined();
  expect(w.sortie.bank).toBeUndefined();
  use();
  expect(terminal(w)).toBeUndefined();
  expect(w.sortie.bank).toBe(-1);
  expect(cleanCampaign(w.campaign).districts).toBe(4);
  enter(w,3);
  run(w,1);
  expect(w.sortie.bank).toBe(-1);
});
test('keeping the batteries spends a finite shared reserve in the court',()=>{
  const {w,ps}=party('nightforge',['kaito','juno'],{convoy:2});
  enter(w,3);
  run(w,1);
  expect(w.sortie.bank).toBe(2);
  while(w.scene){
    for(const p of ps)act(w,p.id,{a:'ready',scene:w.scene.id});
    run(w,1);
  }
  const p=ps[1]!;
  for(let n=1;n>=0;n--){
    p.hp=3;
    run(w,1);
    expect(p.hp).toBeGreaterThan(3);
    expect(w.sortie.bank).toBe(n);
  }
  p.hp=3;
  run(w,1);
  expect(p.hp).toBe(3);
});

test('Kaito comments on the truce only between the relevant encounters, including older saves',()=>{
  const {w}=party('orihime',['kaito'],{done:['harbor']});
  const c=w.campaign,ask=()=>talkFor(c,{who:'kaito'});
  expect(ask()).not.toBe('passengerCopy');
  c.seen.push('passengerList');
  expect(ask()).toBe('passengerCopy');
  c.done.push('jupiter');
  expect(ask()).not.toBe('passengerCopy');
  expect(ask()).not.toBe('manifests');
  c.seen.push('inTow');
  expect(ask()).toBe('manifests');
  c.done.push('nightforge');
  expect(ask()).not.toBe('manifests');
});
test('a reunion gives both pilots a vote on each scene and does not repeat on a retry',()=>{
  for(const history of [true,false]){
    const {w,ps}=party('nightforge',['kaito','juno'],{seen:history?['passengerList','inTow']:[]});
    enter(w,3);
    run(w,1);
    for(const scene of history?['atGate','firstCut'] as const:['firstCut'] as const){
      expect(w.scene?.id).toBe(scene);
      act(w,ps[0]!.id,{a:'ready',scene});
      run(w,2);
      expect(w.scene?.id).toBe(scene);
      act(w,ps[1]!.id,{a:'ready',scene});
      run(w,1);
    }
    expect(w.scene).toBeNull();
    expect(w.introduced&8).toBe(8);
    w.active=-1;
    enter(w,3);
    run(w,1);
    expect(w.scene).toBeNull();
  }
});
