/** Exercise the simulator in an actual browser. No flight log changes. */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const browser = await chromium.launch({ channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio'] });
const origin = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const errors:string[] = [];
try {
  for (const mobile of process.argv.includes('touch') ? [true] : process.argv.includes('pad') ? [false] : [false,true]) {
    const page = await browser.newPage({ viewport:mobile ? {width:390,height:844} : {width:1536,height:864}, hasTouch:mobile,isMobile:mobile });
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});

    await page.addInitScript(()=>{
      localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon'],difficulty:3,loop:4}));
      localStorage.setItem('orihime:crew:0:mira',JSON.stringify({scrap:690,cores:4}));
    });
    await page.goto(origin);
    const original=await page.evaluate(()=>[localStorage.getItem('orihime:voyage'),localStorage.getItem('orihime:crew:0:mira')]);
    const at=async(q:string)=>mobile?page.locator(q).first().tap():page.locator(q).first().click();
    const shot=async(label:string,w?:number,h?:number)=>{
      if (w && h) await page.setViewportSize({width:w,height:h});
      await page.waitForTimeout(340);
      const problems=await page.evaluate(()=>{
        const rects=(s:string)=>[...document.querySelectorAll<HTMLElement>(s)].filter(e=>e.offsetWidth>0);
        const issues:string[]=[];
        for (const el of rects('.drill-tabs,.academy-head,.launch-drill,.cadets,.practice-message,.targets,.pb,.course-name,.run-score,.run-clock,.enemy-bar,.run-goals,.run-panel')) {
          const a=el.getBoundingClientRect();
          if (a.left< -1||a.right>innerWidth+1 || a.top< -1 || a.bottom>innerHeight+1) issues.push(el.className+' clipped');
          if (el.scrollWidth>el.clientWidth+2) issues.push(el.className+' overflow');
        }
        for (const bar of rects('.enemy-bar,.party .plate')) for (const hud of rects('.run-score,.run-clock,.run-goals')) {
          const a=bar.getBoundingClientRect(), b=hud.getBoundingClientRect();
          if (Math.min(a.right,b.right)>Math.max(a.left,b.left)+1 && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)
            issues.push(bar.className+' vs '+hud.className);
        }
        return issues;
      });
      console.log(label,problems);
      errors.push(...problems.map(p=>label+' '+p));
      await page.screenshot({path:join(import.meta.dirname,'../shots/rematch-'+label+'.png')});
    };
    await at('.deck .drills');
    await at('.drill-tabs .drill-tab:nth-child(2)');
    await page.locator('.boss-catalog').waitFor();
    assert.equal(await page.locator('.course-row').count(),13);
    if (!mobile) {
      await at('.cadet:nth-child(2)');
      await at('[data-boss="tessaly"]');
      await shot('vane');
      await page.keyboard.press('PageDown');
      await page.locator('[data-boss="mirage"][aria-pressed=true]').waitFor();
      await at('[data-boss="lantern"]');
      await shot('last',1200,720);
      await at('.drill-tab:first-child');
      assert.equal(await page.locator('.course-row').count(),5);
      await at('.drill-tab:nth-child(2)');
      await page.locator('[data-boss="lantern"][aria-pressed=true]').waitFor();
      await at('[data-boss="tessaly"]');
      await page.setViewportSize({width:1920,height:1080});
    } else {
      await at('[data-boss="tessaly"]');
      await shot('up');
      await shot('narrow',320,563);
      await shot('side',844,390);
      await shot('short',568,320);
      await shot('tablet',820,1180);
      await at('[data-boss="warden"]');
      await page.setViewportSize({width:390,height:844});
    }
    await at('.launch-drill');
    await page.waitForFunction(()=>(window as any).orihime.session()?.trial?.ticks>60);
    await page.locator('.enemy-bar').first().waitFor();
    await shot(mobile?'dual':'engage');
    if (mobile) {
      await shot('dual-wide',844,390);
      await shot('dual-short',568,320);
      await shot('dual-min',320,568);
      await page.setViewportSize({width:390,height:844});
    }
    await at('.pause-drill');
    await shot(mobile?'held-up':'held');
    await at('.retry');
    await page.waitForFunction(()=>(window as any).orihime.session()?.trial?.ticks>0);
    const current=await page.evaluate(()=>{
      const o=(window as any).orihime;
      return { stage:o.view().stage, kind:o.session().trial.course.boss, room:o.view().active };
    });
    console.log('Retry', current);
    assert.equal(current.kind,mobile?'warden':'tessaly');
    await at('.pause-drill');
    await at('.select-drill');
    await page.locator(`[data-boss="${current.kind}"][aria-pressed=true]`).waitFor();
    await at('.academy-head .return');
    await page.locator('.deck .drills').waitFor();
    const after=await page.evaluate(()=>[localStorage.getItem('orihime:voyage'),localStorage.getItem('orihime:crew:0:mira')]);
    assert.deepEqual(after,original);
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
