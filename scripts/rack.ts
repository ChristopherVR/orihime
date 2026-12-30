/** Real equipment changes, including both module sockets, phone and pad controls. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with {type:'json'};

const out=join(import.meta.dirname,'../shots');
mkdirSync(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio']});
try {
  const page=await browser.newPage({viewport:{width:1536,height:864},hasTouch:true});
  page.setDefaultTimeout(6000);
  const errors:string[]=[];
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message);});
  page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('ReadPixels'))errors.push(m.text());});
  const gear=['duskblade','mirrorgun','fieldcoat','spool','battery','anvil','glasspike','hungry','scatter','lancer','voidsuit','plate','lamp','tag','maul','kit','lens','jacket','claws','repeater','sabre','pike','coldrepeater','pistol'];
  await page.addInitScript(list=>{
    const campaign={done:['saturn','mars','harbor','moon','jupiter'],difficulty:1,found:['box','penelope'],seen:['firstJump']};
    const crew={stats:{vigor:3,edge:5,grit:2,aim:3},scrap:2400,cores:12,bag:{worn:{weapon:1,sidearm:2,suit:3,module1:4,module2:5},
      items:list.map((base,i)=>({uid:i+1,base,rarity:[0,5,13].includes(i)?3:i===6?4:2,level:4,plus:i===0?2:0,
        affixes:[['crit',.7],['hp',.2],['meter',.6],['roll',.45]].slice(0,[0,5,13].includes(i)?3:i===6?4:2)}))}};
    localStorage.setItem('orihime:voyage',JSON.stringify(campaign));
    for(const hero of ['kaito','mira','juno','reyes'])localStorage.setItem('orihime:crew:0:'+hero,JSON.stringify(crew));
  },gear);
  await page.goto(process.env.SILK_URL??`http://localhost:${pkg.config.webPort}`);
  await continueVoyage(page);
  await page.waitForFunction(()=>{const v=(window as any).orihime.view();return v?.players.length&&!v.scene;});
  const key=(k:string)=>page.locator(`#panels [data-k="${k}"]`);
  const here=()=>page.locator('.rack-option[aria-current=true]').getAttribute('aria-label');
  const open=()=>page.evaluate(()=>{const o=(window as any).orihime;o.open(o.session().locals[0].pid,'gear');});
  const shot=async(name:string,delay=430)=>{
    await page.waitForTimeout(delay);
    await page.screenshot({path:join(out,'rack-'+name+'.png')});
    const bad=await page.evaluate(()=>Array.from(document.querySelectorAll<HTMLElement>('.rack-tools button,.rack-tray > button,.detail .show h2,.detail .acts button,.rack-lens,.rack-open'))
      .filter(e=>{const r=e.getBoundingClientRect();return r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||r.top<-.5||r.height<15||r.width<15;})
      .map(e=>e.className+' / '+e.innerText));
    assert.deepEqual(bad,[],name+': '+bad.join(','));
  };
  await open();
  await shot('loadout',730);
  await key('gear-model').click();
  assert.equal(await here(),'Duskblade');
  assert.equal(await page.locator('.rack-option').count(),24);
  await shot('dusk');
  await page.keyboard.press('PageDown');
  assert.equal(await here(),'Mirror Pistol');
  await shot('mirror');
  await key('rack-3').click();
  await shot('coat');
  await key('rack-6').click();
  await shot('anvil');
  await key('compare').click();
  assert.match(await page.locator('.rack-replace').innerText(),/Duskblade/);
  await shot('compare');
  await key('salvage').click();
  await key('keep').click();
  assert.equal(await here(),'Star Anvil');
  await key('equip').click();
  await page.waitForFunction(()=>(window as any).orihime.view().players[0].d.weaponBase==='anvil');
  await key('rack-7').click();
  await shot('glass');
  await key('rack-closer').click();
  await page.keyboard.press('Equal');
  const box=(await page.locator('.rack-lens').boundingBox())!;
  await page.mouse.move(box.x+.29*box.width,box.y+box.height*.25);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.59,box.y+box.height*.74,{steps:7});
  await page.mouse.up();
  await shot('reverse');
  assert.equal(await page.locator('.rack-mag').textContent(),'140%');
  await page.keyboard.press('r');
  await key('rack-13').click();
  await key('module2').click();
  assert.match(await page.locator('.rack-replace').innerText(),/Spare Battery/);
  await shot('module');
  await key('equip').click();
  await page.waitForFunction(()=>{const s=(window as any).orihime.session(),b=s.bags.get(s.locals[0].pid);return b.worn.module2===13&&b.worn.module1===4;});
  await key('rack-23').click();
  await key('equip').click();
  await page.waitForFunction(()=>(window as any).orihime.view().players[0].d.gunBase==='coldrepeater');
  await shot('frost');
  await page.keyboard.press('Escape');
  await key('gear-model').waitFor();
  await shot('equipped');
  await page.keyboard.press('v');
  assert.equal(await here(),'Frostline Repeater');
  await page.evaluate(()=>(window as any).orihime.panels.pad({next:true},.02));
  assert.equal(await here(),'Field Coat');
  await key('rack-6').click();
  await page.keyboard.press('Escape');
  for (const [name,width,height] of [['up',390,844],['small',320,568],['side',844,390],['narrow',640,320],['tablet',820,1180],['hd',1920,1080]] as const) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(240);
    await key('gear-model').tap();
    await key('rack-7').tap();
    await shot(name);
    await key('rack-23').tap();
    await shot(name+'-gun');
    await page.keyboard.press('Escape');
    await shot(name+'-bag');
    await key('bag-7').click();
    await key('compare').click();
    await shot(name+'-compare');
    await key('item-stats').click();
  }
  assert.deepEqual(errors,[]);
  console.log('Armoury passed. 24 items, both sockets, melee, sidearm, pad, pointer, zoom, touch and seven screen sizes.');
} finally {await browser.close();}
