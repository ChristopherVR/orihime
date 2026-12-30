/** Check live poses, audio sync and the return to the chapter in a new browser. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { nightforgeStills } from '../src/story/replay.ts';
import pkg from '../package.json' with {type:'json'};

const touch=process.argv.includes('--touch');
const url=new URL(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
url.searchParams.set('chapter','nightforge');
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage({isMobile:touch,hasTouch:touch,
    viewport:touch?{width:390,height:844}:{width:1536,height:864}});
  const errors:string[]=[];
  page.setDefaultTimeout(32000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,155));});
  await page.addInitScript(()=>{
    const w=window as any;
    const Sound=AudioContext;
    window.AudioContext=class extends Sound {
      constructor(options?:AudioContextOptions){super(options);w.audio=this;}
      async resume() {
        if (w.delayUnlock && this.state==='suspended') {
          w.delayed=true;
          await new Promise(r=>setTimeout(r,215));
        }
        return super.resume();
      }
    };
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args) {
      if((this.buffer?.duration??0)>300)w.score={when:args[0],offset:args[1]};
      start.apply(this,args);
    };
    const stop=AudioBufferSourceNode.prototype.stop;
    w.cuts=0;w.tails=[];
    AudioBufferSourceNode.prototype.stop=function(when=0){
      if(this.context.state==='suspended'){
        if((this.buffer?.duration??0)>300)w.cuts++;
        if(when>this.context.currentTime)w.tails.push(when-this.context.currentTime);
      }
      stop.call(this,when);
    };
    const write=Storage.prototype.setItem;
    w.writes=[];
    Storage.prototype.setItem=function(key,value){
      if(/^orihime:(voyage|crew:|hero|difficulty|volumes)/.test(key))w.writes.push(key);
      write.call(this,key,value);
    };
  });
  const still=async(t:number)=>page.waitForFunction(at=>{
    const w=window as any,film=w.orihime?.cinema;
    return film?.playing==='forgeOut' && film.paused && w.audio?.state==='suspended'
      && Math.abs(film.t-at)<.00001 && !!film.set;
  },t);
  const press=async(selector:string)=>touch?page.locator(selector).tap():page.locator(selector).click();
  for(const [shot,at] of Object.entries(nightforgeStills)){
    url.searchParams.set('shot',shot);
    await page.goto(url.href);
    await still(at);
    const strip=page.locator('.shot-strip');
    await strip.waitFor();
    assert.equal(await strip.locator('[aria-pressed=true]').getAttribute('data-shot'),shot);
    const frozen=await page.evaluate(()=>(window as any).audio.currentTime);
    await page.waitForTimeout(260);
    assert.equal(await page.evaluate(()=>(window as any).audio.currentTime),frozen);
    await page.screenshot({path:'shots/nightforge-still-'+shot+(touch?'-touch':'')+'.png'});
    let time:number=at;
    if(touch){
      await page.setViewportSize({width:844,height:390});
      await still(at);
      await page.waitForTimeout(260);
      await page.screenshot({path:'shots/nightforge-still-'+shot+'-wide.png'});
    }else{
      const n=Math.round(at*60);
      await page.keyboard.press('Period');
      await still((n+1)/60);
      await page.keyboard.press('Comma');
      time=n/60;
      await still(time);
    }
    // On the first play gesture a phone may take several display frames
    // to start its audio output. Keep the performance on the held frame.
    if(shot==='glove')await page.evaluate(()=>{(window as any).delayUnlock=true;});
    await press('.hold-film');
    await page.waitForFunction(at=>{
      const w=window as any;
      return w.audio.state==='running' && w.orihime.cinema.t>at+.28;
    },time);
    const check=await page.evaluate(()=>{
      const w=window as any,a=w.score;
      w.delayUnlock=false;
      return {time:w.orihime.cinema.t,score:a&&a.offset+w.audio.currentTime-a.when,writes:w.writes,delayed:w.delayed};
    });
    console.log(shot,time,check);
    if(shot==='glove')assert.ok(check.delayed);
    assert.ok(Math.abs(check.score-check.time)<.09);
    assert.deepEqual(check.writes,[]);
    assert.equal(await strip.isVisible(),false);
    if(shot==='glove'){
      await press('.hold-film');
      await strip.waitFor();
      await page.waitForFunction(()=>(window as any).audio.state==='suspended');
      const choices=Object.entries(nightforgeStills);
      for(const i of [3,0,2,3,1,0,3,2,1]){
        const [id,t]=choices[i]!;
        if(touch)await press('[data-shot='+id+']');
        else await page.keyboard.press(String(i+1));
        await still(t);
        assert.equal(new URL(page.url()).searchParams.get('shot'),id);
        assert.equal(await strip.locator('[aria-pressed=true]').getAttribute('data-shot'),id);
      }
      const cuts=await page.evaluate(()=>({cuts:(window as any).cuts,tails:(window as any).tails}));
      assert(cuts.cuts>=9);
      assert.deepEqual(cuts.tails,[]);
      console.log('Paused seeks',cuts);
      const widths=touch?[[320,568],[568,320],[390,844],[844,390]]:[[1024,768],[1152,896],[1920,1080],[2560,1080],[1536,864]];
      for(const [width,height] of widths){
        await page.setViewportSize({width:width!,height:height!});
        const bad=await strip.evaluate(nav=>{
          let end=0;
          return Array.from(nav.querySelectorAll('button,time')).filter(el=>{
            const rect=el.getBoundingClientRect();
            if(!rect.width)return false;
            const outside=rect.top<0||rect.bottom>innerHeight+.2||rect.left<end-.2||rect.right>innerWidth+.2||el.scrollWidth>el.clientWidth+2;
            end=rect.right;
            return outside;
          }).map(el=>el.textContent);
        });
        assert.deepEqual(bad,[],String(width));
      }
      await press('.film-scenes');
      await page.locator('.scene-index').waitFor();
      assert.equal(await strip.isVisible(),false);
      await page.keyboard.press('Escape');
      await strip.waitFor();
      await press('.hold-film');
      await page.waitForFunction(t=>{
        const w=window as any,a=w.score;
        return w.audio.state==='running' && w.orihime.cinema.t>t+.3
          && Math.abs(a.offset+w.audio.currentTime-a.when-w.orihime.cinema.t)<.09;
      },nightforgeStills.hands);
    }
    if(touch)await press('.cinema .skip');
    else await page.keyboard.press('Escape');
    await page.locator('.chapter-ending').waitFor();
    assert.equal(new URL(page.url()).searchParams.has('shot'),false);
    if(touch)await page.setViewportSize({width:390,height:844});
    assert.deepEqual(errors,[]);
  }
  url.searchParams.set('shot','constructor');
  await page.goto(url.href);
  await page.locator('.chapter-ending').waitFor();
  assert.equal(await page.evaluate(()=>!!(window as any).orihime.cinema.playing),false);
  await press('.chapter-ending');
  await page.waitForFunction(()=>{
    const film=(window as any).orihime.cinema;
    return film.playing==='forgeOut'&&!film.paused&&film.t>.4&&film.t<4;
  });
  assert.deepEqual(errors,[]);
  console.log('Unknown shot opens the chapter. Watch aftermath starts from the beginning.');
}finally{await browser.close()}
