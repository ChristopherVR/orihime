/**
 * Plays the real game in headless Chrome and saves screenshots to ./shots.
 * Needs the dev build running (pnpm dev:up). Exits non-zero on any page error.
 *   node scripts/shots.ts [solo] [portraits] [controls] [ship] [online] [screening] [crew] [battle] [arrival] [phone] [voyage | opening near far last]
 */
import { continueVoyage } from './depart.ts';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type BrowserContextOptions, type Page } from 'playwright-core';
import type { View } from '../src/client/session.ts';
import { STAGES } from '../src/sim/stages.ts';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const URL_ = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errors: string[] = [];
let running = '';

/** A save part-way through the act, so the ship and its menus have something in them. */
const VOYAGE = { done: ['saturn', 'mars', 'harbor', 'moon', 'jupiter'], found: ['box'], seen: [], ship: { hull: 1, guns: 2, missiles: 1, engine: 0, cannon: 1 }, difficulty: 1, loop: 0, told: { maro1: 0, mira1: 0 }, errands: { iron: 2 } };
const CREW = {
  stats: { vigor: 6, grit: 3, edge: 5, aim: 4 }, scrap: 2400, cores: 6,
  bag: {
    worn: { weapon: 1, sidearm: 2, suit: 3, module1: 4, module2: 0 },
    items: [
      ['duskblade', 3], ['mirrorgun', 2], ['fieldcoat', 1], ['spool', 2], ['maul', 1], ['glasspike', 4], ['hungry', 3], ['scatter', 0], ['lancer', 2], ['voidsuit', 3], ['plate', 1], ['lens', 1], ['battery', 0],
      ['plating', 2], ['capacitor', 1], ['lamp', 2], ['tag', 3], ['kit', 1], ['finder', 0],
    ].map(([base, rarity], i) => ({ uid: i + 1, base, rarity, level: 4, plus: i === 0 ? 2 : 0, affixes: [['crit', 0.7], ['hp', 0.4], ['melee', 0.9], ['gun', 0.5]].slice(0, rarity as number) })),
  },
};

async function open(url = URL_, save = false, at?: object, like: BrowserContextOptions = { viewport: { width: 1600, height: 900 } }, ready = '.deck .sail, .voyage-setup'): Promise<Page> {
  const context = await browser.newContext(like);
  if (process.env.TRACE_GL) await context.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype;
    const { deleteProgram, getProgramParameter } = proto;
    const deleted = new WeakMap<WebGLProgram, string>();
    proto.deleteProgram = function (program) {
      if (program) deleted.set(program, new Error().stack!);
      return deleteProgram.call(this, program);
    };
    proto.getProgramParameter = function (program, key) {
      if (!program || deleted.has(program)) console.error('GL queried a discarded program', key, deleted.get(program), new Error().stack);
      return getProgramParameter.call(this, program, key);
    };
  });
  if (save) await context.addInitScript(([v, c]) => {
    localStorage.setItem('orihime:voyage', v!);
    for (const h of ['kaito', 'mira', 'juno', 'reyes']) for (const s of [0, 1, 2, 3]) localStorage.setItem(`orihime:crew:${s}:${h}`, c!);
  }, [JSON.stringify(at ?? VOYAGE), JSON.stringify(CREW)]);
  else if (at) await context.addInitScript((v) => localStorage.setItem('orihime:voyage', v), JSON.stringify(at));
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  // Lets a run pull the plug on an online game.
  await page.addInitScript(() => {
    const Real = WebSocket;
    (window as any).WebSocket = class extends Real {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        if (String(url).endsWith('/ws')) (window as any).wire = this;
      }
    };
  });
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  const label = running + (like.viewport ? ` (${like.viewport.width}×${like.viewport.height})` : '');
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('ReadPixels')) {
      const message = label+' '+m.text();
      if (!errors.includes(message)) console.error(message);
      errors.push(message);
    }
  });
  page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(url);
  await page.waitForSelector(ready);
  return page;
}
async function shot(p: Page, name: string) {
  // Wait for the actual panel to arrive. Disabling all animations during
  // the screenshot can leave a newly mounted page at its transparent start.
  if (name.startsWith('14-')) {
    await p.waitForFunction(() => {
      const parts = document.querySelectorAll('.panel:not([hidden]) .body > *');
      return parts.length && [...parts].every(el => !el.getAnimations().some(a =>
        a instanceof CSSAnimation && a.animationName === 'come' && a.playState !== 'finished'));
    });
  }
  return p.screenshot({ path: join(out, `${name}.png`) });
}
const state = (p: Page) => p.evaluate(() => {
  const v = (window as any).orihime.view();
  return v && { tick: v.tick, stage: v.stage, scene: v.scene?.id, active: v.active, players: v.players.map((q: any) => ({ x: Math.round(q.x), y: Math.round(q.y), hp: Math.round(q.hp), state: q.state, craft: q.craft })) };
});
const inScene = (p: Page, yes: boolean) => p.waitForFunction((y) => !!(window as any).orihime.view() && !!(window as any).orihime.view().scene === y, yes);
/** Older campaign saves can have interactive rescues between two films.
 * Only the explicit crew handover can advance those scenes. */
async function nextScene(p: Page) {
  const menu = p.locator('.passage-menu');
  if (!await menu.isVisible()) return p.keyboard.press('Enter');
  await menu.click();
  await p.getByRole('button', { name: 'Hand over to crew' }).click();
  await p.getByRole('button', { name: 'Confirm handover' }).click();
}
const skip = async (p: Page) => {
  await inScene(p, true);
  // Scenes can follow one another.
  for (let attempt = 0; await p.evaluate(() => !!(window as any).orihime.view()?.scene); attempt++) {
    if (attempt === 60) throw new Error('Still in a scene: ' + JSON.stringify(await state(p)));
    await p.waitForTimeout(600);
    await nextScene(p);
    await p.waitForTimeout(250);
  }
};
const pace = (p: Page) => p.evaluate(() => new Promise<string>((done) => {
  const gaps: number[] = [];
  let last = performance.now();
  const tick = (now: number) => {
    gaps.push(now - last);
    last = now;
    if (gaps.length < 120) return requestAnimationFrame(tick);
    gaps.sort((x, y) => x - y);
    done(`frame ms: median ${gaps[60]!.toFixed(1)}, 95th ${gaps[114]!.toFixed(1)}, worst ${gaps[119]!.toFixed(1)}`);
  };
  requestAnimationFrame(tick);
}));

/** Check shared model geometry against the art at rest, in a helmet and with
 * the starting loadout. The art viewer must never load or change a save. */
