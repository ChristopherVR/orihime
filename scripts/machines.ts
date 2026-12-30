/** Measure wrist/grip contact over normal steering, recoil, air and stance.
 * Take close-ups through the same GPU device and materials as the game. */
import { strict as assert } from 'node:assert';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const errors:string[] = [];
const browser = await chromium.launch({ channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio'] });
try {
  const page=await browser.newPage({viewport:{width:1536,height:900}});
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  await page.locator('.deck .drills').click();
  const result=await page.evaluate(async()=>{
    const load = (path:string)=>import(path);
    const rides=await load('/src/client/three/rides.ts');
    const measurements = [];
    for(const model of ['strider','skiff']) for(const hero of ['kaito','mira','juno','reyes']) {
      const r=rides[model](hero,'#df4741');
      let wrist=0, drift=0;
      const ranges = [Infinity,-Infinity];
      for(let i=0;i<=120;i++) {
        const t=i/60;
        const steer = Math.cos(t*Math.PI);
        r.pose(t,1/60,{speed:Math.min(1,t)*540, aim:.6*steer, lean:.5*steer, fire:i%8===0?1:0,
          leap: i<=60?0:t-1, limp:false, course:.67*steer});
        const bones=r.pilot.bones();
        for(const side of ['L','R'] as const) {
          const hand=bones.find((b:any)=>b.part===(side==='L'?'left':'right')+' hand').a;
          wrist=Math.max(wrist,r.pilot.cuff(side).distanceTo(hand));
          if(model==='skiff') {
            const foot=r.pilot.ankles[side];
            const local = r.pilot.root.worldToLocal(foot.getWorldPosition(hand.clone()));
            ranges[0]=Math.min(ranges[0]!,local.y);
            ranges[1]=Math.max(ranges[1]!,local.y);
          }
        }
        if(model==='strider') {
          const lowest=r.root.getObjectsByProperty('name','Tread').map((f:any)=>f.getWorldPosition(f.position.clone()).y);
          if (i<=60) drift=Math.max(drift,Math.abs(Math.min(...lowest)-6.25));
        }
      }
      measurements.push({model,hero,wrist,drift,ranges:model==='skiff'?ranges:null});
      r.drop();
    }
    return measurements;
  });
  console.table(result);
  const snap=async (name:string)=>{
    await page.waitForTimeout(735);
    await page.screenshot({path:join('shots','rig-'+name+'.png')});
  };
  await page.locator('.course-row:nth-child(3)').click();
  await page.locator('.cadet:nth-child(2)').click();
  await snap('mech');
  await page.locator('.course-row:nth-child(4)').click();
  await snap('skiff');
  const css=await page.addStyleTag({content:`
    #menu.simulator,.academy {background:none;}
    .academy>*:not(.course-holo),.course-holo>*:not(.course-model) {visibility:hidden;}
    .course-model {position:fixed;inset:0;width:100vw;}
    .academy .yard-view {inset:0;}
  `});
  for(const kind of ['skiff','mech']) {
    if(kind==='mech') await page.evaluate(()=> (window as any).orihime.menu.academy.step(-1));
    for(const [angle,pitch,tag] of [[.95,.28,'front'],[.18,.04,'profile'],[-2,.28,'aft'],[.65,.76,'above']] as const) {
      await page.evaluate(({angle,pitch})=>{
        const m=(window as any).orihime.menu.academy.model;
        m.yaw=m.angle=angle;
        m.pitch=m.elevation=pitch;
      },{angle,pitch});
      await snap(kind+'-'+tag);
    }
  }
  await css.evaluate(el=>{ el.parentNode?.removeChild(el); });
  assert.deepEqual(errors,[]);
  for(const m of result) {
    assert.ok(m.wrist < .25,`${m.hero} ${m.model} lost contact by ${m.wrist} units`);
    if (m.ranges) for (const h of m.ranges) assert.ok(Math.abs(h-5.58)<.01, 'ankle height '+h);
    assert.ok(m.drift < .01,`tread drift ${m.drift}`);
  }
} finally { await browser.close(); }
