/** Play a full rematch through the browser client, send only normal inputs,
 * and cut a 60 fps review print. Example: node scripts/bout.ts tessaly mira
 * BOUT_PREVIEW=1 saves a few stills and checks timing without encoding. */
import assert from 'node:assert/strict';
import { spawn,spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { encoder } from './encoder.ts';
import { REMATCHES } from '../src/sim/rematches.ts';
import { HERO_IDS } from '../src/sim/items.ts';
import { STAGES } from '../src/sim/stages.ts';
import { Trial } from '../src/sim/drills.ts';
import { createWorld, addPlayer, newCampaign } from '../src/sim/world.ts';
import { cleanProfile } from '../src/net/protocol.ts';
import { bot,input,seeded } from '../test/helpers.ts';
import type { Session } from '../src/client/session.ts';
import { Btn, type PlayerInput } from '../src/sim/types.ts';
import pkg from '../package.json' with {type:'json'};

const course=REMATCHES.find(c=>c.boss===(process.argv[2]??'tessaly'));
const hero=HERO_IDS.find(x=>x===(process.argv[3]??'mira'));
if (!course||!hero) throw new Error('Choose a boss and officer');
const stage=STAGES[course.stage];
const track=stage.rooms[course.room]!.music??stage.fight??stage.music;
const title=(s:string)=>s[0]!.toUpperCase()+s.slice(1);
const tag=process.env.REEL_TAG??'Practice';
if(!/^[a-zA-Z0-9_-]+$/.test(tag)) throw new Error('Invalid tag');
const dir=join(import.meta.dirname,'../shots');
mkdirSync(dir,{recursive:true});
const file=join(dir,`Orihime-${title(hero)}-vs-${title(course.boss)}-${tag}`);
const preview=process.env.BOUT_PREVIEW==='1';
const wav=file+'.f32le',raw=file+'.render.mp4',output=file+'.mix.mp4';
const w=createWorld(7017,newCampaign());
const p=addPlayer(w,cleanProfile({hero}))!;
const trial=new Trial(course);
trial.begin(w);
const drive=bot(w,.77,seeded(8));
const inputs:PlayerInput[]=[];
const samples:Record<string,number>={};
while(!trial.outcome){
  w.events=[];
  const next=input({...drive(p),seq:w.tick+1});
  if(w.enemies.some(e=>e.state==='plead')) next.buttons=0;
  // Save the Dawn Cannon until the first guided salvo has crossed the
  // arena. Firing at the countdown removes it at the mouth of the tube.
  if(course.boss==='mirage'){
    if(trial.ticks<390) next.buttons&=~Btn.Special;
    if(trial.ticks<263) Object.assign(next,{mx:0,my:0,buttons:0});
  }
  inputs.push(next);
  trial.tick(w,new Map([[p.id,[next]]]));
  const e=w.enemies.find(e=>e.kind===course.boss);
  if(e?.state==='active') samples[e.move]??=trial.ticks+4;
  if(e?.kind==='mirage') {
    if(w.events.some(event=>event.e==='echo'))samples['echo'+e.move]??=trial.ticks+25;
    if(e.state==='active'&&e.move==='spread') {
      samples.track??=trial.ticks+42;
      samples.turn??=trial.ticks+56;
      samples.block??=trial.ticks+68;
    }
    if(e.state==='recover')samples['cloak'+e.phase]??=trial.ticks+12;
  }
  if(e?.state==='stagger') samples.stagger??=trial.ticks+6;
  if(p.state==='special') samples.special??=trial.ticks+9;
}
console.log('Reference',trial.medal,trial.score,trial.ticks, samples);

type Played = { buffer:AudioBuffer; rate:number; start:number; level:number; pan:number };
type Review = Window & {
  orihime:{session:()=>Session}; roll?:boolean; ready?:boolean;
  nextFrame:(i:number)=>number; heard:Played[]; sendPCM:(s:string)=>Promise<void>;
};
const rate=48000,fps=60;
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
try {
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.addInitScript((inputs)=>{
    const win=window as unknown as Review;
    // Do not clock the world by the latency of the screenshot API.
    const request=window.requestAnimationFrame.bind(window);
    let draw:FrameRequestCallback|undefined;
    let epoch=0, frame=0;
    window.requestAnimationFrame=(fn)=>{
      if (fn.name!=='frame') return request(fn);
      if (win.ready) { draw=fn; return 0; }
      return request(t=>{
        if (!win.roll || !win.orihime?.session()?.trial) {fn(t); return;}
        const session=win.orihime.session();
        const step=session.step.bind(session);
        session.step=()=>step(()=>inputs[session.trial!.ticks]!);
        draw=fn;
        epoch=t;
        win.ready=true;
        performance.now=()=>epoch+frame*1000/60;
        win.nextFrame=i=>{
          frame=i;
          draw!(performance.now());
          return session.trial!.ticks;
        };
      });
    };
    // Listen to the effect chain at the point of playback. Preserve the
    // selected sample, gain, stereo placement and pitch variations.
    const links=new WeakMap<AudioNode,AudioNode>();
    win.heard=[];
    const wire=AudioNode.prototype.connect as (...args:any[])=>any;
    AudioNode.prototype.connect=function(this:AudioNode,...args:any[]){
      links.set(this,args[0]);
      return wire.apply(this,args);
    };
    const play=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const gain=links.get(this),pan=gain && links.get(gain);
      if(win.ready && !(this.context instanceof OfflineAudioContext) && !this.loop && this.buffer && gain instanceof GainNode && pan instanceof StereoPannerNode) {
        win.heard.push({buffer:this.buffer,rate:this.playbackRate.value,start:frame/60,level:gain.gain.value,pan:pan.pan.value});
      }
      return play.apply(this,args);
    };
  },inputs);
  await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
  await page.locator('.deck .drills').click();
  await page.locator('.drill-tab:nth-child(2)').click();
  await page.locator(`[data-boss="${course.boss}"]`).click();
  await page.locator('.cadet').nth(HERO_IDS.indexOf(hero)).click();
  await page.addStyleTag({content:'* { cursor:none!important; }'});
  await page.evaluate(()=>{(window as unknown as Review).roll=true;});
  await page.locator('.launch-drill').click();
  await page.mouse.move(1,1);
  await page.waitForFunction(()=>(window as unknown as Review).ready,null,{timeout:8000});
  const cdp=await page.context().newCDPSession(page);
  const video=preview?null:spawn('ffmpeg',[
    '-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','pipe:0',
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',...encoder,
    '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',raw,
  ],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const closed=video && once(video,'close');
  let frame=0,end=0;
  let first=0;
  try {
    for (;!end||frame<end+fps*4;frame++) {
      if(frame>trial.ticks+900) throw new Error('The run failed to finish on time');
      const tick=await page.evaluate(i=>(window as unknown as Review).nextFrame(i),frame);
      if (errors.length) throw new Error(errors.join('\n'));
      if (tick && !first) { first=frame; console.log('First input',first); }
      if (tick>=trial.ticks && !end) end=frame;
      if (video) {
        const jpg=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true});
        if (video.exitCode!==null) throw new Error('Encoder stopped.');
        if (!video.stdin.write(Buffer.from(jpg.data,'base64'))) await once(video.stdin,'drain');
      }
      if (preview) {
        const key=tick===1?'engage':frame===end+160&&end?'result':Object.keys(samples).find(k=>samples[k]===tick);
        if (key) await page.screenshot({path:join(dir,`bout-${course.boss}-${key}.png`)});
      }
      if (frame%300===0) console.log('Frame',frame,'tick',tick);
    }
  } finally {
    if (video && closed) {
      video.stdin.end();
      const [code]=await closed;
      if(code!==0) throw new Error('Encoder failed '+code);
    }
  }
  const result=await page.evaluate(()=>{
    const win=window as unknown as Review;
    const run=win.orihime.session().trial!;
    return {ticks:run.ticks,score:run.score,medal:run.medal,heard:win.heard.length};
  });
  console.log('Playback',result);
  assert.equal(result.ticks,trial.ticks);
  assert.equal(result.score,trial.score);
  assert.equal(result.medal,trial.medal);
  assert(result.heard>4);
  if (!preview) {
    writeFileSync(wav,'');
    await page.exposeFunction('sendPCM',(s:string)=>appendFileSync(wav,Buffer.from(s,'base64')));
    await page.evaluate(async({track,rate,frame,end,bed})=>{
      const win=window as unknown as Review;
      const { mixer, volumes }=await import('/src/client/audio.ts' as string) as typeof import('../src/client/audio.ts');
      const ctx=new OfflineAudioContext(2,frame*rate/60,rate);
      const {bus}=mixer(ctx);
      for (const key of Object.keys(bus) as (keyof typeof bus)[]) bus[key].gain.value=volumes[key]**1.5;
      for (const cue of win.heard.slice()) {
        const src=new AudioBufferSourceNode(ctx,{buffer:cue.buffer,playbackRate:cue.rate});
        src.connect(new GainNode(ctx,{gain:cue.level})).connect(new StereoPannerNode(ctx,{pan:cue.pan})).connect(bus.effects);
        src.start(cue.start);
      }
      async function layer(name:string,level:number,start=0,music=true){
        const buffer=await ctx.decodeAudioData(await (await fetch('/audio/'+name+'.ogg')).arrayBuffer());
        const src=new AudioBufferSourceNode(ctx,{buffer,loop:true});
        const gain=new GainNode(ctx,{gain:0});
        src.connect(gain).connect(music?bus.music:bus.effects);
        gain.gain.setTargetAtTime(level,start,.14);
        if (!start) gain.gain.setTargetAtTime(0,end/60,.45);
        src.start(start);
      }
      await layer('music/'+track,1);
      await layer('music/rollcall',1,end/60+1.1);
      if (bed) await layer('sfx/'+bed,bed==='engine_loop'?.32:.4,0,false);
      const mixed=await ctx.startRendering();
      const l=mixed.getChannelData(0),r=mixed.getChannelData(1);
      for(let i=0;i<mixed.length;i+=65536) {
        const n=Math.min(65536,mixed.length-i),samples=new Float32Array(2*n);
        for(let j=0;j<n;j++){
          samples[2*j]=l[i+j]!;
          samples[2*j+1]=r[i+j]!;
        }
        const bytes=new Uint8Array(samples.buffer);
        let data='';
        for(let j=0;j<bytes.length;j+=8192) data+=String.fromCharCode(...bytes.subarray(j,j+8192));
        await win.sendPCM(btoa(data));
      }
    },{track,rate,frame,end,bed:stage.mode==='space'?'engine_loop':['ice','mars','glass'].includes(stage.theme)?'wind_loop':''});
    const mix=spawnSync('ffmpeg',['-loglevel','error','-y','-i',raw,'-f','f32le','-ar',String(rate),'-ac','2','-i',wav,
      '-c:v','copy','-c:a','aac','-b:a','256k','-af',`afade=t=out:st=${frame/60-.46}:d=0.46`,'-movflags','+faststart',output],
      {windowsHide:true,stdio:'inherit'});
    if (mix.status!==0) throw new Error('Could not mix the fight');
    renameSync(output,file+'.mp4');
    rmSync(raw);
    rmSync(wav);
    console.log('Saved',file+'.mp4');
  }
} finally { await browser.close(); }
