/** Painted portrait checks. Drive the actual roster, camera and dialogue,
 * then expose the independent blink and vowel drawings for inspection. */
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pkg from '../package.json' with {type:'json'};
const dir=join(import.meta.dirname,'../shots');
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
const errors:string[]=[];
const user=process.argv.slice(2);
const officers=['kaito','mira','juno','reyes'];
const who=user.length ? user : officers;
try {
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,190));});
  await page.addInitScript(()=>localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor'],told:{maro1:0}})));
  await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
  const shot=async(name:string,ms=460)=>{
    await page.waitForTimeout(ms);
    await page.screenshot({path:join(dir,`paint-${name}.png`)});
  };
  const file=page.locator('.officer-file');
  await page.getByRole('button',{name:'Continue voyage'}).click();
  await page.locator('#menu .inspect').click();
  const painting=file.locator('.actor-cel');
  for(const id of who.filter(id=>officers.includes(id))) {
    await file.locator('.file-roster button').filter({hasText:new RegExp(id,'i')}).click();
    await painting.waitFor({state:'visible',timeout:9000});
    await shot(id);
    await page.keyboard.press('q');
    await painting.waitFor({state:'hidden'});
    await shot(id+'-turn',300);
    await page.keyboard.press('r');
    await painting.waitFor({state:'visible'});
    await page.setViewportSize({width:390,height:782});
    await shot(id+'-phone');
    await page.setViewportSize({width:1600,height:900});
    await page.keyboard.press('2');
    await shot(id+'-stance',750);
    await page.keyboard.press('Equal');
    await page.keyboard.press('Equal');
    await page.keyboard.press('Equal');
    await shot(id+'-stance-near',620);
    await page.keyboard.press('1');
  }
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Resume voyage'}).click();
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await page.waitForTimeout(800);
  for (const id of who.filter(id=>officers.includes(id)||['maro','ilma','pip'].includes(id))) {
    await page.evaluate(id=>{
      const app=(window as any).orihime;
      app.talk.open(id+'1',app.session().locals[0].pid,'keys');
    },id);
    await page.locator('.talk.solo .seat .actor-cel').waitFor({state:'visible',timeout:9000});
    await shot(id+'-line',890);
    await page.setViewportSize({width:390,height:782});
    await shot(id+'-talkup',585);
    await page.setViewportSize({width:1600,height:900});
    await page.keyboard.press('Escape');
    console.log(id+' file, camera, conversation and return');
  }
  await page.setViewportSize({width:1800,height:740});
  await page.evaluate(async ids=>{
    const {PaintedPortrait,warmPortrait}=await import('/src/client/portraits.ts' as string);
    document.body.replaceChildren();
    const c=document.createElement('canvas');
    c.width=1800; c.height=740;
    c.style.cssText='position:fixed;inset:0;width:100%;height:auto;';
    document.body.append(c);
    const g=c.getContext('2d')!;
    const p=new PaintedPortrait();
    g.fillStyle='#132041';g.fillRect(0,0,c.width,c.height);
    const centres:Record<string,[number,number]>={tessaly:[452,353],vael:[416,290],corvane:[339,296],adeyemi:[344,269],elias:[363,258],pip:[574,476],ilma:[622,396],maro:[519,360],kaito:[563,329],mira:[670,340],juno:[570,377],reyes:[567,382]};
    for(const [i,id] of ids.entries()) {
      for(let k=0;k<90&&!warmPortrait(id);k++) await new Promise(resolve=>setTimeout(resolve,40));
      const w=450,h=740;
      for(const [j,[blink,level]] of [[false,0],[false,.53],[false,1],[true,0]].entries()) {
        if(!p.show(id,blink,level)) throw new Error(id+' cel missing');
        const sheet=p.sheet;
        if (ids.length===1 && !centres[id]) g.drawImage(sheet,0,0,sheet.width,sheet.height,j*w,0,w,w*sheet.height/sheet.width);
        else {
          const [x,y]=centres[id]??[545,351];
          g.drawImage(sheet,x-272,y-112,544,224,i*w,j*h/4,w,h/4);
        }
      }
    }
  },who);
  await shot(who.join('-')+'-mouth',80);
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