async function portraits(): Promise<void> {
  const url = new URL('/crew.html', URL_);
  const p = await open(url.href, false, undefined, { viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' }, 'nav button');
  const canvas = p.locator('#studio canvas');
  await p.evaluate(() => document.fonts.ready);
  const picture = () => canvas.screenshot();
  const seen: Buffer[] = [];
  for (const id of ['kaito', 'mira', 'juno', 'reyes', 'maro', 'tessaly']) {
    await p.locator(`button[data-id="${id}"]`).click();
    const options=id==='maro' ? ['portrait','watch','coat'] : id==='tessaly' ? ['portrait','cover','light','duel','grip','parry'] : ['portrait','flight','kit'];
    for (const view of options) {
      await p.locator(`button[data-view="${view}"]`).click();
      const tag = `${id}-${view}`;
      const params = new URL(p.url()).searchParams;
      if (params.get('id') !== (id==='tessaly'?'vane':id) || (params.get('view') ?? 'portrait') !== view) errors.push(`Bad link for ${tag}`);
      const current = await picture();
      if (seen.some((b) => b.equals(current))) errors.push(`Repeated model for ${tag}`);
      seen.push(current);
      await shot(p, 'portrait-' + tag);
    }
  }
  await canvas.press('ArrowRight');
  if ((await picture()).equals(seen.at(-1)!)) errors.push('Crew portrait did not turn');
  await canvas.press('Home');
  const resetFrame=await picture();
  await canvas.press('=');
  if((await picture()).equals(resetFrame)) errors.push('No keyboard zoom');
  await canvas.press('Home');
  if(!(await picture()).equals(resetFrame)) errors.push('Bad zoom reset');
  await p.setViewportSize({ width: 390, height: 780 });
  await p.goto(url.href + '?id=mira&view=flight');
  await p.locator('[data-id=mira][aria-pressed=true]').waitFor();
  await p.locator('[data-view=flight][aria-pressed=true]').waitFor();
  await p.locator('#compare').click();
  if (!await p.locator('#drawing').isVisible()) errors.push('Missing illustration on phone');
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth || localStorage.length > 0)) {
    errors.push('Portrait viewer overflowed or wrote to local storage');
  }
  // Inspect the first composited frame after resizing. The old observer
  // cleared the drawing buffer between a draw and presentation.
  const split = await shot(p, 'portrait-compare-phone');
  const visible = await canvas.evaluate(async (c, png) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const { x, y, width, height } = c.getBoundingClientRect();
    const sample = document.createElement('canvas').getContext('2d')!;
    sample.drawImage(img, x + 3, y + 3, width - 6, height - 6, 0, 0, 32, 32);
    return sample.getImageData(0, 0, 32, 32).data.some((v, i) => i % 4 !== 3 && v > 120);
  }, split.toString('base64'));
  if (!visible) errors.push('Empty crew portrait after switching to comparison mode');
  await p.goto(url.href+'?id=vane&view=light');
  await p.locator('[data-view=light][aria-pressed=true]').waitFor();
  await canvas.press('ArrowLeft');
  const orbit=await picture();
  await p.locator('[data-art=title]').click();
  if (!(await picture()).equals(orbit))errors.push('Switching artwork moved the live model');
  if (new URL(p.url()).searchParams.get('art')!=='title')errors.push('Title art link was lost');
  await p.reload();
  await p.locator('[data-art=title][aria-pressed=true]').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  const link=await p.locator('#live-shot').getAttribute('href');
  if(!link?.endsWith('?chapter=nightforge&shot=tear'))errors.push('Wrong close-up for first light');
  for(const [width,height] of [[320,640],[390,844],[568,320],[640,320],[667,375],[844,390],[1024,768],[1440,900]] as const){
    await p.setViewportSize({width,height});
    const clipped=await p.evaluate(()=>Array.from(document.querySelectorAll('nav button,footer button,#drawing,canvas,#art-switch button,#live-shot'))
      .some(el=>{const r=el.getBoundingClientRect();return !r.width||r.left<-.5||r.right>innerWidth+.5||el.scrollWidth>el.clientWidth+2||r.bottom>innerHeight+1}));
    if(clipped)errors.push('Vane comparison out of view at '+width);
    const outside=await p.evaluate(()=>{
      const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect();
      return box('#art-switch').right>box('#drawing').right+1||box('#live-shot').right>box('#studio').right+1;
    });
    if(outside)errors.push('Reference controls overflow at '+width);
    if([320,390,568,640,667,844,1440].includes(width))await shot(p,'portrait-title-'+width);
    if(width===390||width===844){
      await p.locator('[data-art=portrait]').click();
      await shot(p,'portrait-fire-'+width);
      await p.locator('[data-art=title]').click();
    }
  }
  await p.locator('[data-view=portrait]').click();
  if(!(await p.locator('#live-shot').getAttribute('href'))?.endsWith('?chapter=nightforge&shot=face'))errors.push('Wrong shot for Vane');
  await shot(p,'portrait-title-portrait');
  await p.locator('button[data-id=kaito]').click();
  await p.locator('button[data-view=portrait][aria-pressed=true]').waitFor();
  if(await p.evaluate(()=>location.search!=='?id=kaito'||!!localStorage.length))errors.push('Officer pose leaked between portraits');
  // A swipe ended beside the controls used to consume the next tap.
  const mobile=await open(url.href+'?id=vane&view=grip',false,undefined,{
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'
  },'[data-view=grip][aria-pressed=true]');
  const subject=mobile.locator('#studio canvas');
  const touch=await fingers(mobile);
  await mobile.evaluate(()=>document.fonts.ready);
  const start=await subject.screenshot();
  const rect=(await subject.boundingBox())!;
  const x=rect.x+rect.width/2, y=rect.y+rect.height/2;
  const reset=async(gesture:string)=>{
    if((await subject.screenshot()).equals(start))errors.push('No response to '+gesture);
    await mobile.locator('#home').tap();
    if(!(await subject.screenshot()).equals(start))errors.push('Lost tap after '+gesture);
  };
  await touch.down(1,x-28,y);
  await touch.down(2,x+28,y);
  await touch.move(1,x-48,y);
  await touch.move(2,x+48,y);
  await touch.up(1);
  await touch.up(2);
  await reset('pinch');
  await touch.down(1,x,y);
  await touch.move(1,x-50,y);
  await touch.up(1);
  await reset('turn');
  console.log('Crew portraits', seen.length, 'views, touch and keyboard controls');
}

/** First launch: title, new voyage, the opening, the battle at Saturn, a second player on the same keyboard, saving. */
async function solo(): Promise<void> {
  const a = await open();
  await a.waitForTimeout(1500);
  await shot(a, '01-title');
  await a.getByRole('button', { name: 'New voyage' }).click();
  await shot(a, '02-new-voyage');
  await a.getByRole('button', { name: 'Officer', exact: true }).click();
  await a.getByRole('button', { name: 'Begin voyage' }).click();
  await inScene(a, true);
  await a.waitForTimeout(4200);
  await shot(a, '03-prologue');
  await skip(a);
  await a.waitForTimeout(1600);
  await a.keyboard.press('NumpadEnter');
  await a.waitForTimeout(700);
  await shot(a, '04-saturn');
  await a.mouse.move(1400, 450);
  await a.keyboard.down('d');
  await a.keyboard.down('ArrowRight');
  await a.waitForTimeout(3300);
  await a.mouse.down();
  await a.waitForTimeout(160);
  await shot(a, '05-saturn-fight');
  await a.mouse.up();
  await a.keyboard.up('d');
  await a.keyboard.up('ArrowRight');
  console.log('solo', JSON.stringify(await state(a)), await pace(a));
  await a.keyboard.press('Escape');
  await a.getByRole('button', { name: 'Save and leave' }).click();
  await a.getByRole('button', { name: 'Continue voyage' }).waitFor();
}

const pullAt = (p: Page, knot: number) => p.evaluate((n) => new Promise<number>((done) => {
  const o = (window as any).orihime;
  const wait = () => {
    const t = o.jump.t;
    if (t < n) return void requestAnimationFrame(wait);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
    done(t);
  };
  wait();
}), knot);
/** Fly a whole jump: pull every knot from the page's own clock, as a good player would, and picture each part of it. */
async function jump(p: Page): Promise<void> {
  const at = (t: number) => p.waitForFunction((n) => { const s = (window as any).orihime.view()?.scene; return s?.id === 'jump' && s.t >= n; }, t, { polling: 'raf' });
  const best = () => p.evaluate(() => (window as any).orihime.view().scene?.stitch?.best);
  await at(200);
  // Queue each key on the page clock. Encoding the previous picture or
  // writing it to disk must not hold up the next key.
  const pulls = [400,590,760].map(knot => pullAt(p,knot));
  await shot(p, '15-jump-1');
  await pulls[0];
  await shot(p, '15-jump-2');
  await pulls[1];
  await shot(p, '15-jump-3');
  const sent = await Promise.all(pulls);
  await at(840);
  console.log('jump', JSON.stringify(await best()), 'at', sent.map(t=>t.toFixed(2)));
  if (JSON.stringify(await best()) !== '[2,2,2]') errors.push(`pulls on the knot were not clean: ${JSON.stringify(await best())}`);
  await at(960);
  await shot(p, '15-jump-4');
  await at(1250);
  await shot(p, '15-jump-5');
  await at(1460);
  await shot(p, '15-jump-6');
  await p.waitForFunction(() => (window as any).orihime.view()?.scene?.id !== 'jump');
}

