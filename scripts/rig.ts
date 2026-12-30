/** Capture the actual game pivots and sewn meshes for tools/blender/rig.py.
 * No scene or profile is loaded. Keep all intermediate data local. */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { strict as assert } from 'node:assert';
import type * as Three from 'three';
import { HERO_IDS } from '../src/sim/items.ts';
import pkg from '../package.json' with { type:'json' };

const supporting = ['maro','adeyemi','elias','ilma','vael','tessaly','corvane'] as const;
const roster = process.argv.includes('--company') ? supporting : HERO_IDS;
const folder = resolve(import.meta.dirname,'../tools/.cache/rig');
mkdirSync(folder,{recursive:true});
const base = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const browser=await chromium.launch({ channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist'] });
try {
  const page=await browser.newPage({ reducedMotion:'reduce' });
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('/crew.html',base).href);
  await page.waitForSelector('nav button');
  for (const [place,id] of roster.entries()) {
    const asset=await page.evaluate(async ({id,place})=>{
      const { person }=await import('/src/client/three/people.ts' as string) as typeof import('../src/client/three/people.ts');
      const { facePainting }=await import('/src/client/three/heads.ts' as string) as typeof import('../src/client/three/heads.ts');
      const { CAST }=await import('/src/story/cast.ts' as string) as typeof import('../src/story/cast.ts');
      const actor=person(id,{walking:true});
      const root=actor.root;
      const pack = (v:Float32Array|Uint32Array)=>{
        let data='';
        const bytes=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);
        for(let i=0;i<bytes.length;i+=8192) data+=String.fromCharCode(...bytes.subarray(i,i+8192));
        return btoa(data);
      };
      const array = (attribute:Three.BufferAttribute|Three.InterleavedBufferAttribute, width:number) => {
        const data=new Float32Array(attribute.count*width);
        for(let i=0;i<attribute.count;i++) {
          data[i*width]=attribute.getX(i);
          data[i*width+1]=attribute.getY(i);
          if(width>2) data[i*width+2]=attribute.getZ(i);
        }
        return pack(data);
      };
      const names = /^(Root|Pelvis|Chest|Head joint|(Thigh|Shin|Upper arm|Forearm|Hand|Ankle)\.[LR]|Braid\.\d\d)$/;
      const joints:Three.Object3D[]=[];
      root.traverse(o=>{ if(names.test(o.name)) joints.push(o); });
      const parent=(o:Three.Object3D)=> {
        for(let p=o.parent;p;p=p.parent) if(joints.includes(p)) return joints.indexOf(p);
        return -1;
      };
      const frame=()=>{
        root.updateMatrixWorld(true);
        return joints.map(j=>j.matrixWorld.toArray());
      };
      const pose=(t:number,dt:number,waiting=false)=>{
        const smooth=(x:number)=>x<0?0:x>1?1:x*x*(3-2*x);
        const u=t-place*.14;
        const hand=smooth((u-.71)*1.24)-smooth((u-3.33)*1.11);
        const bow=smooth((u-1.35)*2.11)-smooth((u-1.91)*1.56);
        const turn=smooth(u*.74)-smooth((u-3.8)*.73);
        actor.play('idle',0,1+t,dt);
        // Begin and end in the same signature stance as the roster. The
        // open-hand bind below is kept independent from frame one's pose.
        const stance=1-smooth((u-.014)*1.72)+smooth((u-4.13)*.97);
        if(!waiting) actor.portraitStance(stance);
        actor.handToHeart(hand);
        actor.faceDirection(.12-.32*turn+.051*Math.sin(t*1.77),.04-bow*.18,.03*Math.cos(t*.86));
        return [Number(bow>.86 || Math.abs(u-4.85)<.077),0,0,smooth((u-2.1)*2)-smooth((u-3.71)*1.17)];
      };
      for(let i=0;i<25;i++)pose(0,.05,true);
      const bind=frame();
      const bones=joints.map((o,i)=>({ name:o.name==='Head joint'?'Head':o.name, parent:parent(o), rest:bind[i]! }));
      const meshes:object[]=[];
      let face:Three.MeshToonMaterial | undefined;
      root.traverseVisible(o=>{
        const m=o as Three.Mesh<Three.BufferGeometry,Three.MeshToonMaterial>;
        if(!m.isMesh || m.material.side===1) return; // studio lines use a Solidify modifier
        const g=m.geometry;
        const kind = o.name.endsWith('_face')?'face':o.name.endsWith('_hair')?'hair':m.material.isMeshToonMaterial?'cloth':'lamp';
        if (kind==='face') face=m.material;
        const index=g.index;
        const paint=g.getAttribute('color');
        const uv=g.getAttribute('uv');
        const a=m.morphTargetDictionary??{};
        const shapes=Object.fromEntries(Object.entries(a).map(([k,i])=>[k,array(g.morphAttributes.position![i]!,3)]));
        const b=parent(o);
        if (b<0) throw new Error('Unbound surface '+o.name);
        meshes.push({ bone:b, matrix:o.matrixWorld.toArray(), kind, color:m.material.color.toArray(),
          point:array(g.getAttribute('position'),3), index:index?pack(new Uint32Array(index.array)):null,
          ink:paint?array(paint,3):null, uv:uv?array(uv,2):null, relative:g.morphTargetsRelative, shapes });
      });
      const maps:Record<string,string>={};
      const surface = root.getObjectByName(id+'_face') as Three.Mesh;
      const probe = root.position.clone();
      const jaw = surface.morphTargetDictionary!.Jaw!;
      if (jaw===undefined) throw new Error(id+' has no active jaw');
      actor.setMood('shout:talk',true,.95);
      let displacement=0;
      const positions=surface.geometry.getAttribute('position');
      for(let i=0;i<positions.count;i++) {
        const at=surface.getVertexPosition(i,probe);
        displacement=Math.max(displacement,positions.getY(i)-at.y);
      }
      if (!(displacement>.92)) throw new Error(id+' jaw failed to move: '+displacement);
      const sheet = face!.map!.image as HTMLCanvasElement;
      const { FACE_ROWS }=await import('/src/client/three/illustration.ts' as string) as typeof import('../src/client/three/illustration.ts');
      if (sheet.width*FACE_ROWS !== sheet.height*28) throw new Error('Unexpected face packing for '+id+' '+sheet.width+' by '+sheet.height);
      for(const mood of ['open','shut','talk','oh','warm:open'] as const) {
        actor.setMood(mood,true);
        const mask=facePainting(actor['def'].look,!!actor['def'].soft,mood,true);
        maps[mood.replace(':open','')]=mask.toDataURL().split(',')[1]!;
      }
      const motion=[];
      for(let i=0;i<=144;i++) {
        const expression=pose(i/24,1/24);
        motion.push({ expression, joints:frame() });
      }
      actor.dispose();
      return { id, name: CAST[id].name, role:CAST[id].role, bones, meshes, maps, motion, displacement };
    },{id,place});
    assert.ok(asset.meshes.length>=16 && asset.bones.length>=16);
    assert.equal(asset.motion.length,145);
    assert.equal(new Set(asset.bones.map(x=>x.name)).size,asset.bones.length);
    for (const [key,src] of Object.entries(asset.maps)) writeFileSync(resolve(folder,id+'-'+key+'.png'), Buffer.from(src,'base64'));
    writeFileSync(resolve(folder,id+'.json'), JSON.stringify({...asset,maps:Object.keys(asset.maps)}));
    console.log(id,asset.bones.length,'joints',asset.meshes.length,'meshes. Jaw travel',asset.displacement.toFixed(3));
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
