/** Verify branching dialogue, audio/UI state, local seats and all five environmental inserts. */
import { continueVoyage } from './depart.ts';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
try {
  const page=await browser.newPage({viewport:{width:1536,height:864}});
  page.on('pageerror',e=>{console.error(e); errors.push(e.message);});
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.addInitScript(()=>{
    localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor'],difficulty:1,loop:0}));
    const pad={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    (window as any).pad=pad;
    navigator.getGamepads=()=>[pad] as any;
  });
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  const shot=async (tag:string,ms=380)=>{
    await page.waitForTimeout(ms);
    await page.screenshot({path:join(import.meta.dirname,'../shots',`dialogue-${tag}.png`)});
    assert(await page.locator('.talk .lines').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'clipped line '+tag);
  };
  const near=async (name:string,seat=0)=>{
    await page.evaluate(async ([name,seat])=>{
      const {STAGES}=await import('/src/sim/stages.ts' as string);
      const s=STAGES.orihime.spots.find((s:any)=>s.who===name||s.look===name);
      const o=(window as any).orihime.session();
      const p=o.debugWorld.players.find((p:any)=>p.id===o.locals[seat].pid);
      Object.assign(p,{x:s.x-26,y:s.y+50});
    },[name,seat] as const);
    await page.waitForTimeout(390);
  };
  const key=async(code:string)=>{
    await page.keyboard.down(code);
    await page.waitForTimeout(100);
    await page.keyboard.up(code);
    await page.waitForTimeout(100);
  };
  const tap=async (index:number)=>{
    for(const pressed of [true,false]) {
      await page.evaluate(({index,pressed})=>Object.assign((window as any).pad.buttons[index],{pressed,value:+pressed}),{index,pressed});
      await page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    }
  };
  const next=page.locator('.talk .on');
  const told=(id:string)=>page.evaluate(id=>(window as any).orihime.view().campaign.told[id],id);
  const name=()=>page.locator('.talk h2').innerText();
  const who=async (id:string)=>{
    await near(id);
    await key('e');
    await page.waitForSelector('.talk.solo');
  };
  const tool=(name:string)=>page.locator('.talk').getByRole('button',{name,exact:true});
  await continueVoyage(page);
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await page.waitForTimeout(1100);
  await who('maro');
  await shot('welcome',760);
  assert.equal(await name(),'Captain Maro');
  const clock=()=>page.evaluate(()=>(window as any).orihime.talk.t as number);
  const before=await clock();
  await tool('Replay').click();
  assert.ok((await clock())<before);
  await page.keyboard.press('Escape');
  assert.equal(await told('maro1'),undefined);
  await who('maro');
  await tool('Auto').click();
  await page.waitForFunction(()=>(window as any).orihime.talk.at===1);
  for(let i=0;i<2;i++) {
    await page.waitForTimeout(400);
    await next.click();
  }
  await page.waitForSelector('.talk .reply');
  await page.waitForTimeout(850);
  assert.equal(await page.locator('.talk .reply').count(),2);
  await tool('Auto').click();
  await tool('Replay').click();
  assert.equal(await page.locator('.talk .reply').count(),2);
  await key('s');
  assert.match(await page.locator('.talk .reply.main').innerText(),/We are ready/);
  for(const [width,height] of [[320,568],[390,844],[844,390],[1536,864]] as const) {
    await page.setViewportSize({width,height});
    await shot('answer-'+width);
    const box=await page.locator('.talk .reply').last().boundingBox();
    const area=await page.locator('.talk .lines').boundingBox();
    assert(box && area && box.y+box.height<=Math.min(height,area.y+area.height)+1,'reply below the fold at '+width);
  }
  await key('e');
  await shot('reaction');
  assert.match(await page.locator('.talk p').innerText(),/Nobody is ready/);
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>(window as any).orihime.view().campaign.told.maro1===1);
  for (const id of ['wall','window','board','wings','pip','ilma','mira','reyes','juno']) {
    await who(id);
    await shot(id,830);
    if(id==='wall') {
      await next.click();
      await page.waitForFunction(()=>(window as any).orihime.view().campaign.told.wall1===0);
      await page.evaluate(()=>(window as any).orihime.session().debugWorld.campaign.done.push('penelope'));
      await who(id);
      await shot('home');
      assert.match(await page.locator('.talk p').innerText(),/moved/);
    }
    await tool('Leave').click();
  }
  await tap(9);
  await page.waitForFunction(()=>(window as any).orihime.view().players.length===2);
  await near('juno',1);
  await tap(12);
  await page.waitForSelector('.talk:not(.solo)');
  assert.equal(await name(),'Juno Okafor');
  for(let i=0;i<2;i++) {await page.waitForTimeout(460);await tap(0);}
  await page.waitForSelector('.talk .reply');
  await tap(13);
  assert.equal(await page.locator('.talk .reply').count(),2);
  assert(await page.locator('.talk .reply').last().evaluate(e=>e.classList.contains('main')));
  await shot('couch');
  await tap(0);
  await page.waitForTimeout(450);
  await tap(0);
  await page.waitForFunction(()=>(window as any).orihime.view().campaign.told.juno1===1);
  assert.deepEqual(errors,[]);
  console.log('Branch and save, replay, auto, cancel, all four rooms and return, gamepad in a second seat passed.');
} finally { await browser.close(); }
