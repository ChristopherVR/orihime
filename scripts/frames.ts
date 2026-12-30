/** Capture the film gate including grade, framing, bars, and subtitles.
 * node scripts/frames.ts turn saturn 134.3 138.1 151.6 152.4 162.8
 * With no times capture each cut at its midpoint. LIPS may override the level. */
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pkg from '../package.json' with {type:'json'};
import type {Cinema} from '../src/client/cinema.ts';
import type {SceneId} from '../src/story/scenes.ts';

const [tag='proof',reel='saturn',...times]=process.argv.slice(2);
const scene=reel as SceneId;
const dir=join(import.meta.dirname,'../shots');
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
try{
  const errors:string[]=[];
  const page=await browser.newPage({viewport:{width:Number(process.env.W??1920),height:Number(process.env.H??1080)}});
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text().slice(0,245));});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const cuts=await page.evaluate(async ({scene,rescues})=>{
    await (await import('/src/client/art/panorama.ts' as string)).paintings;
    await document.fonts.ready;
    const app=(window as any).orihime;
    const film:Cinema=app.cinema;
    app.menu.show(false);
    film.update=()=>{};
    const cuts=film.cuts(scene);
    if(rescues==='all') {
      const {SIGNALS}=await import('/src/sim/rescue.ts' as string);
      const log=Object.fromEntries(Object.keys(SIGNALS).map(id=>[id,{stars:3,signals:3,ticks:12000,clears:1}]));
      film.play(scene,undefined,'replay',log,4);
    }
    return cuts;
  },{scene,rescues:process.env.REEL_RESCUES});
  for (const [i,pick] of (times.length?times:cuts.map((_,i)=>'#'+i)).entries()){
    const match=pick.match(/^#(\d+)(?:@(.+))?$/);
    const cut=match?cuts[Number(match[1])]:cuts.findLast(c=>c.at<=Number(pick));
    assert(cut,pick);
    const t=match?cut.at+cut.len*Number(match[2]??'.5'):Number(pick);
    const lips=process.env.LIPS==null?undefined:Number(process.env.LIPS);
    await page.evaluate(({t,lips})=>{
      const film:Cinema=(window as any).orihime.cinema;
      film.freeze(t);
      if(lips!==undefined) film.freeze(t,lips);
    },{t,lips});
    const name=match?'n'+Number(match[1])+'-'+(match[2]??'5').replace(/^0?\./,''):String(pick);
    await page.screenshot({path:join(dir,`frame-${tag}-${name}.png`)});
    console.log(i,name,t.toFixed(2),cut.face);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
