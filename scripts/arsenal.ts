/** True combat geometry, including muzzle locations and local grip frames. */
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const out=join(import.meta.dirname,'../shots');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:1500,height:920}});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.stack??e.message));
  page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels')) errors.push(m.text());});
  await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
  await page.waitForSelector('.deck .sail');
  const {sheets,results}=await page.evaluate(async()=>{
    const path='/src/client/';
    const {displayItem}:typeof import('../src/client/icons.ts')=await import(path+'icons.ts');
    const {person}:typeof import('../src/client/three/people.ts')=await import(path+'three/people.ts');
    const {Studio}:typeof import('../src/client/three/studio.ts')=await import(path+'three/studio.ts');
    const {baseOf}:typeof import('../src/sim/items.ts')=await import(path+'../sim/items.ts');
    const studio=new Studio((window as any).orihime.renderer.screen.gl);
    const sheets:Record<string,string>={},results=[];
    for (const [set,models] of Object.entries({
      steel:['sabre','duskblade','maul','anvil','pike','glasspike','claws','hungry'],
      guns:['pistol','mirrorgun','repeater','coldrepeater','scatter','lancer'],
    } as const)) {
      const canvas=document.createElement('canvas');
      canvas.width=1672;canvas.height=412*models.length/2;
      const c=canvas.getContext('2d')!;
      for(const [i,id] of models.entries()) {
        const design=baseOf(id);
        const {skin,tilt}=displayItem({base:id,rarity:design.min??0,affixes:[],uid:i,level:1,plus:0},'mira');
        tilt.rotation.set(.21,-.34,design.weapon ? .19 : .045);
        let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity,tris=0;
        const point=tilt.position.clone();
        tilt.updateMatrixWorld(true);
        tilt.traverse(o=>{
          const g=(o as import('three').Mesh).geometry;
          if (!g) return;
          const p=g.getAttribute('position');
          tris+=(g.index?.count??p.count)/3;
          for(let k=0;k<p.count;k++) {
            const {x,y,z}=point.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld);
            x0=Math.min(x0,x); y0=Math.min(y0,y); z0=Math.min(z0,z);
            x1=Math.max(x1,x); y1=Math.max(y1,y); z1=Math.max(z1,z);
          }
        });
        const midX=(x0+x1)/2,midY=(y0+y1)/2,midZ=(z0+z1)/2;
        const f=19,distance=1.14*Math.max((x1-x0)*.42,y1-y0)*.5/Math.tan(f*Math.PI/360)+(z1-z0)*.38;
        skin.width.value=.00164;
        const image=studio.shoot(tilt,1520,638,[midX,midY,midZ+distance],[midX,midY,midZ],f);
        const x=i%2*836,y=Math.floor(i/2)*412;
        const gradient=c.createRadialGradient(x+430,y+165,12,x+420,y+185,514);
        gradient.addColorStop(0,'#25395a');
        gradient.addColorStop(1,'#0c152a');
        c.fillStyle=gradient;
        c.fillRect(x,y,836,412);
        c.drawImage(image,x+38,y+10,760,319);
        c.fillStyle=design.min?'#e9bb80':'#b4cce6';
        c.font='600 27px "Barlow Condensed"';
        c.fillText(design.name.toUpperCase(),x+44,y+373);
        skin.dispose();
        let emitter=0,offset=0;
        if(design.gun) for(const h of ['kaito','mira','juno','reyes'] as const) {
          const actor=person(h,{arm:'sabre',gun:design.gun,gunBase:id,gunGlow:2});
          const marker=actor.port!;
          let front=-Infinity;
          marker.parent!.traverse(o=>{
            const g=(o as import('three').Mesh).geometry;
            if(!g)return;
            const p=g.getAttribute('position');
            for(let t=0;t<p.count;t++)front=Math.max(front,p.getX(t));
          });
          emitter=Math.max(emitter,Math.abs(front-marker.position.x));
          for (let j=0;j<17;j++) {
            actor.play('aim',j/16,j*.041,1/60,0);
            actor.root.updateMatrixWorld(true);
            const pos=marker.getWorldPosition(point);
            marker.parent!.worldToLocal(pos);
            offset=Math.max(offset,pos.distanceTo(marker.position));
          }
          actor.dispose();
        }
        results.push({id,emitter,offset,tris});
      }
      sheets[set]=canvas.toDataURL().split(',')[1]!;
    }
    return {sheets,results};
  });
  for (const [id,image] of Object.entries(sheets)) writeFileSync(join(out,'armoury-'+id+'.png'),Buffer.from(image,'base64'));
  console.table(results);
  assert.equal(results.length,14);
  assert.equal(new Set(results.map(r=>r.tris)).size,14);
  for(const item of results) assert(item.tris>500 && item.emitter<.001 && item.offset<.001,JSON.stringify(item));
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
