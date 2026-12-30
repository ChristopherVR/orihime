/** Run both new encounters through local room, snapshots, input and WebGL.
 * Switch between real keyboard / phone input and a pilot that uses only the
 * same actions. No changes to mission state or to the clock. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};
import type { Session } from '../src/client/session.ts';
import type { Passage } from '../src/sim/passage.ts';

const phone=process.argv.includes('--touch');
const long=process.argv.includes('--watch');
const prefix=phone?'phone':'desk';
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1600,height:900},hasTouch:phone});
const errors:string[]=[];
page.on('pageerror',e=>{console.log('Exception',e.message);if(errors.length<12)errors.push(e.message);});
page.on('console',m=>{if(m.type()==='error'&&errors.length<12)errors.push(m.text().slice(0,460));});
const take=async(name:string)=>{
  await page.screenshot({path:`shots/passage-${prefix}-${name}.png`});
  console.log(name,await page.evaluate(()=>{const app=(window as any).orihime;
    const p:Passage|undefined=app.view().scene?.passage;
    return p?[p.phase,p.time,p.heat,p.saves,p.restarts]:app.cinema.playing??app.view().stage;}));
};
const enter=async(id:string)=>{
  await page.waitForFunction(k=>{const f=(window as any).orihime.cinema;return f.playing===k&&f.t>.65;},id,{timeout:120000});
  if(!long) {
    if(phone)await page.locator('.cinema:not([hidden]) .skip').tap();
    else await page.keyboard.press('Enter');
  }
};
const play=async(id:string)=>{
  await page.waitForFunction(k=>{const app=(window as any).orihime;return app.passage.playing===k&&app.view().scene.passage?.time>18;},id,{timeout:110000});
};
const at=async(n:number,t:number)=>{
  await page.waitForFunction(([phase,age])=>{
    const p:Passage|undefined=(window as any).orihime.view().scene?.passage;
    return p&&(p.phase>phase!||p.phase===phase&&p.age>=age!);
  },[n,t],{timeout:46000});
};
const fly=async()=>{
  await page.evaluate(async()=>{
    const {crossing}:typeof import('../test/formation.ts')=await import('/test/formation.ts' as string);
    const app=(window as any).orihime, s:Session=app.session();
    const old=app.passage.read.bind(app.passage);
    const w=s.debugWorld!;
    app.passage.read=(l:Session['locals'][number])=>{
      const sampled=old(l);
      if(!w.scene?.passage)return sampled;
      return {...sampled,...crossing(w.scene.passage,l.pid,w.campaign.difficulty)};
    };
  });
};
try{
  const url=new URL(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  url.searchParams.set('chapter','nightforge');
  await page.goto(url.href);
  if(phone)await page.locator('.chapter-play').tap();else await page.locator('.chapter-play').click();
  await enter('underRed');
  await play('redRun');
  await take('start');
  const pilot=()=>page.evaluate(()=>{const p:Passage=(window as any).orihime.view().scene.passage;return [p.crew[0]!.x,p.time,p.crew[0]!.leap];});
  const before=await pilot();
  if(phone){
    const box=(await page.locator('.passage-stick').boundingBox())!;
    const tap=await page.context().newCDPSession(page);
    const point={x:box.x+box.width*.86,y:box.y+box.height*.5,id:1};
    await tap.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await page.waitForTimeout(454);
    await tap.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await page.keyboard.down('d');
    await page.waitForTimeout(490);
    await page.keyboard.up('d');
  }
  const after=await pilot();
  assert(after[0]!>before[0]!+16,JSON.stringify([before,after]));
  const pause=async()=>phone?await page.locator('.passage-menu').tap():await page.keyboard.press('Escape');
  await pause();
  await page.waitForTimeout(170);
  const frozen=await pilot();
  await take('pause');
  await page.waitForTimeout(330);
  assert.deepEqual(await pilot(),frozen);
  if(phone)await page.locator('.passage-pause button').first().tap();else await pause();
  if(phone)await page.setViewportSize({width:844,height:390});
  await fly();
  await at(0,96);await take('jump');
  await at(0,315);await take('drone');
  await at(0,560);await take('engine');
  await at(1,116);await take('return');
  await at(1,522);await take('winch');
  await at(2,92);await take('together');
  await page.waitForFunction(()=>((window as any).orihime.view().scene?.passage?.signal??-1)>0);
  await take('signal');
  await enter('passengerList');
  await enter('twoKnocks');
  await play('blueRun');
  await take('ferry');
  if(phone)await page.setViewportSize({width:390,height:844});
  await at(0,158);await take('shot');
  if(phone)await page.setViewportSize({width:568,height:320});
  await at(0,334);await take('blue');
  await at(0,398);await take('shield');
  await at(1,173);await take('second');
  await at(2,168);await take('third');
  await at(3,6);await take('clear');
  await enter('inTow');
  await enter('forgeIn');
  await page.waitForFunction(()=>{const v=(window as any).orihime.view();return v.stage==='nightforge'&&!v.scene;},null,{timeout:86000});
  await take('landed');
  assert.equal(await page.evaluate(()=>(window as any).orihime.view().campaign.convoy),3);
  assert.deepEqual(errors,[]);
} finally {
  if(errors.length)console.log(errors);
  await browser.close();
}
