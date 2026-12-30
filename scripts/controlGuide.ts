/** Check the controls guide, both physical keyboards and touch layouts. */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type:'json' };

const dir=join(import.meta.dirname,'../shots');
mkdirSync(dir,{recursive:true});
const base=process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`;
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist']});
const errors:string[]=[];
try {
  for (const mobile of [false,true]) {
    const page=await browser.newPage({viewport:mobile?{width:390,height:760}:{width:1600,height:900},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,reducedMotion:mobile?'reduce':'no-preference'});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>errors.push(e.stack??e.message));
    page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels')) errors.push(m.text());});
    const desk=page.locator('.bindings');
    const check=async (tag:string,code:string)=>{
      await page.waitForTimeout(390);
      assert.equal(await desk.locator('.control-drawing .primary').getAttribute('data-code'),code);
      const layout=await desk.evaluate(root=>{
        const grid=['.control-view','.control-guide','.control-print','.control-devices','.control-footer','.control-actor','.binds'];
        const issues:string[]=[];
        for (const name of grid) {
          const node=root.querySelector<HTMLElement>(name)!;
          const b=node.getBoundingClientRect();
          if(b.width<=0 || b.height<=0 || b.left<-.5 || b.right>innerWidth+.5 || b.top<-.5 || b.bottom>innerHeight+.5) issues.push(name+' outside '+JSON.stringify(b));
          if(name==='.control-guide'&&node.scrollHeight>node.clientHeight+1) issues.push(name+' clipped');
          if(name==='.binds'&&node.scrollWidth>node.clientWidth+1) issues.push(name+' too wide');
        }
        return issues;
      });
      await page.screenshot({path:join(dir,`guide-${tag}.png`)});
      if (layout.length) errors.push(tag+' '+layout.join(' '));
    };
    const go=async(name:string)=>page.getByRole('button',{name,exact:true}).click();
    await page.goto(base);
    await page.waitForSelector('.deck .sail');
    await go('Settings');
    await go('Controls');
    const key=(name:string)=>desk.locator(`[data-k="${name}"]`);
    if (!mobile) {
      await check('keyboard','Mouse0');
      const pic=async()=>page.locator('.control-actor').screenshot();
      const before=await pic();
      await page.waitForTimeout(630);
      assert(!(await pic()).equals(before),'Move preview did not play');
      await key('bind-attack-1').focus();
      await check('alternate','KeyJ');
      await key('bind-dodge-0').click();
      await check('waiting','Space');
      await page.keyboard.press('x');
      await check('roll','KeyX');
      await key('dev-keys2').click();
      await key('bind-right-0').focus();
      await check('arrow','ArrowRight');
      await key('bind-heavy-0').focus();
      await check('number','Numpad2');
      await key('dev-pad0').click();
      await key('bind-parry-0').focus();
      await check('pad','pad0:5');
      await key('bind-interact-1').focus();
      await check('revive','pad0:13');
      await page.setViewportSize({width:1024,height:600});
      await check('laptop','pad0:13');
      await go('Back');
      await go('Controls');
      assert.equal(await key('bind-dodge-0').textContent(),'X');
      await key('reset').click();
      assert.equal(await key('bind-dodge-0').textContent(),'Space');
    } else {
      await check('up','attack');
      for(const [w,h,action] of [[320,568,'shoot'],[390,844,'parry'],[800,380,'heavy'],[640,320,'interact'],[1024,768,'up']] as const) {
        await page.setViewportSize({width:w,height:h});
        await key('move-'+action).tap();
        await check('touch-'+w,action);
      }
      await page.setViewportSize({width:390,height:760});
      await key('dev-keys').tap();
      await key('bind-heavy-2').focus();
      await check('compact','Mouse1');
    }
    await go('Back');
    await go('Back');
    assert.equal(await desk.count(),0);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Controls: four diagrams, live poses, primary and alternate buttons, capture, persistence, reset, compact and touch layouts passed.');
} finally {
  await browser.close();
}
