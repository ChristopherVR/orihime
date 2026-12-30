/** Pictures of the interface at three sizes without playing: node scripts/look.ts pc title gear chart … (sizes: pc, hd, up, side). */
import { continueVoyage } from './depart.ts';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const SIZES = { pc: [1600, 900], hd: [1920, 1080], up: [390, 760], side: [800, 380] } as const;
const args = process.argv.slice(2);
const sizes = args.filter((a): a is keyof typeof SIZES => a in SIZES);
const what = args.filter((a) => !(a in SIZES));
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const VOYAGE = { done: (process.env.DONE ?? 'saturn,mars,harbor,moon,jupiter').split(','), found: ['box', 'penelope', 'vault'], seen: ['firstJump'], ship: { hull: 1, guns: 2, missiles: 1, engine: 0, cannon: 1 }, difficulty: 1, loop: 0, told: { maro1: 0, mira1: 0 } as Record<string, number>, errands: { iron: 2, tonic: 2, wager: 7 } };
// MET=no: aboard for the first time, with nobody spoken to
if (process.env.MET === 'no') Object.assign(VOYAGE, { done: ['saturn', 'mars', 'harbor'], found: [], told: {}, errands: {} });
const CREW = { stats: { vigor: 6, grit: 3, edge: 5, aim: 4 }, scrap: 2400, cores: 6, bag: { worn: { weapon: 1, sidearm: 2, suit: 3, module1: 4, module2: 0 },
  items: [['duskblade', 3], ['mirrorgun', 2], ['fieldcoat', 1], ['spool', 2], ['maul', 1], ['glasspike', 4], ['hungry', 3], ['scatter', 0], ['lancer', 2], ['voidsuit', 3], ['plate', 1], ['lens', 1], ['battery', 0], ['plating', 2], ['capacitor', 1], ['lamp', 2], ['tag', 3], ['kit', 1]]
    .map(([base, rarity], i) => ({ uid: i + 1, base, rarity, level: 4, plus: i === 0 ? 2 : 0, affixes: [['crit', 0.7], ['hp', 0.4], ['melee', 0.9], ['gun', 0.5]].slice(0, rarity as number) })) } };
const o = (p: Page, f: string, ...a: unknown[]) => p.evaluate(([src, args]) => new Function('o', '...a', src as string)((window as any).orihime, ...(args as unknown[])), [f, a] as const);

