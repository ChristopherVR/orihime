/** Play the built releases in an isolated browser. Deliberately delay, then
 * fail, one model on the first visit and check recovery with an existing save. */
import { strict as assert } from 'node:assert';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { ENTRANCE_IDS, ENTRANCES } from '../src/story/entrances.ts';
import { sceneOf } from '../src/story/scenes.ts';
import { packModel } from './pack.ts';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { once } from 'node:events';
import { chromium } from 'playwright-core';

const root=join(import.meta.dirname,'..');
const sources=(await readdir(join(root,'src/client/art'))).filter(name=>name.endsWith('.glb'));
// Static packages rename every archive. Check the bytes that were
// actually served so a missing, stale or duplicated mesh cannot pass.
const fingerprint=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
const expected=new Map<string,string>();
for (const name of sources){
  const bytes=await readFile(join(root,'src/client/art',name));
  expected.set(name,fingerprint(await packModel(bytes)));
}
const releases={
  web:{dir:'dist',mount:'/'},
  phone:{dir:'dist/phone',mount:'/phone/'},
  static:{dir:'dist-artifact',mount:'/ori/'},
};
const mime:Record<string,string>={
  '.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.webmanifest':'application/manifest+json',
  '.json':'application/json','.mp3':'audio/mpeg','.ogg':'audio/ogg','.webp':'image/webp','.png':'image/png',
  '.woff2':'font/woff2','.gz':'application/gzip',
};
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
try {
  for(const [edition,{dir,mount}] of Object.entries(releases)){
    if(process.argv[2] && process.argv[2]!==edition) continue;
    const base=resolve(root,dir);
    const archives=new Map<string,string>(), clips=new Set<string>();
    const gate=Promise.withResolvers<void>();
    let interrupt=edition==='web';
    const server=createServer(async(req,res)=>{
      const path=new URL(req.url!,'http://localhost/').pathname;
      if(!path.startsWith(mount)) {errors.push('outside mount '+path);return void res.writeHead(404).end();}
      const file=resolve(base,path.slice(mount.length)||'index.html');
      if(!file.startsWith(base+sep))return void res.writeHead(403).end();
      if(path.endsWith('.gz')){
        if(interrupt && path.includes('officers.glb')) {
          await gate.promise;
          return void res.writeHead(503).end();
        }
      }
      if(path.includes('/audio/')) clips.add(path);
      try{
        const data=await readFile(file);
        if(path.endsWith('.gz')) archives.set(path,fingerprint(data));
        res.writeHead(200,{'content-length':data.length,'content-type':mime[extname(file)]??'application/octet-stream'});
        res.end(data);
      }catch{
        errors.push('Missing '+path);
        res.writeHead(404).end();
      }
    });
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const addr=server.address();
    assert.ok(addr && typeof addr!=='string');
    const phone=edition==='phone';
    const page=await browser.newPage({hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1536,height:864}});
    page.setDefaultTimeout(22000);
    const shot=(tag:string)=>page.screenshot({path:join(root,'shots','launch-'+edition+'-'+tag+'.png')});
    page.on('websocket', () => errors.push('Unexpected socket on the release screen'));
    page.on('request', req => {
      const url = new URL(req.url());
      if (/^https?:$/.test(url.protocol) && url.origin !== `http://127.0.0.1:${addr.port}`) errors.push('External request to ' + url.origin);
    });
    page.on('pageerror',err=>{ if(!interrupt) errors.push(String(err)); });
    page.on('console',m=>{ if(m.type()==='error' && !interrupt)errors.push(m.text().slice(0,341)); });
    try {
      // A shared room link cannot activate co-op on either static edition.
      const invite = edition === 'web' ? '' : '?room=BCDFGH#room=BCDFGH';
      await page.goto(`http://127.0.0.1:${addr.port}${mount}${invite}`,{waitUntil:'commit'});
      if(interrupt) {
        // Only the officers file is withheld. Wait until every other GLB
        // has finished decoding, even as the library grows.
        await page.waitForFunction(count=>{
          const meter=document.querySelector<HTMLProgressElement>('#launch progress');
          const fraction=(count-1)/count;
          return !!meter && Math.abs(meter.value-fraction)<1e-6 &&
            document.querySelector('#launch output')?.textContent===Math.floor(100*fraction)+'%';
        },sources.length);
        await shot('receiving');
        await page.evaluate(()=>localStorage.setItem('orihime:hero',JSON.stringify('juno')));
        gate.resolve();
        const retry=page.getByRole('button',{name:'Retry'});
        await retry.waitFor();
        assert.ok(await retry.evaluate(b=>b.matches(':focus')));
        await page.setViewportSize({width:360,height:740});
        await shot('interrupted');
        interrupt=false;
        await retry.click();
        await page.setViewportSize({width:1536,height:864});
      }
      await page.locator('.deck .sail').first().waitFor();
      await page.locator('#launch').waitFor({state:'detached'});
      assert.equal(archives.size,sources.length);
      const served=new Set(archives.values());
      for (const [filename,signature] of expected)
        assert(served.has(signature),`Missing or obsolete ${filename} in ${edition}`);
      assert.equal(await page.evaluate(()=>!!(window as any).orihime),false);
      assert.equal(await page.getByRole('button',{name:'Online co-op'}).isVisible(),edition==='web');
      assert.equal(await page.locator('#menu .hero, #menu input').count(),0);
      await shot('title');
      const go=async(s:string)=>{
        const locator=page.locator(s).first();
        await (phone?locator.tap():locator.click());
      };
      await go('.deck .sail');
      if(edition==='web')assert.equal(await page.locator('.hero[aria-pressed=true] b').innerText().then(v=>v.toLowerCase()),'juno');
      assert.equal(await page.locator('.act-route li').count(),3);
      await shot('setup');
      await go('#menu .inspect');
      await page.locator('.officer-file[open]').waitFor();
      await page.keyboard.press('4');
      await page.waitForTimeout(510);
      await shot('flight');
      await page.keyboard.press('Escape');
      await go('.departure .depart');
      await page.locator('.cinema .subtitle').waitFor({timeout:49000});
      const skip=page.getByRole('button',{name:'Skip film'});
      await (phone?skip.tap():skip.click());
      await page.locator('#hud:not([hidden]):not(.entering) .plate').first().waitFor();
      await page.waitForTimeout(550);
      await shot('game');
      if(phone) {
        await go('.touch .heavy');
        await page.locator('.touch .heavy.recharging').waitFor();
      }else{
        await page.keyboard.down('c');
        await page.locator('.inflight .heavy[data-mode=recover]').waitFor();
        await page.keyboard.up('c');
      }
      assert.ok([...clips].some(s=>s.endsWith(phone?'/opening.mp3':'.ogg')));
      // An old log unlocks both openings. Selecting the aftermath also
      // exercises the packaged worker, which must load without a DOM.
      await page.addInitScript(()=>{
        localStorage.setItem('orihime:voyage', JSON.stringify({
          done:['harbor','moon','jupiter','nightforge'], seen:['forgeOut'],
        }));
        window.Worker = class extends Worker {
          constructor(url:string|URL, options?:WorkerOptions) {
            super(url,options);
            this.addEventListener('error',e=>(window as any).rehearsal=e.message);
            this.addEventListener('message',e=>{if(e.data===null)(window as any).rehearsal='ready';});
          }
        };
      });
      await page.reload();
      await go('.utilities .films');
      await page.waitForFunction(()=>(window as any).rehearsal);
      assert.equal(await page.evaluate(()=>(window as any).rehearsal),'ready');
      for(const id of ENTRANCE_IDS){
        await go(`[data-film="${id}"]`);
        await go('.play-reel');
        const film=page.locator('.cinema:not([hidden]):not(.dark)');
        await film.waitFor();
        const cue=ENTRANCES[id];
        await film.locator('input[aria-label="Replay position"]').evaluate((slider:HTMLInputElement,t)=>{
          slider.valueAsNumber=t;
          slider.dispatchEvent(new Event('input'));
        },cue.accent+.5);
        const title=film.locator('.act-title h2');
        await title.waitFor();
        assert.equal(await title.textContent(),cue.act.title);
        const song=sceneOf(id).music;
        assert([...clips].some(s=>s.endsWith('/'+song+(phone?'.mp3':'.ogg'))), 'Missing '+song);
        await page.keyboard.press('Escape');
        await page.locator('.film-archive').waitFor();
      }
      assert.deepEqual(errors,[]);
      console.log(edition,archives.size,'meshes loaded,',clips.size,'audio requests. Officer preview, film, combat, Nightforge rehearsal and both act openings passed.');
    } finally {
      gate.resolve();
      await page.close();
      server.closeAllConnections();
      server.close();
    }
  }
} finally {
  if(errors.length)console.error(errors.slice(0,5));
  await browser.close();
}
