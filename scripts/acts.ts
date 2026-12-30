/** Real title screens and save previews, in an isolated browser profile. */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const browser = await chromium.launch({ channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio'] });
const url = process.env.SILK_URL ?? 'http://localhost:' + pkg.config.webPort;
const desktop = {width:1600, height:900};
const route = ['saturn','mars','harbor','moon','jupiter','nightforge','reef','kharis','choir','gate'];
const titles = ['The First Stitch','The Nightforge','The Last Star'];
const sizes = [[1600,900],[2300,960],[1280,720],[1024,768],[768,1024],[390,844],[320,568],[844,390],[568,320]] as const;

try {
  const page = await browser.newPage({viewport:desktop, hasTouch:true});
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type()==='error') errors.push(m.text().slice(0,230)); });
  page.setDefaultTimeout(16000);
  const btn = (name: string) => page.getByRole('button',{name,exact:true});
  const storage = () => page.evaluate(() => localStorage.getItem('orihime:voyage'));
  const shot = async (name: string) => {
    await page.mouse.move(1,1);
    await page.evaluate(async () => { await document.fonts.ready; });
    await page.waitForTimeout(420);
    await page.screenshot({path:join(import.meta.dirname,'../shots','voyage-'+name+'.png')});
  };
  async function layout(label: string) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>(ready => requestAnimationFrame(() => requestAnimationFrame(() => ready())));
    });
    const clipped = await page.locator('#menu').evaluate(root => {
      const issues = [];
      if (root.scrollHeight > innerHeight+2 || root.scrollWidth > innerWidth+2) issues.push('menu scroll');
      for (const el of root.querySelectorAll<HTMLElement>('button, input, .act-legend, .masthead, .officer-copy, .difficulty-detail, .save-info, .voyage-hint')) {
        const r = el.getBoundingClientRect();
        const id = el.className + ' ' + el.textContent?.slice(0,15);
        if (!r.height || !r.width || r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1) issues.push(id);
        if (!el.matches('.masthead') && el.scrollWidth>el.clientWidth+2) issues.push('cropped ' + id);
        if (el.matches('button,input') && !el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
          issues.push('covered ' + id);
      }
      const desc = root.querySelector('.officer-copy')?.getBoundingClientRect();
      const roster = root.querySelector('.crew')?.getBoundingClientRect();
      if (desc && roster && desc.bottom > roster.top) issues.push('officer and roster overlap');
      return issues;
    });
    assert.deepEqual(clipped,[],label+' '+clipped.join(' '));
  }
  const show = async (save: unknown) => {
    await page.setViewportSize(desktop);
    await page.evaluate(data => localStorage.setItem('orihime:voyage',JSON.stringify(data)), save);
    await page.reload();
    await btn('Continue voyage').waitFor();
  };
  await page.goto(url);
  await btn('New voyage').waitFor();
  await shot('first-title');
  assert.equal(await page.locator('#menu input, #menu .hero, #menu .inspect').count(),0);
  await btn('Film archive').click();
  assert.deepEqual(await page.locator('.reel-act b').allTextContents(),['Act I']);
  assert.equal(await page.locator('.reel-entry').count(),1);
  await page.locator('[data-film="saturn"]').waitFor();
  await btn('Back').click();
  await btn('New voyage').click();
  assert.deepEqual(await page.locator('.act-legend h3').allTextContents(),titles);
  assert.equal(await page.locator('.act-leg[aria-current="step"]').getAttribute('data-act'),'1');
  await shot('first-setup');
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    for (const [hero, name] of ['Kaito','Mira','Juno','Reyes'].entries()) {
      await btn(name).tap();
      await btn(['Cadet','Officer','Captain','Legend'][hero]!).tap();
      assert.match(await page.locator('.officer-copy h3').innerText(),new RegExp(name,'i'));
      await layout(`${name} ${width}×${height}`);
    }
    if (width===390 || width===844) await shot('new-'+width);
  }
  await btn('Back').tap();
  assert.equal(await storage(),null);
  console.log('Opening, archive, all four officers and difficulties, nine layouts and cancel passed.');

  const logs = [
    {id:1, officer:{hero:'mira',name:'Red'},campaign:{difficulty:0,done:route.slice(0,3),seen:['saturn','launch','secretBox']}},
    {id:2, officer:{hero:'juno',name:'Blue'},campaign:{difficulty:2,done:[...route.slice(0,4),'box'],berth:'box',seen:['saturn','twoKnocks','secretPenelope']}},
    {id:3, officer:{hero:'reyes',name:'Watch'},campaign:{difficulty:3,done:[...route.slice(0,6),'penelope'],berth:'penelope',seen:['saturn','forgeOut','reefIn']}},
  ];
  const slot = (i: number) => {
    const v = logs[i]!;
    return {slot:v.id,...v.campaign,officer:v.officer,earlier:logs.filter(l=>l.id!==v.id)};
  };
  for (const [i, log] of logs.entries()) {
    await show(slot(i));
    const before = await storage();
    assert.equal(await page.locator('#menu .masthead em span').textContent(),titles[i]);
    assert.equal(await btn('Film archive').count(),1);
    await shot('act-'+log.id);
    for (const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      await layout(`Title ${log.id} ${width}×${height}`);
      if (width===390) await shot('act-'+log.id+'-phone');
    }
    await page.setViewportSize(desktop);
    await btn('Continue voyage').click();
    assert.equal(await page.locator('.hero[aria-pressed=true]').getAttribute('data-hero'),log.officer.hero);
    assert.equal(await page.getByLabel('Your name').inputValue(),log.officer.name);
    assert.equal(await page.locator('.act-leg[aria-current=step]').getAttribute('data-act'),String(log.id));
    assert.equal(await page.locator('.act-leg[data-state=complete]').count(),i);
    assert.equal(await page.locator('.depart:focus').count(),1);
    await shot('act-'+log.id+'-route');
    await btn('Kaito').click();
    await btn('Officer').click();
    await page.getByLabel('Your name').fill('Unsaved');
    await page.keyboard.press('Escape');
    assert.equal(await storage(),before);
    await btn('New voyage').click();
    assert.equal(await page.locator('.act-leg[aria-current=step]').getAttribute('data-act'),'1');
    await btn('Back').click();
    assert.equal(await storage(),before);
    assert.equal(await page.locator('#menu .masthead em span').textContent(),titles[i]);
  }
  console.log('All three title paintings and milestones, optional detours and uncommitted changes passed.');
  const prior = await storage();
  await btn('Saved voyages').click();
  await page.locator('.journey[data-log="2"]').click();
  assert.equal(await page.locator('.act-leg[aria-current=step]').getAttribute('data-act'),'2');
  assert.equal(await page.getByLabel('Your name').inputValue(),'Blue');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.journey:focus').getAttribute('data-log'),'2');
  await btn('Back').click();
  assert.equal(await storage(),prior);
  await btn('Film archive').click();
  assert.deepEqual(await page.locator('.reel-act b').allTextContents(),['Act I','Act II','Act III']);
  assert.deepEqual(await page.locator('.reel-entry').evaluateAll(rows=>rows.map(r=>r.getAttribute('data-film'))),
    ['saturn','launch','secretBox','actTwo','twoKnocks','forgeOut','secretPenelope','actThree','reefIn']);
  assert.equal(await page.locator('.reel-chapter span').first().textContent(),'Act III');
  await page.locator('[data-film="twoKnocks"]').click();
  assert.equal(await page.locator('.reel-chapter span').first().textContent(),'Act II');
  await shot('film-archive');
  await btn('Back').click();
  assert.equal(await storage(),prior);
  // Confirm a different log and officer, enter the ship, then use the same
  // pause action a player uses to get back to the title without reloading.
  await btn('Saved voyages').click();
  await page.locator('.journey[data-log="2"]').click();
  await btn('Mira').click();
  await btn('Officer').click();
  await page.getByLabel('Your name').fill('Dawn');
  await btn('Resume voyage').click();
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  assert.equal(await page.evaluate(()=>(window as any).orihime.view().players[0].hero),'mira');
  await page.keyboard.press('Escape');
  await btn('Save and leave').click();
  await btn('Continue voyage').waitFor();
  assert.equal(await page.locator('#menu .masthead em span').textContent(),titles[1]);
  const saved=JSON.parse((await storage())!);
  assert.equal(saved.slot,2);
  assert.equal(saved.earlier.length,2);
  assert.equal(saved.difficulty,1);
  assert.deepEqual(saved.officer,{hero:'mira',name:'Dawn'});
  assert.deepEqual(saved.earlier.find((v:{id:number})=>v.id===3).officer,logs[2]!.officer);
  await page.reload();
  await btn('Continue voyage').click();
  assert.equal(await page.getByLabel('Your name').inputValue(),'Dawn');
  await btn('Back').click();
  console.log('Confirmed log switch, officer, difficulty, save and leave, and reload passed.');
  await show({...slot(2),done:route});
  await btn('Continue voyage').click();
  assert.equal(await page.locator('.act-leg[data-state=complete]').count(),3);
  assert.equal(await page.locator('.next-port small').textContent(),'Voyage complete');
  await shot('complete');
  await btn('Back').click();
  // A second row of save details, the long surgeon profile, and a tablet
  // crossing the portrait breakpoint used to push controls out of reach.
  await show({...slot(2),done:route.slice(0,9),loop:99});
  const late = await storage();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>document.documentElement.dataset.motion==='reduced');
  await page.waitForTimeout(350);
  const still = await page.screenshot();
  await page.waitForTimeout(300);
  assert.ok(still.equals(await page.screenshot()), 'Reduced motion should hold the illustration still');
  assert.deepEqual(await page.locator('.save-info span').allTextContents(),['The Rimward Gate','Legend · Voyage 100']);
  for (const [width,height] of [[280,653],[320,568],[640,560],[690,630],[568,320]] as const) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(220);
    await layout(`Repeat ${width}×${height}`);
    for (const name of ['Continue voyage','New voyage','Online co-op']) {
      await btn(name).click();
      await page.getByLabel('Your name').waitFor();
      await layout(`${name} ${width}×${height}`);
      await btn('Back').click();
    }
  }
  assert.equal(await storage(),late);
  await page.emulateMedia({reducedMotion:'no-preference'});
  console.log('Long save details, small displays, name fields and reduced motion passed.');
  await show({...slot(2),done:route.slice(0,3),loop:1});
  assert.equal(await page.locator('#menu .masthead em span').textContent(),titles[0]);
  const loop = await storage();
  await page.goto(new URL('#room=bcdfgh',url).href);
  assert.equal(await page.getByLabel('Room code').inputValue(),'BCDFGH');
  await page.reload();
  assert.equal(await page.getByLabel('Room code').inputValue(),'BCDFGH');
  await page.getByLabel('Room code').fill('a');
  await btn('Join').click();
  await page.locator('.note:not(:empty)').first().waitFor();
  await btn('Back').click();
  assert.equal(await page.evaluate(()=>location.search+location.hash),'');
  assert.equal(await storage(),loop);
  assert.deepEqual(errors,[]);
  console.log('Save previews, unified archive, Rim clear, repeat voyage and invitation links passed.');
} finally {
  await browser.close();
}
