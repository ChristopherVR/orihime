/** Exercise the equipped crew at the point where movement hands off
 * to Keep My Place. Project the actual steel, including the pike tip. */
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import type { Mesh, SkinnedMesh, Vector3 } from 'three';
import pkg from '../package.json' with { type:'json' };

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
try{
  const page=await browser.newPage();
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result=await page.evaluate(async()=>{
    const path='/src/client/three/';
    const {person}:typeof import('../src/client/three/people.ts')=await import(path+'people.ts');
    const {sequence}:typeof import('../src/client/three/fencing.ts')=await import(path+'fencing.ts');
    const {Studio}:typeof import('../src/client/three/studio.ts')=await import(path+'studio.ts');
    const studio=new Studio((window as any).orihime.renderer.screen.gl);
    const sheet=document.createElement('canvas');
    sheet.width=1760;sheet.height=1440;
    const c=sheet.getContext('2d')!;
    const rows=[];
    let frames=0;
    const pilots=['kaito','mira','juno','reyes'] as const;
    const loadouts=['sabre','pike','maul','claws'] as const;
    for(const [r,id] of pilots.entries())for(const [col,arm] of loadouts.entries()){
      const f=person(id,{arm,landing:true,gun:'pistol'});
      const {root}=f;
      const obj=(key:string)=>root.getObjectByName(key)!;
      const tools:Mesh[]=[];
      for(const side of ['R','L']){
        obj('Weapon.'+side)?.traverse(o=>{
          const m=o as Mesh;
          if(m.isMesh)tools.push(m);
        });
      }
      const glove=(side:string)=>obj('Boarding glove.'+side).getObjectByName('Glove') as SkinnedMesh;
      const test=root.position.clone();
      const end=glove('R').geometry.getAttribute('position');
      const ring=Array.from({length:end.count},(_,i)=>i).filter(i=>end.getX(i)<-3.35);
      if(!ring.length)throw Error('Missing glove cuff');
      let ground=Infinity,far=-Infinity,drift=0,cuff=0,corner=0,when=0,gap=-Infinity;
      const hand=obj('Boarding glove.R');
      const space=obj('Grip.R');
      const last:Vector3=root.position.clone();
      const anchor=hand.position.clone();
      function check(gripped:boolean){
        frames++;
        root.updateMatrixWorld(true);
        for(const side of ['R','L']){
          const h=glove(side);
          if(h.skeleton.bones.length<16)throw Error('Missing knuckles');
          const w=obj('Boarding glove.'+side).getWorldPosition(test);
          const joint=obj('Forearm.'+side).worldToLocal(w);
          cuff=Math.max(cuff,Math.hypot(joint.x,joint.y+16.9,joint.z));
          const toSleeve=obj('Forearm.'+side).matrixWorld.clone().invert().multiply(h.matrixWorld);
          let overlap=Infinity;
          for(const i of ring){
            const u=h.getVertexPosition(i,test).applyMatrix4(toSleeve);
            overlap=Math.min(overlap,Math.max(Math.hypot(u.x,u.z)-3.21,-u.y-16.9,u.y+6));
          }
          gap=Math.max(gap,overlap);
        }
        if(gripped){
          space.worldToLocal(hand.getWorldPosition(test));
          drift=Math.max(drift,Math.abs(test.x),Math.abs(Math.hypot(test.y,test.z)-Math.hypot(5.84,3.18)));
        }
      }
      for(let tick=0;;tick++){
        const move=sequence(arm,tick,'both');
        if(!move)break;
        f.play('idle',0,tick/60,1/60,0,'stern',move);
        check(true);
      }
      for(const phase of [0,1.27,3.19,6.62,13.2]){
        f.play('aim',.2,phase,1/60);
        check(true);
        for(let tick=0;tick<=120;tick++){
          const u=Math.min(1,tick/62);
          f.play('idle',0,phase+tick/60,1/60,0,'calm',undefined,u*u*(3-2*u));
          check(true);
          const v=space.getWorldPosition(anchor);
          if(tick>0)corner=Math.max(corner,v.distanceTo(last));
          last.copy(v);
          for(const m of tools) {
            const p=m.geometry.getAttribute('position');
            const a=m.matrixWorld.elements;
            for(let i=0;i<p.count;i++){
              const y=a[1]*p.getX(i)+a[5]*p.getY(i)+a[9]*p.getZ(i)+a[13];
              if(y<ground){ground=y;when=tick;}
              if(tick>=62)far=Math.max(far,a[0]*p.getX(i)+a[4]*p.getY(i)+a[8]*p.getZ(i)+a[12]);
            }
          }
        }
      }
      rows.push({id,arm,drift,cuff,ground,when,far,corner,gap});
      const img=studio.shoot(root,880,720,[84,137,374],[0,59,0],27);
      c.fillStyle=(r+col)%2?'#202947':'#171d32';
      c.fillRect(440*col,360*r,440,360);
      c.drawImage(img,440*col,360*r,440,360);
      f.stow(true);
      f.play('idle',0,4,1/60);
      check(false);
      f.dispose();
    }
    return {rows,frames,image:sheet.toDataURL()};
  });
  console.table(result.rows.map(s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(3):v]))));
  writeFileSync('shots/landing.png',Buffer.from(result.image.split(',')[1]!,'base64'));
  for(const row of result.rows){
    assert.ok(row.drift<1e-4,JSON.stringify(row));
    assert.ok(row.ground>0,JSON.stringify(row));
    assert.ok(row.gap<0,'Gauntlet disconnected from cuff '+JSON.stringify(row));
    assert.ok(row.far<56,'Guard still raised '+JSON.stringify(row));
    assert.ok(row.corner<4,'Hand moved discontinuously '+JSON.stringify(row));
  }
  assert.deepEqual(errors,[]);
  console.log(result.frames,'equipped crew and weapon poses');
}finally{
  await browser.close();
}