await Promise.all(sizes.map(async (size) => {
  const [width, height] = SIZES[size];
  const phone = size === 'up' || size === 'side';
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference', ...(phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}) });
  await context.addInitScript(([v, c]) => {
    if (v) localStorage.setItem('orihime:voyage', v);
    for (const h of ['kaito', 'mira', 'juno', 'reyes']) for (const s of [0, 1, 2, 3]) localStorage.setItem(`orihime:crew:${s}:${h}`, c!);
  }, [process.env.NEW ? '' : JSON.stringify(VOYAGE), JSON.stringify(CREW)]);
  const p = await context.newPage();
  if (process.env.FAST) await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '#hud .card{display:none}';
    document.head.append(style);
  }));
  p.on('pageerror', (e) => console.error(size, e.stack));
  p.on('console', (m) => m.type() === 'error' && console.error(size, m.text().slice(0, 600)));
  await p.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  await p.waitForSelector('.deck .sail');
  await p.waitForTimeout(1500);
  const shot = async (name: string) => {
    await p.screenshot({ path: join(out, `ui-${size}-${name}.png`) });
    // Anything that runs off the screen, or text cut short by its own box
    const bad = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>('#menu *, #panels *, #hud *')].filter((e) => {
      if (!e.offsetParent || !e.textContent?.trim() || e.children.length) return false;
      const r = e.getBoundingClientRect();
      if (!r.width || getComputedStyle(e).visibility === 'hidden' || r.width < 2) return false;
      for (let q = e.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (s.overflowX === 'auto' || s.overflowY === 'auto' || s.opacity === '0' || s.visibility === 'hidden') return false; }
      return r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < -1;
    }).map((e) => `${e.tagName}.${e.className || e.parentElement!.className} "${e.textContent!.slice(0, 30)}"`));
    if (bad.length) console.log(size, name, 'off screen:', bad.slice(0, 6).join(', '));
  };
  for (const w of what.filter((x) => ['title', 'fresh', 'msettings', 'mcontrols', 'mdifficulty'].includes(x))) {
    if (w === 'fresh') await p.getByRole('button', { name: 'New voyage' }).click();
    if (w.startsWith('m')) await p.getByRole('button', { name: 'Settings' }).click();
    if (w === 'mdifficulty') await p.getByRole('button', { name: 'Difficulty', exact: true }).click();
    if (w === 'mcontrols') await p.getByRole('button', { name: 'Controls' }).click();
    await p.waitForTimeout(300);
    await shot(w);
    if (w==='mcontrols'||w==='mdifficulty') await p.getByRole('button', { name: 'Back', exact: true }).click();
    if (w !== 'title') await p.getByRole('button', { name: 'Back', exact: true }).click();
  }
  const inside = what.filter((x) => !['title', 'fresh', 'msettings', 'mcontrols', 'mdifficulty'].includes(x));
  if (inside.length) {
    await continueVoyage(p, phone);
    await p.waitForFunction(() => (window as any).orihime.view()?.players.length && !(window as any).orihime.view().scene);
    await p.waitForTimeout(800);
  }
  for (const w of inside) {
    const [name, arg] = w.split(':') as [string, string?];
    if (name === 'hub') { await p.waitForTimeout(700); await shot('hub'); continue; }
    if (name === 'jump') {
      await p.evaluate(async (destination) => {
        const { playScenes } = await import('/src/sim/world.ts' as string);
        playScenes((window as any).orihime.session().debugWorld, ['jump'], destination);
      }, arg ?? 'nightforge');
      await p.waitForFunction(() => (window as any).orihime.jump.playing);
      for (const tick of [95, 370, 1190]) {
        await o(p, 'o.session().debugWorld.scene.t = a[0]', tick);
        await p.waitForTimeout(510);
        await shot('jump-' + tick);
      }
      await o(p, 'o.session().debugWorld.scene = null');
      continue;
    }
    if (name === 'talk') {
      // talk:maro1 or talk:window1/ask: stand beside them, hear the first line, then what can be said back
      const [id, ask] = arg!.split('/') as [string, string?];
      await o(p, 'o.panels.close(); const w = o.session().debugWorld; const s = a[1].spots.find((q) => a[0].look ? q.look === a[0].look : q.who === a[0].who); Object.assign(w.players[0], { x: s.x - 50, y: s.y + 45 });',
        ...(await p.evaluate(async (t) => [(await import('/src/story/talks.ts' as string)).TALKS[t!], { spots: (await import('/src/sim/stages.ts' as string)).STAGES.orihime.spots }], id)));
      await p.waitForTimeout(1200);
      await shot(`talk-${id}-near`);
      await o(p, 'o.talk.open(a[0], o.session().locals[0].pid, o.session().locals[0].device)', id);
      await p.waitForTimeout(900);
      await shot(`talk-${id}`);
      if (ask !== undefined) {
        for (let i = 0; i < 12 && !(await p.$('.talk .reply')); i++) { await o(p, 'o.talk.press(true, false, 0)'); await p.waitForTimeout(400); }
        await shot(`talk-${id}-ask`);
      }
      await o(p, 'o.talk.close()');
      continue;
    }
    if (name === 'hud') {
      // hud:mars, hud:saturn/1 (rooms cleared), hud:mars/dig or hud:mars/out
      const [id, done] = arg!.split('/') as [string, string?];
      const step = done === 'dig' || done === 'out' || done === 'arrival' || done === 'storm' ? done : '';
      const file = 'hud-' + id + (step ? '-' + step : '');
      await p.evaluate(async ([to, n]) => {
        const { loadStage } = await import('/src/sim/world.ts' as string);
        const { STAGES } = await import('/src/sim/stages.ts' as string);
        const world = (window as any).orihime.session().debugWorld;
        loadStage(world, to);
        world.scene = null;
        if (n === 'dig' || n === 'out') {
          const site = STAGES[to!].recovery;
          world.done = 7;
          world.complete = n === 'out';
          world.recovery = world.complete ? site.ticks : 0;
          for (const q of world.players) Object.assign(q, { x: site.x - 74, y: site.y + (world.complete ? -138 : 83), iframes: 99999, meter: 60 });
        } else if (n !== undefined) {
          if (n === 'arrival') n = '1';
          if (n === 'storm') n = '0';
          world.done = (1 << Number(n)) - 1;
          const r = STAGES[to!].rooms[Number(n)].area;
          for (const q of world.players) Object.assign(q, { x: r.kind === 'circle' ? r.x - 200 : r.x0 + 420, y: r.kind === 'circle' ? r.y : (r.y0 + r.y1) / 2, iframes: 99999, meter: 60 });
        }
      }, [id, done] as const);
      if (step === 'arrival') {
        await p.waitForFunction(() => (window as any).orihime.session().debugWorld.siege > 0);
        await o(p, 'const w = o.session().debugWorld; w.scene = null; w.siege = 460;');
      }
      if (step === 'storm') {
        await p.waitForFunction(() => (window as any).orihime.session().debugWorld.active >= 0);
        await p.evaluate(async () => {
          const { STORM } = await import('/src/sim/data.ts' as string);
          (window as any).orihime.session().debugWorld.tick = STORM.every - 1;
        });
        await p.waitForFunction(() => (window as any).orihime.view().hazards.some((h: any) => h.kind === 'lightning' && h.delay < 37));
        await shot(file);
        await p.waitForFunction(() => (window as any).orihime.view().hazards.some((h: any) => h.kind === 'lightning' && !h.delay));
        await shot(file + '-bolt');
        continue;
      }
      await p.waitForTimeout(process.env.FAST ? 550 : 1500);
      if (step || process.env.FAST) {
        await p.waitForTimeout(step === 'dig' ? 820 : 600);
        await shot(file);
        continue;
      }
      await shot(`hud-${id}-title`);
      for (let i = 0; i < 12; i++) { await o(p, 'const w = o.session().debugWorld; if (w.scene) { w.scene.ready = w.players.map((p) => p.id); } for (const q of w.players) { q.iframes = 9999; q.hp = Math.max(q.hp, 30); if (a[0]) q.hp = 60; } if (a[0]) w.siege = 1230;', id === 'saturn' && done === '1'); await p.waitForTimeout(450); }
      await shot(`hud-${id}`);
      if (process.env.END) {
        await o(p, 'for (const q of o.session().debugWorld.players) { q.iframes = 0; q.hp = 0; q.state = "down"; q.t = 0; }');
        await p.waitForTimeout(1300);
        await shot(`hud-${id}-lost`);
        await p.waitForTimeout(5000);
        await o(p, 'const w = o.session().debugWorld; w.enemies.length = 0; w.complete = true;');
        for (const n of [1500, 3000]) { await p.waitForTimeout(n); await shot(`hud-${id}-won${n}`); }
      }
      continue;
    }
    await o(p,'if(o.panels.isOpen)o.panels.close()');
    if(['workshop','jukebox','training'].includes(name)){
      await p.evaluate(async (station)=>{
        const { STAGES }=await import('/src/sim/stages.ts' as string);
        const spot=STAGES.orihime.spots.find((s:any)=>s.kind===station);
        const o=(window as any).orihime;
        Object.assign(o.session().debugWorld.players[0],{x:spot.x,y:spot.y+85});
      },name==='workshop'?'bench':name);
      await p.waitForTimeout(190);
    }
    await o(p,'o.open(o.session().locals[0].pid, a[0])',name);
    await p.waitForTimeout(name === 'chart' ? 3600 : 700);
    if (name === 'chart' && arg) for (const a of arg.split(',')) {
      await o(p, 'const st=o.panels.stars; if(["sol","near","galaxy","group"].includes(a[0]))st.show(a[0]);else st.pick(a[0])',a);
      await p.waitForTimeout(3400);
      await shot(`chart-${a}`);
    } else await shot(name);
  }
}));
await browser.close();
