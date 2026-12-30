/** Inspect the actual stages assembled by the film editor in the browser.
 * Test the hands, props and facial channels between the storyboard frames. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import type { Mesh, Vector3 } from 'three';
import type { FilmSet } from '../src/client/three/stages.ts';
import type { CastId } from '../src/story/cast.ts';
import type { Cue } from '../src/story/edit.ts';
import type { ShotArt } from '../src/story/scenes.ts';
import { REELS } from '../src/story/films.ts';
import pkg from '../package.json' with {type:'json'};

const pick=process.argv.slice(2);
const films=REELS.filter(id=>!pick.length||pick.includes(id));
assert(films.length>0,'No matching film');
const browser = await chromium.launch({channel:'chrome', args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
try {
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors:string[] = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.SILK_URL ?? 'http://localhost:'+pkg.config.webPort);
  await page.waitForSelector('.deck .sail');
  const result = await page.evaluate(async(reels)=>{
    const { transmission }:typeof import('../src/story/edit.ts') = await import('/src/story/edit.ts' as string);
    const { PIER }:typeof import('../src/story/nightforge.ts') = await import('/src/story/nightforge.ts' as string);
    const { WATCH,ORDERS,ARRIVAL }:typeof import('../src/story/reef.ts') = await import('/src/story/reef.ts' as string);
    const { Cinema }:typeof import('../src/client/cinema.ts') = await import('/src/client/cinema.ts' as string);
    const { swordEnds }:typeof import('../src/client/three/bladeTrail.ts') = await import('/src/client/three/bladeTrail.ts' as string);
    const { at }:typeof import('../src/client/three/lastWatch.ts') = await import('/src/client/three/lastWatch.ts' as string);
    const { brakeWrist }:typeof import('../src/client/three/counterweight.ts') = await import('/src/client/three/counterweight.ts' as string);
    const { offset,pad,VANE_HILT }:typeof import('../src/client/three/propGrip.ts') = await import('/src/client/three/propGrip.ts' as string);
    const { barWrist }:typeof import('../src/client/three/grips.ts') = await import('/src/client/three/grips.ts' as string);
    const film = new Cinema(document.createElement('div'),(window as any).orihime.cinema.screen);
    const editor = film as unknown as {
      cues: Cue[];
      starts:number[];
      total:number;
      views: { from:number; shot:number; face:Cue|null; outro?:ShotArt }[];
      scene: { shots: { art:ShotArt; on?:CastId; reverse?:ShotArt }[] };
      setOf: (index:number)=>FilmSet;
      sets: Map<string,FilmSet>;
    };
    const actors = new Set<CastId>();
    const contacts:Record<string,number> = {};
    const peaks:Record<string,number> = {};
    let clock=0;
    const faults:string[] = [];
    let angles=0, speaking=0, articulations=0, grips=0;
    const active = ['fireOrder','redLine','overdrive','blindFlight','eastLine','platform','parleyCourt','bladeSalute','twoSeats','sisters','orange','logbook','earthlight','lookout','theOffer','seaLetter','hearsHer','aboard','threadCall','cutPower','surge','sunrise','reliefBand','lastOrders','fourthStar'];
    const bridgeViews=new Set<string>();
    let casts = 0, touches=0, portraits=0;
    for (const id of reels) {
      const cuts = film.cuts(id);
      for (const [n, view] of editor.views.entries()) {
        angles++;
        const set = editor.setOf(n);
        const shot = editor.scene.shots[view.shot]!;
        const who = view.outro || (shot.reverse && view.face?.line === 0) ? undefined :
          view.face?.who ?? (shot.art === 'closeup' ? shot.on : undefined);
        const art=view.outro??shot.art;
        const duration = cuts[n]!.len;
        const start=view.outro||view.face||shot.art==='closeup'?0:view.from-editor.starts[view.shot]!;
        const span=start===0 && (view.outro || view.face || shot.art==='closeup')?duration:
          (editor.starts[view.shot+1]??editor.total)-editor.starts[view.shot]!;
        const voices = ['fireOrder','redLine','overdrive','blindFlight','parleyCourt','bladeSalute','twoSeats','theOffer','aboard','seaLetter','sunrise','threadCall','reliefBand','lastOrders','fourthStar'].includes(art) ?
          [...new Set(editor.cues.filter(q=>q.shot===view.shot && q.from<view.from+duration && q.from+q.len>view.from).map(q=>q.who))]
          : who ? [who] : [];
        for (const who of voices) {
          const body = set.cast.get(who)?.f;
          if (!body) throw new Error(`${id} angle ${n} lost ${who}`);
          actors.add(who);
          speaking++;
          if (who !== 'pip') {
            const mesh = body.root.getObjectByProperty('isMesh',true);
            const head = body.root.getObjectByName('Head joint')!;
            const skin = head.children.find(o=>o.name.endsWith('_face')) as Mesh;
            if (!mesh || !skin || !skin.geometry.attributes.position || skin.geometry.attributes.position.count < 500)
              throw new Error(`${who} is missing a sculpted head`);
            const targets = skin.morphTargetDictionary!, values = skin.morphTargetInfluences!;
            const sample = (part:number, lip:0|2|3, blink=false) => {
              const t = start + duration * part;
              set.pose({t,k:t/span,score:view.from+t-start,speaker:who,feel:body.restMood,mouth:lip===2?.92:lip===3?.53:0,blink,lip},1/60);
              return { center:body.headPoint(15,6,2), jaw:values[targets.Jaw!]!, round:values[targets.Round!]!, lid:values[targets.Squint!]! };
            };
            const a = sample(.1,0), b = sample(.4,2), c = sample(.77,3), d = sample(.95,0,true);
            if (art==='seaLetter') {
              // The reading is off screen. The face can hear the child's
              // joke without ever mouthing the words of the letter.
              const pause=sample(16.11/duration,2);
              if (who!=='kaito'||[a,b,c,d,pause].some(p=>p.jaw!==0||p.round!==0)||
                  pause.lid<.65||a.center.distanceTo(c.center)<.01)
                faults.push(`${id} angle ${n}: silent reading, smile or blink`);
            } else if (!(a.jaw===0 && b.jaw>.54 && c.round>.15 && c.jaw>0 && d.jaw===0 && d.lid>.65 && a.center.distanceTo(c.center)>.001))
              faults.push(`${id} angle ${n}: ${who} mouth / blink / neck`);
            articulations++;
          }
        }
        const bar = set.scene.getObjectByName('Blue Flight / control column');
        const room=!!set.command;
        const wide=['redLine','overdrive','fireOrder','blindFlight','surge','reliefBand','lastOrders','fourthStar','bridge','listSignal','homeSignal'].includes(art) && !view.face;
        const portrait=who==='maro' && !!set.portraitRoom?.command;
        if((wide||portrait)&&!room)throw Error(id+' lost the command station on '+n);
        if(wide)for(const name of ['quarterdeck','bridge clock','Quarterdeck side windows','Wardroom door 1','Wardroom door -1','Course plot','Navigation','Chair comms'])
          if(!set.scene.getObjectByName(name))throw Error(id+' missing '+name);
        if(room)bridgeViews.add(id);
        if (!bar && !active.includes(art) && !room) continue;
        casts++;
        const get = (id:CastId)=>set.cast.get(id)!.f!;
        const item = (name:string)=>set.scene.getObjectByName(name)!;
        const check = (label:string,a:Vector3,b:Vector3)=>{
          const gap = a.distanceTo(b);
          if (!Number.isFinite(gap)) throw new Error('Nonfinite '+label);
          if(gap>Math.max(.079,contacts[label]??0))peaks[label]=+clock.toFixed(3);
          contacts[label]=Math.max(contacts[label]??0,gap);
          grips++;
        };
        const hold = (id:CastId,side:'R'|'L',target:Vector3)=>check((bar?'flight':art)+' / '+id+' '+side,get(id).cuff(side),target);
        const plants=new Map<number,Vector3>();
        const elbows = new Map<string,Vector3>();
        for(let frame=0;frame<=Math.ceil(60*duration);frame++) {
          const t=start+Math.min(duration,frame/60);
          clock=t;
          const channel=room?transmission(editor.cues,view.from+t-start):undefined;
          set.pose({t,k:t/span,score:view.from+t-start,speaker:bar?'juno':channel?'maro':null,channel,mouth:channel?.61:0,blink:false},1/60);
          if(room){
            const chair=item('command');
            const m=get('maro');
            if(set.cast.get('maro')?.anim!=='sit')throw new Error('Captain left her chair at '+t);
            check('seat',m.root.position,chair.position);
            check('swivel',at(m.root,10,0,0),at(chair,10,0,0));
            hold('maro','L',at(item('Port armrest glove'),0,0,0));
            hold('maro','R',at(item('Transmit glove'),0,0,0));
            const now=t+(art==='lastOrders'?ORDERS.log:art==='surge'?WATCH.recover:art==='fourthStar'?ORDERS.glass:WATCH.desk);
            const live=art==='lastOrders'?now>=ORDERS.live&&now<ORDERS.off
              :art==='surge'?now>=WATCH.intercom:!!channel&&channel.t>=0&&channel.t<channel.len;
            if(item('Live circuit').visible!==live)throw new Error('Incorrect comms state at '+now);
            if(live)check('transmit key',at(item('Transmit index'),.29,-2.23,6.52),at(item('Channel key'),0,0,0));
            if(art==='fourthStar'){
              const width=item('Wardroom door 1').position.z;
              const body=get('mira');
              if((now<=ORDERS.unlock||now>=ORDERS.shut)&&width>.001)
                throw new Error('Open door at '+now);
              if(Math.abs(body.root.position.x+330)<27 && width<27)
                throw new Error('Mira crossed a closed door at '+now);
              const step=(now-ARRIVAL.heel)/ARRIVAL.step;
              for(let i=Math.max(0,Math.floor(step)-1);i<ARRIVAL.landings&&i<=step;i++){
                if(step>i+1.09)continue;
                const boot=body.root.getObjectByName(i%2?'Ankle.L':'Ankle.R')!;
                const heel=at(boot,0,-5.5,0);
                if(!plants.has(i))plants.set(i,heel.clone().setY(26));
                check('planted heel',heel,plants.get(i)!);
              }
            }
          }
          if(art==='parleyCourt'||art==='bladeSalute'||art==='eastLine'){
            const palm=item('Arden sword hand');
            hold('kaito','R',palm.position);
            hold('kaito','L',item('Arden free hand').position);
            if(palm.userData.holding)for(const y of [-3,3])
              check('Arden sword',at(palm,5.84,-3.18,y),at(item('Arden family sword'),y,0,0));
          }
          if(art==='platform'){
            hold('tessaly','L',item('Pass the list').position);
            hold('tessaly','R',item('Writing hand').position);
            hold('kaito','R',item('Keep the list').position);
            hold('kaito','L',item('Arden coat').position);
          }
          if(art==='eastLine'||art==='listSignal'||art==='homeSignal') {
            hold('tessaly','L',item('Rail signal').position);
            hold('tessaly','R',item('Rail support').position);
          }
          if(bar) {
            for(const side of ['L','R'] as const) hold('juno',side,bar.localToWorld(barWrist(side)));
          } else if(art==='bladeSalute') {
            const head=at(item('Head joint'),2,8,0);
            for(const side of ['L','R'] as const) {
              const grip=item('Grip.'+side);
              const elbow=at(item('Forearm.'+side),0,0,0);
              const before=elbows.get(side);
              if(before && elbow.distanceTo(before)>11) throw new Error('Elbow jump '+side+' at '+t);
              elbows.set(side,elbow);
              const end=side==='R'?swordEnds.Drawn:swordEnds.Parrying;
              const tip=at(grip,end[0],end[1],0);
              if(tip.y<3) throw new Error('Blade hit the floor at '+t);
              if(side==='R') check('salute / blade socket',get('tessaly').tip.getWorldPosition(tip.clone()),tip);
              const origin=at(grip,0,0,0);
              for(let i=0;i<=12;i++) {
                if(origin.clone().lerp(tip,i/12).distanceTo(head)<23)
                  throw new Error('Blade clips head at '+t);
              }
            }
          } else if(art==='theOffer') {
            // In both portrait shots the same three-quarter silhouette
            // must retain the far eye and the lips inside the film gate.
            if(t>=168.41 && t<175.96 || t>=PIER.face && t<PIER.flash){
              const vane=get('tessaly');
              set.frame(t/span,[0,0,1],16/9,t);
              set.camera.updateMatrixWorld();
              const a=vane.headPoint(12.35,0,5.62).project(set.camera);
              const b=vane.headPoint(12.35,0,-5.62).project(set.camera);
              const lip=vane.headPoint(13.14,-9.52,0).project(set.camera);
              const height=(a.y+b.y)*.5-lip.y;
              const separation=(b.x-a.x)*16/9/height;
              if(!(height>.27 && separation>.74 && separation<1.15) ||
                  [a,b,lip].some(p=>Math.abs(p.x)>.75||Math.abs(p.y)>.71||Math.abs(p.z)>1))
                throw new Error('Lost Vane’s portrait angle at '+t);
              const hair=item('tessaly_hair') as Mesh;
              const index=hair.morphTargetDictionary!;
              const weights=hair.morphTargetInfluences!;
              const gust=weights[index.Lift!]!+weights[index.Wake!]!;
              if(!(t<PIER.face ? gust===0 : gust>.87 && gust<=1))
                throw new Error('Wrong wind pose at '+t);
              portraits++;
            }
            const surrender=item('Surrender glove');
            if(surrender.visible){
              hold('tessaly','R',surrender.position);
              if(surrender.userData.holding)for(const h of [-3,3])
                check('blade socket',at(surrender,offset,-pad,h),at(item('Vane long sword'),VANE_HILT+h,0,0));
            }
            const lift=item('Vane second hand'),far=item('Vane at valve');
            const near=item('Arden at valve'),sword=item('Arden sabre hand');
            if(lift.visible)hold('tessaly','R',lift.position);
            if(far.visible)hold('tessaly','L',far.position);
            if(near.visible)hold('kaito','L',near.position);
            if(sword.visible){
              hold('kaito','R',sword.position);
              for(const h of [-3,3])check('broken sabre',at(sword,offset,-pad,h),at(item('Arden hilt'),h,0,0));
            }
            if(lift.userData.touch&&lift.visible&&near.visible)touches++;
          } else if(art==='seaLetter'){
            hold('kaito','L',item('Reader L glove').position);
            hold('kaito','R',item('Reader R glove').position);
          } else if(art==='surge'||art==='reliefBand'||art==='lastOrders') {
            const cup=at(item('Cloud monitor'),0,0,0);
            hold('juno','L',at(item('Channel rail glove'),...brakeWrist));
            hold('juno','R',at(item('Relay glove'),...brakeWrist));
            check('monitor',cup,get('juno').eyes(cup.clone()));
          } else if(art==='redLine'||art==='overdrive') {
            for(const side of ['L','R'] as const)
              hold('mira',side,at(item('Supply grip '+side),...brakeWrist));
          } else if(art==='blindFlight') {
            for(const side of ['L','R'] as const)
              hold('juno',side,at(item('Pilot grip '+side),...brakeWrist));
          } else if(art==='fourthStar') {
            for(const side of ['R','L'] as const)
              hold('mira',side,at(item('Lens glove.'+side),...brakeWrist));
          } else if(art==='hearsHer'||art==='aboard') {
            hold('kaito','R',item('Passenger 07 R glove').position);
            hold('kaito','L',item('Knock').position);
          } else if(art==='sunrise') {
            hold('adeyemi','L',at(item('Shore radio'),-1,-11,-4));
          } else if(art==='twoSeats') {
            hold('juno','L',at(item('Shuttle pilot glove'),...brakeWrist));
            hold('kaito','R',at(item('Co-pilot handle'),...brakeWrist));
          } else if(art==='threadCall'||art==='cutPower') {
            for(const side of ['L','R'] as const)
              hold('mira',side,at(item('Launch hand '+side),...brakeWrist));
          } else if(art==='sisters') {
            const spare=item('Spare earpiece');
            hold('juno','L',at(spare,-4.53,-6.09,1.17));
            if(t>=3.02)check('earpiece',at(spare,0,0,0),get('kaito').headPoint(3.73,-1.26,18.56));
          } else if(art==='orange') {
            hold('mira','L',at(item('Pick up the fruit'),4.68,-6.79,1.65));
            hold('mira','R',at(item('Corded handset'),-5.72,-11.47,5.31));
            hold('reyes','L',at(item('Mess / fruit bowl'),17.13,3.89,-1.71));
            if(t>=3.48)check('fruit',at(item('Mira / tangerine'),0,0,0),at(item('Pick up the fruit'),0,0,0));
          } else if(art==='logbook') {
            if(!set.projection||!get('elias'))throw new Error('Lost the live recording');
            hold('maro','R',at(item('Maro / touch'),.21,0,0));
          } else if(art==='earthlight') {
            hold('adeyemi','R',at(item('At the sill'),.25,0,0));
          } else if(art==='lookout') {
            for(const person of ['kaito','mira','juno','reyes'] as const)
              for(const side of ['L','R'] as const) hold(person,side,item(person+' / rail').localToWorld(barWrist(side)));
          }
        }
      }
      for(const stage of editor.sets.values())stage.dispose();
      editor.sets.clear();
      film.stop();
      await new Promise(requestAnimationFrame);
    }
    return {bridgeViews:[...bridgeViews],actors:[...actors].sort(),angles,speaking,articulations,casts,grips,touches,portraits,contacts,peaks,faults};
  },films);
  console.log(films.length+' films',result);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.faults,[]);
  if(!pick.length){
    assert(result.actors.includes('maro') && result.actors.length>=11 && result.articulations>100);
    for(const id of ['launch','firstJump','dawn','twoKnocks','inTow','forgeIn','forgeOut','reefIn','reefOut','gateIn','gateOut','crossing','penelopeLog'])
      assert(result.bridgeViews.includes(id as typeof films[number]),'Missing bridge coverage in '+id);
    assert(result.casts>=7 && result.grips>8000);
  }
  if(films.includes('forgeOut')){
    assert(result.portraits>710,'Both close-ups of Vane must play in full');
    assert(result.touches>385,'Keep both hands in contact for the full exchange');
  }
  for (const [name,peak] of Object.entries(result.contacts)) assert(peak<.08,`${name} separation ${peak.toFixed(4)}`);
} finally { await browser.close(); }
