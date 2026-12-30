/** Check every single expression against the ink bounds and the alpha of
 * its own cel. Save contact sheets for the radio and dialogue overlays.
 * node scripts/acting.ts */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { CastId } from '../src/story/cast.ts';
import type { Art, Mouth } from '../src/client/ink.ts';
import type { Feel } from '../src/client/three/heads.ts';
import pkg from '../package.json' with {type:'json'};
const dir=join(import.meta.dirname,'../shots');
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
try {
  const errors:string[]=[];
  const page=await browser.newPage({viewport:{width:1440,height:820}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,171));});
  await page.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result=await page.evaluate(async()=>{
    const {preparePortraits,warmPortrait,warmCel}=await import('/src/client/portraits.ts' as string) as typeof import('../src/client/portraits.ts');
    const {keyFor}=await import('/src/client/takes.ts' as string) as typeof import('../src/client/takes.ts');
    const {SHAPES}=await import('/src/client/visemes.ts' as string) as typeof import('../src/client/visemes.ts');
    const names:CastId[]=['kaito','mira','juno','reyes','maro','ilma','pip','adeyemi','elias','vael','corvane','tessaly'];
    const poses:Feel[]=['calm','warm','sad','stern','shock','shout'];
    const keys=new Map<Art,string>();
    for (const name of names)for(const pose of poses)for(const wing of [false,true]) {
      const key=keyFor(name,pose,wing);
      if(key && !keys.has(key))keys.set(key,name+' '+(wing?'flight':pose));
    }
    await preparePortraits(names,[...keys.keys()]);
    const list=[...names.map(name=>({label:name,...warmPortrait(name)!})),
      ...Array.from(keys,([spec,label])=>({label,...warmCel(spec)!}))];
    const frames=document.createElement('canvas');
    const side=219, cols=SHAPES+1;
    frames.style.display='block';
    frames.width=cols*side;
    frames.height=list.length*side;
    const proof=frames.getContext('2d')!;
    proof.fillStyle='#12182b';
    proof.fillRect(0,0,frames.width,frames.height);
    const errors:string[]=[];
    const totals=[];
    for(const [row,{label,spec,img}] of list.entries()) {
      if(!spec||!img) throw new Error('Missing image for '+label);
      const [x,y,w,h]=spec.features;
      const pad=25;
      const make=()=>{
        const canvas=document.createElement('canvas');
        canvas.width=w+pad*2;
        canvas.height=h+pad*2;
        const g=canvas.getContext('2d',{willReadFrequently:true})!;
        g.translate(pad-x,pad-y);
        return g;
      };
      const image=make(),overlay=make();
      image.drawImage(img,0,0);
      const W=image.canvas.width,H=image.canvas.height;
      const skin=image.getImageData(0,0,W,H).data;
      const unique=new Set<string>();
      let outside=0,leaks=0;
      for(const shut of [false,true])for(let lip=0;lip<SHAPES;lip++){
        overlay.clearRect(x-pad,y-pad,W,H);
        spec.draw(overlay,shut,lip as Mouth);
        const rgba=overlay.getImageData(0,0,W,H).data;
        let sum=0, count=0;
        for(let i=3;i<rgba.length;i+=4) {
          const a=rgba[i]!;
          if(a<12)continue;
          const px=(i>>>2)%W-pad,py=Math.floor((i>>>2)/W)-pad;
          count++;
          sum+=(a+rgba[i-1]!+rgba[i-2]!+rgba[i-3]!)*(i+7);
          if(px<0 || py<0 || px>=w || py>=h)outside++;
          if(skin[i]!<170)leaks++;
        }
        unique.add(sum+','+count);
        if(!shut||!lip){
          const col=shut?SHAPES:lip, dim=Math.max(w,h)+26;
          const l=(W-dim)/2,top=(H-dim)/2;
          for(const layer of [image.canvas,overlay.canvas]) {
            proof.drawImage(layer,l,top,dim,dim,side*col,side*row,side-3,side-3);
          }
        }
      }
      if(outside || leaks || unique.size!==SHAPES*2)errors.push(JSON.stringify({label,outside,leaks,frames:unique.size}));
      totals.push(label);
    }
    frames.id='plates';
    document.body.replaceChildren(frames);
    frames.style.cssText='position:fixed;top:0;left:0;z-index:200;display:block;transform-origin:top left;';
    return {w:frames.width,side,totals,errors};
  });
  for(let i=0;i<result.totals.length;i+=4) {
    const group=result.totals.slice(i,i+4);
    await page.setViewportSize({width:result.w,height:group.length*result.side});
    await page.locator('#plates').evaluate((el,dy)=>{el.style.top=-dy+'px';},i*result.side);
    await page.screenshot({path:join(dir,'exposures-'+i+'.png')});
    console.log(i,group);
  }
  const captain=result.totals.flatMap((label,i)=>label.startsWith('maro')?[i]:[]);
  assert.equal(captain.length,3);
  await page.setViewportSize({width:result.w,height:captain.length*result.side});
  await page.locator('#plates').evaluate((el:HTMLCanvasElement,{rows,side})=>{
    const proof=document.createElement('canvas');
    proof.height=side*rows.length;
    proof.width=el.width;
    rows.forEach((y,i)=>proof.getContext('2d')!.drawImage(el,0,side*y,el.width,side,0,side*i,el.width,side));
    proof.style.cssText='position:fixed;top:0;left:0;display:block;';
    document.body.replaceChildren(proof);
  },{rows:captain,side:result.side});
  await page.screenshot({path:join(dir,'captain-acting.png')});
  assert.deepEqual([...errors,...result.errors],[]);
  console.log('Checked every drawing and blink for',result.totals.length,'poses.');
}finally{await browser.close();}