/** Change keys on the title screen, find them kept after a reload, play with them, and put them back in the game. */
async function controls(): Promise<void> {
  const a = await open(URL_, true);
  const expect = (ok: boolean, what: string) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) errors.push(what); };
  const key = (name: string, n = 0) => a.locator('.bind', { has: a.getByText(name, { exact: true }) }).locator('.key').nth(n);
  const reads = async (name: string, want: string, n = 0) => expect((await key(name, n).textContent()) === want, `${name} reads ${want}`);
  await a.getByRole('button', { name: 'Settings', exact: true }).click();
  await a.getByRole('button', { name: 'Controls', exact: true }).click();
  await key('Roll / burn').click();
  await shot(a, '06-press-a-key');
  await a.keyboard.press('x');
  await reads('Roll / burn', 'X');
  await key('Parry magenta / screen').click();
  await a.keyboard.press('Escape');
  await reads('Parry magenta / screen', 'Q');
  await key('Parry magenta / screen').click();
  await a.keyboard.press('e');
  await reads('Use, rest, revive (hold)', 'Q');
  // The click that answers must not also press the button under it.
  await key('Loadout').click();
  await key('Loadout').click({ button: 'middle' });
  await reads('Loadout', 'Middle click');
  await reads('Heavy attack / missiles', 'Tab', 2);
  expect(await a.locator('.key.waiting').count() === 0, 'the answering click starts nothing new');
  await key('Loadout').click();
  await a.keyboard.press('i');
  await key('Move up').click();
  await a.keyboard.press('ArrowUp');
  await shot(a, '07-keys-changed');
  await a.getByRole('button', { name: 'Second keyboard player' }).click();
  await reads('Move up', 'W');
  await a.reload();
  await a.waitForSelector('.deck .sail');
  await continueVoyage(a);
  await a.waitForFunction(() => (window as any).orihime.view()?.stage === 'orihime');
  await a.waitForTimeout(600);
  const me = () => a.evaluate(() => { const p = (window as any).orihime.view().players[0]; return { y: p.y as number, state: p.state as string }; });
  const from = await me();
  await a.keyboard.down('ArrowUp');
  await a.waitForTimeout(500);
  await a.keyboard.up('ArrowUp');
  expect((await me()).y < from.y - 30, 'the new key walks');
  await a.keyboard.press('x');
  expect(await a.waitForFunction(() => (window as any).orihime.view().players[0].state === 'dodge', undefined, { timeout: 1500 }).then(() => true, () => false), 'the new key rolls');
  await a.waitForTimeout(900);
  await a.keyboard.press('i');
  await a.locator('.panel').waitFor();
  await a.keyboard.press('i');
  expect(!(await a.locator('.panel').isVisible()), 'the new loadout key opens and closes it');
  await a.evaluate(() => { const s = (window as any).orihime.session(); s.act(s.locals[0].pid, { a: 'travel', to: 'nightforge' }); });
  await skip(a);
  await a.waitForTimeout(1500);
  const hints = await a.locator('.hints').innerText();
  expect(/Hold Q\s*creep/.test(hints) && /X\s*roll/.test(hints), 'the hints name the new keys');
  await shot(a, '08-hints-with-new-keys');
  await a.keyboard.press('Escape');
  await a.getByRole('button', { name: 'Settings', exact: true }).click();
  await a.getByRole('button', { name: 'Controls', exact: true }).click();
  await a.getByRole('button', { name: 'Reset to defaults' }).click();
  await reads('Roll / burn', 'Space');
  await a.getByRole('button', { name: 'Second keyboard player' }).click();
  await reads('Move up', '↑');
}

/** Aboard ship: every menu, then out to a mission. */
async function ship(): Promise<void> {
  const a = await open(URL_, true);
  await shot(a, '10-title-saved');
  await continueVoyage(a);
  await a.waitForFunction(() => (window as any).orihime.view()?.stage === 'orihime');
  await a.waitForTimeout(2500);
  await shot(a, '11-ship');
  await a.keyboard.press('Tab');
  await a.waitForTimeout(300);
  await shot(a, '12-loadout');
  await a.locator('.grid .cell').nth(1).click();
  await a.getByRole('button', { name: 'Equip', exact: true }).click();
  await a.waitForTimeout(400);
  await shot(a, '13-equipped');
  await a.keyboard.press('Escape');
  for(const station of ['training','bench','jukebox'] as const) {
    await meet(a,station);
    if(station==='training') await a.getByRole('button',{name:'Train'}).nth(2).click();
    if(station==='bench'){
      await a.locator('.rows .btn:not(:disabled)').first().click();
      await a.getByRole('button',{name:'Improve equipment'}).click();
      if(!(await a.locator('[data-k="upgrade"]').isVisible()))errors.push('bench has no equipment upgrade action');
      await a.keyboard.press('Escape');
    }
    if(station==='jukebox') {
      await a.locator('[data-k="track-club2"]').click();
      await a.locator('[data-k="track-club2"][aria-pressed=true]').waitFor();
    }
    await a.waitForTimeout(350);
    await shot(a,`14-${station}`);
    if(station==='jukebox')await a.getByRole('button',{name:'Stop record'}).click();
    await a.keyboard.press('Escape');
  }
  await a.keyboard.press('Escape');
  const menu=(name:string)=>a.getByRole('button',{name,exact:true});
  await shot(a,'14-menu');
  await menu('Journal').click(); await shot(a,'14-journal');await a.keyboard.press('Escape');
  await menu('Settings').click();
  await a.getByRole('tab', { name: 'Gameplay', selected: true }).waitFor();
  await shot(a,'14-settings');
  for(const name of ['Difficulty','Controls']){
    await menu(name).click(); await shot(a,'14-'+name.toLowerCase()); await a.keyboard.press('Escape');
  }
  await a.keyboard.press('Escape');
  await menu('Star chart').click();
  await a.locator('[data-k="star-nightforge"]').waitFor();
  await shot(a,'14-chart');
  await a.getByRole('button', { name: /Nightforge/ }).click();
  await a.getByRole('button', { name: 'Set course' }).click();
  await inScene(a, true);
  await a.waitForTimeout(2600);
  await shot(a, '15-course');
  await a.keyboard.press('Enter');
  await jump(a);
  await skip(a);
  await a.waitForTimeout(3200);
  await shot(a, '16-nightforge');
  console.log('ship', JSON.stringify(await state(a)), await pace(a));
}

/** Stand beside somebody aboard and use the key. */
async function meet(page: Page, who: string): Promise<void> {
  const at = await page.evaluate(async (id) => {
    const { STAGES } = await import('/src/sim/stages.ts' as string);
    const w = (window as any).orihime.session().debugWorld;
    const s = STAGES.orihime.spots.find((q: any) => q.who === id || q.look === id || q.kind === id);
    Object.assign(w.players[0], { x: s.x, y: s.y + 60, vx: 0, vy: 0 });
    return { x: s.x, y: s.y };
  }, who);
  // Not before the picture has caught up, or it is the last person who answers
  await page.waitForFunction((s) => { const p = (window as any).orihime.view().players[0]; return Math.hypot(p.x - s.x, p.y - s.y) < 100; }, at);
  await page.waitForTimeout(200);
  await page.keyboard.press('e', { delay: 120 });
  if(['training','jukebox','bench','helm'].includes(who)) await page.locator('.panel:not([hidden])').waitFor();
  else await page.waitForFunction(() => (window as any).orihime.talk.isOpen);
}
/** Hear them out, taking the first answer whenever there is one. */
async function hear(page: Page): Promise<void> {
  for (let i = 0; i < 40 && (await page.evaluate(() => (window as any).orihime.talk.isOpen)); i++) {
    await page.waitForTimeout(320);
    await page.keyboard.press('Enter');
  }
  // An open menu stops the clock, so let what was said sink in first
  await page.waitForTimeout(300);
}

