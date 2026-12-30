/** Run against Vite. Only mission placement and rates under test are seeded.
 * Fire and jump feed the normal input loop. A fresh profile owns each attempt. */
import { continueVoyage } from './depart.ts';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const errors:string[]=[];
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const origin=process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
try {
  for (const touch of process.argv.includes('touch') ? [true] : [false,true]) {
    const page=await browser.newPage({hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1536,height:864}});
    page.setDefaultTimeout(22000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
    page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
    await page.addInitScript(()=>localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon']})));
    await page.goto(origin);
    const shot=async(name:string,width?:number,height?:number)=>{
      if(width&&height) await page.setViewportSize({width,height});
      await page.waitForTimeout(245);
      const issues=await page.evaluate(()=>{
        const rects=[...document.querySelectorAll<HTMLElement>('.touch button,.inflight:not([hidden]),.plate,.prompt,.conditions')].filter(el=>el.offsetWidth>0);
        const hit:string[]=[];
        for (const [i,a] of rects.entries()){
          const ar=a.getBoundingClientRect();
          if (ar.left < -1 || ar.right > innerWidth+1 || ar.bottom>innerHeight+1 || ar.top<0) hit.push(a.className+' offscreen');
          for(const b of rects.slice(0,i)){
            const br=b.getBoundingClientRect();
            const x=Math.min(ar.right,br.right)-Math.max(ar.left,br.left);
            const y=Math.min(ar.bottom,br.bottom)-Math.max(ar.top,br.top);
            const circle=a.closest('.touch') && b.closest('.touch');
            if(circle && Math.hypot(ar.left+ar.width/2-br.left-br.width/2,ar.top+ar.height/2-br.top-br.height/2) >= (ar.width+br.width)/2-1) continue;
            if(x>2&&y>2) hit.push(a.className+' × '+b.className+' ('+Math.round(x)+' × '+Math.round(y)+')');
          }
        }
        return hit;
      });
      if(issues.length)errors.push(name+' '+issues.join(', '));
      await page.screenshot({path:join(import.meta.dirname,'../shots/instruments-'+name+'.png')});
    };
    await continueVoyage(page, touch);
    await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
    const stage=async(id:string,meter=66)=>{
      await page.evaluate(async({id,meter})=>{
        const {loadStage}=await import('/src/sim/world.ts' as string);
        const s=(window as any).orihime.session();
        const w=s.debugWorld;
        loadStage(w,id);
        for(const p of w.players) Object.assign(p,{meter,hp:p.d.maxHp*.62});
        w.sortie.signals=1;
      },{id,meter});
      await page.waitForFunction(id=>{
        const v=(window as any).orihime.view();
        return v?.stage===id && !v.scene;
      },id);
      await page.waitForTimeout(850);
    };
    const add=async(device:string,hero:string)=>{
      await page.evaluate(async({device,hero})=>{
        const {loadProfile}=await import('/src/client/save.ts' as string);
        const s=(window as any).orihime.session();
        s.addLocal(loadProfile(s.locals.length,hero,''),device);
      },{device,hero});
      await page.waitForFunction(hero=>(window as any).orihime.view()?.players.some((p:any)=>p.hero===hero),hero);
    };
    if (!touch) {
      await stage('moon',100);
      const bar=page.locator('.inflight');
      assert.equal(await bar.locator('.special span').textContent(),'cannon');
      await page.keyboard.down('c');
      await bar.locator('.heavy[data-mode=recover]').waitFor();
      await page.keyboard.up('c');
      assert.match(await bar.locator('.heavy strong').innerText(),/[0-4]\.\ds/);
      await shot('missiles');
      await page.keyboard.press('f');
      await bar.locator('.special[data-mode=active]').waitFor();
      await shot('dawn');
      await stage('nightforge',50);
      await shot('forge');
      await page.evaluate(async()=>{
        const {video}=(window as any).orihime.graphics;
        video.hints=false;
      });
      await page.locator('.inflight:not(.labelled)').waitFor({timeout:3200});
      assert.ok(!await bar.locator('kbd').first().isVisible());
      assert.ok(!await page.locator('.conditions').isVisible());
      await shot('quiet',1152,720);
      await page.evaluate(async()=>{
        const {video}=(window as any).orihime.graphics;
        video.hints=true;
      });
      await stage('harbor');
      await page.mouse.down({button:'right'});
      await bar.locator('.shoot[data-mode=jammed]').waitFor();
      await page.mouse.up({button:'right'});
      await shot('jam',1350,780);
      await page.keyboard.press('f');
      await page.locator('.cutin.quick.on').waitFor();
      await shot('lance');
      await stage('orihime');
      await add('keys2','mira');
      await stage('saturn',25);
      await page.locator('.inflight.mini').nth(1).waitFor();
      await shot('pair',1536,864);
      assert.equal(await page.locator('.mini .heavy kbd').nth(1).textContent(),'Num 2');
      await stage('orihime');
      await add('pad0','juno'); await add('pad1','reyes');
      await stage('harbor',100);
      await shot('four');
      await shot('small',960,540);
      assert.deepEqual(await page.locator('.mini .special span').allTextContents(),['lance','shock','swarm','field']);
    } else {
      await stage('mars');
      await page.locator('.touch .heavy').tap();
      await page.locator('.touch .heavy.recharging').waitFor();
      await page.getByRole('button',{name:'Jump',exact:true}).tap();
      await page.locator('.touch .dodge.recharging').waitFor();
      await shot('jump');
      await stage('kharis');
      await page.locator('.touch .special').waitFor();
      assert.equal(await page.locator('.touch .special').textContent(),'Lance');
      await shot('skiff',850,390);
      await page.locator('.touch .special').tap();
      await page.waitForFunction(()=>(window as any).orihime.view().players[0].meter<50);
      await stage('orihime');
      await add('pad0','mira');
      await stage('nightforge',55);
      await page.locator('.touch .thread').waitFor();
      await shot('together',844,390);
      await shot('both',360,790);
    }
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS · reloads, Dawn Cannon, hints, sidearm jam, local keyboards, four seats, touch Strider and skiff');
} finally {if(errors.length) console.error(errors); await browser.close();}
