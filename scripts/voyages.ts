/** Switch from a legacy clear to a fresh run and back with real UI input. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import pkg from '../package.json' with { type:'json' };

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const url=process.env.SILK_URL??'http://localhost:'+pkg.config.webPort;
try{
  const page=await browser.newPage({viewport:{width:1600,height:900},hasTouch:true});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const byName = (name:string)=>page.getByRole('button',{name,exact:true});
  const shot = async(name:string)=>{
    await page.waitForTimeout(370);
    await page.screenshot({path:join(import.meta.dirname,'../shots/logs-'+name+'.png')});
    const overflow=await page.locator('.menu').evaluate(root=>{
      const issue:string[]=[];
      for (const q of root.querySelectorAll<HTMLElement>('button,.journey .log-summary,.journey .logged,.tickets')) {
        if (q.scrollWidth>q.clientWidth+2)issue.push(q.className+' '+(q.scrollWidth-q.clientWidth));
      }
      for(const q of root.querySelectorAll('.journey')){
        const a = q.querySelector('.log-summary')!.getBoundingClientRect();
        const b = q.querySelector('.logged')!.getBoundingClientRect();
        if (b.left<a.left-2 || (b.top<a.bottom-1 && b.left<a.right-1)) issue.push('log entry overlap');
      }
      return issue;
    });
    if(overflow.length)errors.push(name+' '+overflow.join(', '));
  };
  await page.goto(url);
  await byName('New voyage').waitFor();
  await page.evaluate(()=>{
    localStorage.setItem('orihime:voyage',JSON.stringify({
      done:['saturn','mars','harbor','moon','jupiter'], difficulty:2, ship:{hull:2}, seen:['saturn','dawn'],
      records:{saturn:{stars:2,signals:3,ticks:9006,clears:5},mars:{stars:1,signals:1,ticks:6718,clears:1}},
    }));
    localStorage.setItem('orihime:crew:0:kaito',JSON.stringify({scrap:424,cores:2}));
  });
  await page.reload();
  await byName('New voyage').click();
  await page.locator('.itinerary .voyage-hint').waitFor();
  await shot('new');
  await byName('Cadet').click();
  await byName('Begin voyage').click();
  const waitForGame=()=>page.waitForFunction(()=>!!(window as any).orihime.view()?.players.length);
  await waitForGame();
  const state=()=>page.evaluate(()=>{
    const {stage,campaign,players}=(window as any).orihime.view();
    return {stage,campaign,scrap:players[0].scrap};
  });
  const first=await state();
  assert.equal(first.campaign.difficulty,0);
  assert.equal(first.scrap,424);
  assert.deepEqual(first.campaign.done,[]);
  await page.reload();
  const logs=byName('Saved voyages');
  await logs.waitFor();
  await shot('title');
  await logs.click();
  const row=page.locator('.tickets [data-log]');
  assert.equal(await row.count(),2);
  await page.locator('[aria-current=true].journey').waitFor();
  await shot('select');
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-log')),'1');
  await page.keyboard.press('Enter');
  await byName('Resume voyage').waitFor();
  assert.equal(await page.locator('.act-leg[aria-current=step]').getAttribute('data-act'),'2');
  await page.keyboard.press('Enter');
  await waitForGame();
  const loaded=await state();
  assert.equal(loaded.stage,'orihime');
  assert(loaded.campaign.done.includes('jupiter'));
  assert.equal(loaded.campaign.records.saturn.clears,5);
  assert.equal(loaded.campaign.difficulty,2);
  assert.equal(loaded.scrap,424);
  console.log('Legacy save, fresh campaign, older campaign, shared crew passed');
  await page.reload();
  await logs.waitFor();
  const viewports = {up:[390,844],mini:[326,615],side:[844,390],small:[654,332]} as const;
  for(const [tag,[width,height]] of Object.entries(viewports)) {
    await page.setViewportSize({width,height});
    await shot(tag+'-title');
    await logs.tap();
    await shot(tag+'-list');
    await byName('Back').tap();
  }
  await logs.tap();
  await page.locator('.journey[data-log="2"]').tap();
  await byName('Resume voyage').tap();
  await waitForGame();
  const again=await state();
  assert.equal(again.campaign.difficulty,0);
  assert.deepEqual(again.campaign.done,[]);
  assert.equal(again.scrap,424);
  assert.deepEqual(errors,[]);
  console.log('Both voyages remain playable after reload, keyboard and touch');
} finally {await browser.close();}