/** The first time aboard: hardly any interface, until the people who live there hand it over. */
async function aboard(): Promise<void> {
  const a = await open(URL_, false, { ...VOYAGE, done: ['saturn', 'mars', 'harbor'], found: [], told: {}, errands: {}, difficulty: 0 });
  await continueVoyage(a);
  await a.waitForFunction(() => (window as any).orihime.view()?.stage === 'orihime' && !(window as any).orihime.view().scene);
  await a.waitForTimeout(1500);
  const expect = (ok: boolean, what: string) => void (ok || errors.push(`aboard: ${what}`));
  const menuItems = async () => {
    await a.keyboard.press('Escape');
    await a.locator('.panel').waitFor();
    const all = await a.locator('.panel .pause-actions button').allInnerTexts();
    await a.keyboard.press('Escape');
    return all;
  };
  const before = await menuItems();
  expect(!before.includes('Star chart') && !before.includes('Workshop') && !before.includes('Jukebox') && !before.includes('Journal'), `too much is open at first: ${before}`);
  await meet(a, 'maro');
  await a.waitForTimeout(700);
  await shot(a, '17-captain');
  for (let i = 0; i < 12 && !(await a.locator('.talk .reply').count()); i++) { await a.waitForTimeout(320); await a.keyboard.press('Enter'); }
  await shot(a, '17-captain-answers');
  await hear(a);
  await a.waitForTimeout(700);
  await shot(a, '17-chart-opens');
  expect((await menuItems()).includes('Star chart'), 'the captain did not hand over the chart');
  await meet(a, 'mira');
  await hear(a);
  const after = await menuItems();
  expect(!after.includes('Workshop')&&!after.includes('Jukebox')&&!after.includes('Training'), `Physical stations leaked into the pause menu: ${after}`);
  await meet(a,'bench');
  expect(await a.locator('.body.workshop').isVisible(),'Mira did not open the bench');
  await a.keyboard.press('Escape');
  const told = await a.evaluate(() => JSON.stringify((window as any).orihime.view().campaign.told));
  expect(/maro1/.test(told) && /mira1/.test(told), `not remembered: ${told}`);
  console.log('aboard', told, await pace(a));
}

/** Two browsers, one room, over the real server. */
async function online(): Promise<void> {
  const host = await open(URL_, true, { ...VOYAGE, berth: 'jupiter', seen: ['firstJump'] });
  await host.getByRole('button', { name: 'Online co-op' }).click();
  await host.getByRole('button', { name: 'Host online' }).click();
  await host.waitForFunction(() => location.hash.startsWith('#room='));
  const guest = await open(host.url());
  await guest.getByRole('button', { name: /Juno/ }).click();
  await guest.getByRole('button', { name: 'Join', exact: true }).click();
  await guest.waitForFunction(() => (window as any).orihime.view()?.players.length === 2);
  const startX = (await state(guest))!.players[1].x;
  await guest.keyboard.down('d');
  await guest.waitForTimeout(700);
  await guest.keyboard.up('d');
  // The host displays an interpolated remote crew member. Compare positions
  // once both views have consumed the guest's key release.
  const released = await guest.evaluate(() => (window as any).orihime.session().locals[0].seq);
  await Promise.all([host, guest].map(p => p.waitForFunction(seq => {
    const remote = (window as any).orihime.view()?.players[1];
    return remote && remote.lastSeq > seq && !remote.moving;
  }, released, { timeout: 2500 })));
  const [h, g] = await Promise.all([state(host), state(guest)]);
  await shot(host, '20-online-host');
  if (h?.players.length !== 2 || g?.players.length !== 2 || Math.abs(h.players[1].x - g.players[1].x) > 4) errors.push(`host and guest disagree about where the guest is: ${JSON.stringify([h, g])}`);
  else if (h.players[1].x < startX + 25) errors.push('guest did not walk across the deck on the host screen');
  // The guest drops, is let back in by itself, then reloads the page and joins again: the same player every time.
  const pid = () => guest.evaluate(() => (window as any).orihime.session()?.locals[0]?.pid);
  const crew = (n: number) => host.waitForFunction((k) => (window as any).orihime.view()?.players.length === k, n);
  const was = await pid();
  await guest.evaluate(() => (window as any).wire.close());
  await crew(1);
  await shot(guest, '22-online-dropped');
  await crew(2);
  await guest.waitForFunction(() => !(window as any).orihime.session().lost);
  if ((await pid()) !== was) errors.push('the guest came back from a drop as somebody else');
  await guest.reload();
  await crew(1);
  await guest.getByRole('button', { name: 'Join', exact: true }).click();
  await crew(2);
  await guest.waitForFunction(() => !!(window as any).orihime.view());
  if ((await pid()) !== was) errors.push('the guest came back from a reload as somebody else');
  await host.keyboard.press('Escape');
  await host.getByRole('button', { name: 'Star chart', exact: true }).click();
  await host.getByRole('button', { name: /First Light/ }).click();
  await host.getByRole('button', { name: 'Set course and jump', exact: true }).click();
  // The reconnected crew is in Jupiter orbit. Follow both browsers through
  // the full 25.5 s crossing, including the guest's return to fighter duty.
  await Promise.all([host, guest].map(async p => {
    await p.waitForFunction(() => {
      const s = (window as any).orihime.view()?.scene;
      return s?.id === 'jump' && s.next === 'moon';
    });
    await p.waitForFunction(() => {
      const v = (window as any).orihime.view();
      return v?.stage === 'moon' && !v.scene && v.players.length === 2;
    }, undefined, { timeout: 35000 });
  }));
  if ((await pid()) !== was) errors.push('the guest changed seats on arrival in lunar orbit');
  await guest.waitForTimeout(1800);
  await shot(guest, '21-online-battle');
  console.log('online', JSON.stringify(await state(guest)), await pace(guest));
}

