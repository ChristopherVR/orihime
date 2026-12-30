/** Watch both departures on real Web Audio clocks in isolated browser saves. */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { continueVoyage } from './depart.ts';
import { ACTS } from '../src/story/acts.ts';
import { ENTRANCES, ENTRANCE_IDS } from '../src/story/entrances.ts';
import pkg from '../package.json' with { type:'json' };

const browser = await chromium.launch({channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const url = process.env.SILK_URL ?? 'http://localhost:' + pkg.config.webPort;
const errors: string[] = [];

try {
  for (const id of ENTRANCE_IDS) {
    const cue = ENTRANCES[id];
    const page = await browser.newPage({viewport:{width:1536,height:864}});
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
    const done = ACTS.slice(0,ACTS.indexOf(cue.act)).flatMap(a=>[...a.missions]);
    const log = {done:done.slice(0,-1), seen:['rollCall']};
    const closing = id==='actTwo' ? 'dawn' : 'forgeOut';
    await page.addInitScript(({log,seconds}) => {
      if (!localStorage.getItem('orihime:voyage')) localStorage.setItem('orihime:voyage',JSON.stringify(log));
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (when=0, offset=0, duration?:number) {
        if (this.buffer && Math.abs(this.buffer.duration-seconds)<.02 && !this.loop) {
          (window as any).performanceTime = () => this.context.currentTime - when + offset;
        }
        start.call(this,when,offset,duration);
      };
    }, {log, seconds:cue.end});
    const wait = (time:number) => page.waitForFunction(t=>(window as any).orihime.cinema.t>t,time);
    const shot = (label:string) => page.screenshot({path:join(import.meta.dirname,'../shots',id+'-'+label+'.png')});
    const title = page.locator('.act-title h2');
    const save = () => page.evaluate(()=>localStorage.getItem('orihime:voyage'));
    await page.goto(url);
    await continueVoyage(page);
    await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
    // Skip combat, then use the real exit, report, vote and autosave.
    await page.evaluate(async stage=>{
      const {loadStage} = await import('/src/sim/world.ts' as string);
      const {STAGES} = await import('/src/sim/stages.ts' as string);
      const w=(window as any).orihime.session().debugWorld;
      loadStage(w,stage);
      const level=STAGES[stage];
      Object.assign(w,{active:-1,done:(1<<level.rooms.length)-1,complete:true});
      w.sortie.ticks=16503;
      Object.assign(w.players[0],level.exits.find((x:{secret?:number})=>x.secret===undefined),{vx:0,vy:0});
    },cue.from);
    await wait(.75);
    assert.equal(await page.evaluate(()=>(window as any).orihime.cinema.playing),closing);
    await page.keyboard.press('Escape');
    await page.waitForFunction(key=>(window as any).orihime.cinema.upcoming.get(key)?.ready,id);
    await page.getByRole('button',{name:/Overdrive/}).click();
    await shot('report');
    await page.getByRole('button',{name:'Continue to '+cue.act.label,exact:true}).click();
    await page.waitForFunction(key=>{
      const {cinema}=(window as any).orihime;
      return cinema.playing===key && cinema.t>.32;
    },id);
    const interrupted = JSON.parse((await save())!);
    assert.equal(interrupted.pendingAct,id);
    assert.equal(interrupted.order,'surge');
    assert.equal(interrupted.records[cue.from].clears,1);
    await page.reload();
    await continueVoyage(page);
    await wait(cue.cut/2);
    assert.equal(await title.isVisible(),false);
    assert.equal(await page.evaluate(()=>(window as any).orihime.cinema.playing),id);
    assert.equal(JSON.parse((await save())!).pendingAct,id);
    await shot('departure');
    await wait(cue.accent-1);
    assert.equal(await title.evaluate(el=>getComputedStyle(el).opacity),'0');
    await wait(cue.accent+.44);
    const delta = await page.evaluate(()=>{
      const w = window as any;
      return Math.abs(w.orihime.cinema.t-w.performanceTime());
    });
    assert(delta<.16, 'picture and score out of sync by '+delta+' seconds');
    assert.equal(await title.textContent(),cue.act.title);
    assert.equal(await title.evaluate(el=>getComputedStyle(el).opacity),'1');
    assert.equal(await page.locator('.act-number span').textContent(),cue.act.label);
    await shot('title');
    await page.keyboard.press('p');
    await page.waitForFunction(()=>(window as any).orihime.cinema.paused);
    const held = () => page.evaluate(()=>(window as any).orihime.cinema.t);
    const time = await held();
    for (const [width,height] of [[390,844],[844,390],[1024,768],[1536,864]] as const) {
      await page.setViewportSize({width,height});
      assert(await title.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.left>0 && r.right<innerWidth && r.top>0 && r.bottom<innerHeight && r.height<parseFloat(getComputedStyle(el).lineHeight)*1.3;
      }));
    }
    assert.equal(await held(),time);
    await page.keyboard.press('p');
    await wait(cue.end-.53);
    assert.equal(await title.isVisible(),false);
    await page.waitForFunction(()=>{
      const v=(window as any).orihime.view();
      return v.stage==='orihime' && !v.scene;
    });
    const saved = JSON.parse((await save())!);
    assert.equal(saved.pendingAct,undefined);
    assert.equal(saved.order,'surge');
    // The save cleaner canonicalises older scene IDs when a voyage loads.
    assert.equal(saved.records[cue.from].clears,1);
    assert.deepEqual(saved.seen.slice(0,-1).sort(),[closing,'rollCall'].sort());
    assert.equal(saved.seen.at(-1),id);
    await page.reload();
    await page.getByRole('button',{name:'Film archive'}).click();
    const before = await save();
    const reel = page.locator('[data-film="'+id+'"]');
    await reel.waitFor();
    if (await reel.getAttribute('aria-pressed') !== 'true') await reel.click();
    await page.keyboard.press('Enter');
    await wait(.65);
    await page.keyboard.press('p');
    await page.waitForFunction(()=>(window as any).orihime.cinema.paused);
    for (let i=0;i<3;i++) {
      await page.keyboard.press('ArrowRight');
      await wait(5*(i+1));
    }
    assert.equal(await title.evaluate(el=>getComputedStyle(el).opacity),'1');
    await page.keyboard.press('Home');
    await page.waitForFunction(()=>(window as any).orihime.cinema.t===0);
    assert.equal(await title.isVisible(),false);
    await page.keyboard.press('p');
    await wait(.55);
    await page.keyboard.press('Escape');
    await page.locator('.film-archive').waitFor();
    assert.equal(await save(),before);
    console.log(cue.act.label, cue.act.title, Math.round(delta*1000)+'ms picture/score gap. Resume, pause, end, archive seek and skip passed.');
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
