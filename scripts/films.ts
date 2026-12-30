/** Verify local pause, unlocked films, audio suspension, seeking and return-to-list on the GPU. */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { NIGHT, PIER } from '../src/story/nightforge.ts';
import { REELS } from '../src/story/films.ts';
import pkg from '../package.json' with {type:'json'};

const browser = await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors: string[] = [];
try {
  const page = await browser.newPage({viewport:{width:1536,height:864}});
  page.on('pageerror',err => {console.log(String(err)); errors.push(String(err));});
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  page.setDefaultTimeout(24000);
  const url = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
  const shot = async (tag:string,ms=240) => {
    await page.waitForTimeout(ms);
    await page.screenshot({path:join(import.meta.dirname,'../shots',`film-${tag}.png`)});
  };
  await page.addInitScript(()=>{
    const ctx=window.AudioContext;
    window.AudioContext = class extends ctx {
      constructor(opts?:AudioContextOptions) {super(opts); (window as any).sound = this;}
    };
  });
  await page.goto(url);
  const live = async()=>page.evaluate(()=>{
    const {sound,orihime:{cinema,view}}=window as any;
    return {t:cinema.t as number,paused:cinema.paused as boolean,sound:sound?.currentTime as number,state:sound?.state as string,tick:view()?.scene?.t as number};
  });
  const wait = (t:number)=>page.waitForFunction(time=>(window as any).orihime.cinema.t > time,t);
  const btn = (name:string)=>page.getByRole('button',{name,exact:true});
  await btn('New voyage').click();
  await btn('Begin voyage').click();
  await wait(2.6);
  await page.keyboard.press('p');
  await page.waitForTimeout(200);
  const start = await live();
  assert(start.tick>0 && start.paused && start.state==='suspended');
  assert(!(await page.locator('.film-meter input').isVisible()));
  await page.keyboard.press('s');
  assert(!(await page.locator('.film-scenes,.scene-index').first().isVisible()));
  await shot('voyage');
  const end = await live();
  assert.deepEqual(start,end,'pause holds the room, the audio and the projection');
  await page.keyboard.press('p');
  await wait(start.t+.26);
  assert.equal((await live()).state,'running');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!(window as any).orihime.view()?.scene);
  const available = REELS.slice(0,-4);
  await page.addInitScript(ids=>localStorage.setItem('orihime:voyage',JSON.stringify({seen:ids, done:['saturn','mars','harbor']})),available);
  await page.reload();
  await btn('Film archive').click();
  const save = await page.evaluate(()=>localStorage.getItem('orihime:voyage'));
  assert.equal(await page.locator('.reel-entry').count(),available.length);
  assert.equal(await page.locator('[data-film=secretBox]').count(),0);
  await page.locator('[data-film=message]').click();
  await page.locator('[data-film=message][aria-pressed=true]').waitFor();
  await shot('archive');
  for(const [width,height,name] of [[390,844,'up'],[852,393,'side'],[320,568,'small'],[1536,864,'pc']] as const) {
    await page.setViewportSize({width,height});
    await page.locator('[data-film=message]').scrollIntoViewIfNeeded();
    if(name!=='pc') await shot('archive-'+name);
    assert(await page.locator('.film-archive').evaluate(e=>e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight));
  }
  await page.keyboard.press('PageUp');
  assert.equal(await page.locator('.reel-entry[aria-pressed=true]').getAttribute('data-film'),'marsContact');
  await page.keyboard.press('Enter');
  await wait(.42);
  await btn('Pause film').click();
  await page.waitForFunction(()=>(window as any).sound.state==='suspended');
  const held=await live();
  await page.keyboard.press('ArrowRight');
  await wait(held.t+4.8);
  assert(Math.abs((await live()).t-held.t-5)<.01);
  await btn('Film subtitles, Standard').click();
  await btn('Film subtitles, Large').click();
  assert.equal(await page.locator('html').getAttribute('data-subtitles'),'Off');
  await page.keyboard.press('c');
  await shot('held');
  assert.equal((await live()).sound,held.sound);
  await page.keyboard.press('Escape');
  await page.locator('.film-archive').waitFor();
  assert.equal(await page.locator(':focus').getAttribute('data-film'),'marsContact');
  // Scrub backwards from the letter to Vane's memory and the gate.
  // The hand, brake and ship are posed from the same clock across inserts.
  await page.locator('[data-film=forgeOut]').click();
  await page.locator('.play-reel').click();
  await wait(.25);
  await page.keyboard.press('p');
  await page.waitForFunction(()=>(window as any).sound.state==='suspended');
  const beforePier=(await live()).sound;
  await page.keyboard.press('s');
  const picker = page.getByRole('dialog',{name:'Keep My Place scenes'});
  const still = picker.locator('.scene-frame img');
  const pad = async (key:string)=>page.evaluate(k=>(window as any).orihime.cinema.deck.pad({[k]:true}),key);
  await picker.waitFor();
  assert.equal(await picker.locator('.scene-choice').count(),18);
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await picker.locator('.scene-frame img[src*="forgeOut-14."]').waitFor();
  assert.equal(await picker.locator('h3').textContent(),'First light');
  await shot('index');
  assert(await picker.evaluate(e=>getComputedStyle(e).opacity==='1'),'scene index visible during pause');
  assert(await still.evaluate(e=>getComputedStyle(e).opacity==='1'),'preview visible during pause');
  await page.keyboard.press('Tab');
  assert(await picker.locator('.scene-confirm').evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Enter');
  await wait(PIER.light-.01);
  assert.equal((await live()).t,PIER.light);
  assert.equal((await live()).sound,beforePier);
  await pad('down');
  await picker.waitFor();
  await pad('prev');
  assert.equal(await picker.locator('h3').textContent(),'Come with me');
  await picker.locator('.scene-frame img[src*="forgeOut-9."]').waitFor();
  await shot('hands');
  await pad('back');
  await picker.waitFor({state:'hidden'});
  assert.equal((await live()).t,PIER.light);
  for (const [width,height] of [[320,568],[390,844],[568,320],[844,390],[1024,768],[1536,864]] as const) {
    await page.setViewportSize({width,height});
    await btn('Choose a scene').click();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await still.waitFor();
    await shot('index-'+width);
    assert(await picker.evaluate(e => e.scrollWidth<=e.clientWidth && e.scrollHeight<=e.clientHeight),'scene layout '+width);
    assert(await picker.locator('.selected').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
    await page.keyboard.press('Escape');
    await picker.waitFor({state:'hidden'});
    assert.equal((await live()).t,PIER.light);
  }
  await btn('Choose a scene').click();
  await picker.getByRole('button',{name:/The empty seat/}).click();
  await page.waitForFunction(at=>Math.abs((window as any).orihime.cinema.t-at)<.001,NIGHT.remember-.7);
  assert.equal((await live()).sound,beforePier);
  for(const [time,stage,local] of [
    [PIER.place+1.6,'seaLetter',PIER.place+1.6-PIER.letter],
    [PIER.second,'aboard',PIER.second-202.21],
    [PIER.first,'aboard',PIER.first-202.21],
    [NIGHT.hand,'iceFerry',NIGHT.hand-NIGHT.ice],
    [NIGHT.shadow,'eclipse',NIGHT.shadow-NIGHT.fleet],
    [PIER.memoryIn+2.76,'harborWatch',2.76],
    [PIER.edge,'theOffer',PIER.edge],
    [PIER.ferry,'breakFree',PIER.ferry-PIER.run],
    [PIER.seal+.28,'lastLaunch',.28],
    [PIER.impact,'forgeFall',PIER.impact-PIER.launch],
    [PIER.warm+.16,'schoolHeat',.16],
    [PIER.release,'theOffer',PIER.release],
    [PIER.sun+4.1,'sunrise',4.1],
    [PIER.stitch+3.4,'firstStitch',3.4],
    [PIER.turn,'seaLetter',PIER.turn-PIER.letter],
    [PIER.flow+1.28,'ferryGate',1.28],
    [PIER.pawl+1.51,'theOffer',PIER.pawl+1.51],
  ] as const){
    await page.locator('.film-meter input').evaluate((bar:HTMLInputElement,second)=>{
      bar.value=String(second);
      bar.dispatchEvent(new Event('input',{bubbles:true}));
    },time);
    await page.waitForFunction(t=>Math.abs((window as any).orihime.cinema.t-t)<.015,time);
    const pose=await page.evaluate(key=>{
      const film=(window as any).orihime.cinema;
      return {held:film.paused,set:film.set===film.sets.get(key),t:film.poseTime};
    },stage);
    assert.ok(pose.held&&pose.set&&Math.abs(pose.t-local)<.015,stage+' at '+time);
    assert.equal((await live()).sound,beforePier);
  }
  await btn('Resume film').click();
  await wait(PIER.pawl+1.95);
  assert.ok((await live()).sound>beforePier);
  await page.keyboard.press('s');
  await picker.waitFor();
  await page.waitForFunction(()=>(window as any).sound.state==='suspended');
  assert((await live()).paused);
  await picker.getByRole('button',{name:/At Jupiter/}).click();
  await wait(168.36);
  assert(!(await live()).paused);
  assert.equal((await live()).state,'running');
  await page.keyboard.press('Escape');
  await page.locator('.film-archive').waitFor();
  assert.equal(await page.locator(':focus').getAttribute('data-film'),'forgeOut');
  await page.locator('[data-film=saturn]').click();
  await page.locator('.play-reel').click();
  await page.locator('.cinema.dark').waitFor();
  await shot('slate',150);
  await wait(2.7);
  await shot('play');
  await page.keyboard.press('p');
  const bar=page.locator('.film-meter input');
  await bar.click({position:{x:(await bar.boundingBox())!.width*.731,y:17}});
  await wait(134);
  await shot('seek');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(()=>(window as any).orihime.cinema.t < 132);
  await btn('Resume film').click();
  await wait(131);
  await page.keyboard.press('p');
  for (const [width,height,name] of [[390,844,'up'],[844,390,'side']] as const) {
    await page.setViewportSize({width,height});
    await shot('seek-'+name);
  }
  await page.keyboard.press('Home');
  await page.keyboard.press('p');
  await page.waitForFunction(()=>(window as any).orihime.cinema.t < 1);
  await wait(2.6);
  await page.locator('.subtitle').first().waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.film-archive').waitFor();
  await page.keyboard.press('Escape');
  await btn('Continue voyage').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('orihime:voyage')),save);
  assert.deepEqual(errors,[]);
  console.log('Campaign pause, score, archive, replay scrubbing, subtitles, resolution changes, focus and save passed.');
} finally {await browser.close();}
