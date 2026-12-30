/** Inspect weapon poses drawn from the simulation clock. Run with the dev server up. */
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
    const {person}:typeof import('../src/client/three/people.ts')=await import(dir+'people.ts');
    const {motion}:typeof import('../src/client/three/fencing.ts')=await import(dir+'fencing.ts');
    const {WEAPONS}:typeof import('../src/sim/data.ts')=await import(dir+'../../sim/data.ts');
    const {Studio}:typeof import('../src/client/three/studio.ts')=await import(dir+'studio.ts');
    const studio=new Studio((window as any).orihime.renderer.screen.gl);
    const images:Record<string,string>={};
    const strikes=[];
    const variants={sabre:'duskblade',maul:'anvil',pike:'glasspike',claws:'hungry'} as const;
    for(const weapon of ['sabre','maul','pike','claws'] as const) for (const base of [weapon,variants[weapon]]) {
      const config=WEAPONS[weapon];
      const sheet=document.createElement('canvas');
      const moves=[...config.light,config.heavy];
      sheet.width=1680;sheet.height=moves.length*318;
      const c=sheet.getContext('2d')!;
      for(const hero of ['kaito','mira','juno','reyes'] as const) {
        const outfit=hero==='mira'?'plate':hero==='reyes'?'coat':'uniform';
        const actor=person(hero,{arm:weapon,weaponBase:base,glow:base===weapon?0:3,outfit,scarf:'#df4447'});
        const draw={sabre:'kaito',maul:'mira',pike:'reyes',claws:'juno'}[weapon]===hero;
        const {root}=actor;
        const point=(obj:typeof root|import('three').Object3D,x=0,y=0,z=0)=>obj.localToWorld(root.position.clone().set(x,y,z));
        const wristR=root.getObjectByName('Grip.R')!,wristL=root.getObjectByName('Grip.L')!;
        const armR=root.getObjectByName('Weapon.R')!,armL=root.getObjectByName('Weapon.L');
        const steel:import('three').Mesh[]=[];
        for (const tool of [armR,armL]) tool?.traverse(o=>{
          if ((o as import('three').Mesh).isMesh) steel.push(o as import('three').Mesh);
        });
        const feet=['R','L'].map(s=>root.getObjectByName('Ankle.'+s)!);
        for (const [i,move] of moves.entries()) {
          const {windup:w,active,recover}=move,heavy=i===moves.length-1;
          const taps=[w-(heavy?7:Math.min(3,Math.floor(.59*w))),w,w+2,w+active+2];
          const length=w+active+recover;
          let grip=0,heel=0,angle=0,strike=0,minimum=Infinity,travel=0;
          let lowest=0, clearance=Infinity, bottom=0;
          let previous:ReturnType<typeof point>|null=null;
          for(let tick=0;tick<length;tick++) {
            const attack={index:heavy?0:i,heavy,tick};
            const s=motion(weapon,attack);
            actor.play('idle',0,1+tick/60,1/60,0,'calm',attack);
            root.updateMatrixWorld(true);
            for (const foot of feet) heel=Math.max(heel,Math.abs(point(foot,0,-5.58).y));
            if (s.plan.grip && s.drive>.999999) {
              const [rear,front]=s.plan.grip;
              grip=Math.max(grip,point(armR,rear).distanceTo(point(wristR)),point(armR,front).distanceTo(point(wristL)));
            }
            const tip=armL&&s.plan.leading==='L'?point(armL,38,-3):point(actor.tip);
            if (tick===w) {angle=Math.atan2(tip.z,tip.x);strike=tip.x;}
            if (previous&&tick>=w-2&&tick<=w+active) travel+=tip.distanceTo(previous);
            previous=tip;
            for (const mesh of steel) {
              const a=mesh.geometry.getAttribute('position');
              const m=mesh.matrixWorld.elements;
              for(let j=0;j<a.count;j++) {
                const y=m[1]*a.getX(j)+m[5]*a.getY(j)+m[9]*a.getZ(j)+m[13];
                if (y<clearance) { clearance=y; bottom=tick; }
              }
            }
            if (tip.y<minimum) { minimum=tip.y; lowest=tick; }
            if(draw&&taps.includes(tick)){
              const col=taps.indexOf(tick),x=420*col,y=i*318;
              c.fillStyle=(col+i)%2?'#141e34':'#1b2942';
              c.fillRect(x,y,420,318);
              root.rotation.y=-.56;
              const img=studio.shoot(root,840,636,[24,131,445],[24,76,0],weapon==='pike'?33:29);
              c.drawImage(img,x,y,420,318);
              root.rotation.y=0;
              c.fillStyle=col===1?'#ffdc94':'#dbe9ff';
              c.font='600 16px "Barlow Condensed"';
              c.fillText((heavy?'HEAVY':'HIT '+(i+1))+'   /   '+(tick===w?'CONTACT':(tick-w>0?'+':'')+(tick-w)),x+14,y+298);
            }
          }
          strikes.push({hero,weapon,base,i,heavy,length,grip,heel,angle,strike,minimum,lowest,clearance,bottom,travel,half:move.half});
        }
        actor.dispose();
      }
      images[base]=sheet.toDataURL('image/png').split(',')[1]!;
    }
    return {images,strikes};
  });
  for(const [id,png] of Object.entries(results.images)) writeFileSync(join(folder,`swing-${id}.png`),Buffer.from(png,'base64'));
  let samples=0;
  for (const [id,group] of Object.entries(Object.groupBy(results.strikes,a=>a.base))) {
    const values=group!;
    samples+=values.reduce((n,x)=>n+x.length,0);
    console.log(id, {
      wristGap:Math.max(...values.map(v=>v.grip)), soleDrift:Math.max(...values.map(v=>v.heel)),
      missAngle:Math.max(...values.map(v=>Math.abs(v.angle))), shortest:Math.min(...values.map(v=>v.strike)),
      floor:Math.min(...values.map(v=>v.clearance)), lowTip:Math.min(...values.map(v=>v.minimum)), leastTravel:Math.min(...values.map(v=>v.travel)),
    });
  }
  console.log('Checked',samples,'poses across',results.strikes.length,'individual strikes');
  for(const s of results.strikes) {
    const report=JSON.stringify(s);
    assert(s.grip<.001,report);
    assert(s.heel<.02,report);
    assert(Math.abs(s.angle)<s.half && s.strike>60,report);
    assert(s.travel>10,report);
    assert(s.minimum>=0 && s.clearance>=0,report);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
