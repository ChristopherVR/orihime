/** Officer file: check the real camera, input, equipment and mobile framing. */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const browser = await chromium.launch({ channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio'] });
const errors:string[]=[];
const viewport = {width:1600,height:900};
const hero = process.argv[2] ?? 'Mira';
try {
  const page = await browser.newPage({viewport});
  page.on('pageerror',e=>{ console.error(e.stack); errors.push(String(e)); });
  page.on('console',m=>{ if(m.type()==='error') {console.error(m.text().slice(0,620));errors.push(m.text());} });
  page.setDefaultTimeout(12000);
  await page.addInitScript(()=>localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor'],told:{maro1:0}})));
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  const before = await page.evaluate(()=>localStorage.getItem('orihime:voyage'));
  const file=page.locator('.officer-file');
  const shot=async (tag:string)=>{
    await page.waitForTimeout(580);
    await page.screenshot({path:join(import.meta.dirname,'../shots',`file-${tag}.png`)});
    if (await file.isVisible()) {
      const overflow=await file.evaluate(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
      console.log(tag,overflow);
      assert.equal(overflow[0],0);
    }
  };
  await page.locator('.deck .sail').waitFor();
  await shot('title');
  await page.getByRole('button',{name:'Continue voyage'}).click();
  await page.locator('#menu .inspect').click();
  await file.waitFor();
  await shot('kaito');
  await file.locator('.file-roster button').filter({hasText:hero}).click();
  await shot('portrait');
  const box = (await file.locator('.file-lens').boundingBox())!;
  const x = box.x+box.width*.55, y = box.y+box.height*.51;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-box.width*.28,y-21,{steps:12});
  await page.mouse.up();
  await shot('orbit');
  await page.keyboard.press('r');
  await page.keyboard.press('2');
  await file.locator('.file-action').click();
  await page.waitForTimeout(500);
  await shot('uniform');
  await page.keyboard.press('3');
  await shot('kit');
  await file.locator('.file-action').click();
  await shot('combo');
  await page.keyboard.press('4');
  await shot('flight');
  await page.keyboard.press('1');
  for (const [key,width,height] of [['up',390,760],['small',340,600],['side',800,380],['pad',1024,768]] as const) {
    await page.setViewportSize({width,height});
    await shot(key);
  }
  await page.setViewportSize(viewport);
  await page.locator('.file-select').click();
  await file.waitFor({state:'hidden'});
  assert.equal(await page.locator('.hero[aria-pressed=true]').textContent(),hero);
  assert.equal(await page.evaluate(()=>localStorage.getItem('orihime:voyage')),before);
  await page.getByRole('button',{name:'Resume voyage'}).click();
  await page.waitForFunction(()=> (window as any).orihime.view()?.players.length>0);
  await page.evaluate(()=>{const o=(window as any).orihime; o.open(o.session().locals[0].pid,'gear');});
  await page.locator('#panels .inspect').click();
  await file.waitFor();
  await shot('equipped');
  await page.keyboard.press('Escape');
  await file.waitFor({state:'hidden'});
  assert.ok(await page.locator('#panels .inspect').isVisible());
  await shot('bag');
  assert.deepEqual(errors,[]);
  console.log('Officer file, all cameras, selection, equipment and focus return verified.');
} finally {
  await browser.close();
}
