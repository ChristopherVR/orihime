/** Play the harbor drill from start to finish using only controller input.
 * Run one named officer or the whole crew while the dev build is up. */
import assert from 'node:assert/strict';
import { mkdirSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};
const folder=join(import.meta.dirname,'../shots');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
try {
  for(const name of process.argv.slice(2).length?process.argv.slice(2):['kaito','mira','juno','reyes']) {
    const page=await browser.newPage({viewport:{width:1600,height:900}});
    page.on('pageerror',e=>errors.push(name+' '+e.stack));
    page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels')) errors.push(m.text());});
    await page.addInitScript(()=>{
      const pad={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      (window as any).pad=pad;
      navigator.getGamepads=()=>[pad] as any;
    });
    await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
    await page.locator('.deck .drills').click();
    await page.locator('.cadet').filter({hasText:new RegExp(name,'i')}).click();
    await page.locator('.course-row:nth-child(2)').click();
    await page.locator('.launch-drill').focus();
    await page.evaluate(()=>{(window as any).pad.buttons[0].pressed=true;});
    await page.waitForFunction(()=>(window as any).orihime.session()?.trial?.ticks>0);
    await page.evaluate(async()=>{
      const target={x:-316,y:557};
      const {pad,orihime:o}=window as any;
      let count=0,turns=0,previous=-1;
      (window as any).footage={};
      const play=()=>{
        const s=o.session(),trial=s?.trial,v=o.view(),p=v?.players[0];
        for(const b of pad.buttons) b.pressed=false;
        if(!trial || trial.outcome) return;
        if(p) {
          const range=(a:any)=>Math.hypot(a.x-p.x,a.y-p.y);
          const steer=(a:any)=>[(a.x-p.x)/Math.max(1,range(a)),(a.y-p.y)/Math.max(1,range(a))];
          const e=v.enemies.filter((e:any)=>e.hp>0).sort((a:any,b:any)=>range(a)-range(b))[0];
          const rescuing=!trial.saves && trial.ticks<460;
          const move=rescuing?target:e;
          const sight=e?steer(e):[1,0];
          const walk=move&&range(move)>(rescuing?44:61)?steer(move):[0,0];
          pad.axes=[...walk,...sight];
          const heal=p.hp<p.d.maxHp*.47 && p.flasks>0;
          if(heal) pad.buttons[1].pressed=trial.ticks%6<3;
          if(e && !heal){
            const d=range(e);
            const heavy=trial.skilled&&turns%4===2;
            pad.buttons[heavy?6:2].pressed=d<=(heavy?117:99) && (!heavy || trial.ticks%8<4);
            pad.buttons[7].pressed=d>112 && (trial.skilled || rescuing);
            pad.buttons[3].pressed=trial.wave>=1 && p.meter>=100 && d<148 && trial.skilled;
          }
          const actor=o.renderer.actors.get('p'+p.id)?.fig;
          const gl=o.renderer.screen.gl;
          if(actor && (actor.edges.R?.mesh.visible || actor.edges.L?.mesh.visible)) {
            if(previous!==p.swing){turns++;previous=p.swing;}
            count++;
            const footage=(window as any).footage;
            if(count>1 && !footage.strike && e && range(e)<155) {
              const shot=gl.domElement.toDataURL('image/png');
              if(shot.length>200000) footage.strike=shot;
            }
          }
          (window as any).combat={count,turns,wave:trial.wave,hits:trial.hits,hp:p.hp};
        }
        requestAnimationFrame(play);
      };
      play();
    });
    const snap=async(id:string)=>page.screenshot({path:join(folder,`boarding-${name}-${id}.png`)});
    await page.waitForFunction(()=>((window as any).combat?.count>7)||(window as any).orihime.session()?.trial.outcome,undefined,{timeout:26000});
    await snap('break');
    await page.waitForFunction(()=>!!(window as any).orihime.session()?.trial.outcome,undefined,{timeout:118000});
    await page.waitForTimeout(540);
    await snap('result');
    const {run,frame}=await page.evaluate(()=>{
      const {combat,footage,orihime:o}=window as any;
      const t=o.session().trial;
      return {run:{...combat,score:t.score,medal:t.medal,saves:t.saves,seconds:t.ticks/60,outcome:t.outcome},frame:footage.strike};
    });
    console.log(name,JSON.stringify(run));
    if(frame) writeFileSync(join(folder,`boarding-${name}-strike.png`),Buffer.from(frame.split(',')[1],'base64'));
    if(!run.count || run.outcome!=='clear' || run.medal!==3) errors.push(name+' '+JSON.stringify(run));
    await page.close();
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
