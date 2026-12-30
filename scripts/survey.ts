/** Exercise pause navigation and the live deck guide. Requires a development server. */
import { continueVoyage } from './depart.ts';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const browser = await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const viewport = {width:1600,height:900};
const errors: string[] = [];
try {
  const page = await browser.newPage({viewport});
  page.on('pageerror',e=>{ console.error(e.stack); errors.push(e.message); });
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.addInitScript(()=>localStorage.setItem('orihime:voyage',JSON.stringify({
    done:['saturn','mars','harbor'],told:{maro1:0},order:'surge',
    records:{saturn:{ticks:12632,stars:3,clears:1,signals:3},mars:{ticks:27368,stars:2,clears:3,signals:1}},
  })));
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  const shot = async (title:string) => {
    await page.waitForTimeout(430);
    await page.screenshot({path:join(import.meta.dirname,'../shots/survey-'+title+'.png')});
    const pause = page.locator('.body.pause');
    if (await pause.isVisible()) {
      const overflow = await pause.evaluate(b=>[b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight]);
      console.log(title,overflow);
      assert.ok(overflow[0]!<2);
    }
  };
  const sizes = async (tag: string) => {
    for (const [id,width,height] of [['pc',1600,900],['pad',1024,768],['up',390,760],['side',800,380],['small',340,600]] as const) {
      await page.setViewportSize({width,height});
      await shot(tag+'-'+id);
    }
    await page.setViewportSize(viewport);
  };
  const pause = async () => {
    await page.keyboard.press('Escape');
    await page.locator('.body.pause').waitFor();
  };
  await continueVoyage(page);
  await page.waitForFunction(()=> (window as any).orihime.view()?.players.length > 0);
  await pause();
  await page.locator('.deck-pin').filter({hasText:'Workshop'}).focus();
  await sizes('ship');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.deck-trail:not([style*="none"])');
  assert.equal(await page.locator('.task b').textContent(),'Engine Workshop');
  await shot('route');
  await pause();
  await page.locator('.deck-pin[aria-pressed=true]').click();
  assert.equal(await page.evaluate(()=>!!(window as any).orihime.session().route),false);
  await pause();
  await page.locator('[data-k=open-journal]').click();
  await page.locator('.log-stop .best-run').first().waitFor();
  assert.equal(await page.locator('.log-stop .best-run .won').count(),5);
  await shot('log');
  await page.locator('[data-k=log-rescues]').click();
  await page.locator('.squadron').waitFor();
  assert.equal(await page.locator('.wing-total strong').textContent(),'3');
  assert.equal(await page.locator('.crew-pair .home').count(),3);
  await page.locator('[data-k=crew-saturn-0]').click();
  assert.match((await page.locator('button.message[aria-expanded=true] p').textContent())!,/thirty-one/);
  await page.locator('[data-k=tier-1]').click();
  assert.equal(await page.locator('.flight-rewards b').textContent(),'Chaff');
  await shot('crew');
  const lens=await page.locator('.wing-lens').boundingBox();
  assert.ok(lens);
  await page.mouse.move(lens.x+32,lens.y+lens.height/2);
  await page.mouse.down();
  await page.mouse.move(lens.x+lens.width*.69,lens.y+lens.height*.71,{steps:10});
  await page.mouse.up();
  await page.locator('[data-k=crew-mars-1]').click();
  assert.match((await page.locator('button.message[aria-expanded=true] p').textContent())!,/Hold inside/);
  await page.mouse.move(10,12);
  await shot('orbit');
  for(const [key,width,height] of [['up',390,780],['side',850,390],['small',330,580],['tablet',1024,768]] as const){
    await page.setViewportSize({width,height});
    await page.locator('.journal').evaluate(s=>s.scrollTop=0);
    await shot('log-'+key);
    const overflow=await page.locator('.body.journal').evaluate(b=>b.scrollWidth-b.clientWidth);
    assert.equal(overflow,0);
  }
  await page.setViewportSize(viewport);
  await page.locator('[data-k=course-mars]').click();
  await page.locator('.route-record').waitFor({timeout:6000});
  assert.equal(await page.locator('.route-record .aboard').count(),1);
  await page.waitForTimeout(1100);
  await shot('record');
  await page.getByRole('button',{name:'Close chart'}).click();
  await page.locator('.squadron').waitFor({timeout:5000});
  await page.locator('[data-k=log-voyage]').click();
  await page.keyboard.press('Escape');
  await page.locator('.pause-actions .resume').click();
  await page.evaluate(async()=>{
    const {loadStage} = await import('/src/sim/world.ts' as string);
    const w=(window as any).orihime.session().debugWorld;
    loadStage(w,'saturn'); w.scene = null; w.players[0].iframes = 9000;
  });
  await page.waitForSelector('.life-sign:not([hidden])');
  await pause();
  await page.locator('.survey-calls .broadcast').waitFor();
  await sizes('battle');
  assert.deepEqual(errors,[]);
  console.log('Deck guide, live status, saved records and return to game passed.');
} finally { await browser.close(); }
