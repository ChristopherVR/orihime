/** Only in-game UI events are used after loading a first or a complete save. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { REELS } from '../src/story/films.ts';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
try {
  const errors:string[]=[];
  const page=await browser.newPage({hasTouch:true,viewport:{width:1600,height:900}});
  page.setDefaultTimeout(14000);
  page.on('pageerror',err=>{console.error(err); errors.push(err.message);});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const key=(code:string)=>page.keyboard.press(code);
  const by=(name:string)=>page.getByRole('button',{name,exact:true});
  const ready=()=>page.locator('.art-mount .art-mat.ready').waitFor();
  const screenshot=async(tag:string)=>{
    await page.waitForTimeout(235);
    if(await page.locator('.art-book').count()){
      await page.waitForFunction(()=>{
        const strip=document.querySelector('.filmstrip')!.getBoundingClientRect();
        return [...document.querySelectorAll('.folio-thumb')].every(el=>{
          const b=el.getBoundingClientRect();
          return !b.width || b.left>=strip.right || b.right<=strip.left || el.querySelector('.ready');
        });
      });
      const clipped=await page.locator('.art-book').evaluate(root=>{
        const picks=[...root.querySelectorAll('header button,.leaf,.art-mount')];
        return picks.filter(node=>{
          const b=node.getBoundingClientRect();
          return b.left< -1 || b.right>innerWidth+1 || b.top< -1 || b.bottom>innerHeight+1;
        }).map(q=>q.className);
      });
      assert.deepEqual(clipped,[],tag);
    }
    await page.screenshot({path:join(import.meta.dirname,'../shots/album-'+tag+'.png')});
  };
  await page.addInitScript(()=>{
    const pad={index:0,connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    (window as any).pad=pad;
    navigator.getGamepads=()=>[pad] as any;
  });
  const tap=async(index:number)=>{
    for(const pressed of [true,false]) {
      await page.evaluate(({index,pressed})=>Object.assign((window as any).pad.buttons[index],{pressed,value:+pressed}),{index,pressed});
      await page.evaluate(()=>new Promise<void>(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
    }
  };
  await page.goto(process.env.SILK_URL ?? 'http://localhost:'+pkg.config.webPort);
  await by('New voyage').waitFor();
  const open=async (seen:string[])=>{
    const before=JSON.stringify({seen,done:['saturn']});
    await page.evaluate(json=>localStorage.setItem('orihime:voyage',json),before);
    await page.reload();
    await by('Film archive').click();
    return before;
  };
  await open(['saturn']);
  await key('x');
  await ready();
  const roll=page.locator('.folio-thumb');
  assert.equal(await roll.count(),13);
  assert.equal(await page.locator('.art-title h3').textContent(),'Kaito Arden');
  assert.equal(await page.locator('.folio-thumb[title*="Afterword"]').count(),0);
  await screenshot('original');
  await by('Next illustration').click();
  await ready();
  assert.equal(await page.locator('.art-title h3').textContent(),'Mira Solheim');
  await key('Escape');
  await page.locator('.open-book').waitFor();
  const before=await open(REELS);
  await page.locator('[data-film=afterglow]').click();
  await screenshot('archive');
  await tap(2);
  await ready();
  assert.equal(await roll.count(),38);
  await screenshot('headset');
  await tap(5);
  await ready();
  assert.equal(await page.locator('.art-title h3').textContent(),'The last segment');
  await tap(0);
  await page.locator('.art-book.close-look').waitFor();
  await tap(1);
  await page.locator('.art-book:not(.close-look)').waitFor();
  await tap(1);
  await page.locator('.open-book').waitFor();
  assert.equal(await page.locator('.reel-entry[aria-pressed=true]').getAttribute('data-film'),'afterglow');
  await by('Art book').click();
  await key('Home');
  await ready();
  const art=page.locator('.art-mount');
  for(let i=0;i<38;i++) {
    await ready();
    const info=await art.evaluate(el=>{
      const a=el.getBoundingClientRect(),b=el.querySelector('.art-mat')!.getBoundingClientRect();
      const page=el.closest('.art-book')!;
      return {title:el.getAttribute('title'),area:b.width*b.height,whole:a.width+1>=b.width && a.height+1>=b.height,
        frame:page.querySelector('.leaf-counter')!.textContent,overflow:page.scrollWidth-page.clientWidth};
    });
    assert(info.whole && info.area>40000 && info.overflow<2,JSON.stringify(info));
    assert.equal(info.frame,String(i+1).padStart(2,'0')+' / 38');
    if([3,5,8,10,11,14,19,24,30,32,33,35,37].includes(i))await screenshot('print'+i);
    await key('ArrowRight');
  }
  await key('End');
  for(const [tag,width,height] of [['up',390,844],['side',844,390],['mini',320,606]] as const){
    await page.setViewportSize({width,height});
    await ready();
    await screenshot(tag+'-watch');
    await key('Home');
    await ready();
    await screenshot(tag+'-hero');
    await art.tap();
    await page.locator('.art-book.close-look').waitFor();
    await screenshot(tag+'-zoom');
    await key('Escape');
    const cdp=await page.context().newCDPSession(page);
    const rect=(await art.boundingBox())!;
    for(let i=0;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{
      type:i?'touchMove':'touchStart',touchPoints:[{x:rect.x+rect.width*(.79-.065*i),y:rect.y+rect.height*.45}],
    });
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.detach();
    await ready();
    assert.equal(await page.locator('.art-mount').getAttribute('title'),'Mira Solheim');
    await key('Escape');
    await by('Art book').waitFor();
    await screenshot(tag+'-films');
    await by('Art book').tap();
    await key('End');
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem('orihime:voyage')),before);
  assert.deepEqual(errors,[]);
  console.log('13 starting prints, all 38 pictures, controller, zoom, swipe and return. Save unchanged.');
} finally { await browser.close(); }