/** Skip while still loading on a phone. The other player can keep watching. */
async function screening(): Promise<void> {
  const host = await open();
  await host.getByRole('button', { name: 'Online co-op' }).click();
  await host.getByRole('button', { name: 'Host online' }).click();
  await host.waitForFunction(() => location.hash.startsWith('#room='));
  const guest = await open(host.url(), false, undefined, { viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
  await guest.getByRole('button', { name: /Juno/ }).tap();
  await guest.getByRole('button', { name: 'Join', exact: true }).tap();
  await host.waitForFunction(() => (window as any).orihime.view()?.players.length === 2);
  await guest.getByRole('button', { name: 'Skip film' }).tap();
  await guest.getByRole('status').filter({ hasText: '1 of 2 ready' }).waitFor();
  await host.waitForFunction(() => {
    const o = (window as any).orihime;
    return o.cinema.t > 4 && o.view().scene?.ready.length === 1 && o.cinema.playing === 'saturn';
  });
  const sub = await host.locator('.cinema .subtitle').boundingBox();
  const skip = host.getByRole('button', { name: 'Skip film' });
  const box = await skip.boundingBox();
  if (!sub || !box || box.y + box.height > sub.y) errors.push('skip vote obscures the narration');
  await shot(host, 'party-first-vote');
  await shot(guest, 'party-waiting');
  await skip.click();
  await Promise.all([host, guest].map((p) => p.waitForFunction(() => {
    const v = (window as any).orihime.view();
    return v?.stage === 'saturn' && !v.scene && v.players.length === 2 && !!document.querySelector('.task.on');
  })));
  // The host joined first, but the phone needs its own pilot above the
  // wingmates and clear of the first radio call in either orientation.
  await guest.locator('.radio.on').waitFor();
  for (const [width, height] of [[915, 412], [390, 780]] as const) {
    await guest.setViewportSize({ width, height });
    await guest.waitForTimeout(300);
    const [pilot, ally, call] = await Promise.all(['.plate:not(.far)', '.plate.far', '.radio'].map((s) => guest.locator(s).boundingBox()));
    if (!pilot || !ally || !call || pilot.y + pilot.height > ally.y || ally.y + ally.height > call.y) {
      errors.push(`The radio or wingmate obscures the guest's health at ${width}×${height}`);
    }
    await shot(guest, `party-call-${width}`);
  }
  console.log('Independent skip votes and co-op handoff at Saturn.');
}

/** A jump shared over the real server: the host pulls the first knot, the guest the other two, and both see the same stitch. */
async function crew(): Promise<void> {
  const host = await open(URL_, true);
  await host.getByRole('button', { name: 'Online co-op' }).click();
  await host.getByRole('button', { name: 'Host online' }).click();
  await host.waitForFunction(() => location.hash.startsWith('#room='));
  const guest = await open(host.url());
  await guest.setViewportSize({ width: 1180, height: 680 });
  await guest.getByRole('button', { name: /Juno/ }).click();
  await guest.getByRole('button', { name: 'Join', exact: true }).click();
  await guest.waitForFunction(() => (window as any).orihime.view()?.players.length === 2);
  await host.keyboard.press('Escape');
  await host.getByRole('button', { name: 'Star chart', exact: true }).click();
  await host.getByRole('button', { name: /Nightforge/ }).click();
  await host.getByRole('button', { name: 'Set course' }).click();
  // The scene that explains the loom comes first; it ends once both have skipped it.
  await Promise.all([host, guest].map((p) => p.waitForFunction(() => (window as any).orihime.cinema.playing === 'firstJump')));
  await host.waitForTimeout(700);
  for (const p of [host, guest]) await p.keyboard.press('Enter');
  await Promise.all([host, guest].map((p) => p.waitForFunction(() => (window as any).orihime.jump.playing)));
  await Promise.all([pullAt(host, 400), pullAt(guest, 590).then(() => shot(guest, '22-crew-jump')), pullAt(guest, 760)]);
  await guest.waitForTimeout(600);
  const seen = await Promise.all([host, guest].map((p) => p.evaluate(() => JSON.stringify((window as any).orihime.view().scene?.stitch?.best))));
  console.log('crew', seen.join(' '));
  if (seen.some((b) => b !== '[2,2,2]')) errors.push(`the crew's pulls did not all land: ${seen.join(' ')}`);
}

/** A space battle up close: the cannon with its cut-in, then a capital ship going down. */
async function battle(): Promise<void> {
  const page = await open(URL_, true);
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.keyboard.press('NumpadEnter');
  await page.waitForFunction(() => (window as any).orihime.view()?.players.length > 0);
  await page.evaluate(() => { const s = (window as any).orihime.session(); s.act(s.locals[0].pid, { a: 'travel', to: 'moon' }); });
  for (let i = 0; i < 30 && !(await page.evaluate(() => { const v = (window as any).orihime.view(); return v?.stage === 'moon' && !v.scene; })); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(250); }
  // Straight to the last room, where the big ship waits
  await page.evaluate(async () => {
    const { STAGES } = await import('/src/sim/stages.ts' as string);
    const w = (window as any).orihime.session().debugWorld;
    const rooms = STAGES.moon.rooms;
    const n = rooms.findIndex((r: any) => r.waves.flat().some((q: any) => q.k === 'picket'));
    w.done = (1 << n) - 1;
    const r = rooms[n].area;
    w.players.forEach((p: any, k: number) => Object.assign(p, { x: r.kind === 'circle' ? r.x - 260 : r.x0 + 300, y: (r.kind === 'circle' ? r.y : (r.y0 + r.y1) / 2) + k * 160, vx: 0, vy: 0 }));
  });
  await page.waitForFunction(() => (window as any).orihime.session().debugWorld.enemies.some((e: any) => e.kind === 'picket' && !['sleep', 'wake'].includes(e.state)));
  const boss = (f: string) => page.evaluate((k) => {
    const w = (window as any).orihime.session().debugWorld;
    const e = w.enemies.find((o: any) => o.kind === 'picket');
    for (const p of w.players) Object.assign(p, { hp: p.d.maxHp, meter: 100, iframes: 400 });
    if (k === 'weak' && e) e.hp = 1;
    return !e || e.state === 'dead';
  }, f);
  await boss('');
  await page.mouse.move(1300, 450);
  await page.waitForTimeout(1200);
  await shot(page, '50-battle');
  await page.evaluate(() => {
    const w = window as any;
    const renderer = w.orihime.renderer;
    const draw = renderer.fx.beam.bind(renderer.fx);
    w.fired = { frames: 0, offset: 0, angle: 0 };
    renderer.fx.beam = (x: number, y: number, z: number, a: number, ...rest: unknown[]) => {
      if (rest[2] === '#ffb83a') {
        const id = w.orihime.session().locals[0].pid;
        const eye = renderer.actors.get('p' + id).root.getObjectByName('at:eye');
        eye.updateWorldMatrix(true, false);
        const m = eye.matrixWorld.elements;
        w.fired.frames++;
        w.fired.offset = Math.max(w.fired.offset, Math.hypot(m[12] - x, m[13] - y, m[14] - z));
        const delta = a - Math.atan2(m[2], m[0]);
        w.fired.angle = Math.max(w.fired.angle, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
      }
      return draw(x, y, z, a, ...rest);
    };
  });
  await page.keyboard.press('f');
  await page.waitForSelector('.cutin.on', { timeout: 4000 });
  await page.waitForTimeout(500);
  await shot(page, '51-cutin');
  // Swing the sight while the cannon charges. A fixed offset on the deck
  // would leave the beam behind when the hull turns.
  await page.mouse.move(1340, 235);
  await page.waitForFunction(() => (window as any).fired.frames > 5, undefined, { timeout: 6500 });
  await shot(page, '52-cannon');
  await page.waitForTimeout(1100);
  const fired = await page.evaluate(() => (window as any).fired);
  console.log('Dawn Cannon', fired);
  if (!(fired.offset < .0001 && fired.angle < .0001)) throw new Error('Dawn Cannon no longer aligned with the bow');
  await page.mouse.move(1300, 450);
  await boss('weak');
  await page.mouse.down();
  for (let i = 0; i < 60 && !(await page.evaluate(async () => { const { damageEnemy } = await import('/src/sim/combat.ts' as string); const w = (window as any).orihime.session().debugWorld; const e = w.enemies.find((o: any) => o.kind === 'picket'); if (e && e.state !== 'dead') damageEnemy(w, e, 1e6, 0, w.players[0], e); return !e || e.state === 'dead'; })); i++) await page.waitForTimeout(100);
  await page.mouse.up();
  await page.waitForTimeout(900);
  await shot(page, '53-sinking');
  await page.waitForTimeout(1300);
  await shot(page, '54-lost');
  console.log('battle', await pace(page));
}

/** Send each finger independently and retain all other contacts. */
async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const pts = new Map<number, { x: number; y: number }>();
  const send = (type:'touchStart'|'touchMove'|'touchEnd') =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...pts].map(([id, p]) => ({ id, ...p })) });
  return {
    down: (id: number, x: number, y: number) => (pts.set(id, { x, y }), send('touchStart')),
    move: (id: number, x: number, y: number) => (pts.set(id, { x, y }), send('touchMove')),
    up: (id: number) => (pts.delete(id), send('touchEnd')),
  };
}

