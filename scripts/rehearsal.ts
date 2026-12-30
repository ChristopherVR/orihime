/** Verify the cold and prepared paths vertex for vertex in a real browser. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import type { RoomFixtures } from '../src/client/three/vertexStream.ts';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
try{
  const page=await browser.newPage();
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const url=process.env.SILK_URL??'http://localhost:'+pkg.config.webPort;
  await page.goto(url);
  await page.waitForSelector('.deck .sail');
  const result=await page.evaluate(async()=>{
    const { Cinema }:typeof import('../src/client/cinema.ts')=await import('/src/client/cinema.ts' as string);
    const { baked }:typeof import('../src/client/three/toon.ts')=await import('/src/client/three/toon.ts' as string);
    const film=new Cinema(document.createElement('div'),(window as any).orihime.cinema.screen);
    const before=new Set(baked.keys());
    film.cuts('forgeOut');
    const edit=film as any;
    for(let i=0;i<edit.views.length;i++)edit.setOf(i);
    const wanted=new Set([...baked.keys()].filter(k=>!before.has(k)));
    const parts=wanted.size;
    const mismatches:string[]=[];
    let bytes=0,original=0,vertices=0;
    await new Promise<void>((resolve,reject)=>{
      const worker=new Worker('/src/client/court.worker.ts',{type:'module'});
      const timer=setTimeout(()=>reject(Error('Rehearsal did not finish')),45000);
      worker.onerror=e=>reject(Error(e.message));
      worker.onmessage=({data}:MessageEvent<RoomFixtures|null>)=>{
        if(!data){
          clearTimeout(timer);
          worker.terminate();
          return resolve();
        }
        for(const fixture of data.parts){
          const {key}=fixture;
          if(!wanted.delete(key))continue;
          const check=baked.get(key)!;
          for(const layer of ['solid','ink','light'] as const){
            const piece=fixture[layer],ref=check[layer];
            if(!piece||!ref){
              if(piece||ref)mismatches.push(key+': '+layer);
              continue;
            }
            const index=piece.index;
            bytes+=index.byteLength;
            vertices+=index.length;
            for(const [attr,buffer] of Object.entries(ref.attributes)){
              const source=attr==='onorm'?'normal':attr as 'normal'|'color'|'position'|'gloss';
              const a=piece[source],g=buffer.array,d=buffer.itemSize;
              if(!a||g.length!==d*index.length){
                mismatches.push(key+': count '+attr);
                continue;
              }
              bytes+=a.byteLength;
              original+=g.byteLength;
              outer:for(let i=0;i<index.length;i++)for(let j=0;j<d;j++)
                if(!Object.is(a[index[i]!*d+j],g[i*d+j])){
                  mismatches.push(key+' '+layer+' '+attr+' vertex '+i);
                  break outer;
                }
            }
          }
        }
      };
    });
    film.stop();
    return {parts,vertices,bytes,original,missing:[...wanted],mismatches};
  });
  console.log(result);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.mismatches,[]);
  assert.deepEqual(result.missing,[]);
  assert(result.bytes<result.original*.6);

  // A first-time viewer can enter, leave and restart before the last room
  // arrives. This also exercises the fallback if a browser blocks workers.
  await page.goto(new URL('?chapter=nightforge',url).href);
  const watch=page.locator('.chapter-ending');
  await watch.click();
  await page.locator('.cinema.skippable').waitFor();
  await page.keyboard.press('Escape');
  await watch.click();
  await page.waitForFunction(()=>{
    const film=(window as any).orihime.cinema;
    return film.playing==='forgeOut'&&film.t>.6;
  },undefined,{timeout:45000});
  await page.keyboard.press('Escape');
  await watch.waitFor();
  assert.deepEqual(errors,[]);
  console.log('Skipped during loading, replayed and returned to the chapter.');
}finally{await browser.close();}
