/** Exercise both optional decisions using real hold / release controls.
 * Enter the cleared rooms in a disposable rehearsal. The simulation owns
 * the transfer timer, inventory, party positions and campaign flags. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import type { World } from '../src/sim/types.ts';
import pkg from '../package.json' with {type:'json'};

const phone=process.argv.includes('--touch');
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const page=await browser.newPage({hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1600,height:900}});
const errors:string[]=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250));});
page.setDefaultTimeout(20000);
const snap=(id:string)=>page.screenshot({path:`shots/relief-${phone?'phone':'keys'}-${id}.png`});
const gesture=phone?await page.context().newCDPSession(page):undefined;
const hold=async()=>{
  if(!gesture)return page.keyboard.down('e');
  const key=page.locator('button.use:visible');
  await key.waitFor();
  const b=(await key.boundingBox())!;
  const point={x:b.x+b.width/2,y:b.y+b.height/2,id:1};
  await gesture.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
};
const release=async()=>{
  if(!gesture)return page.keyboard.up('e');
  await gesture.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
};

try{
  const url=new URL(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  url.searchParams.set('chapter','nightforge');
  await page.goto(url.href);
  const start=page.locator('.chapter-duel');
  if(phone)await start.tap();else await start.click();
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='nightforge');
  for(const stage of ['harbor','nightforge'] as const){
    const tug=stage==='harbor';
    if(!tug&&phone)await page.setViewportSize({width:844,height:390});
    await page.evaluate(async(stage)=>{
      const {loadStage}:typeof import('../src/sim/world.ts')=await import('/src/sim/world.ts' as string);
      const w:World=(window as any).orihime.session().debugWorld;
      w.campaign.seen.push('passengerList');
      if(stage==='nightforge'){
        w.campaign.seen.push('inTow');
        w.campaign.convoy=3;
      }
      loadStage(w,stage);
      w.done=stage==='harbor'?1:7;
      for(const call of w.sortie.calls)call.left=0;
      Object.assign(w.players[0]!,{x:0,y:-350});
    },stage);
    await page.waitForFunction(text=>document.body.innerText.includes(text),tug?'Send the tug':'districts');
    await page.waitForTimeout(312);
    await snap(stage);
    await hold();
    await page.waitForFunction(()=>((window as any).orihime.view()?.sortie?.transfer?.ticks??0)>=8);
    await release();
    await page.waitForFunction(()=>!(window as any).orihime.view().sortie.transfer);
    assert.equal(await page.evaluate(isTug=>{
      const v=(window as any).orihime.view();
      return isTug?!!v.campaign.tug:v.sortie.bank!==undefined;
    },tug),false,'An interrupted hold must cancel');
    await hold();
    await page.waitForFunction(()=>((window as any).orihime.view()?.sortie?.transfer?.ticks??0)>=21);
    await snap(stage+'-transfer');
    await page.waitForFunction(isTug=>{
      const v=(window as any).orihime.view();
      return isTug?v.campaign.tug:v.sortie.bank===-1;
    },tug);
    await release();
    await page.waitForTimeout(380);
    await snap(stage+'-done');
    const result=await page.evaluate(()=>{
      const v=(window as any).orihime.view();
      return {tug:v.campaign.tug,districts:v.campaign.districts,transfer:!!v.sortie.transfer};
    });
    assert.equal(result.tug,true);
    assert.equal(result.transfer,false);
    if(!tug)assert.equal(result.districts,4);
    console.log(stage,result);
  }
  assert.deepEqual(errors,[]);
} catch(error) {
  await snap('failed');
  console.log(errors,await page.evaluate(()=>document.body.innerText.slice(-850)));
  throw error;
} finally { await browser.close(); }