/** A phone, upright and on its side, played with thumbs. */
async function phone(): Promise<void> {
  await Promise.all(([['up', 390, 760], ['side', 800, 380]] as const).map(async ([name, width, height]) => {
    const page = await open(URL_, true, undefined, { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const go = async (to: string) => {
      await page.evaluate((id) => { const s = (window as any).orihime.session(); s.act(s.locals[0].pid, { a: 'travel', to: id }); }, to);
      for (let i = 0; i < 60 && !(await page.evaluate((id) => { const v = (window as any).orihime.view(); return v?.stage === id && !v.scene; }, to)); i++) {
        if (i === 4) await shot(page, `60-${name}-${to}-scene`);
        const skip = page.locator('.cinema:not([hidden]) .skip, .jump:not([hidden]) .skip').first();
        if (i > 4 && (await skip.isVisible())) await skip.tap({ timeout: 1000 }).catch(() => {});
        await page.waitForTimeout(250);
      }
    };
    await page.waitForTimeout(900);
    await shot(page, `60-${name}-title`);
    await continueVoyage(page, true);
    await page.waitForFunction(() => (window as any).orihime.view()?.players.length > 0 && !(window as any).orihime.view().scene);
    await page.waitForTimeout(800);
    await shot(page, `60-${name}-ship`);
    await page.getByRole('button', { name: 'Gear', exact: true }).tap();
    await page.waitForTimeout(400);
    await shot(page, `60-${name}-gear`);
    await page.getByRole('button',{name:'Close',exact:true}).tap();
    await page.getByRole('button',{name:'Menu',exact:true}).tap();
    await page.getByRole('button', { name: 'Star chart', exact: true }).tap();
    await page.waitForTimeout(400);
    await shot(page, `60-${name}-chart`);
    await page.getByRole('button', { name: 'Close chart' }).tap();
    await page.getByRole('button', { name: 'Resume',exact:true }).tap();
    for (const to of ['moon', 'mars']) {
      if (to === 'mars') await page.evaluate(() => { const s = (window as any).orihime.session(); s.act(s.locals[0].pid, { a: 'home' }); });
      if (to === 'mars') await page.waitForFunction(() => (window as any).orihime.view().stage === 'orihime');
      await go(to);
      const at = () => page.evaluate(() => { const v = (window as any).orihime.view(); return { x: v.players[0].x, y: v.players[0].y, shots: v.shots.filter((s: any) => s.owner).length }; });
      const a = await at();
      const t = await fingers(page);
      await t.down(1, width * 0.2, height * 0.75);
      // In lunar orbit fly parallel to the battle line. Holding the stick
      // towards it during a screenshot can lock the Return to Ship action.
      if (to === 'moon') await t.move(1, width * 0.2, height * 0.75 - 50);
      else await t.move(1, width * 0.2 + 50, height * 0.75);
      const guns = (await page.locator('.touch .attack').boundingBox())!;
      await t.down(2, guns.x + 40, guns.y + 40);
      let shots = 0;
      for (let i = 0; i < 12; i++) { await page.waitForTimeout(150); shots = Math.max(shots, (await at()).shots); }
      const b = await at();
      await shot(page, `60-${name}-${to}`);
      await t.up(2);
      await t.up(1);
      if (to === 'mars') {
        await page.getByRole('button', { name: 'Jump', exact: true }).tap();
        const jets = page.locator('.touch .dodge.recharging');
        await jets.waitFor();
        if (!/\d\.\ds/.test(await jets.innerText())) errors.push(`${name}: the Strider jump countdown is missing`);
        await shot(page, `60-${name}-jump`);
        await page.getByRole('button', { name: 'Jump', exact: true }).waitFor();
      }
      if (Math.hypot(b.x - a.x, b.y - a.y) < 60) errors.push(`${name}, ${to}: the left thumb did not move the player: ${JSON.stringify([a, b])}`);
      if (!shots) errors.push(`${name}, ${to}: Guns did not fire`);
    }
    console.log('phone', name, await pace(page));
  }));
}

/** Resume a first voyage at Mars. Test the pilot's inputs and the film-to-fight handoff. */
async function arrival(): Promise<void> {
  const start = { ...VOYAGE, done: ['saturn'], found: [], errands: {}, told: {}, difficulty: 0 };
  const page = await open(URL_, false, start);
  const assert = (ok: boolean, reason: string) => { if (!ok) throw Error(reason); };
  await continueVoyage(page);
  await page.waitForFunction(() => (window as any).orihime.cinema.playing === 'descent' && (window as any).orihime.cinema.t > 1.8);
  assert(/forty minutes later/i.test(await page.locator('.cinema').innerText()), 'Missing arrival time');
  await shot(page, '61-arrival');
  await page.evaluate(() => {
    const w = window as any;
    // Sample the very first painted frame. Waiting for the gauge alone would
    // miss a one-frame flash during the transition out of the film.
    const firstFrame = () => {
      const v: View = w.orihime.view();
      if (v.scene || v.stage !== 'mars') return void requestAnimationFrame(firstFrame);
      const hud = document.querySelector('#hud')!;
      w.firstMarsFrame = {
        opacity: getComputedStyle(hud).opacity,
        call: !!hud.querySelector('.radio.on'),
        contacts: v.enemies.length + v.shots.length,
        battery: !!w.orihime.renderer.scene.getObjectByName('East battery'),
        ramp: w.orihime.renderer.scene.getObjectByName('Shuttle ramp')?.rotation.z,
      };
    };
    requestAnimationFrame(firstFrame);
  });
  await skip(page);
  await page.waitForFunction(() => (window as any).orihime.view()?.stage === 'mars' && !(window as any).orihime.cinema.playing);
  const gauge = page.locator('.plate .jump-gauge');
  await gauge.waitFor();
  const first = await page.evaluate(() => (window as any).firstMarsFrame);
  assert(first.opacity === '0' && !first.call && !first.contacts && !first.battery, `Mars handoff flashed early. Found ${JSON.stringify(first)}`);
  assert(first.ramp > 2, 'Blue One must unload the Striders before closing the hatch');
  assert(await gauge.textContent() === 'Jump ready', 'Jump jets must be ready on deployment');
  const empty = () => page.evaluate(() => {
    const v: View = (window as any).orihime.view();
    return !v.enemies.length && !v.shots.length;
  });
  assert(await empty(), 'Patrols appeared before the Strider left its landing pad');
  await page.waitForFunction(() => {
    const hud = document.querySelector('#hud')!;
    return getComputedStyle(hud).opacity === '1' && !!hud.querySelector('.radio.on');
  });
  await shot(page,'61-landing');
  await page.waitForFunction(() => {
    const ship = (window as any).orihime.renderer.scene.getObjectByName('Blue One');
    return ship && ship.position.y > 152;
  });
  assert(await page.evaluate(() => (window as any).orihime.renderer.scene.getObjectByName('Shuttle ramp').rotation.z === 0),
    'Blue One lifted with an open ramp');
  await shot(page,'61-liftoff');
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => /after extraction from Mars/i.test(document.querySelector<HTMLElement>('#hud')!.innerText));
  assert(!await page.locator('.panel').isVisible(), 'The Loadout shortcut opened a panel before extraction');
  await page.keyboard.press('Escape');
  await page.locator('.pause-actions').waitFor();
  assert(!/loadout|training/i.test(await page.locator('.pause-actions').innerText()), 'Loadout available on first landing');
  await page.waitForTimeout(420);
  await shot(page, '61-mars-menu');
  await page.keyboard.press('Escape');
  await page.locator('.panel').waitFor({state:'hidden'});
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].jumpCool > 135);
  await page.waitForFunction(() => (window as any).orihime.view().players[0].state === 'free');
  const remaining = () => page.evaluate(() => (window as any).orihime.view().players[0].jumpCool as number);
  const before = await remaining();
  assert(before > 0 && /Jump \d\.\ds/.test(await gauge.innerText()), 'The jet gauge must count down after landing');
  await page.keyboard.down('Space');
  await shot(page, '61-jets');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].jumpCool < 20);
  assert(await remaining() < before, 'The second jump restarted the timer');
  await page.waitForFunction(() => document.querySelector('.jump-gauge')?.textContent === 'Jump ready');
  await page.waitForTimeout(160);
  assert(await remaining() === 0, 'Held input repeated the jump');
  await page.keyboard.up('Space');
  await page.waitForTimeout(80);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].jumpCool > 135);
  await page.waitForFunction(() => (window as any).orihime.view().players[0].state === 'free');
  // Exercise the actual gates. Finish each wave quickly, but leave opening
  // the terrain and bringing in its patrols to the campaign.
  assert(await page.evaluate(() => !(window as any).orihime.renderer.scene.getObjectByName('Blue One')),
    'The dropship stayed over the relay after liftoff');
  const finish = async (room: number) => {
    for (;;) {
      const wave = await page.evaluate(async (room) => {
        const w = (window as any).orihime.session().debugWorld;
        if (w.done & (1 << room)) return -1;
        const { damageEnemy } = await import('/src/sim/combat.ts' as string);
        for (const e of w.enemies) if (e.room === room && e.state !== 'dead') damageEnemy(w, e, 1e6, 0, w.players[0], e);
        return w.wave as number;
      }, room);
      if (wave < 0) break;
      await page.waitForFunction(({room, wave}) => {
        const v: View = (window as any).orihime.view();
        return (v.done & (1 << room)) || (v.active === room && v.wave > wave);
      }, {room, wave});
    }
  };
  await page.keyboard.down('w');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].y < 1360);
  await page.keyboard.up('w');
  assert(await empty(), 'Distant contacts on the empty landing ramp');
  await shot(page,'61-ramp');
  await page.keyboard.down('w');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].y < 810);
  await page.keyboard.up('w');
  await shot(page,'61-relay');
  await finish(0);
  await page.evaluate(() => {
    const w = (window as any).orihime.session().debugWorld;
    Object.assign(w.players[0], { x:675, y:510, vx:0, vy:0 });
  });
  await page.waitForTimeout(1650);
  const approach = await page.evaluate(() => {
    const v: View = (window as any).orihime.view();
    return { active:v.active, done:v.done, patrols:v.enemies.map(({kind,x,y,room,state}) => ({kind,x,y,room,state})) };
  });
  assert(approach.active === -1 && approach.patrols.length === 5 && approach.patrols.every(e => e.x < -950 && e.room < 0),
    `Only the west platform patrol belongs on the approach to the east battery. Found ${JSON.stringify(approach)}`);
  assert(await page.evaluate(() => (window as any).orihime.renderer.scene.getObjectByName('Battery trunnions')?.rotation.z > .9),
    'The east battery should track the sky once the relay opens');
  await shot(page,'61-before-east');
  await page.keyboard.down('d');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].x > 1150);
  await page.keyboard.up('d');
  await page.waitForFunction(() => (window as any).orihime.view().active === 1);
  await shot(page,'61-east');
  await finish(1);
  // Silencing the east battery leads straight into Vane's school train
  // rescue. The Mars set only resumes updating when the party returns.
  await page.waitForFunction(() => (window as any).orihime.view().scene?.id === 'underRed');
  await skip(page);
  assert(await page.evaluate(() => (window as any).orihime.view().campaign.seen.includes('passengerList')),
    'Missing the school train rescue after the east battery');
  await page.waitForFunction(() => (window as any).orihime.renderer.scene.getObjectByName('Battery trunnions')?.rotation.z < .25);
  await shot(page, '61-silenced');
  // Go directly to the lip of the crater.
  await page.evaluate(() => {
    const world = (window as any).orihime.session().debugWorld;
    Object.assign(world.players[0], { x: 0, y: -1230, vx: 0, vy: 0, iframes: 120 });
  });
  await page.waitForFunction(() => (window as any).orihime.view().players[0].jumpCool === 0);
  await page.keyboard.down('w');
  await inScene(page, true);
  await page.keyboard.up('w');
  await page.waitForFunction(() => (window as any).orihime.cinema.playing === 'marsContact' && (window as any).orihime.cinema.t > 4.4);
  const words = await page.locator('.cinema').innerText();
  assert(/two by the capsule/i.test(words) && !/warden|carrion/i.test(words), 'Unexpected identification at the crater');
  await shot(page, '61-contact');
  await page.waitForFunction(() => (window as any).orihime.cinema.t > 8.92);
  await shot(page, '61-evade');
  await page.waitForFunction(() => (window as any).orihime.cinema.t > 10.81);
  await shot(page, '61-return-fire');
  await inScene(page, false);
  await page.waitForFunction(() => document.querySelectorAll('.bosses .enemy-bar[data-foe=warden]').length === 2);
  const hud = await page.locator('#hud').innerText();
  assert(/Secure the crater/i.test(hud) && !/warden|carrion/i.test(hud), 'Combat HUD leaked an enemy name');
  await shot(page, '61-crater');
  const ready = await page.evaluate(() => {
    const view: View = (window as any).orihime.view();
    const pair = view.enemies.filter((e) => e.kind === 'warden');
    return pair.length === 2 && pair.every((e) => e.hp === e.maxHp);
  });
  assert(ready, 'The film should leave both combatants for the player.');
  await page.keyboard.down('w');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].y < -1520);
  await page.keyboard.up('w');
  await finish(2);
  const site = STAGES.mars.recovery!;
  await page.evaluate(({x, y}) => {
    const w = (window as any).orihime.session().debugWorld;
    Object.assign(w.players[0], { x, y, vx: 0, vy: 0, iframes: 800 });
  }, site);
  await page.waitForFunction(() => (window as any).orihime.view().complete);
  await page.keyboard.down('w');
  await page.waitForFunction(() => (window as any).orihime.view().players[0].y < -2410);
  await page.keyboard.up('w');
  await page.waitForFunction(k => (window as any).orihime.view().recovery >= k, site.ticks + .48 * site.approach);
  assert(/Shuttle inbound/i.test(await page.locator('#hud').innerText()), 'Boarding order before touchdown');
  assert(await page.evaluate(() => (window as any).orihime.renderer.scene.getObjectByName('Shuttle ramp').rotation.z === 0),
    'Ramp should remain sealed while airborne');
  await shot(page, '61-approach');
  await page.waitForFunction(k => (window as any).orihime.view().recovery === k, site.ticks + site.approach);
  assert(await page.evaluate(() => (window as any).orihime.renderer.scene.getObjectByName('Shuttle ramp').rotation.z > 2),
    'Boarding without an open ramp');
  await shot(page, '61-shuttle');
  await page.keyboard.down('w');
  await inScene(page, true);
  await page.keyboard.up('w');
  assert(await page.evaluate(() => (window as any).orihime.view().scene.id === 'message'), 'Missing capsule message after boarding');
  await page.context().close();
  const touch = await open(URL_, false, start, {
    viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  });
  await continueVoyage(touch, true);
  await touch.locator('.cinema .subtitle').waitFor();
  await touch.getByRole('button', {name: 'Skip film'}).tap();
  const jets = touch.getByRole('button', { name: 'Jump', exact: true });
  await jets.waitFor();
  assert(!await touch.locator('.touch .bagkey').isVisible(), 'Touch Gear shortcut available on first landing');
  await jets.tap();
  await touch.locator('.touch .dodge.recharging').waitFor();
  await touch.waitForTimeout(1150);
  await shot(touch, '61-first-jump');
  await jets.waitFor();
  console.log('Mars arrival, patrols, east battery, Loadout lock, Strider cooldown, first contact, handoff and extraction passed.');
}

