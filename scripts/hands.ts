/** Run with a local dev server. Measure the skinned surfaces which the
 * player sees, including the intervening poses between storyboard frames. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import type { Mesh, Object3D, SkinnedMesh, Vector3 } from 'three';
import type { FilmSet } from '../src/client/three/stages.ts';
import { SIGNAL } from '../src/story/passage.ts';
import { NIGHT, PIER } from '../src/story/nightforge.ts';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
try{
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result=await page.evaluate(async({PIER,NIGHT,SIGNAL})=>{
    const { Cinema }:typeof import('../src/client/cinema.ts')=await import('/src/client/cinema.ts' as string);
    const { SEAT }:typeof import('../src/client/three/passageBoat.ts')=await import('/src/client/three/passageBoat.ts' as string);
    const film=new Cinema(document.createElement('div'),(window as any).orihime.cinema.screen);
    film.cuts('forgeOut');
    const edit=film as unknown as {
      views:{from:number;outro?:string}[];
      setOf:(index:number)=>FilmSet;
      sets:Map<string,FilmSet>;
    };
    const failures:string[]=[];
    const limits:Record<string,[number,number]>={};
    let score=0,poses=0,touches=0,vertices=0;
    function measure(key:string,n:number,lo:number,hi:number) {
      const range=limits[key]??=[Infinity,-Infinity];
      range[0]=Math.min(range[0],n);
      range[1]=Math.max(range[1],n);
      if(!(n>=lo&&n<=hi)&&failures.length<18)failures.push(`${key} at ${score.toFixed(3)}s, ${n.toFixed(4)} outside [${lo}, ${hi}]`);
    }
    function stage(time:number){
      score=time;
      const index=edit.views.findLastIndex(v=>time>=v.from);
      const set=edit.setOf(index),cut=edit.views[index]!;
      const from=cut.outro?cut.from:time>=PIER.letter?PIER.letter:0;
      const duration=cut.outro?edit.views[index+1]!.from-from:time>=PIER.letter?PIER.end-from:PIER.quiet;
      set.pose({score,t:time-from,k:(time-from)/duration,speaker:null,mouth:0,blink:false},1/60);
      set.scene.updateMatrixWorld(true);
      return set.scene;
    }
    function get(scene:Object3D,name:string) {
      const root=scene.getObjectByName(name);
      if(!root)throw Error(`Missing ${name} at ${score}`);
      return root;
    }
    function surface(hand:Object3D){
      const mesh=get(hand,'Glove') as SkinnedMesh;
      const geo=mesh.geometry;
      const n=geo.getAttribute('position').count;
      vertices+=n;
      const points=Array.from({length:n},(_,i)=>mesh.getVertexPosition(i,mesh.position.clone()).applyMatrix4(mesh.matrixWorld));
      return {mesh,points};
    }
    // Five tip measurements, so planting just the heel of a hand fails.
    function pads(hand:Object3D,gap:(p:Vector3)=>number,label:string){
      const {mesh,points}=surface(hand);
      const weights=mesh.geometry.getAttribute('skinWeight'),joints=mesh.geometry.getAttribute('skinIndex');
      const gaps=new Map<string,number>();
      for(const [i,v] of points.entries()){
        let block=0;
        for(let j=1;j<4;j++)if(weights.getComponent(i,j)>weights.getComponent(i,block))block=j;
        const bone=mesh.skeleton.bones[joints.getComponent(i,block)]!.name;
        gaps.set(bone,Math.min(gap(v),gaps.get(bone)??Infinity));
      }
      measure(label+' surface',Math.min(...gaps.values()),-.012,.051);
      for(const tip of ['Thumb3','Index3','Middle3','Ring3','Little3'])
        measure(label+' pads',gaps.get(tip)??Infinity,-.012,.059);
    }

    const bench=(hand:Object3D,y:number,label:string)=>pads(hand,p=>p.y-y,label);

    // Project the deforming duffle into its own lap plane. Keep just
    // the triangles under each square so we can check every finger pad.
    function wool(coat:Object3D) {
      const cloth=coat.children[0] as Mesh;
      const inverse=cloth.matrixWorld.clone().invert();
      const cells=new Map<number,((x:number,z:number)=>number)[]>();
      const bin=(x:number,z:number)=>Math.floor(x)+64*Math.floor(z);
      const v=cloth.position.clone();
      for(let i=0;i<cloth.geometry.getAttribute('position').count;i+=3) {
        const a=cloth.getVertexPosition(i,v);
        const {x,y,z}=a;
        const b=cloth.getVertexPosition(i+1,v.clone()).sub(a);
        const c=cloth.getVertexPosition(i+2,v.clone()).sub(a);
        const det=b.x*c.z-b.z*c.x;
        if(Math.abs(det)<1e-6)continue;
        const height=(tx:number,tz:number)=>{
          const u=((tx-x)*c.z-(tz-z)*c.x)/det;
          const w=((tz-z)*b.x-(tx-x)*b.z)/det;
          return u<0 || w<0 || u+w>1 ? -Infinity : y+u*b.y+w*c.y;
        };
        for(let j=Math.floor(x+Math.min(0,b.x,c.x));j<=x+Math.max(0,b.x,c.x);j++)
        for(let k=Math.floor(z+Math.min(0,b.z,c.z));k<=z+Math.max(0,b.z,c.z);k++){
          const key=bin(j,k),cell=cells.get(key);
          if(cell)cell.push(height);else cells.set(key,[height]);
        }
      }
      return (p:Vector3)=>{
        p.applyMatrix4(inverse);
        let y=-Infinity;
        for(const h of cells.get(bin(p.x,p.z))??[])y=Math.max(y,h(p.x,p.z));
        return p.y-y;
      };
    }

    // Pin coordinates, including the raised edging and the brass end cap.
    function crank(p:Vector3,length:number){
      const r=Math.hypot(p.x,p.y),z=p.z;
      let distance=Math.max(r-2.045,z-length-1,1-z);
      for(const h of [length-14,length-12.76,length-.8,length+1])
        distance=Math.min(distance,Math.max(r-2.55,Math.abs(z-h)-.425));
      return Math.min(distance,Math.max(r-2.89,Math.abs(z-length-1.66)-.96));
    }

    // Search the neighbouring cells only. The sampling distance between
    // vertices is larger than the actual gap between the two cloth surfaces.
    function nearest(a:Vector3[],b:Vector3[]){
      const bins=new Map<number,Vector3[]>();
      const index=(p:Vector3)=>Math.floor(2*p.x)+1024*(Math.floor(2*p.y)+1024*Math.floor(2*p.z));
      for(const p of b){
        const key=index(p),bucket=bins.get(key);
        if(bucket)bucket.push(p);else bins.set(key,[p]);
      }
      let min=Infinity;
      for(const p of a){
        const i=index(p);
        for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
          const bucket=bins.get(i+x+1024*(y+1024*z));
          if(bucket)for(const q of bucket)min=Math.min(min,p.distanceToSquared(q));
        }
      }
      return Math.sqrt(min);
    }

    // Approach, receive, then lift the left hand from the coat.
    const transfer=(from:number,to:number)=>Array.from({length:Math.floor((to-from)*60)+1},(_,i)=>from+i/60);
    for(const t of [...transfer(55.58,59.41),...transfer(68.4,69.72),70.72,76.31]){
      const scene=stage(t);
      const gap=wool(get(scene,'His folded coat'));
      for(const hand of ['Right','Left']){
        const glove=get(scene,'Vane at nine '+hand[0]+' glove');
        measure('Duffle reach',glove.userData.error,0,.006);
        if(t>=57.32&&(hand==='Right'||t<=68.58))pads(glove,gap,hand+' on duffle');
        else {
          const clearance=Math.min(...surface(glove).points.map(gap));
          if(Number.isFinite(clearance))measure('Duffle clearance',clearance,0,Infinity);
        }
      }
    }
    for(const time of [NIGHT.hand,71.16,72.95,73.29,75.73,76.41]){
      const scene=stage(time);
      bench(get(scene,'Vane at nine L glove'),SEAT+.041,'Ferry');
    }
    // The two leaves share his right grip after the card slides back
    // under the letter. Check the thumb and four fingers on opposite sides.
    function pageContact(hand:Object3D,leaf:Object3D,label:string,loose=false){
      const {mesh,points}=surface(hand);
      const w=mesh.geometry.getAttribute('skinWeight'),b=mesh.geometry.getAttribute('skinIndex');
      const inverse=leaf.matrixWorld.clone().invert();
      const register=label==='Register'||label==='Roster';
      const d=register?11:label==='Card'?9:10.5;
      const h=register?14.5:Infinity;
      const tips=new Map<string,number>();
      for(const [i,p] of points.entries()){
        p.applyMatrix4(inverse);
        let block=0;
        for(let j=1;j<4;j++)if(w.getComponent(i,j)>w.getComponent(i,block))block=j;
        const bone=mesh.skeleton.bones[b.getComponent(i,block)]!.name;
        const height=bone.startsWith('Thumb')?p.z:-p.z;
        const gap=Math.max(height,Math.abs(p.x)-d,Math.abs(p.y)-h);
        tips.set(bone,Math.min(tips.get(bone)??Infinity,gap));
      }
      measure(label+' clearance',Math.min(...tips.values()),-.022,loose?Infinity:.077);
      if(loose)return;
      for(const name of ['Thumb3','Index3','Middle3','Ring3','Little3'])
        measure(label+' grip',tips.get(name)??Infinity,-.022,.118);
    }
    for(let i=0;i<164;i++){
      const time=PIER.letter+i*.25;
      const scene=stage(time);
      for(const side of ['L','R']){
        const hand=get(scene,'Reader '+side+' glove');
        measure('Paper reach',hand.userData.error,0,.006);
        if(side==='L'&&time>=PIER.place)bench(hand,SEAT+.041,'Pacific');
        if(!(i%3)&&side==='L'&&time<=PIER.turn+3.28)pageContact(hand,get(scene,'A pair of mittens'),'Card');
        if(!(i%3)&&side==='R')pageContact(hand,get(scene,'Letter from the school'),'Letter');
      }
    }
    for(const time of [63.71,63.97,NIGHT.push,64.33]){
      const scene=stage(time);
      let n=0;
      scene.traverse(o=>{
        if(!o.visible||!o.name.endsWith(' glove')||o.position.z<180)return;
        let gap=Infinity;
        for(const p of surface(o).points)gap=Math.min(gap,Math.hypot(p.y-16,p.z-194)-4.42);
        measure('Stern rail',gap,-.01,.081);
        n++;
      });
      measure('Hands pushing',n,8,8);
    }
    // The turned regulator must rise out of an uninterrupted floor.
    // Sample the stand without a cut. A switch to the stock brace used
    // to move her lead boot by an entire step in a single frame.
    let prev:Vector3[]=[];
    const lead=new Map<string,Vector3>();
    for(let i=-3;i<=156;i++){
      const t=PIER.stand+i/60;
      const scene=stage(t),f=edit.setOf(0).cast.get('tessaly')!.f!;
      const gauge=get(scene,'Pressure dial'),pins=get(scene,'Crank handles');
      const west=get(scene,'West shutter'),east=get(scene,'East shutter');
      measure('Rails paired',west.position.x+east.position.x,0,0);
      if(t<=PIER.hoist)measure('Clear floor',Number(gauge.visible||pins.visible),0,0);
      else measure('Hatch open',Number(west.visible||east.visible),0,0);
      if(t>=PIER.raised+.24)measure('Regulator height',gauge.position.y,102.99,103.01);
      if(pins.position.y<=0)measure('Retracted',pins.scale.z,0,.17);
      const bones=f.bones();
      const here=[f.eyes(gauge.position.clone())];
      for(const key of ['left foot','right foot']){
        const {a,b}=bones.find(bone=>bone.part===key)!;
        here.push(a,b);
        if(!lead.has(key))lead.set(key,a.clone());
        if(key==='left foot'&&t<=124.46)measure('Front heel',a.distanceTo(lead.get(key)!),0,.015);
      }
      if(prev.length)here.forEach((p,j)=>measure(j?'Step':'Eye movement',prev[j]!.distanceTo(p),0,j?1.61:.71));
      prev=here;
    }
    // Direct chapter seeks must restore the inlay and stow the mechanism.
    const reset=stage(.5);
    measure('Deck restored',Number(get(reset,'East shutter').visible&&!get(reset,'Regulator').visible),1,1);
    const times=(start:number,end:number)=>Array.from({length:end-start+1},(_,i)=>(i+start)/10);
    for(const time of [...times(1250,1292),...times(1582,1730),179,185,204.8,240.41]){
      const scene=stage(time);
      poses++;
      const matrix=get(scene,'Crank handles').matrixWorld.clone().invert();
      const check=(name:string,far=false)=>{
        const hand=get(scene,name);
        if(!hand.visible)return [];
        const {points}=surface(hand);
        let gap=Infinity;
        const v=hand.position.clone();
        for(const p of points){
          v.copy(p).applyMatrix4(matrix);
          if(far)v.x+=20;else v.y-=20;
          gap=Math.min(gap,crank(v,far?20:48));
        }
        measure('Crank clearance',gap,-.049,Infinity);
        if(hand.userData.holding)measure('Closed grip',gap,-.049,.094);
        return points;
      };
      const his=check('Arden at valve'),her=check('Vane second hand');
      check('Vane at valve',true);
      if(time>=PIER.lift&&time<=PIER.hold){
        touches++;
        measure('Hand to hand',nearest(her,his),0,.41);
      }
    }
    for(const time of [PIER.first,PIER.second]){
      const scene=stage(time);
      const fist=get(scene,'Knock');
      const {points}=surface(fist);
      const plane=get(scene,'07 • sounding plate').position;
      const lead=points.reduce((a,b)=>a.x<b.x?a:b);
      measure('Knock',lead.x-plane.x,-.003,.003);
      measure('Knock centre',Math.hypot(lead.y-plane.y,lead.z-plane.z),0,6.6);
    }
    // On Mars he releases the hilt. At Pluto he closes on it. Use the
    // same local blade dimensions for both movements, including the swept
    // guard and the two finer wires on either side of the blade.
    function sword(scene:Object3D,broken=false){
      const h=get(scene,broken?'Arden sabre hand':'Arden sword hand');
      const toHilt=get(scene,broken?'Arden hilt':'Arden family sword').matrixWorld.clone().invert();
      const wire=[[-6.74,-.3,0],[-6.2,-4,0],[-2.24,-6.2,0],[4,-7,0],[7.2,-6.7,0]];
      const arc=[[-4.8,-5,.03],[-1,-5.2,1.6],[3.4,-4.7,2.7],[7.2,-2.2,3.9]];
      const v=h.position.clone();
      const guard=[
        ...[wire,arc,arc.map(([x,y,z])=>[x,y,-z!])].flatMap((path,j)=>{
          const points=path.map(p=>v.clone().fromArray(p as number[]));
          return points.slice(1).map((b,i)=>{
            const a=points[i]!,dir=b.clone().sub(a).normalize();
            return {a,dir,length:a.distanceTo(b),radius:j===0?.93:.49};
          });
        }),
      ];
      let handle=Infinity,guardGap=Infinity;
      for(const p of surface(h).points) {
        p.applyMatrix4(toHilt);
        if(Math.abs(p.x)>11 || Math.abs(p.y)>12 || Math.abs(p.z)>11)continue;
        const r=Math.hypot(p.y,p.z);
        handle=Math.min(handle,Math.max(r-1.775,Math.abs(p.x)-6.5));
        guardGap=Math.min(guardGap,Math.max(Math.abs(p.x-6.12)-1.07,r-2.66),
          Math.max(Math.abs(p.x+6.32)-.74,r-2.2),
          Math.max(Math.abs(p.z)-5.23,2.95-Math.abs(p.z),Math.hypot(p.x-7.09,p.y-.13)-2.86));
        for(const {a,dir,length,radius} of guard){
          v.copy(p).sub(a);
          guardGap=Math.min(guardGap,v.addScaledVector(dir,-Math.min(length,Math.max(0,dir.dot(v)))).length()-radius);
        }
      }
      if(isFinite(guardGap))measure('Basket guard',guardGap,.041,Infinity);
      if(isFinite(handle))measure('Sword clearance',handle,-.014,Infinity);
      if(h.userData.holding)measure('Sword grip',handle,-.014,.024);
    }
    function surrender(scene:Object3D){
      const h=get(scene,'Surrender glove');
      const blade=get(scene,'Vane long sword');
      const toHilt=blade.matrixWorld.clone().invert();
      const {mesh,points}=surface(h);
      const weights=mesh.geometry.getAttribute('skinWeight'),joints=mesh.geometry.getAttribute('skinIndex');
      const regions:Record<string,number>={};
      let guard=Infinity;
      for(const [i,p] of points.entries()){
        p.applyMatrix4(toHilt);
        const r=Math.hypot(p.y,p.z);
        const d=Math.max(r-1.76,p.x-4,-9-p.x);
        guard=Math.min(guard,Math.max(r-2.73,Math.abs(p.x+10.5)-1.5),
          Math.max(r-2.47,Math.abs(p.x-7.5)-3.5),
          Math.max(Math.abs(p.z)-4.52,1-Math.abs(p.z),
            2+Math.abs(p.y)*.74-p.x,p.x-14.9));
        let part=0;
        for(let j=1;j<4;j++)if(weights.getComponent(i,j)>weights.getComponent(i,part))part=j;
        const bone=mesh.skeleton.bones[joints.getComponent(i,part)]!.name.replace(/\d$/,'');
        regions[bone]=Math.min(regions[bone]??Infinity,d);
      }
      measure('Surrender reach',h.userData.error,0,.01);
      measure('Regency guard',guard,0,Infinity);
      measure('Release',Math.min(...Object.values(regions)),-.014,Infinity);
      if(h.userData.holding){
        for(const digit of ['Thumb','Index','Middle','Ring','Little'])
          measure('Regency grip',regions[digit]??Infinity,-.014,.057);
      }
    }
    for(let i=0;i<=165;i++){
      const scene=stage(i/60);
      surrender(scene);
      if(i%12===0)sword(scene,true);
    }
    for(let i=0;i<=111;i++)sword(stage(137.9+i/12),true);
    for(let i=0;i<=90;i++)sword(stage(184.21+i/9),true);
    function signal(scene:Object3D,name:string,hit=false) {
      const rail=get(scene,name).matrixWorld.clone().invert();
      for(const role of ['support','signal']){
        const h=get(scene,'Rail '+role);
        measure('Rail reach',h.userData.error,0,.004);
        let gap=Infinity;
        for(const p of surface(h).points) {
          p.applyMatrix4(rail);
          gap=Math.min(gap,Math.hypot(p.x,p.y)-2.045);
        }
        measure('Rail '+role,gap,-.024,role==='support'?.013:Infinity);
        if(hit&&role==='signal')measure('All-clear',gap,-.006,.006);
      }
    }
    film.cuts('atGate');
    for(let i=0;i<=120;i++)sword(stage(39.8+i/60));
    film.cuts('underRed');
    for(let i=0;i<=64;i++)sword(stage(5.61+i/60));
    const roof='East line roof rail';
    for(let i=0;i<=79;i++)signal(stage(SIGNAL.roof-1.56+i/30),roof);
    for(const t of [SIGNAL.roof,SIGNAL.roof+SIGNAL.gap])signal(stage(t),roof,true);
    film.cuts('twoKnocks');
    for(const t of [SIGNAL.ferry,SIGNAL.ferry+SIGNAL.gap])signal(stage(t),'Ferry 07 • voice rail',true);
    film.cuts('passengerList');
    for(let i=0;i<34;i++){
      const scene=stage(9.13+i*.16);
      const leaf=get(scene,'Names 77 to 89');
      const pen=get(scene,'Vane stylus');
      const page=leaf.matrixWorld.clone().invert();
      const tip=pen.position.clone().applyMatrix4(page);
      const index=get(leaf,'Jude') as import('three').Mesh;
      const ribbon=index.geometry.getAttribute('position');
      const last=index.geometry.drawRange.count/3;
      const ink=tip.clone().fromBufferAttribute(ribbon,last);
      measure('Nib',tip.z,0,.027);
      measure('Last name',tip.distanceTo(ink),0,.144);
      const move=get(scene,'Writing hand');
      measure('Writing reach',move.userData.error,0,.006);
      let inside=Infinity,low=Infinity;
      const inv=pen.matrixWorld.clone().invert();
      for(const v of surface(move).points){
        const p=v.clone().applyMatrix4(page);
        low=Math.min(low,Math.max(p.z,Math.abs(p.x)-11,Math.abs(p.y)-14.5));
        v.applyMatrix4(inv);
        inside=Math.min(inside,Math.max(Math.hypot(v.x,v.z)-.56,2.8-v.y,v.y-16.72));
      }
      measure('Stylus',inside,-.017,.014);
      measure('Paper under pen',low,-.009,Infinity);
      if(!(i%3))pageContact(get(scene,'Pass the list'),leaf,'Register');
    }
    for(let i=0;i<=128;i++){
      const scene=stage(28.43+i/30);
      const leaf=get(scene,'Names 77 to 89');
      const from=get(scene,'Pass the list'),to=get(scene,'Keep the list');
      for(const hand of [from,to])measure('Handoff reach',hand.userData.error,0,.007);
      if(score<30.47)pageContact(from,leaf,'Register',score>29.77);
      pageContact(to,leaf,'Roster',score<29.72);
    }
    film.stop();
    return {poses,touches,vertices,limits,failures};
  },{PIER,NIGHT,SIGNAL});
  console.log(result);
  assert.equal(result.poses,196);
  assert(result.touches>=66);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.failures,[]);
}finally{await browser.close();}
