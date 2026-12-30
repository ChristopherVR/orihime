/** From the three-key checkpoint, approach Vane with the ordinary
 * controls. Her invitation starts the film and the crew report. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { edit } from '../src/story/edit.ts';
import pkg from '../package.json' with { type:'json' };

const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
const errors:string[]=[];
const continuous=process.argv.includes('--watch');
const phone=process.argv.includes('--touch');
const party=process.argv.includes('--party');
const reunion=process.argv.includes('--reunion');
const fast=process.argv.includes('--early');
try {
  const p=await browser.newPage({hasTouch:phone,viewport:phone?{width:844,height:390}:continuous?{width:1920,height:1080}:{width:1600,height:900}});
  if(party)await p.addInitScript(()=>{
    const pad=(window as any).testPad={
      id:'Flight deck',index:0,connected:false,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0})),
    };
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  });
  if(continuous) await p.addInitScript(()=>{
    const win=window as any;
    const starts=win.heard=[] as {from:number;lead:number;len:number}[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(win.orihime?.cinema.playing==='forgeOut'&&this.buffer){
        const at=this.context.currentTime, next=Math.max(at,args[0]??0);
        starts.push({from:next-(args[1]??0),lead:next-at,len:this.buffer.duration});
      }
      return start.apply(this,args);
    };
  });
  const take=(name:string)=>p.screenshot({path:join(import.meta.dirname,'../shots',`nightforge-${name}${phone?'-touch':party?'-party':''}.png`)});
  p.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text());});
  p.on('pageerror',err=>errors.push(String(err)));
  p.setDefaultTimeout(12000);
  await p.addInitScript(()=>localStorage.setItem('orihime:voyage',JSON.stringify({done:['saturn','mars','harbor','moon','jupiter']})));
  await p.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await continueVoyage(p, phone);
  const screen=phone?await p.context().newCDPSession(p):null;
  const advance=async()=>{
    if(!screen)return p.keyboard.down('w');
    await screen.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:116,y:268}]});
    await screen.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:116,y:198}]});
  };
  const halt=async()=>{
    if(!screen)return p.keyboard.up('w');
    await screen.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  const skip=async()=>phone?p.locator('.cinema:not([hidden]) .skip').tap():p.keyboard.press('Enter');
  await p.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await p.evaluate(async(reunion)=>{
    const {loadStage}=await import('/src/sim/world.ts' as string);
    const w=(window as any).orihime.session().debugWorld;
    loadStage(w,'nightforge');
    w.done=7;
    if(reunion)w.campaign.seen.push('inTow');
    for(const call of w.sortie.calls) call.left=0;
    Object.assign(w.players[0],{x:0,y:-385});
  },reunion);
  await p.waitForTimeout(1250);
  await take('steps');
  const walk=async(y:number,tag:string)=>{
    await advance();
    await p.waitForFunction(y=>(window as any).orihime.view().players[0].y<y,y);
    await halt();
    await p.waitForTimeout(325);
    await take(tag);
  };
  await walk(-746,'entry');
  await advance();
  if(reunion){
    await p.waitForFunction(()=>(window as any).orihime.cinema.playing==='atGate');
    await halt();
    const entered=Date.now();
    await p.waitForFunction(early=>{
      const film=(window as any).orihime.cinema;
      return early?film.dark>.58:film.t>.68;
    },fast);
    console.log('At the gate',Date.now()-entered,'ms');
    await skip();
  }
  await p.waitForFunction(()=>(window as any).orihime.cinema.playing==='firstCut');
  if(!reunion)await halt();
  const loading=Date.now();
  await p.waitForFunction(early=>{
    const film=(window as any).orihime.cinema;
    return early && film.preparing?film.dark>.48:film.t>.68;
  },fast);
  console.log(fast?'Skipped while loading':'Salute and first beat',Date.now()-loading,'ms');
  await skip();
  await p.waitForFunction(()=>!(window as any).orihime.view().scene);
  if(!fast)assert.equal(await p.evaluate(()=>(window as any).orihime.cinema.upcoming.get('forgeOut')?.ready),true);
  await walk(-1100,'court');
  assert.equal(await p.evaluate(()=>(window as any).orihime.view().active),3);
  // The rematch test covers the entire fight. Fast forward only the battle.
  await p.evaluate(async()=>{
    const {damageEnemy}=await import('/src/sim/combat.ts' as string);
    const w=(window as any).orihime.session().debugWorld;
    for(let tick=0;tick<110&&!w.complete;tick++){
      for(const e of [...w.enemies]) {
        if(e.room===3&&!['sleep','wake','dead'].includes(e.state))
          damageEnemy(w,e,e.maxHp*.23,0,w.players[0],e);
      }
      await new Promise(r=>setTimeout(r,90));
    }
  });
  await p.waitForFunction(()=>(window as any).orihime.view().complete);
  await p.waitForTimeout(1120);
  await take('yield');
  assert.equal(await p.locator('.radio.on').filter({hasText:'Better! Much better.'}).count(),0);
  await p.locator('.card.truce.on').waitFor();
  const vane=await p.evaluate(()=>(window as any).orihime.view().enemies.find((e:any)=>e.kind==='tessaly'));
  assert.equal(vane.state,'dead');
  const prompt=p.locator('.prompt').filter({hasText:'Speak to Vane'});
  if(!await prompt.isVisible()){
    await advance();
    await prompt.waitFor();
    await halt();
  }
  await p.waitForTimeout(584);
  await take('approach');
  assert.match(await prompt.innerText(),phone?/Use/i:/E\s+·/);
  let asked=Date.now();
  if(party){
    // A second local seat arrives after Vane yields. The first player
    // cannot commit until both have walked up to her.
    const key=(button:number,down:boolean)=>p.evaluate(({button,down})=>{
      const pad=(window as any).testPad;
      pad.connected=true;
      Object.assign(pad.buttons[button],{pressed:down,touched:down,value:+down});
    },{button,down});
    await key(9,true);
    await p.waitForFunction(()=>(window as any).orihime.view()?.players.length===2);
    await key(9,false);
    await p.locator('.prompt').filter({hasText:'Gather the crew'}).waitFor();
    await p.keyboard.press('e');
    await p.waitForTimeout(333);
    assert.equal(await p.evaluate(()=>!!(window as any).orihime.view().scene),false);
    await take('rally');
    const dist=await p.evaluate(()=>{
      const w=(window as any).orihime.view();
      const v=w.enemies.find((e:any)=>e.kind==='tessaly'),crew=w.players[1];
      const x=v.x-crew.x,y=v.y-crew.y,d=Math.hypot(x,y);
      (window as any).testPad.axes=[x/d,y/d,0,0];
      return d;
    });
    assert.ok(dist>166 && dist<270,`Late crew arrived ${dist} units from Vane`);
    await prompt.filter({hasText:'D-pad'}).waitFor();
    await p.evaluate(()=>{(window as any).testPad.axes=[0,0,0,0];});
    await p.waitForTimeout(327);
    assert.match(await prompt.innerText(),/E\s*\/\s*D-pad ↑/);
    await take('together');
    asked=Date.now();
    await key(12,true);
    await p.waitForFunction(()=>(window as any).orihime.cinema.playing==='forgeOut');
    await key(12,false);
  }else if(phone)await p.locator('.touch .use').tap();
  else await p.keyboard.press('e');
  await p.waitForFunction(()=>(window as any).orihime.cinema.playing==='forgeOut');
  await p.waitForFunction(()=>(window as any).orihime.cinema.t>.032);
  console.log('Use to second frame',Date.now()-asked,'ms');
  if(!continuous){
    await p.waitForFunction(()=>(window as any).orihime.cinema.t>3.48);
    await take('handoff');
  }
  const result=await p.evaluate(()=>{
    const w=(window as any).orihime.session().debugWorld;
    return {scene:w.scene.id,then:w.scene.queue[0],done:w.done,cleared:w.campaign.done.includes('nightforge')};
  });
  console.log(result);
  assert.deepEqual(result,{scene:'forgeOut',then:'rollCall',done:15,cleared:true});
  if (continuous) {
    const frame=await p.evaluate(async()=>{
      const win=window as any, film=win.orihime.cinema;
      const cuts=new Set<string>(), lines=new Set<string>();
      const gaps=[] as {t:number;dt:number;cut:number}[];
      let first=-1,prev=-1,last=0,worst=0,n=0,back=0;
      while(film.playing==='forgeOut'){
        if(film.t>0) {
          const dt=film.t-prev;
          if(prev>0){
            if(dt<0) back++;
            if(dt>.035) gaps.push({t:prev,dt,cut:film.view});
            worst=Math.max(worst,dt);
          } else first=film.t;
          if(prev!==film.t)n++;
          if(film.set)for(const [name,set] of film.sets)if(set===film.set)cuts.add(name);
          if(!film.sub.hidden)lines.add(film.words.textContent);
          prev=last=film.t;
        }
        await new Promise(requestAnimationFrame);
      }
      return {first,last,cuts:[...cuts],subtitles:lines.size,back,gaps,worst,fps:n/(last-first)};
    });
    console.log('Playback',frame);
    const {cues,total}=edit('forgeOut');
    const heard=await p.evaluate(()=>(window as any).heard) as {from:number;lead:number;len:number}[];
    const score=heard.filter(v=>Math.abs(total-v.len)<.05);
    assert.equal(score.length,1,'one continuous orchestra performance');
    const delays=cues.map(c=>{
      const hit=heard.find(v=>Math.abs(v.len-c.len)<.02&&Math.abs(v.from-score[0]!.from-c.from)<.04);
      assert.ok(hit,c.text);
      return {time:c.from,delay:Math.abs(hit.from-score[0]!.from-c.from),lead:hit.lead};
    });
    console.log('Sound',{lines:delays.length,minLead:Math.min(...delays.map(d=>d.lead)),skew:Math.max(...delays.map(d=>d.delay))});
    assert.ok(frame.last>total-.25);
    assert.equal(frame.back,0);
    assert.equal(frame.subtitles,cues.length);
    for(const art of ['harborWatch','theOffer','ferryGate','breakFree','forgeFall','frostBell','sunrise','hearsHer','threadCall','firstStitch','seaLetter'])
      assert.ok(frame.cuts.includes(art),art);
  } else await skip();
  await p.waitForSelector('.roll-call:not([hidden])');
  await p.waitForTimeout(870);
  await take('report');
  assert.deepEqual(errors,[]);
} catch(err){
  console.error(errors);
  for(const c of browser.contexts())for(const p of c.pages()) {
    console.error(await p.evaluate(()=>{const w=(window as any).orihime?.view();return [w?.stage,w?.active,w?.done,w?.players[0]?.x,w?.players[0]?.y,w?.scene];}));
    await p.screenshot({path:'shots/nightforge-failed.png'});
  }
  throw err;
} finally {await browser.close();}
