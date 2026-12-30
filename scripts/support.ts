/** Fly a counterattack with the real mouse controls. The hostile shot is
 * placed inside the screen to make timing independent of host load. */
import { continueVoyage } from './depart.ts';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const origin=process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const errors:string[]=[];
try {
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  page.on('pageerror',e=>{ errors.push(e.message); console.error(e.stack); });
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.addInitScript(()=>localStorage.setItem('orihime:voyage', JSON.stringify({done:['saturn','mars','harbor']})));
  await page.goto(origin);
  const shot=(name:string)=>page.screenshot({path:join(import.meta.dirname,'../shots/wing-'+name+'.png')});
  await continueVoyage(page);
  await page.waitForFunction(()=> (window as any).orihime.view()?.stage==='orihime');
  await page.evaluate(async()=>{
    const { loadStage }=await import('/src/sim/world.ts' as string);
    const w=(window as any).orihime.session().debugWorld;
    loadStage(w,'saturn');
    w.sortie.signals=1;
    w.sortie.calls[0].left=0;
  });
  await page.waitForFunction(()=> (window as any).orihime.view()?.active===0);
  await page.waitForTimeout(1200);
  await page.evaluate(async()=>{
    const {spawnEnemy}=await import('/src/sim/world.ts' as string);
    const o=(window as any).orihime;
    const w=o.session().debugWorld;
    w.enemies=[];
    w.shots=[];
    const p=w.players[0];
    const e=spawnEnemy(w,'platform',p.x+396,p.y,0);
    Object.assign(e,{hp:900,maxHp:900,state:'stalk',pause:300});
    (window as any).probe=e;
    const s=o.session();
    const live=s.view.bind(s);
    s.view=(alpha:number)=>{
      const v=live(alpha);
      if(v?.sortie.support[p.id]?.flight) {
        (window as any).pass ??= structuredClone(v);
        (window as any).passFrames ??= {};
        const f=v.sortie.support[p.id].flight;
        (window as any).passFrames[Math.round(f.age)]=structuredClone(v);
      }
      return (window as any).frozen ?? v;
    };
  });
  const target=await page.evaluate(()=>{
    const e=(window as any).probe;
    return (window as any).orihime.renderer.toScreen(e.x,e.y);
  });
  await page.mouse.move(target.x,target.y);
  await shot('ready');
  await page.evaluate(async()=>{
    const {shoot,stepShot}=await import('/src/sim/combat.ts' as string);
    const w=(window as any).orihime.session().debugWorld;
    const p=w.players[0];
    Object.assign(p,{state:'parry',t:3});
    shoot(w,(window as any).probe,Math.PI,200,{x:p.x+120,y:p.y});
    stepShot(w,w.shots.at(-1));
  });
  await page.waitForSelector('.wing-meter.armed',{timeout:7000});
  await shot('mark');
  await page.mouse.down();
  await page.waitForFunction(()=>(window as any).pass,undefined,{timeout:5500});
  await page.mouse.up();
  await page.waitForFunction(()=>Object.keys((window as any).passFrames).some(k=>Number(k)>54),undefined,{timeout:8000});
  const result=await page.evaluate(()=>{
    const v=(window as any).pass;
    const id=v.players[0].id;
    const wing=v.sortie.support[id];
    const e=(window as any).probe;
    const keys=Object.keys((window as any).passFrames).map(Number).sort((a,b)=>Math.abs(a-25)-Math.abs(b-25));
    (window as any).frozen=(window as any).passFrames[keys[0]!];
    return {name:wing.flight.name, flybys:v.sortie.flybys, damage:900-e.hp, count:keys.length};
  });
  assert.equal(result.flybys,1);
  assert.equal(result.name,'Kestrel 04');
  assert.ok(result.damage>60);
  console.log(result);
  await page.waitForTimeout(240);
  await shot('flight');
  await page.evaluate(()=>{
    const v=(window as any).frozen;
    const flight=v.sortie.support[v.players[0].id].flight;
    flight.rank=6;
    flight.age=28;
  });
  await page.waitForTimeout(180);
  await shot('gold');
  for(const [width,height] of [[390,780],[850,390],[1440,810]] as const){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{
      const v=(window as any).frozen;
      const seat=v.sortie.support[v.players[0].id];
      delete seat.flight;
      seat.cooldown=0;
      seat.window=94;
      document.documentElement.classList.add('thumbs');
    });
    await page.waitForTimeout(220);
    await shot(String(width));
    const clip=await page.locator('.wing-meter').first().evaluate(el=>el.scrollWidth-el.clientWidth);
    assert.ok(clip<=1);
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
