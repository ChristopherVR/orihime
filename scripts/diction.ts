/** Verify every lip insert used on the actors. A mark which reaches an
 * adjacent tile can show up as a stripe across the chin or a broken scar. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import type { CastId } from '../src/story/cast.ts';
import type { Feel } from '../src/client/three/heads.ts';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
try{
  const page=await browser.newPage({viewport:{width:1308,height:1210}});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result=await page.evaluate(async()=>{
    const {CAST,castOf}=await import('/src/story/cast.ts' as string) as typeof import('../src/story/cast.ts');
    const {faceTexture}=await import('/src/client/three/heads.ts' as string) as typeof import('../src/client/three/heads.ts');
    const {isSoft}=await import('/src/client/three/people.ts' as string) as typeof import('../src/client/three/people.ts');
    const {FACE_ROWS}=await import('/src/client/three/illustration.ts' as string) as typeof import('../src/client/three/illustration.ts');
    const {SHAPES}=await import('/src/client/visemes.ts' as string) as typeof import('../src/client/visemes.ts');
    const failures:string[]=[];
    const cast=(Object.keys(CAST) as CastId[]).filter(who=>{
      const l=castOf(who).look; return l.gear || l.sculpt;
    });
    const proof=document.createElement('canvas');
    proof.id='diction';
    proof.width=1308;
    proof.height=cast.length*110;
    const q=proof.getContext('2d')!;
    const feels: Feel[]=['calm','stern','warm','shock','sad','shout'];
    let total=0;
    for(const [i,id] of cast.entries())for(const feel of feels) {
      const l=castOf(id).look;
      const tex=faceTexture(l,isSoft(id),`${feel}:open`);
      const page=tex.image as HTMLCanvasElement;
      const c=page.getContext('2d')!;
      const px=page.width/28,w=page.width/3,h=8*px;
      const key=`${id} ${feel}`;
      if(page.height!==px*FACE_ROWS)failures.push(key+' atlas height');
      if(faceTexture(l,isSoft(id),`${feel}:shut`)!==tex)failures.push(key+' allocates on blink');
      const prints=new Set<number>();
      for(let m=0;m<SHAPES;m++){
        const left=(m%3)*w,top=(38+8*Math.floor(m/3))*px;
        const x0=Math.ceil(left),W=Math.floor(left+w)-x0;
        const buf=c.getImageData(x0,top,W,h);
        let touching=0,bits=0,hash=0;
        for(let p=0;p<W*h;p++) {
          const a=buf.data[p*4+3]!;
          if(a<31)continue;
          const x=p%W,y=Math.floor(p/W);
          if(x<1 || y<2 || x>=W-1 || y>=h-2) touching++;
          bits++;
          hash=Math.imul(hash,33)+Math.imul(x,y)+a|0;
        }
        if(touching || bits<px*px*.85)failures.push(`${key} ${m} touches ${touching}, ink ${bits}`);
        prints.add(hash);
        total++;
        if(feel==='stern'){
          const x=114+m*199, y=i*110;
          q.fillStyle=l.skin;
          q.fillRect(x,y,198,109);
          q.drawImage(page,7*px,(11.2+6.9)*px,14*px,7.7*px,x,y,198,109);
          q.drawImage(page,left,top,w,h,x+33,y+8.5,132,113);
          if(!m){
            q.fillStyle='white';
            q.font='bold 16px system-ui';
            q.fillText(id,13,y+57);
          }
        }
      }
      if(prints.size!==SHAPES)failures.push(key+' duplicates');
    }
    document.body.replaceChildren(proof);
    proof.style.cssText='position:fixed;inset:0;background:#0c1120;';
    return {failures,cast,total};
  });
  const dir=join(import.meta.dirname,'../shots');
  mkdirSync(dir,{recursive:true});
  await page.screenshot({path:join(dir,'crew-diction.png')});
  assert.deepEqual([...errors,...result.failures],[]);
  assert.equal(result.cast.length,11);
  assert.equal(result.total,396);
  console.log('Checked',result.total,'speech drawings in six moods on',result.cast.length,'rigged faces.');
}finally{await browser.close();}
