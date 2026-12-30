/** Start, skip, quit and finish Nightforge from a link and from the archive.
 * Intercept every storage write as well as comparing the voyage at the end. */
import assert from 'node:assert/strict';
import { PIER } from '../src/story/nightforge.ts';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
const phone=process.argv.includes('--touch');
const watch=process.argv.includes('--watch');
const page=await browser.newPage({hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1600,height:900}});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,260)); if(m.text().startsWith('Chapter entered')) console.log(m.text());});
const take=async(tag:string)=>{
  await page.waitForTimeout(340);
  await page.screenshot({path:'shots/chapter-'+tag+'.png'});
};
const by=(name:string)=>page.getByRole('button',{name,exact:true});
const press=async(sel:string)=>{
  const b=page.locator(sel);
  if (phone) await b.tap(); else await b.click();
};
const ready=async(id:string)=>{
  await page.waitForFunction(id=>{
    const film=(window as any).orihime.cinema;
    return film.playing===id && film.t>.61;
  },id);
};
const skip=async()=>phone?await press('.cinema:not([hidden]) .skip'):await page.keyboard.press('Enter');
const duel=async()=>{
  await press('.chapter-duel');
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='nightforge');
  const start=await page.evaluate(()=>{
    const w=(window as any).orihime.view();
    return {hero:w.players[0].hero,done:w.done,lamp:w.lamp,difficulty:w.campaign.difficulty,x:w.players[0].x,y:w.players[0].y};
  });
  console.log('Court',start);
  assert.equal(start.x,0);
  assert.equal(start.done,7);
  assert.equal(start.hero,'mira');
  assert.equal(start.difficulty,0);
  assert.ok(start.y < -560 && start.y > -830);
};
const check=async()=>{
  const result=await page.evaluate(()=>{
    const w=window as any;
    return {writes:w.chapterWrites,clean:w.original.every(([key,value]:string[])=>localStorage.getItem(key!)===value)};
  });
  assert.deepEqual(result,{writes:[],clean:true});
  assert.deepEqual(errors,[]);
};
try {
  page.setDefaultTimeout(18000);
  await page.addInitScript(()=>{
    const w=window as any;
    w.original=[
      ['orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon','jupiter','nightforge'],seen:['forgeIn','firstCut','forgeOut'],difficulty:2,slot:71,saved:834336})],
      ['orihime:crew:0:mira',JSON.stringify({hero:'mira',scrap:4567})],
      ['orihime:hero',JSON.stringify('juno')],
    ];
    for (const [key,value] of w.original) localStorage.setItem(key,value);
    w.chapterWrites=[];
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value) {
      if(/^orihime:(voyage|crew:|hero|difficulty)/.test(key)) w.chapterWrites.push(key);
      original.apply(this,[key,value]);
    };
  });
  const url=new URL(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  url.searchParams.set('chapter','nightforge');
  await page.goto(url.toString());
  await page.waitForSelector('.chapter-play');
  await page.evaluate(()=>document.fonts.ready);
  if(!phone) assert.equal(await page.locator(':focus').getAttribute('class'),'chapter-play');
  for (const [width,height] of (phone?[[320,568],[390,844],[412,915],[568,320],[844,390],[390,844]]:[[1920,1080],[2560,1080],[1280,720],[1024,768],[1600,900]])) {
    await page.setViewportSize({width:width!,height:height!});
    await take(String(width));
    const positions=await page.evaluate(()=>{
      const menu=document.querySelector<HTMLElement>('.nightforge')!;
      const overflow=menu.scrollHeight-menu.clientHeight;
      const outside=[...menu.querySelectorAll('button,h1,p')].filter(b=>{
        const r=b.getBoundingClientRect();
        return r.x<0||r.right>innerWidth+1||r.bottom>innerHeight+overflow+1||b.scrollWidth>b.clientWidth+2;
      });
      return {overflow,outside:outside.map(b=>b.className+' '+b.textContent)};
    });
    console.log(width,height,positions);
    assert.equal(positions.overflow,0);
    if(positions.outside.length) errors.push(width+' '+positions.outside);
  }
  await press('.chapter-ending');
  await ready('forgeOut');
  await press('.film-scenes');
  await page.waitForSelector('.scene-index');
  await press('.scene-choice:has-text("Come with me")');
  await page.waitForFunction(()=> {
    const film=(window as any).orihime.cinema;
    return film.t>155 && film.t<157 && !film.paused;
  });
  await press('.hold-film');
  await press('.film-scenes');
  await take(phone?'scenes-touch':'scenes');
  await press('.scene-choice:has-text("First light")');
  await page.waitForFunction(t=>{
    const film=(window as any).orihime.cinema;
    return film.t===t && film.paused;
  },PIER.light);
  await press('.hold-film');
  await skip();
  await page.waitForSelector('.nightforge');
  await press('.boarding-party [aria-label=Mira]');
  await press('.chapter-rank');
  await press('.chapter-rank');
  await press('.chapter-rank');
  await press('.chapter-approach');
  await ready('forgeIn');
  if (watch) {
    await page.evaluate(async()=>{
      const {bot,input,seeded}:typeof import('../test/helpers.ts') = await import('/test/helpers.ts' as string);
      const win=window as any, app=win.orihime;
      const session:import('../src/client/session.ts').Session=app.session(), world=session.debugWorld!;
      const pilot=bot(world,.82,seeded(8));
      const step=session.step.bind(session);
      const log=win.performanceLog={route:[] as string[],rooms:[] as number[],samples:0,first:0,last:0,frames:0,stalls:[] as number[]};
      let id='', prior=-1;
      session.step=sample=>{
        step(l=>{
          sample(l);
          const {seq,...buttons}=input(pilot(world.players[0]!));
          return buttons;
        });
        const key=world.scene?.id??'';
        if (key && id!==key) {
          log.route.push(key);
          console.info('Chapter entered',key,world.tick);
        }
        id=key;
        if (world.active>=0 && !log.rooms.includes(world.active)) log.rooms.push(world.active);
        if (world.sortie.losses>1 || world.tick>60*650) win.stuck=true;
        log.samples++;
      };
      function count(){
        const film=app.cinema;
        if(film.playing==='forgeOut' && film.t>0 && prior!==film.t) {
          if(prior<0) log.first=film.t;
          else if(film.t-prior>.040)log.stalls.push(prior);
          log.last=prior=film.t;
          log.frames++;
        }
        if(session===app.session()) requestAnimationFrame(count);
      }
      count();
    });
    await page.waitForFunction(()=>!!(window as any).stuck || (window as any).orihime.report.playing,undefined,{timeout:710000});
    await take('returned');
    const info=await page.evaluate(()=>{
      const win=window as any;
      const v=win.orihime.view();
      return {...win.performanceLog,stuck:!!win.stuck,losses:v.sortie.losses,signals:v.sortie.signals};
    });
    console.log('Return',info);
    assert.deepEqual(info.rooms,[0,1,2,3]);
    assert.deepEqual(info.route,['forgeIn','atGate','firstCut','forgeOut','rollCall']);
    assert.ok(!info.stuck && info.last>PIER.end-.25);
    assert.equal(await page.locator('.roll-call .ballot').isVisible(),false);
    await by('Return to chapter').click();
    await page.waitForSelector('.nightforge');
    await check();
    console.log('Chapter complete, report dismissed, voyage unchanged');
  } else {
    await skip();
    await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='nightforge');
    await take(phone?'landed-touch':'landed');
    const current=await page.evaluate(()=>{
      const w=(window as any).orihime.view();
      return [w.done,w.players[0].hero,w.campaign.difficulty,w.players[0].stats.edge];
    });
    assert.deepEqual(current,[0,'mira',0,3]);
    await page.keyboard.press('Escape');
    await by('Leave chapter').waitFor();
    await take(phone?'leave-touch':'leave');
    await by('Leave chapter').click();
    await page.waitForSelector('.nightforge');
    await check();
    await duel();
    await take(phone?'gate-touch':'gate');
    if (!phone) {
      await page.keyboard.down('w');
      await page.waitForFunction(()=>(window as any).orihime.cinema.playing==='firstCut');
      await page.keyboard.up('w');
      await ready('firstCut');
      await skip();
      await page.waitForFunction(()=>!(window as any).orihime.view().scene);
      await page.waitForTimeout(2450);
      await take('combat');
    }
    await page.keyboard.press('Escape');
    await by('Leave chapter').click();
    await press('.chapter-exit');
    assert.equal(new URL(page.url()).search,'');
    await page.locator('.utilities .films').click();
    await page.locator('[data-film=forgeOut][aria-pressed=true]').waitFor();
    await take(phone?'archive-touch':'archive');
    await press('.reel-visit');
    await press('.chapter-exit');
    await page.locator('[data-film=forgeOut][aria-pressed=true]').waitFor();
    await check();
    console.log('Cleared all chapter routes without writing voyage, officer, hero or difficulty preferences.');
  }
} catch(e) {
  console.error(errors,await page.evaluate(()=>{
    const v=(window as any).orihime?.view();
    return [v?.stage,v?.scene?.id,document.querySelector('#menu')?.className,v?.players[0]?.y];
  }));
  await take(phone?'failed-touch':'failed');
  throw e;
} finally {await browser.close();}
