/** Drive the normal pad polling, touchscreen and keyboard, including an
 * unmodified clear. A seeded save must remain byte-for-byte identical. */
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
    await page.addInitScript(touch=>{
      localStorage.setItem('orihime:voyage',JSON.stringify({ done:['saturn','mars','harbor','moon'], difficulty:3, loop:4, order:'reserve' }));
      localStorage.setItem('orihime:crew:0:juno',JSON.stringify({ scrap:3560,cores:4,stats:{vigor:11} }));
      if (!touch) {
        const p = { index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})) };
        (window as any).pad = p;
        navigator.getGamepads = ()=>[p] as any;
      }
    },mobile);
    await page.goto(origin);
    await page.waitForSelector('.deck .drills');
    const save = ()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)
      .filter(([k])=>/^orihime:(voyage|crew:|hero|name)/.test(k))));
    const original = await save();
    const press = async (id:number)=>{
      for(const down of [true,false]) {
        await page.evaluate(({id,down})=>(window as any).pad.buttons[id].pressed=down,{id,down});
        await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        await page.waitForTimeout(56);
      }
    };
    const shot = async(name:string,width?:number,height?:number)=>{
      if (width&&height) await page.setViewportSize({width,height});
      await page.waitForTimeout(290);
      const problems = await page.evaluate(()=>{
        const bad:string[]=[];
        const views = document.querySelectorAll<HTMLElement>('#menu:not([hidden]),.readback:not([hidden]),.academy,.run-panel,.academy .targets,.run-cue:not([hidden]),.course-row,.deck,.run-clock,.cadet,.run-total');
        for(const n of views) {
          if (n.clientWidth>0 && (n.scrollWidth>n.clientWidth+4 || n.scrollHeight>n.clientHeight+4)) bad.push(n.className+' '+n.scrollWidth+'×'+n.scrollHeight+' in '+n.clientWidth+'×'+n.clientHeight);
        }
        return bad;
      });
      if (problems.length) console.warn(name,problems);
      await page.screenshot({path:join('shots','sim-'+name+'.png')});
    };
    const go = (q:string)=> mobile ? page.locator(q).tap() : page.locator(q).click();
    const tick = ()=>page.evaluate(()=> (window as any).orihime.session().trial.ticks as number);
    const live = ()=>page.waitForFunction(()=> (window as any).orihime.session()?.trial?.ticks>3);
    await shot(mobile?'title-up':'title');
    await go('.deck .drills');
    await go('.cadet:nth-child(3)');
    if (mobile) {
      await shot('up');
      await go('.course-row:nth-child(3)');
      await shot('small',320,568);
      await shot('tablet',768,1024);
      await shot('side',844,390);
      await go('.launch-drill');
      await live();
      await go('.touch .dodge');
      await page.waitForFunction(()=>(window as any).orihime.view().players[0].jumpCool>0);
      await shot('leap');
      await go('.pause-drill');
      await shot('held-side');
      await shot('held-up',390,844);
      await go('.resume-drill');
      await shot('fight-up');
      await go('.pause-drill');
      await go('.select-drill');
      await go('.academy-head .return');
      await shot('title-small',320,568);
      await shot('title-side',844,390);
    } else {
      await shot('course');
      for (const name of ['foot','mech','skiff','wing']) {
        await page.keyboard.press('PageDown');
        await page.waitForTimeout(480);
        await shot(name);
      }
      await page.keyboard.press('PageDown');
      await go('.launch-drill');
      await live();
      await page.keyboard.press('Escape');
      await page.locator('.resume-drill').waitFor();
      const at = await tick();
      await shot('pause');
      assert.equal(await tick(),at);
      await page.keyboard.press('Escape');
      await page.waitForFunction(t=>(window as any).orihime.session().trial.ticks>t+4,at);
      await page.keyboard.press('Tab');
      await page.keyboard.press('NumpadEnter');
      assert.equal(await page.evaluate(()=> (window as any).orihime.session().locals.length),1);
      await page.keyboard.press('Escape');
      await go('.select-drill');
      await press(5);
      await press(4);
      await press(0);
      await page.waitForSelector('.run-clock');
      await shot('ready');
      // Drive aim and throttle from the same information as the HUD. Use
      // only controller input, even for the rescue and the cannon alignment.
      await page.evaluate(()=>{
        const {orihime:o,pad} = window as any;
        function fly() {
          const sess = o.session();
          const run = sess?.trial;
          const v = o.view();
          if (!run || run.outcome) {
            for (const b of pad.buttons) b.pressed = false;
            pad.axes = [0,0,0,0];
            return;
          }
          const p = v?.players[0];
          if (p) {
            const d = (e:any)=>Math.hypot(e.x-p.x,e.y-p.y);
            const aim = (x:number,y:number)=>[x/Math.max(1,Math.hypot(x,y)),y/Math.max(1,Math.hypot(x,y))];
            const e = v.enemies.filter((e:any)=>e.hp>0).sort((a:any,b:any)=>d(a)-d(b))[0];
            const cannon = run.ticks<202;
            pad.buttons[3].pressed = cannon;
            pad.buttons[2].pressed = !cannon;
            pad.buttons[6].pressed = !cannon;
            const target = !run.saves && run.ticks < 560 ? {x:100,y:-482} : e;
            const steer = target && d(target) > (target===e ? 450 : 55) ? aim(target.x-p.x,target.y-p.y) : [0,0];
            const sight = !e || cannon ? [1,0] : aim(e.x-p.x+e.vx*d(e)/1040,e.y-p.y+e.vy*d(e)/1040);
            pad.axes = [...steer,...sight];
          }
          requestAnimationFrame(fly);
        }
        fly();
      });
      await live();
      await page.waitForFunction(()=>(window as any).orihime.session().trial.ticks>144);
      await shot('cannon');
      await page.waitForFunction(()=>(window as any).orihime.session().trial.wave>0);
      await shot('chain');
      await page.locator('.retry').waitFor({timeout:105000});
      await shot('clear');
      const stats=await page.evaluate(()=>{ const t=(window as any).orihime.session().trial; return [t.outcome,t.score,t.medal,t.hits,t.saves,t.kills,t.ticks]; });
      console.log('Controller',stats);
      assert.equal(stats[0],'clear');
      await press(0);
      await live();
      assert.ok(await tick()<100);
      await press(9);
      await page.locator('.resume-drill').waitFor();
      await press(13);
      await press(13);
      await press(0);
      await page.waitForSelector('.course-row');
      assert.equal(await page.locator('.pb strong').textContent(),Number(stats[1]).toLocaleString('en-US'));
      await shot('record');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.deck .drills');
    }
    assert.deepEqual(await save(),original);
    assert.deepEqual(errors,[]);
    console.log('PASS',mobile?'touch':'keys & pad','voyage and pilot data unchanged');
    await page.close();
  }
} finally {
  if (errors.length) console.error(errors.slice(0,6));
  await browser.close();
}
