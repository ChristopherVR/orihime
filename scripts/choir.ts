/** Branch from the same encounter twice. The harm threshold and exit position are
 * seeded, each decision, vote and pause still uses the normal input and audio paths. */
import { continueVoyage } from './depart.ts';
import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pkg from '../package.json' with {type:'json'};

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const out=join(import.meta.dirname,'../shots');
try {
  const errors:string[]=[];
  const p=await browser.newPage({viewport:{width:1600,height:900}});
  p.setDefaultTimeout(20000);
  p.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|Shader Error|Multiple instances/.test(m.text())) errors.push(m.text());});
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url());});
  const shot=(tag:string)=>p.screenshot({path:join(out,'song-'+tag+'.png')});
  await p.addInitScript(()=>{
    const connect=AudioNode.prototype.connect;
    const start=AudioBufferSourceNode.prototype.start;
    const test=window as any;
    test.played=[];
    AudioNode.prototype.connect=function(destination:any,...args:any[]):any{
      if (destination===this.context.destination && this.context instanceof AudioContext) {
        const target=this.context.createMediaStreamDestination();
        (connect as any).call(this,target);
        test.recorder=new MediaRecorder(target.stream,{mimeType:'audio/webm;codecs=opus'});
      }
      return (connect as any).call(this,destination,...args);
    };
    AudioBufferSourceNode.prototype.start=function(...args:any[]){
      if(!this.loop) test.played.push({duration:this.buffer?.duration,offset:args[1]??0,time:this.context.currentTime});
      return start.apply(this,args as []);
    };
  });
  await p.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await p.waitForFunction(()=>!!(window as any).orihime?.menu);
  await p.evaluate(()=>localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon','jupiter','nightforge','reef','kharis']})));
  await p.reload();
  await continueVoyage(p);
  const home=()=>p.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await home();
  await p.keyboard.press('NumpadEnter');
  await p.waitForFunction(()=>(window as any).orihime.view().players.length===2);
  const wait=(tick:number)=>p.waitForFunction(tick=>(window as any).orihime.view().enemies.some((e:any)=>e.kind==='leviathan' && e.state==='plead' && e.t>=tick),tick);
  const phase=async()=>{
    await p.evaluate(async()=>{
      const {loadStage,spawnEnemy}=await import('/src/sim/world.ts' as string);
      const w=(window as any).orihime.session().debugWorld;
      loadStage(w,'choir');
      Object.assign(w,{scene:null,active:2,done:3,complete:false,enemies:[],wave:0});
      for (const [i,q] of w.players.entries()) Object.assign(q,{x:4540,y:i?145:20,vx:0,vy:0,dx:1,dy:0});
      const boss=spawnEnemy(w,'leviathan',5170,-66,2);
      Object.assign(boss,{phase:3,state:'stalk',t:0,pause:1000,hp:Math.ceil(boss.maxHp*.224)});
    });
    await p.waitForFunction(()=>(window as any).orihime.view().stage==='choir');
    await p.waitForTimeout(2350);
    await p.evaluate(async()=>{
      const w=(window as any).orihime.session().debugWorld;
      const {damageEnemy}=await import('/src/sim/combat.ts' as string);
      damageEnemy(w,w.enemies[0],999999,200,w.players[0],w.players[0]);
    });
    await wait(18);
  };
  for(const peaceful of [true,false]) {
    const id=peaceful?'choirOut':'choirLost';
    await phase();
    if (peaceful) {
      await wait(73);
      await shot('listen');
      assert(!(await p.locator('#hud .prompt').innerText()).includes('to aim'));
      await p.keyboard.press('Escape');
      const resume=p.getByRole('button',{name:'Resume',exact:true});
      await resume.waitFor();
      await p.waitForTimeout(300);
      await resume.click();
      await wait(216);
      const skinned=await p.evaluate(()=>{
        const {scene}=(window as any).orihime.renderer;
        const singer=scene.getObjectByName('Singer');
        const skin=singer.getObjectByName('Whale');
        const contour=singer.getObjectByName('Contour');
        return {bones:skin.skeleton.bones.length,same:skin.skeleton===contour.skeleton,
          eye:singer.getObjectByName('Eyes').skeleton.bones.length,skin:skin.isSkinnedMesh};
      });
      assert.deepEqual(skinned,{bones:36,same:true,eye:36,skin:true});
      await shot('wait');
      await p.waitForFunction(()=>(window as any).orihime.view().sortie.choirSpared===true);
      await p.waitForTimeout(890);
      await shot('reply');
      await p.waitForTimeout(1440);
      await shot('bank');
      const sounds=await p.evaluate(()=>(window as any).played.filter((o:any)=>Math.abs(o.duration-7)<.01 || Math.abs(o.duration-5.75)<.01));
      console.log('Call, resumed call, reply',sounds);
      assert(sounds.some((q:any)=>Math.abs(q.duration-7)<.01 && q.offset>1));
      assert(sounds.some((q:any)=>Math.abs(q.duration-5.75)<.01));
    } else {
      await wait(116);
      await p.keyboard.down('Numpad1');
      await p.waitForFunction(()=>(window as any).orihime.view().enemies[0]?.state!=='plead');
      await p.keyboard.up('Numpad1');
      await p.waitForTimeout(340);
      await shot('break');
      await p.evaluate(async()=>{
        const w=(window as any).orihime.session().debugWorld;
        const {damageEnemy}=await import('/src/sim/combat.ts' as string);
        damageEnemy(w,w.enemies[0],999999,0,w.players[1],w.players[1]);
      });
      await p.waitForFunction(()=>(window as any).orihime.view().sortie.choirSpared===false);
      await p.waitForTimeout(960);
      await shot('attack');
    }
    await p.evaluate(()=>{
      const w=(window as any).orihime.session().debugWorld;
      for(const q of w.players) Object.assign(q,{x:5660,y:0,vx:0,vy:0});
    });
    await p.waitForFunction(id=>{
      const f=(window as any).orihime.cinema;
      return f.playing===id && f.t>1.66;
    },id);
    await shot(id);
    await p.keyboard.press('Escape');
    await p.locator('.roll-call:not([hidden])').waitFor();
    await p.waitForTimeout(600);
    const log=await p.locator('.roll-call .logline').innerText();
    console.log(id,log);
    assert(log.toLowerCase().includes(peaceful?'answered':'silent'));
    await shot(id+'-report');
    const save=await p.evaluate(()=>JSON.parse(localStorage.getItem('orihime:voyage')!));
    assert(save.done.includes('choir')&&save.seen.includes(id)&&save.seen.includes('choirOut'));
    assert.equal(save.seen.includes('choirLost'),!peaceful);
    await p.locator('.roll-call .continue').click();
    await p.waitForFunction(()=>(window as any).orihime.view().scene?.ready.length===1);
    await p.keyboard.press('NumpadEnter');
    await home();
    await p.waitForTimeout(280);
  }
  // Capture the actual uninterrupted Web Audio mix in a separate run.
  await p.waitForTimeout(1850);
  await p.evaluate(()=>{
    const target=window as any;
    target.chunks=[];
    target.recorder.ondataavailable=(e:BlobEvent)=>target.chunks.push(e.data);
    target.recorder.start();
  });
  await phase();
  await wait(390);
  await p.waitForTimeout(6060);
  const data=await p.evaluate(async()=>{
    const target=window as any;
    await new Promise<void>(resolve=>{target.recorder.onstop=()=>resolve();target.recorder.stop();});
    const bytes=new Uint8Array(await new Blob(target.chunks).arrayBuffer());
    let output='';
    for(let i=0;i<bytes.length;i+=16384) output+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(output);
  });
  writeFileSync(join(out,'choir-mix.webm'),Buffer.from(data,'base64'));
  assert.deepEqual(errors,[]);
  console.log('Both films recorded, both rewards and votes, two-seat truce, pause, sound and skin verified');
} finally { await browser.close(); }
