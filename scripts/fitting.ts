/** Exercise trial equipment, filter/sort and the live workshop without
 * changing a real save. Run against a development server. */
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
  page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.addInitScript(()=>{
    localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor'],told:{maro1:0,mira1:0}}));
    localStorage.setItem('orihime:crew:0:kaito',JSON.stringify({scrap:2000,cores:7,
      bag:{worn:{weapon:1,sidearm:2,suit:3,module1:0,module2:0},items:['sabre','pistol','jacket','plate','voidsuit','maul','lancer','scatter','kit'].map((base,i)=>({base,uid:i+1,affixes:[],level:i+1,plus:0,rarity:0}))}
    }));
  });
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  const shot = async (tag:string)=>{
    await page.waitForTimeout(640);
    await page.screenshot({path:join(import.meta.dirname,'../shots/fit-'+tag+'.png')});
  };
  const suit = () => page.evaluate(()=>{const o=(window as any).orihime;return o.session().bags.get(o.view().players[0].id).worn.suit;});
  const key = (k:string)=>page.locator('[data-k="'+k+'"]');
  await continueVoyage(page);
  await page.waitForFunction(()=> (window as any).orihime.view()?.stage==='orihime');
  await page.keyboard.press('Tab');
  await page.locator('.panel.live-kit').waitFor();
  const weapon = () => page.evaluate(()=>(window as any).orihime.panels.fitting.scene.subject.def);
  assert.equal(await suit(),3);
  await key('bag-4').click();
  await shot('armor');
  assert.equal((await weapon()).outfit,'plate');
  assert.equal(await suit(),3);
  await page.locator('#panels .inspect').click();
  await page.locator('.officer-file').waitFor();
  assert.match(await page.locator('.file-equipment').innerText(),/Marine Plate/);
  await page.keyboard.press('Escape');
  await page.locator('.officer-file').waitFor({state:'hidden'});
  assert.equal(await suit(),3);
  await key('equip').click();
  await page.locator('[data-k=worn-suit][aria-label*="Marine Plate"]').waitFor();
  assert.equal(await suit(),4);
  await key('bag-7').click();
  await shot('gun');
  assert.equal((await weapon()).gun,'lancer');
  await key('filter').click();
  assert.equal(await page.locator('.grid .cell:enabled').count(),1);
  await key('bag-6').click();
  await shot('maul');
  assert.equal((await weapon()).arm,'maul');
  await key('filter').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.grid .cell:enabled').count(),2);
  await key('sort').click();
  assert.equal(await key('sort').textContent(),'Level');
  await page.setViewportSize({width:390,height:760});
  await shot('up');
  await page.setViewportSize(viewport);
  await page.keyboard.press('Escape');
  await page.evaluate(async()=>{
    const {STAGES}=await import('/src/sim/stages.ts' as string);
    const o=(window as any).orihime;
    const spot=STAGES.orihime.spots.find((s:any)=>s.kind==='bench');
    Object.assign(o.session().debugWorld.players[0],{x:spot.x,y:spot.y+85});
  });
  await page.waitForTimeout(450);
  await page.keyboard.press('e',{delay:80});
  await page.locator('.yard-view').waitFor();
  await shot('yard');
  for (const k of ['guns','missiles','engine','cannon','hull']) {
    await key('part-'+k).focus();
    await shot(k);
    assert.ok(await page.locator('.yard-mark').isVisible() || await page.locator('.yard-mark i').isVisible());
  }
  await key('part-hull').click();
  await page.waitForFunction(()=>(window as any).orihime.view().campaign.ship.hull===1);
  await page.setViewportSize({width:390,height:760});
  await shot('yard-up');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!(window as any).orihime.panels.isOpen);
  assert.deepEqual(errors,[]);
  console.log('Fitting preview, equip, kit filters, 5 hardpoints and hull purchase passed.');
} finally { await browser.close(); }
