/** Browser test for the club's local output and the adaptive score handoff. */
import { RECORDS } from '../src/story/records.ts';
import { continueVoyage } from './depart.ts';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
try {
  const page=await browser.newPage({viewport:{width:1536,height:864}});
  page.on('pageerror',e=>{console.error(e); errors.push(e.message);});
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  page.setDefaultTimeout(12000);
  const shot=async (tag:string)=>{
    await page.waitForTimeout(300);
    await page.screenshot({path:join(import.meta.dirname,'../shots',`club-${tag}.png`)});
    const cropped=await page.locator('.jukebox,.now-playing,.genres,.turn-keys,.club-catalogue,.record-shelf').evaluateAll(nodes=>
      nodes.filter(n=>n.scrollWidth>n.clientWidth+1 || (!n.classList.contains('record-shelf')&&n.scrollHeight>n.clientHeight+1)).map(n=>[n.className,n.clientWidth,n.scrollWidth,n.clientHeight,n.scrollHeight]));
    assert.deepEqual(cropped,[],tag+' cropped controls '+JSON.stringify(cropped));
  };
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  const track=(id:string)=>page.locator('[data-k="track-'+id+'"]');
  await page.addInitScript(()=>{
    localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon'],difficulty:1,loop:0}));
    const p={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    (window as any).pad=p;
    navigator.getGamepads=()=>[p] as any;
  });
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  await continueVoyage(page);
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  const tap=async (index:number)=>{
    for(const pressed of [true,false]) {
      await page.evaluate(({index,pressed})=>Object.assign((window as any).pad.buttons[index],{pressed,value:+pressed}),{index,pressed});
      await page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    }
  };
  const state=()=>page.evaluate(()=>{
    const p=(window as any).orihime.turntable;
    return {id:p.id,playing:p.running,position:+p.position,length:+p.length,paused:p.paused,peak:p.waveform.length,
      context:p.needle?.ctx?.state,buffer:p.needle?.src.buffer.duration};
  });
  const playing=(id:string)=>page.waitForFunction(id=>{
    const p=(window as any).orihime.turntable;
    return p.id===id&&p.running&&p.position>.15;
  },id).catch(async error=>{
    const info=await page.evaluate(()=>{
      const o=(window as any).orihime;
      return {player:[o.view().players[0].x,o.view().players[0].y], active:o.turntable.active, paused:o.turntable.paused, failed:o.turntable.failed, screen:document.querySelector('.now-playing')?.textContent};
    });
    console.error(id,await state(),info); throw error;
  });
  async function stand(near:boolean) {
    await page.evaluate(near=>{
      const o=(window as any).orihime;
      Object.assign(o.session().debugWorld.players[0],near ? {x:340,y:791} : {x:0,y:230});
    },near);
    await page.waitForTimeout(580);
  }
  const use=async()=>{
    await page.keyboard.down('e');await page.waitForTimeout(140);await page.keyboard.up('e');
    await page.waitForSelector('.jukebox .sleeve');
  };
  await stand(true);
  await use();
  assert.equal(await page.locator('.track').count(),RECORDS.length);
  await shot('first');
  await page.route('**/audio/music/club1.ogg*',async r=>{ await new Promise(res=>setTimeout(res,490)); await r.continue(); });
  await track('club1').click();
  await track('club2').click();
  await playing('club2');
  await page.waitForTimeout(500);
  const initial=await state();
  assert.equal(initial.context,'running');
  assert.equal(initial.id,'club2');
  assert.equal(initial.peak,115);
  assert.equal(initial.length,initial.buffer);
  await button('Pause record').click();
  const paused=await state();
  assert.ok(paused.paused&&!paused.playing);
  const dial=page.locator('.waveform input');
  const box=(await dial.boundingBox())!;
  await page.mouse.click(box.x+.53*box.width,box.y+12);
  await page.waitForTimeout(380);
  const seek=await state();
  assert.ok(Math.abs(seek.position/seek.length-.53)<.023,JSON.stringify(seek));
  await button('Play record').click();
  await playing('club2');
  await page.waitForTimeout(340);
  assert.ok((await state()).position>seek.position+.23);
  await button('Add favourite').click();
  await shot('playing');
  await button('Favourites').click();
  assert.equal(await page.locator('.track').count(),1);
  await shot('favourites');
  await button('Orchestra').click();
  await track('rollcall').click();
  await playing('rollcall');
  await shot('rollcall');
  await button('All').click();
  await page.keyboard.press('PageUp');
  await playing('transit');
  await page.keyboard.press('PageDown');
  await playing('rollcall');
  await page.keyboard.press('Escape');
  await stand(false);
  const away=await state();
  assert(!away.playing);
  await page.waitForTimeout(370);
  assert.equal((await state()).position,away.position);
  await stand(true);
  await playing('rollcall');
  assert((await state()).position>away.position);
  await use();
  await button('Club').click();
  await track('club1').click();
  await playing('club1');
  await page.evaluate(()=>{const p=(window as any).orihime.turntable;p.seek(p.length-.15);});
  await playing('club2');
  await button('Repeat record').click();
  await page.evaluate(()=>{const p=(window as any).orihime.turntable;p.seek(p.length-.15);});
  await page.waitForTimeout(630);
  assert((await state()).position<2 && (await state()).id==='club2');
  await button('All').click();
  for(const [id,cover] of [['embers','nightforge'], ['laststar','last-star']] as const) {
    await track(id).click();
    await playing(id);
    const art = page.locator('.jukebox .sleeve');
    await art.evaluate((img: HTMLImageElement) => img.decode());
    assert((await art.getAttribute('src'))?.includes(cover));
    await shot(id);
  }
  await track('club2').click();
  await playing('club2');
  for(const [width,height] of [[390,844],[844,390],[320,568],[568,320],[1024,768],[1280,720]]) {
    await page.setViewportSize({width:width!,height:height!});
    await shot('size-'+width);
  }
  await page.keyboard.press('Escape');
  await tap(9);
  await page.waitForFunction(()=>(window as any).orihime.view()?.players.length===2);
  await page.evaluate(()=>Object.assign((window as any).orihime.session().debugWorld.players[1],{x:391,y:786}));
  await page.waitForTimeout(450);
  await tap(12);
  await page.waitForSelector('.jukebox .sleeve');
  await tap(5);
  await playing('club3');
  await tap(2);
  assert((await state()).paused);
  await tap(4);
  await playing('club2');
  await button('Stop record').click();
  assert.equal((await state()).id,null);
  await page.keyboard.press('Escape');
  await page.reload();
  await continueVoyage(page);
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await stand(true);await use();
  await button('Favourites').click();
  await track('club2').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Catalogue, audio clock, source race, pause, seek, playlist, repeat, room fade, 6 layouts, second controller and saved favourite passed.');
} finally {await browser.close();}
