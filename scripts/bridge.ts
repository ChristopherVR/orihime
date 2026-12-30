/** A rehearsal through the actual keyboard/touch controls. Nothing
 * here moves the hero, the chair or the doors on the player's behalf. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { BRIDGE, COMMAND, HATCH, NAVIGATION } from '../src/sim/bridge.ts';
import { JUMP } from '../src/sim/jump.ts';
import pkg from '../package.json' with { type:'json' };

const touch=process.argv.includes('--touch');
const tag=touch?'touch':'desktop';
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--use-angle=d3d11','--mute-audio']});
try{
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1920,height:1080},hasTouch:touch});
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,225));});
  page.setDefaultTimeout(19000);
  const photo=(part:string)=>page.screenshot({path:`shots/bridge-${tag}-${part}.png`});
  await page.addInitScript(()=>localStorage.setItem('orihime:voyage',JSON.stringify({
    done:['saturn','mars','harbor','moon','jupiter'],seen:['firstJump','inTow'],told:{maro1:0},
  })));
  await page.goto(process.env.SILK_URL??'http://localhost:'+pkg.config.webPort);
  await continueVoyage(page, touch);
  await page.waitForFunction(()=>(window as any).orihime.view()?.stage==='orihime');
  await page.waitForFunction(()=>(window as any).orihime.renderer.scene.getObjectByName('Channel key'));
  await page.evaluate(async({upper,seat,hatch})=>{
    const w=window as any,game=w.orihime;
    const {at}:typeof import('../src/client/three/lastWatch.ts')=await import('/src/client/three/lastWatch.ts' as string);
    const {deckHeight}:typeof import('../src/client/three/quarters.ts')=await import('/src/client/three/quarters.ts' as string);
    const r=game.renderer;
    const report=w.contact={max:0,checks:0,called:0,closed:0,opening:0,passed:0,turns:0,opens:0,seals:0,steps:0};
    const sink=r.shipSound;
    if(!sink)throw Error('Ship audio disconnected');
    r.shipSound=(name:string,gain:number,pan:number)=>{
      if(name==='hatch_part')report.opens++;
      if(name==='hatch_seal')report.seals++;
      if(name.startsWith('deck_boot_'))report.steps++;
      sink(name,gain,pan);
    };
    const distance=(d:number)=>{
      report.checks++;
      report.max=Math.max(report.max,d);
    };
    const measure=()=>{
      const view=game.view();
      if(view?.stage!=='orihime'||view.scene)return;
      const player=view.players[0];
      const captain=[...r.actors.values()].find(a=>a.key==='crew:maro');
      const hero=r.actors.get('p'+player.id);
      const find=(key:string)=>r.scene.getObjectByName(key);
      if(!hero||!captain||!find('command'))throw Error('Missing live crew');
      const chair=find('command');
      const body=captain.fig;
      distance(at(chair,0,0,0).distanceTo(at(body.root,0,0,0)));
      distance(at(chair,15,0,0).distanceTo(at(body.root,15,0,0)));
      const c=at(chair,0,0,0);
      distance(Math.hypot(c.x-seat.x,c.y-upper,c.z-seat.y));
      distance(body.cuff('L').distanceTo(at(find('Port armrest glove'),0,0,0)));
      distance(body.cuff('R').distanceTo(at(find('Transmit glove'),0,0,0)));
      distance(Math.abs(hero.root.position.y-deckHeight(hero.root.position.x,hero.root.position.z)));
      if(Math.abs(captain.root.rotation.y-(Math.PI/2-.3))>.31)report.turns++;
      if(find('Live circuit').visible){
        report.called++;
        distance(at(find('Transmit index'),.29,-2.23,6.52).distanceTo(at(find('Channel key'),0,0,0)));
      }
      const a=find('Wardroom door -1'),b=find('Wardroom door 1');
      if(!a||!b||!find('Course plot'))throw Error('Missing common bridge fittings');
      if(player.y>hatch.y+245&&b.visible&&b.position.x===0)report.closed++;
      if(a.visible&&b.visible&&b.position.x>4&&b.position.x<99)report.opening++;
      if(Math.abs(player.y-hatch.y)<35){
        if(a.visible||b.visible)throw Error('Crossed a closed door');
        report.passed++;
      }
      requestAnimationFrame(measure);
    };
    requestAnimationFrame(measure);
  },{upper:BRIDGE.upper,seat:COMMAND,hatch:HATCH});
  const cdp=await page.context().newCDPSession(page);
  async function move(d:-1|0|1){
    if(!touch){
      if(!d){await page.keyboard.up('w');await page.keyboard.up('s');}
      else await page.keyboard.down(d===-1?'w':'s');
      return;
    }
    const point={x:110,y:276,id:1};
    if(!d)return cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y+72*d}]});
  }
  const walkTo=async(y:number,dir:-1|1=-1)=>{
    await move(dir);
    try { await page.waitForFunction(({y,d})=>{
      const player=(window as any).orihime.view().players[0];
      return (player.y-y)*d>=0;
    },{y,d:dir}); } finally {await move(0);}
    await page.waitForTimeout(315);
  };
  await page.waitForFunction(()=>(window as any).contact.called>1);
  await walkTo(HATCH.y+272);
  await photo('doors');
  await walkTo(COMMAND.y+12);
  await photo('maro');
  const motors=()=>page.evaluate(()=>{
    const {opens,seals}=(window as any).contact;
    return [opens,seals];
  });
  // Maro and her visitor turn to one another. The cursor can point at
  // a completely different part of the screen on either input device.
  const greeting=await page.evaluate(seat=>{
    const g=(window as any).orihime;
    const p=g.view().players[0],visitor=g.renderer.actors.get('p'+p.id);
    const look=Math.atan2(seat.y-p.y,seat.x-p.x);
    const officer=[...g.renderer.actors.values()].find(a=>a.key==='crew:maro');
    return {blade:visitor.root.getObjectByName('Weapon.R')?.visible,
      visitor:Math.cos(look-visitor.yaw),captain:Math.cos(look+Math.PI-officer.yaw)};
  },COMMAND);
  assert.equal(greeting.blade,false);
  assert(greeting.visitor>.95&&greeting.captain>.94,JSON.stringify(greeting));
  // Beside the captain the player still holds the sensor open.
  assert.deepEqual(await motors(),[1,0]);
  const buttons=async()=>{
    if(touch)await page.locator('button.use:visible').tap();
    else await page.keyboard.press('e',{delay:100});
  };
  await buttons();
  await page.waitForFunction(()=>(window as any).orihime.talk.isOpen);
  await page.waitForTimeout(308);
  await page.locator('.actor-cel[data-who="maro"]:visible').first().waitFor();
  await photo('conversation');
  const portrait=await page.evaluate(()=>{
    const talk=(window as any).orihime.talk;
    const picture=talk.picture.sheet as HTMLCanvasElement;
    const s=talk.quarters.film;
    return {paint:!picture.hidden&&picture.width>300,chair:s.command?.visible,actor:s.cast.get('maro').f.root.visible};
  });
  assert.deepEqual(portrait,{paint:true,chair:false,actor:false},'A model leaked over the painted portrait');
  assert.equal(await page.evaluate(()=>(window as any).orihime.renderer.scene.getObjectByName('Live circuit').visible),false);
  if(touch)await page.getByRole('button',{name:'Leave',exact:true}).tap();else await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!(window as any).orihime.talk.isOpen);
  await walkTo(HATCH.y+271,1);
  assert.deepEqual(await motors(),[1,1],'Reversing inside the doorway must not retrigger the motors');
  await walkTo(NAVIGATION.y+87);
  await photo('chart');
  await buttons();
  await page.waitForFunction(()=>(window as any).orihime.panels.charting);
  await page.waitForTimeout(391);
  const result=await page.evaluate(()=>(window as any).contact);
  console.log('Walk',result);
  assert(result.closed>0&&result.opening>0&&result.passed>=3&&result.called>1&&result.turns>0);
  assert.deepEqual([result.opens,result.seals],[2,2],'Motors must play exactly once when each sensor changes state');
  assert(result.steps>10,'Missing player footfalls');
  assert(result.max<.08&&result.checks>300,'A boot, wrist or chair lost contact');
  const pluto=page.locator('[data-k="star-nightforge"]');
  if(touch)await pluto.tap();else await pluto.click();
  await page.waitForFunction(()=>{
    const chart=(window as any).orihime.panels.stars.chart;
    return !chart.flight && chart.subject==='nightforge';
  });
  await photo('pluto');
  const depart=page.locator('[data-k="go"]');
  assert.equal(await depart.getAttribute('data-to'),'nightforge');
  if(touch)await depart.tap();else await depart.click();
  await page.waitForFunction(()=>(window as any).orihime.jump.playing);
  await page.evaluate(({pulls,touch})=>{
    const game=(window as any).orihime;
    const next=[...pulls];
    function check(){
      if(game.jump.t>=next[0]!){
        if(touch)document.querySelector('.jump')!.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}));
        else for(const key of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(key,{code:'Space'}));
        next.shift();
      }
      if(next.length)requestAnimationFrame(check);
    }
    requestAnimationFrame(check);
  },{pulls:[...JUMP.pulls],touch});
  await page.waitForFunction(()=>(window as any).orihime.jump.t>=526);
  const camera=await page.evaluate(()=>{
    const set=(window as any).orihime.jump.set;
    return set.cast.get('maro')?.anim==='sit' && !!set.command && ['Channel key','quarterdeck','bridge clock','Course plot','Wardroom door 1'].every(name=>!!set.scene.getObjectByName(name));
  });
  assert(camera,'The jump reverted to the old standing bridge crew');
  await photo('fold');
  await page.waitForFunction(()=>(window as any).orihime.jump.t>=810);
  const grades=await page.evaluate(()=>(window as any).orihime.view().scene.stitch.best);
  assert.deepEqual(grades,[2,2,2]);
  console.log('Three clean pulls',grades);
  assert.deepEqual(errors,[]);
} finally {await browser.close();}
