/** UI to simulation and back, including rebuilding from the browser save. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const folder=join(import.meta.dirname,'../shots');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const viewport={width:1536,height:864};
try {
  const page=await browser.newPage({viewport,hasTouch:true});
  page.setDefaultTimeout(8500);
  const errors:string[]=[];
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
    if(localStorage.getItem('orihime:voyage'))return;
    const row=(signals:number)=>({stars:2,signals,ticks:7241,clears:2});
    const campaign={done:['saturn','mars','harbor','moon','jupiter','nightforge'],found:['box','penelope'],seen:['firstJump'],told:{maro1:0,mira1:0},
      records:{saturn:row(1),mars:row(0),harbor:row(3),moon:row(2),jupiter:row(3),nightforge:row(3)}};
    localStorage.setItem('orihime:voyage',JSON.stringify(campaign));
    localStorage.setItem('orihime:crew:0:kaito',JSON.stringify({scrap:2000,cores:4}));
  });
  const shot=async(name:string)=>{
    await page.waitForTimeout(521);
    await page.screenshot({path:join(folder,'plans-'+name+'.png')});
    const bad=await page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('.plan-data .btn,.plan-title h2,.plan-tuning .btn,.bench-pages .btn,.plan-origin,.plans .rack-lens')]
      .filter(b=>{const rect=b.getBoundingClientRect();return rect.top<0||rect.right>innerWidth+.25||rect.bottom>innerHeight+2||rect.width<24||b.scrollWidth-b.clientWidth>3;})
      .map(b=>b.className+' '+b.textContent+' '+b.scrollWidth+'/'+b.clientWidth));
    if(bad.length)errors.push(name+' '+bad.join(' / '));
  };
  const key=(name:string)=>page.locator(`#panels [data-k="${name}"]`);
  const play=async()=>{
    await continueVoyage(page);
    await page.waitForFunction(()=>{const v=(window as any).orihime.view();return v?.players.length&&!v.scene;});
  };
  const bench=async()=>{
    await page.evaluate(async()=>{
      const {STAGES}=await import('/src/sim/stages.ts' as string);
      const o=(window as any).orihime;
      const spot=STAGES.orihime.spots.find((s:any)=>s.kind==='bench');
      Object.assign(o.session().debugWorld.players[0],{x:spot.x,y:spot.y+85});
    });
    await page.waitForTimeout(510);
    await page.keyboard.press('e',{delay:85});
    await key('open-plans').waitFor();
  };
  await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
  await play();
  await bench();
  await shot('yard');
  await key('open-plans').click();
  await shot('saturn');
  assert(await key('finish-edge').isDisabled());
  assert(await key('assemble').isEnabled());
  await page.keyboard.press('PageDown');
  await shot('unanswered');
  assert(await key('assemble').isDisabled());
  await page.evaluate(()=>(window as any).orihime.panels.pad({next:true},.02));
  assert(await key('finish-drive').isEnabled());
  await key('finish-drive').click();
  await shot('drive');
  const before=await page.locator('.plan-info .rack-facts dd').allTextContents();
  assert.equal(before.length,2);
  await key('assemble').click();
  await page.locator('.plan-foot .built').waitFor();
  await shot('built');
  const checkLoadout=()=>page.evaluate(()=>{
    const o=(window as any).orihime;
    const p=o.view().players[0],bag=o.session().bags.get(p.id);
    return {base:p.d.gunBase,quantity:bag.items.length,cores:p.cores,scrap:p.scrap,bonus:bag.items.at(-1).affixes.at(-1)[0]};
  });
  const loaded=await checkLoadout();
  assert.equal(loaded.quantity,4);
  assert.equal(loaded.cores,3);
  assert(loaded.scrap<2000 && loaded.scrap>1200);
  assert.equal(loaded.base,'pistol');
  assert.equal(loaded.bonus,'speed');
  await key('assemble').click();
  await key('equip').click();
  await page.waitForFunction(()=>(window as any).orihime.view().players[0].d.gunBase==='coldrepeater');
  await shot('fitted');
  assert.deepEqual(await page.locator('.gear .rack-facts dd').allTextContents(),before);
  await page.keyboard.press('Escape');
  await key('plan-nightforge').click();
  await shot('nightforge');
  await page.keyboard.press('Escape');
  for (const [id,width,height] of [['phone',390,800],['small',320,568],['landscape',844,390],['short',640,320],['tablet',820,1180]] as const) {
    await page.setViewportSize({width,height});
    await shot(id+'-yard');
    await key('open-plans').tap();
    await key('plan-harbor').tap();
    await key('finish-edge').tap();
    await shot(id);
    await page.keyboard.press('Escape');
  }
  await page.keyboard.press('Escape');
  await page.setViewportSize(viewport);
  await page.waitForTimeout(780);
  await page.reload();
  await play();
  assert.deepEqual(await checkLoadout(),{...loaded,base:'coldrepeater'});
  await bench();
  await key('open-plans').click();
  await key('plan-harbor').click();
  assert(await key('finish-drive').isEnabled());
  assert.deepEqual(errors,[]);
  console.log('Rescue plans passed. Locked, original, tuned, buy, equip, reload and six layouts.');
} finally {await browser.close();}