/** The first three follow one another with no ship to go home to. */
const CHAIN = ['saturn', 'mars', 'harbor'];
const FIRST = [...CHAIN, 'moon', 'box', 'jupiter', 'penelope'];
const SECOND = ['nightforge', 'reef', 'kharis', 'choir', 'vault', 'gate'];
/** The voyage in four parts that do not depend on each other. */
const LEGS: Record<string, string[]> = { opening: CHAIN, near: FIRST.slice(3), far: SECOND.slice(0, 3), last: SECOND.slice(3) };
/** Every mission in order. Run whole, or as `opening`, `near`, `far` and `last` side by side: each starts from a save with everything before it done. */
async function voyage(route = [...FIRST, ...SECOND]): Promise<void> {
  const later = !route.includes('saturn');
  const a = await open(URL_, false, later ? { ...VOYAGE, done: [...FIRST, ...SECOND].slice(0, [...FIRST, ...SECOND].indexOf(route[0]!)), found: ['box', 'penelope'], ship: { hull: 0, guns: 0, missiles: 0, engine: 0, cannon: 0 }, difficulty: 0 } : undefined);
  if (later) await continueVoyage(a);
  else {
    await a.getByRole('button', { name: 'New voyage' }).click();
    await a.getByRole('button', { name: /Cadet/ }).click();
    await a.getByRole('button', { name: 'Begin voyage' }).click();
    await skip(a);
  }
  await a.keyboard.press('NumpadEnter');
  await a.waitForFunction(() => (window as any).orihime.view()?.players.length === 2);
  for (const id of route) {
    if (!CHAIN.includes(id)) {
      if (!(await a.evaluate(() => (window as any).orihime.view().campaign.told.maro1 !== undefined))) (await meet(a, 'maro'), await hear(a));
      await a.evaluate((to) => {
        const { session } = (window as any).orihime;
        const w = session().debugWorld;
        // The secret levels are normally found on foot; see test/missions.test.ts for that.
        if (['box', 'penelope', 'vault'].includes(to) && !w.campaign.found.includes(to)) w.campaign.found.push(to);
        session().act(session().locals[0].pid, { a: 'travel', to });
      }, id);
    }
    const there = () => a.waitForFunction((s) => (window as any).orihime.view()?.stage === s && !(window as any).orihime.view().scene, id, { timeout: 800 }).then(() => true, () => false);
    for (let i = 0; i < 20 && !(await there()); i++) await nextScene(a);
    const done = await a.evaluate(async (want) => {
      const { STAGES } = await import('/src/sim/stages.ts' as string);
      const { damageEnemy } = await import('/src/sim/combat.ts' as string);
      const w = (window as any).orihime.session().debugWorld;
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const def = STAGES[want];
      for (let i = 0; i < 400 && w.stage === want && !w.complete; i++) {
        if (!w.scene && w.active < 0) {
          const n = def.rooms.findIndex((_: unknown, k: number) => !(w.done & (1 << k)));
          const r = def.rooms[n]?.area;
          if (def.recovery && w.recovery >= 0) w.players.forEach((p: any, k: number) => Object.assign(p, { x: def.recovery.x + k * 40, y: def.recovery.y, vx: 0, vy: 0 }));
          if (r) w.players.forEach((p: any, k: number) => Object.assign(p, { x: (r.kind === 'circle' ? r.x : (r.x0 + r.x1) / 2) + k * 60, y: (r.kind === 'circle' ? r.y : (r.y0 + r.y1) / 2) + 90, vx: 0, vy: 0 }));
        } else if (!w.scene && i % 5 === 0) {
          // Bosses go down in steps, so every phase gets its turn on screen.
          for (const e of [...w.enemies]) if (e.room === w.active && !['dead', 'sleep', 'wake'].includes(e.state)) damageEnemy(w, e, e.maxHp > 900 ? e.maxHp * 0.22 : 1e6, 0, w.players[0], e);
        }
        // Outlasting the Carrion takes most of a minute; two seconds of it will do here.
        if (w.siege > 120) w.siege = 120;
        for (const p of w.players) Object.assign(p, { hp: p.d.maxHp, iframes: 5, stamina: 100, meter: 100 });
        await wait(110);
        if (w.scene?.passage) {
          // The two rescues are playable encounters with their own pause menu.
          // scripts/passage.ts plays them. Use the crew handover in this route check.
          const game = (window as any).orihime;
          if (game.passage.playing && !game.passage.assistRequested) {
            game.passage.pause(true);
            game.passage.assist.click();
            game.passage.assist.click();
          }
        } else if (w.scene) (window as any).orihime.cinema.skip();
      }
      return { complete: w.complete, active: w.active, done: w.done, left: w.enemies.filter((e: any) => e.state !== 'dead').length };
    }, id).catch((e) => ({ complete: false, error: String(e) }));
    await shot(a, `40-${id}`);
    if (!done.complete) errors.push(`${id} was not finished: ${JSON.stringify(done)}`);
    await a.evaluate(async (want) => {
      const { STAGES } = await import('/src/sim/stages.ts' as string);
      const w = (window as any).orihime.session().debugWorld;
      const out = want === 'nightforge' ? w.enemies.find((e: any) => e.kind === 'tessaly' && e.state === 'dead')
        : STAGES[want].exits.find((x: any) => x.secret === undefined);
      for (const [i,p] of w.players.entries()) Object.assign(p, { x: out.x + i*42, y: out.y, vx:0, vy:0, state: 'free', t: 0 });
    }, id);
    if (id === 'nightforge') {
      await a.locator('.prompt').filter({hasText:'Speak to Vane'}).waitFor();
      await a.keyboard.press('e');
    }
    const finale = id === 'moon' ? 'I' : id === 'nightforge' ? 'II' : id === 'gate' ? 'III' : '';
    const opening = id === 'moon' ? 'actTwo' : id === 'nightforge' ? 'actThree' : null;
    let result = '', rolled = false;
    const next = CHAIN[CHAIN.indexOf(id) + 1] ?? 'orihime';
    const home = () => a.waitForFunction((to) => (window as any).orihime.view()?.stage === to && !(window as any).orihime.view().scene, CHAIN.includes(id) ? next : 'orihime', { timeout: 800 }).then(() => true, () => false);
    let back = false;
    for (let i = 0; i < 25 && !(back = await home()); i++) {
      if (finale && !result && await a.locator('.roll-call .logline').isVisible()) {
        result = await a.locator('.roll-call .logline').textContent() ?? '';
        await shot(a, '40-act-'+finale);
      }
      if (opening && result && !rolled && await a.evaluate(film => (window as any).orihime.cinema.playing === film, opening)) {
        rolled = true;
        // Let both pilots see the departure before taking their skip.
        await a.waitForFunction(film => {
          const {cinema,view} = (window as any).orihime;
          return cinema.t > 1 && view().campaign.pendingAct === film && !view().scene.ready.length;
        }, opening, {timeout:12000});
        await shot(a, '40-'+opening+'-departure');
      }
      await nextScene(a);
    }
    if (finale && !result.startsWith('Act '+finale+' complete')) errors.push(id+' missing act result: '+result);
    if (opening && (!rolled || !(await a.evaluate(film => {
      const {campaign} = (window as any).orihime.view();
      return !campaign.pendingAct && campaign.seen.includes(film);
    },opening)))) errors.push(id+' missed its act opening or left it pending');
    if (!back) errors.push(`${id} did not lead on: ${JSON.stringify(await state(a))}`);
    console.log('voyage', id, JSON.stringify(done));
  }
  if (!route.includes('gate')) return;
  await a.keyboard.press('Escape');
  await a.getByRole('button', { name: 'Star chart', exact: true }).click();
  if (await a.locator('[data-k="again"]').count()) errors.push('The chart should never reset the voyage.');
  await a.keyboard.press('Escape');
  await a.getByRole('button', { name: 'Journal', exact: true }).click();
  await a.getByRole('button', { name: 'Voyage log', exact: true }).click();
  await shot(a, '41-act-complete');
  await a.getByRole('button', { name: 'Sail again' }).click();
  await a.getByRole('button', { name: 'Keep exploring' }).click();
  if (await a.evaluate(() => (window as any).orihime.view().campaign.loop !== 0)) errors.push('Cancelling changed the voyage.');
  await a.getByRole('button', { name: 'Sail again' }).click();
  await a.getByRole('button', { name: 'Start voyage 2' }).click();
  await a.waitForFunction(() => (window as any).orihime.view().campaign.loop === 1);
}

const runs: Record<string, () => Promise<void>> = { solo, portraits, controls, ship, aboard, online, screening, crew, battle, arrival, phone, voyage, ...Object.fromEntries(Object.entries(LEGS).map(([k, v]) => [k, () => voyage(v)])) };
const want = process.argv.slice(2);
for (const [name, r] of Object.entries(runs)) {
  // With no names given, `voyage` already covers its four parts.
  if (want.length ? !want.includes(name) : name in LEGS) continue;
  try {
    running = name;
    await r();
  } catch (e) {
    errors.push(`${name}: ${(e as Error).stack}`);
    for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await shot(p, `failed-${name}-${i}`);
  } finally {
    // Do not leave an entire fleet rendering in the background of the next test.
    await Promise.all(browser.contexts().map((context) => context.close()));
  }
}
await browser.close();
if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n${[...new Set(errors)].join('\n')}`);
  process.exit(1);
}
console.log('\nNo page errors. Screenshots in shots/.');
