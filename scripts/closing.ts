/** Gate departure, full closing film, campaign persistence and the archive.
 * The fixture skips combat but uses the regular extraction and vote. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { SIGNALS, type Mission } from '../src/sim/rescue.ts';
import pkg from '../package.json' with {type:'json'};

const browser = await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const sizes = { pc:[1600,900], wide:[2320,935], tall:[390,844], touch:[844,390] } as const;
try {
  const errors:string[]=[];
  const p=await browser.newPage({viewport:{width:1600,height:900}});
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url());});
  const shot=async(tag:string)=>p.screenshot({path:join(import.meta.dirname,'../shots',`closing-${tag}.png`)});
  const route=Object.keys(SIGNALS) as Mission[];
  const saved=route.filter(id=>id!=='gate');
  const seed={done:saved,seen:['gateIn'],records:Object.fromEntries(saved.map(q=>[q,{stars:3,signals:3,clears:1,ticks:14208}]))};
  const names=route.flatMap(id=>SIGNALS[id].map(q=>q.name));
  const open=()=>p.waitForFunction(()=>!!(window as any).orihime?.menu);
  const play=(id:string)=>p.waitForFunction(id=>{
    const c=(window as any).orihime.cinema;
    return c.playing===id&&c.t>.6;
  },id);
  await p.addInitScript(()=>{
    const start=AudioBufferSourceNode.prototype.start;
    (window as any).scores=[];
    AudioBufferSourceNode.prototype.start=function(...args:any[]){
      if(Math.abs((this.buffer?.duration??0)-76)<.015) (window as any).scores.push({loop:this.loop,offset:args[1]??0,time:this.context.currentTime});
      return start.apply(this,args as []);
    };
  });
  await p.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await open();
  await p.evaluate(seed=>localStorage.setItem('orihime:voyage',JSON.stringify(seed)),seed);
  await p.reload();
  await continueVoyage(p);
  await p.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await p.keyboard.press('NumpadEnter');
  await p.waitForFunction(()=>(window as any).orihime.view().players.length===2);
  await p.evaluate(async()=>{
    const w=(window as any).orihime.session().debugWorld;
    const {loadStage}=await import('/src/sim/world.ts' as string);
    const {STAGES}=await import('/src/sim/stages.ts' as string);
    loadStage(w,'gate');
    Object.assign(w,{active:-1,done:7,complete:true});
    w.sortie.signals=3;
    w.sortie.ticks=16442;
    for (const player of w.players) Object.assign(player,STAGES.gate.exits[0],{vx:0,vy:0});
  });
  for(const id of ['gateOut','crossing']) {
    await play(id);
    if (id === 'crossing') {
      const title = await p.locator('#film .masthead em').textContent();
      assert.match(title ?? '', /^Act IIIThe Last Star$/);
    }
    await p.keyboard.press('Escape');
  }
  await play('afterglow');
  const initial=await p.evaluate(()=>{
    const {orihime:{cinema},scores}=window as any;
    return {score:cinema.score,loops:scores,players:(window as any).orihime.view().players.length};
  });
  assert.equal(initial.score,'afterglow');
  assert.equal(initial.players,2);
  assert.equal(initial.loops.length,1);
  assert.equal(initial.loops[0].loop,false);
  assert(initial.loops[0].offset<.2);
  console.log('First clear, both seats, full score',initial);
  const wait=(sec:number)=>p.waitForFunction(t=>(window as any).orihime.cinema.t>=t,sec,{timeout:96000});
  const tally=()=>p.evaluate(()=>{
    const film=(window as any).orihime.cinema;
    return {names:film.set.scene.children.find((o:any)=>o.name.startsWith('Crews • '))?.name.slice(8).split(', '),
      gold:film.set.scene.children.filter((o:any)=>o.name==='Kite • Gold flight').length};
  });
  if(!process.env.FAST) {
    await wait(9.4); await shot('laugh');
    await wait(50.9); await shot('formation');
    assert.equal((await tally()).gold,7);
    await wait(58); await shot('rescues');
    assert.deepEqual((await tally()).names,names);
    await wait(65.2); await shot('watch');
    await wait(73.4); await shot('title');
  } else await p.keyboard.press('Escape');
  await p.waitForSelector('.roll-call:not([hidden])');
  const save=await p.evaluate(()=>JSON.parse(localStorage.getItem('orihime:voyage')!));
  assert(save.seen.includes('afterglow')&&save.done.includes('gate'));
  assert.equal(save.records.gate.signals,3);
  assert.equal(Object.keys(save.records).length,13);
  assert.match(await p.locator('.roll-call .logline').textContent() ?? '', /^Act III complete/);
  await p.locator('.roll-call .continue').click();
  await p.waitForFunction(()=>(window as any).orihime.view().scene?.ready.length===1);
  await p.keyboard.press('NumpadEnter');
  await p.waitForFunction(()=>(window as any).orihime.view().stage==='orihime');
  console.log('End film → rescue report → ship, all records saved');
  for(const legacy of [false,true]) {
    if(legacy) await p.evaluate(()=>localStorage.setItem('orihime:voyage',JSON.stringify({done:['harbor','gate'],seen:['crossing']})));
    // Pagehide flushes the live session and stamps its final save time.
    // Compare the entire log across the archive session, after that flush.
    await p.reload();
    const before=await p.evaluate(()=>localStorage.getItem('orihime:voyage'));
    await p.getByRole('button',{name:'Film archive'}).click();
    await p.locator('[data-film=afterglow][aria-pressed=true]').waitFor();
    if(!legacy) { await p.waitForTimeout(330); await shot('archive'); }
    await p.locator('.play-reel').click();
    await play('afterglow');
    await p.keyboard.press('p');
    const seek=async(time:number)=>{
      await p.locator('.film-meter input').evaluate((range:HTMLInputElement,t)=>{
        range.valueAsNumber=t;
        range.dispatchEvent(new Event('input',{bubbles:true}));
      },time);
      await wait(time-.01);
      await p.waitForFunction(t=>Math.abs((window as any).orihime.cinema.t-t)<.01,time);
    };
    await seek(58.28);
    if(legacy) {
      assert.deepEqual((await tally()).names,['']);
      await shot('no-log');
    }else{
      assert.deepEqual((await tally()).names,names);
      await shot('ledger');
      await seek(51.69);
      assert.equal((await tally()).gold,7);
      await shot('salute');
      await seek(8.6);
      for(const [key,[width,height]] of Object.entries(sizes)){
        await p.setViewportSize({width,height});
        await p.waitForTimeout(297);
        await shot(key);
        assert(await p.locator('.cinema').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      }
      await p.setViewportSize({width:1600,height:900});
    }
    await p.keyboard.press('Escape');
    await p.locator('.film-archive').waitFor();
    assert.equal(await p.evaluate(()=>localStorage.getItem('orihime:voyage')),before);
  }
  assert.deepEqual(errors,[]);
  console.log('Archive and pre-film save, count and every identity, pause, reverse seek, camera framing, no save changes');
} finally {
  await browser.close();
}
