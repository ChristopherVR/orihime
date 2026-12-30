/** Listen to actual browser starts across the approach, the first patrol, and
 * first contact with Vane. Use --rush to fire as soon as patrols come into range. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { edit } from '../src/story/edit.ts';
import pkg from '../package.json' with {type:'json'};

interface Onset { path:string; when:number; offset:number; duration:number; loop:boolean }
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
const rush=process.argv.includes('--rush');
const p=await browser.newPage({viewport:{width:1920,height:1080}});
try {
  p.setDefaultTimeout(22000);
  p.on('pageerror',err=>errors.push(String(err)));
  p.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text());});
  await p.addInitScript(()=>{
    localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon','jupiter'],seen:['firstJump','passengerList','inTow']}));
    const names=new WeakMap<ArrayBuffer|AudioBuffer,string>();
    const w=window as any, heard:Onset[]=w.heard=[];
    const read=Response.prototype.arrayBuffer, start=AudioBufferSourceNode.prototype.start;
    Response.prototype.arrayBuffer=async function(){
      const data=await read.call(this);
      const path=this.url.match(/\/audio\/(.*)\.ogg/);
      if(path) names.set(data,path[1]!);
      return data;
    };
    const decode=BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=async function(...args){
      const buffer=await decode.apply(this,args);
      names.set(buffer,names.get(args[0])??'');
      return buffer;
    };
    AudioBufferSourceNode.prototype.start=function(...args) {
      const b=this.buffer;
      w.sound=this.context;
      if(b) heard.push({path:names.get(b)??'',when:Math.max(this.context.currentTime,args[0]??0),
        offset:args[1]??0,duration:b.duration,loop:this.loop});
      return start.apply(this,args);
    };
  });
  await p.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await continueVoyage(p);
  await p.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await p.evaluate(()=>{
    const s=(window as any).orihime.session();
    s.act(s.locals[0].pid,{a:'travel',to:'nightforge'});
  });
  if(rush) await p.locator('.jump:not([hidden]) .skip').click();
  await p.waitForFunction(()=>(window as any).orihime.cinema.playing==='forgeIn',undefined,{timeout:36000});
  const sample=()=>p.evaluate(()=>{
    const {sound,orihime:{cinema}}=window as any;
    return [sound.state,sound.currentTime,cinema.t];
  });
  const expectAudio=async(path:string,timeout=14000)=>p.waitForFunction(path=>(window as any).heard.some((hit:Onset)=>hit.path===path),path,{timeout});
  const heard=()=>p.evaluate(()=>(window as any).heard as Onset[]);
  const take=(tag:string)=>p.screenshot({path:'shots/approach-'+tag+'.png'});
  if(rush) {
    await p.waitForFunction(()=>(window as any).orihime.cinema.t>.5);
    await p.keyboard.press('Enter');
  }
  else {
    await p.waitForFunction(()=>(window as any).orihime.cinema.t>6);
    await p.keyboard.press('p');
    await p.waitForFunction(()=>(window as any).sound.state==='suspended');
    const held=await sample();
    await p.waitForTimeout(480);
    assert.deepEqual(await sample(),held);
    await p.keyboard.press('p');
  }
  await p.waitForFunction(()=>(window as any).orihime.view()?.stage==='nightforge',undefined,{timeout:50000});
  if (!rush) {
    const {cues,total}=edit('forgeIn');
    const list=await heard();
    const pluto=list.filter(h=>h.path==='music/pluto');
    assert.equal(pluto.length,1);
    const first=pluto[0]!.when-pluto[0]!.offset;
    const times=cues.map(c=>{
      const hits=list.filter(h=>h.path==='voice/'+c.clip);
      assert.equal(hits.length,1,c.text);
      return Math.abs(hits[0]!.when-hits[0]!.offset-c.from-first);
    });
    await expectAudio('music/forge');
    const gap=(await heard()).find(h=>h.path==='music/forge')!.when-first-total;
    console.log('Approach',{lines:cues.length,skew:Math.max(...times),gap});
    assert.ok(Math.max(...times)<.035 && Math.abs(gap)<.25);
    await expectAudio('voice/r-forgeQuiet-0');
    await p.waitForTimeout(1320);
    await take('arrival');
    await p.waitForTimeout(7200);
  }
  await p.keyboard.down('w');
  await p.waitForFunction(()=>(window as any).orihime.view().active===0);
  await p.keyboard.up('w');
  assert.equal(await p.evaluate(()=>(window as any).orihime.view().alarm),false);
  if(!rush) await take('unseen');
  const shot=await p.evaluate(()=>(window as any).sound.currentTime);
  await p.keyboard.press('l');
  await expectAudio('music/forge_fight');
  await expectAudio('voice/r-forgeAlarm-0',25000);
  const list=await heard();
  const themes=list.filter(h=>h.path==='music/forge'||h.path==='music/forge_fight');
  const [a,b]=themes;
  assert.ok(a&&b&&a.loop&&b.loop&&a.duration===b.duration);
  const drift=Math.abs(b.when-b.offset-(a.when-a.offset));
  const late=list.find(h=>h.path==='voice/r-forgeAlarm-0')!.when-shot;
  console.log('Patrol',{tracks:themes,drift,alarm:late});
  assert.ok(drift<.01);
  assert.ok(late<2.4,'Mira must get the channel by the next break in the conversation');
  assert.ok(!list.some(h=>h.path==='voice/r-forgeStart-1'));
  if (rush) assert.ok(!list.some(h=>h.path.startsWith('voice/r-forgeStart')));
  await p.waitForTimeout(720);
  await take(rush?'rush':'alarm');
  if (!rush) {
    await p.waitForTimeout(4200);
    // Skip the two side galleries. Walk through the open door as in normal play.
    await p.evaluate(async()=>{
      const {loadStage}=await import('/src/sim/world.ts' as string);
      const w=(window as any).orihime.session().debugWorld;
      loadStage(w,'nightforge');
      w.done=7;
      for(const call of w.sortie.calls) call.left=0;
      w.events=[];
      Object.assign(w.players[0],{x:0,y:-540});
    });
    await p.keyboard.down('w');
    await p.waitForFunction(()=>(window as any).orihime.view().active===3);
    await p.keyboard.up('w');
    await expectAudio('music/upperGate');
    await p.waitForFunction(()=>(window as any).orihime.cinema.t>14.52);
    await take('departure');
    await expectAudio('music/duel',45000);
    const gate=edit('atGate'),history=await heard();
    const prelude=history.find(h=>h.path==='music/upperGate')!;
    for(const c of gate.cues){
      const hit=history.find(h=>h.path==='voice/'+c.clip);
      assert.ok(hit&&Math.abs(hit.when-hit.offset-(prelude.when-prelude.offset)-c.from)<.035,c.text);
    }
    await p.waitForFunction(()=>(window as any).orihime.cinema.playing==='firstCut');
    await p.waitForFunction(()=>(window as any).orihime.cinema.t>8.71);
    const waiting=await p.evaluate(()=>{
      const w=(window as any).orihime.view();
      return [w.scene.id,w.enemies.find((e:any)=>e.kind==='tessaly').state];
    });
    assert.deepEqual(waiting,['firstCut','wake']);
    await take('tessaly');
    await p.waitForFunction(()=>!(window as any).orihime.view().scene);
    await p.waitForTimeout(1250);
    await take('challenge');
    const audio=await heard();
    const duel=audio.filter(h=>h.path==='music/duel');
    assert.equal(duel.length,1,'combat must not start a second performance');
    const playback=duel[0]!;
    assert.ok(playback.loop);
    const {cues}=edit('firstCut');
    for (const c of cues) {
      const hit=audio.find(h=>h.path==='voice/'+c.clip)!;
      assert.ok(Math.abs(hit.when-hit.offset-(playback.when-playback.offset)-c.from)<.035,c.text);
    }
    assert.ok(!audio.some(h=>h.path==='voice/r-forgeVane-0'));
    console.log('Challenge',{score:playback,lines:cues.length});
  }
  assert.deepEqual(errors,[]);
} catch(err) {
  console.log(errors,await p.evaluate(()=>{
    const w=window as any, v=w.orihime?.view();
    return {scene:v?.scene,stage:v?.stage,active:v?.active,hp:v?.players[0]?.hp,alarm:v?.alarm,
      audio:w.heard?.filter((h:Onset)=>!h.path.startsWith('sfx/')).slice(-18)};
  }));
  await p.screenshot({path:'shots/approach-failed.png'});
  throw err;
} finally {await browser.close();}
