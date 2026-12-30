/** Browser integration. Enter the first two SOS areas, recover both crews and
 * take the shared vote through to Mars. Skip the battles between fixtures. */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const browser = await chromium.launch({ channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio'] });
const origin = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const errors: string[] = [];
const hero = process.argv[2] ?? 'Kaito';
try {
  const p = await browser.newPage({ viewport:{ width:1600, height:900 } });
  p.on('console', m => { if (m.type()==='error') { console.error(m.text()); errors.push(m.text()); } });
  p.on('pageerror', e => { console.error(e.stack); errors.push(String(e)); });
  const shot = (tag:string) => p.screenshot({ path:join(import.meta.dirname,'../shots',`sos-${tag}.png`) });
  await p.goto(origin);
  await p.getByRole('button', { name:'New voyage' }).click();
  await p.locator('.hero').filter({hasText: hero}).first().click();
  await p.getByRole('button', { name:'Officer', exact:true }).click();
  await p.getByRole('button', { name:'Begin voyage' }).click();
  await p.waitForFunction(() => (window as any).orihime.cinema.playing);
  await p.waitForTimeout(850);
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => (window as any).orihime.view()?.active === 0);
  await p.waitForSelector('.life-sign:not([hidden])');
  await p.waitForTimeout(850);
  await shot('saturn');
  const enter = (i:number) => p.evaluate(async (i) => {
    const { SIGNALS } = await import('/src/sim/rescue.ts' as string);
    const w = (window as any).orihime.session().debugWorld;
    const point = SIGNALS.saturn[i];
    if (i) {
      w.active = point.room;
      w.done = 1;
      w.siege = 55*60;
      w.sortie.calls[i].left = point.seconds*60;
    }
    for (const p of w.players) Object.assign(p,{ x:point.x, y:point.y-62, vx:0, vy:0, iframes:220 });
  }, i);
  await enter(0);
  await p.waitForSelector('.life-sign.pulling:not([hidden])');
  await p.waitForTimeout(540);
  await shot('winch');
  await p.waitForFunction(() => (window as any).orihime.view().sortie.signals === 1);
  await p.waitForTimeout(290);
  await shot('aboard');
  await p.keyboard.press('NumpadEnter');
  await p.waitForFunction(() => (window as any).orihime.view().players.length === 2);
  await enter(1);
  await p.waitForFunction(() => (window as any).orihime.view().sortie.signals === 3);
  await p.evaluate(async () => {
    const { extract, award } = await import('/src/sim/rescue.ts' as string);
    const { playScenes } = await import('/src/sim/world.ts' as string);
    const w = (window as any).orihime.session().debugWorld;
    award(w,w.players[0],345,1,2);
    extract(w);
    playScenes(w,['rollCall'],'mars');
  });
  await p.waitForSelector('.roll-call:not([hidden])');
  await p.waitForTimeout(1950);
  const salute=p.locator('.return-portrait canvas');
  const officer=()=>p.evaluate(()=>{const v=(window as any).orihime.view();return v.players.find((p:any)=>!v.scene.ready.includes(p.id)).hero;});
  assert.equal(await salute.getAttribute('data-who'),await officer());
  assert.match(await p.locator('.earned-plan').innerText(),/Lance Rifle/);
  await shot('report');
  assert.equal(await p.locator('.citations .won').count(),3);
  assert.equal(await p.locator('.manifest strong').nth(1).textContent(),'2');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.locator('.order[aria-pressed=true] b').textContent(),'First strike');
  for (const [size,width,height] of [['up',390,760],['side',800,380],['small',340,600],['pad',1024,768]] as const) {
    await p.setViewportSize({width,height});
    await p.waitForTimeout(360);
    await shot('report-'+size);
    const cut = await p.locator('.roll-call').evaluate(el => [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
    console.log(size,cut);
    assert.equal(cut[0],0,'No horizontal overflow');
  }
  await p.setViewportSize({width:1600,height:900});
  await p.locator('.roll-call .continue').click();
  await p.waitForFunction(() => (window as any).orihime.view().scene?.ready.length===1);
  await p.locator('.order').last().click();
  await p.waitForTimeout(620);
  assert.equal(await salute.getAttribute('data-who'),await officer());
  await shot('vote');
  await p.keyboard.press('NumpadEnter');
  await p.waitForFunction(() => (window as any).orihime.view().stage==='mars');
  const result = await p.evaluate(() => {
    const v = (window as any).orihime.view();
    return [v.campaign.order, v.campaign.records.saturn.signals, v.sortie.signals, JSON.parse(localStorage.getItem('orihime:voyage')!).records.saturn.stars];
  });
  assert.deepEqual(result, ['salvo',3,0,3]);
  assert.deepEqual(errors,[]);
  console.log('Verified both rescues, gross rewards, couch ballots, tie break, stage transition and save.');
} finally {
  await browser.close();
}
