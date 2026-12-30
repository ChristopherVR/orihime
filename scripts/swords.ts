/** Check all enemy sword moves against the simulation, including left-handed cuts. Run with the dev server up. */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdirSync,writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const folder=join(import.meta.dirname,'../shots');
mkdirSync(folder,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:1620,height:960}});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.stack??e.message));
  page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels')) errors.push(m.text());});
  await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
  await page.waitForSelector('.deck .sail');
  const results=await page.evaluate(async()=>{
    const dir='/src/client/three/';

    const { swordEnds }:typeof import('../src/client/three/bladeTrail.ts')=await import(dir+'bladeTrail.ts');
    const { enemyBody }:typeof import('../src/client/three/beasts.ts')=await import(dir+'beasts.ts');
    const { BOSSES, windupTicks, recoveryTicks }:typeof import('../src/sim/enemies/bosses.ts')=await import(dir+'../../sim/enemies/bosses.ts');
    const { Studio }:typeof import('../src/client/three/studio.ts')=await import(dir+'studio.ts');
    const studio=new Studio((window as any).orihime.renderer.screen.gl);
    const images:Record<string,string>={};
    const stats=[];
    for (const kind of ['tessaly','warden'] as const) {
      const moves=Object.entries(BOSSES[kind].moves);
      const sheet=document.createElement('canvas');
      sheet.width=4*420;sheet.height=moves.length*316;
      const c=sheet.getContext('2d')!;
      for (const tempo of [.82,1,1.44]) for (const [i,[move,attack]] of moves.entries()) {
        const actor=enemyBody(kind), { root }=actor;
        const point=(o:import('three').Object3D,x=0,y=0,z=0)=>o.localToWorld(root.position.clone().set(x,y,z));
        const sockets=(name:string)=>['R','L'].map(s=>root.getObjectByName(name+'.'+s)!);
        const grips=sockets('Grip'),swords=sockets('Weapon'),feet=sockets('Ankle');
        const head=root.getObjectByName('Head joint')!;
        const steel:import('three').Mesh[]=[];
        for (const sword of swords) sword.traverse(o=>{if ((o as import('three').Mesh).isMesh) steel.push(o as import('three').Mesh);});
        const {active}=attack,w=windupTicks(attack,tempo),rest=recoveryTicks(attack,tempo);
        const taps=move==='vault' ? [w-5,w+20,w+46,w+50] : move==='dance' ? [w-5,w,w+9,w+41] :
          move==='waves' ? [w-5,w,w+18,w+36] : [w-6,w,w+5,w+active+Math.round(rest*.52)];
        const length=w+active+rest;
        const scale=root.scale.x;
        let grip=0,heel=0,low=Infinity,clearance=Infinity,guard=Infinity,reach=0,tip=0,step=0,when=0,lit=0;
        let last:THREEPoint[]=[];
        type THREEPoint=ReturnType<typeof point>;
        for (let tick=0;tick<length;tick++) {
          const act=tick<w?'wind':tick<w+active?'act':'rest';
          const span=act==='wind'?w:act==='act'?active:rest;
          const k=(tick-(act==='wind'?0:act==='act'?w:w+active))/span;
          actor.pose(2+tick/60,1/60,{act,k,pose:attack.pose,speed:0,aim:0,combat:{move,span,attack}});
          root.updateMatrixWorld(true);
          for (const child of root.children) if (child.name==='Edge light' && child.visible) lit++;
          const eye=point(head,1,8);
          for (const [n,sword] of swords.entries()) {
            const [x,y]=kind==='warden'?swordEnds.twin:n?swordEnds.Parrying:swordEnds.Drawn;
            const end=point(sword,x,y);
            const d=last[n]?.distanceTo(end)??0;
            if (d>step) {step=d;when=tick-w;}
            last[n]=end;
            grip=Math.max(grip,point(grips[n]!).distanceTo(point(sword)));
            low=Math.min(low,end.y);
            if (tick===w && end.x>reach) {reach=end.x;tip=end.y;}
            for(let a=5;a<=x;a+=3) {
              const v=point(sword,a,y*a/x);
              guard=Math.min(guard,eye.distanceTo(v)/scale);
            }
          }
          if (move!=='vault' || act!=='act') {
            const soles=feet.map(foot=>point(foot,0,-5.58).y);
            const planted=move==='dance' ? Math.abs(Math.min(...soles)) : Math.max(...soles.map(Math.abs));
            heel=Math.max(heel,planted);
          }
          for (const mesh of steel) {
            const a=mesh.geometry.getAttribute('position'),m=mesh.matrixWorld.elements;
            for(let n=0;n<a.count;n++) clearance=Math.min(clearance,m[1]*a.getX(n)+m[5]*a.getY(n)+m[9]*a.getZ(n)+m[13]);
          }
          if (tempo===1 && taps.includes(tick)) {
            const col=taps.indexOf(tick),x=col*420,y=i*316;
            c.fillStyle=(i+col)%2?'#151e38':'#263758';
            c.fillRect(x,y,420,316);
            root.rotation.y=col===3 ? -1.88 : -.62;
            const img=studio.shoot(root,840,632,[21,202,578],[21,scale*85,0],35);
            c.drawImage(img,x,y,420,316);
            root.rotation.y=0;
            c.fillStyle=col===1?'#ffd68c':'#ebf1ff';
            c.font='600 19px "Barlow Condensed"';
            c.fillText(move.toUpperCase()+'   '+(tick-w>0?'+':'')+(tick-w),x+15,y+297);
          }
        }
        actor.dispose!();
        stats.push({kind,move,tempo,grip,heel,low,clearance,guard,reach,tip,step,when,lit,length});
      }
      images[kind]=sheet.toDataURL('image/png').split(',')[1]!;
    }
    const { parryPose,plantPose }:typeof import('../src/client/three/steel.ts')=await import(dir+'steel.ts');
    const { VANE_HILT,offset,pad }:typeof import('../src/client/three/propGrip.ts')=await import(dir+'propGrip.ts');
    const { PARRY_LANDS }:typeof import('../src/sim/enemies/moves.ts')=await import(dir+'../../sim/enemies/moves.ts');
    const bounds: Record<string,[number,number,number,number]>={};
    const vane=enemyBody('tessaly'),root=vane.root;
    const sample=document.createElement('canvas');
    const shots=[0,5,9,14,20,26,30,43,60];
    sample.width=1800;sample.height=1170;
    const stage=sample.getContext('2d')!;
    const v=root.position.clone(),a=v.clone(),b=v.clone(),end=v.clone(),tip=v.clone();
    const pose=root.getObjectByName('Grip.L')!.clone(false) as import('three').Group;
    const arm=(s:string)=>root.getObjectByName('Forearm.'+s)!;
    const blade=(s:string)=>root.getObjectByName('Weapon.'+s)!;
    const time=12.3;
    for(let i=0;i<=120;i++){
      const tick=i/2,k=tick/60;
      function range(name:string,n:number){
        if(!(name in bounds))bounds[name]=[n,n,tick,tick];
        const q=bounds[name]!;
        if(q[0]>n){q[0]=n;q[2]=tick;}
        if(q[1]<n){q[1]=n;q[3]=tick;}
      }
      root.position.set(81,0,-237);root.rotation.y=-1.27;
      vane.pose(time+k,1/120,{act:'dead',k,pose:'swing',speed:0,aim:0});
      root.updateMatrixWorld(true);
      for(const side of ['R','L']){
        const w=blade(side), h=root.getObjectByName('Sword glove.'+side)!;
        const mesh=h.getObjectByName('Glove') as import('three').SkinnedMesh;
        const toHilt=w.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        let ground=Infinity,hand=Infinity,cage=Infinity;
        w.traverse(o=>{
          const m=o as import('three').Mesh;
          if(!m.isMesh)return;
          const p=m.geometry.getAttribute('position'),xx=m.matrixWorld.elements;
          for(let j=0;j<p.count;j++)ground=Math.min(ground,xx[1]*p.getX(j)+xx[5]*p.getY(j)+xx[9]*p.getZ(j)+xx[13]);
        });
        range(side+' ground',ground/root.scale.x);
        const n=mesh.geometry.getAttribute('position').count;
        for(let j=0;j<n;j++){
          const {x,y,z}=mesh.getVertexPosition(j,v).applyMatrix4(toHilt);
          const r=Math.hypot(y,z);
          hand=Math.min(hand,Math.max(r-1.76,x-4,-9-x));
          cage=Math.min(cage,Math.max(r-2.73,Math.abs(x+10.5)-1.5),Math.max(r-2.47,Math.abs(x-7.5)-3.5),
            Math.max(Math.abs(z)-4.52,1-Math.abs(z),2+Math.abs(y)*.74-x,x-14.9));
        }
        range(side+' hilt',hand);
        range(side+' guard',cage);
        const left=side==='L';
        if(!left||tick<=.5)for(const n of [-3,3]){
          a.set(offset,-pad,n);
          b.set(VANE_HILT+n,0,0);
          range(side+' hold',h.localToWorld(a).distanceTo(w.localToWorld(b)));
        }
        h.getWorldPosition(a);
        arm(side).getWorldPosition(b);
        range(side+' wrist',h.localToWorld(v.set(1,0,0)).sub(a).angleTo(a.sub(b))*180/Math.PI);
        if(left&&tick===PARRY_LANDS)range('impact',ground/root.scale.x);
        if(tick>44){
          if(left)parryPose(pose,1);else plantPose(pose,1);
          for(const x of [0,50]){
            root.worldToLocal(w.localToWorld(end.set(x,0,0)));
            tip.set(x,0,0).applyQuaternion(pose.quaternion).add(pose.position);
            range(side+' match',end.distanceTo(tip));
          }
        }
      }
      if(shots.includes(tick)){
        root.position.set(0,0,0);root.rotation.y=-1.93;
        const idx=shots.indexOf(tick),x=(idx%3)*600,y=Math.floor(idx/3)*390;
        stage.fillStyle='#332c48';
        stage.fillRect(x,y,600,390);
        const img=studio.shoot(root,1200,780,[32,185,455],[16,68,0],26);
        stage.drawImage(img,x,y,600,390);
        stage.fillStyle='#fff';stage.font='600 22px sans-serif';
        stage.fillText(String(tick),x+19,y+39);
      }
    }
    // A reused actor must be armed again on the very first frame.
    vane.pose(0,0,{act:'move',k:0,pose:'swing',speed:0,aim:0});
    const reset=blade('L').position.length()+blade('L').quaternion.angleTo(root.quaternion.clone().identity());
    vane.dispose?.();
    images.yield=sample.toDataURL('image/png').split(',')[1]!;
    return {images,stats,bounds,reset};
  });
  for (const [id,png] of Object.entries(results.images)) writeFileSync(join(folder,`duel-${id}.png`),Buffer.from(png,'base64'));
  assert(results.reset<1e-5,'Left sword still on floor at rematch');
  for(const side of ['L','R']){
    const bounds=(key:string)=>results.bounds[side+' '+key]!;
    assert(bounds('ground')[0]>.10);
    assert(bounds('guard')[0]>.08);
    assert(bounds('hilt')[0]>-.014);
    assert(bounds('hold')[1]<.001);
    assert(bounds('wrist')[1]<42);
    assert(bounds('match')[1]<.001);
  }
  assert(Math.abs(results.bounds.impact![0]-.12)<.01);
  console.log('121 surrender poses. Both hilts clear the fingers. Parrying blade lands on cue. Both match the cut.');
  const records=results.stats;
  console.table(records.filter(s=>s.tempo===1).map(s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(2):v]))));
  for (const s of records) {
    assert(s.grip<.0001 && s.heel<.15,JSON.stringify(s));
    assert(s.clearance>0 && s.guard>11 && s.lit,JSON.stringify(s));
    if(s.kind==='tessaly'&&s.tempo===1){
      const arc:Record<string,number>={slash:150,second:160,finish:175};
      const reach=arc[s.move];
      if(reach!==undefined)assert(Math.abs(s.reach-reach)<4,JSON.stringify(s));
    }
    if (['slash','cut','second','finish','back','lunge','snare'].includes(s.move))
      assert(s.reach>133,JSON.stringify(s));
  }
  assert.deepEqual(errors,[]);
  console.log(records.reduce((n,s)=>n+s.length,0),'poses,',records.length,'strikes. Both hands bound, feet planted and edges above ground.');
} finally {
  await browser.close();
}
