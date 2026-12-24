/**
 * Plays the real game in headless Chrome and saves screenshots to ./shots.
 * Needs the dev build running (pnpm dev:up). Exits non-zero on any page error.
 *   node scripts/shots.ts [solo] [controls] [ship] [online] [voyage]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const URL_ = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errors: string[] = [];

/** A save part-way through the act, so the ship and its menus have something in them. */
const VOYAGE = { done: ['harbor', 'moon', 'mars', 'jupiter'], found: ['box'], seen: [], ship: { hull: 1, guns: 2, missiles: 1, engine: 0, cannon: 1 }, difficulty: 1, loop: 0 };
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

async function open(url = URL_, save = false): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  if (save) await context.addInitScript(([v, c]) => {
    localStorage.setItem('orihime:voyage', v!);
    for (const h of ['kaito', 'mira', 'juno', 'reyes']) for (const s of [0, 1, 2, 3]) localStorage.setItem(`orihime:crew:${s}:${h}`, c!);
  }, [JSON.stringify(VOYAGE), JSON.stringify(CREW)]);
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
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && !m.text().includes('ReadPixels') && errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && errors.push(`${r.status()} ${r.url()}`));
  await page.goto(url);
  await page.waitForSelector('.hero canvas');
  return page;
}
const shot = (p: Page, name: string) => p.screenshot({ path: join(out, `${name}.png`) });
const state = (p: Page) => p.evaluate(() => {
  const v = (window as any).orihime.view();
  return v && { tick: v.tick, stage: v.stage, scene: v.scene?.id, active: v.active, players: v.players.map((q: any) => ({ x: Math.round(q.x), y: Math.round(q.y), hp: Math.round(q.hp), state: q.state, craft: q.craft })) };
});
const inScene = (p: Page, yes: boolean) => p.waitForFunction((y) => !!(window as any).orihime.view() && !!(window as any).orihime.view().scene === y, yes);
const skip = async (p: Page) => {
  await inScene(p, true);
  // Scenes can follow one another.
  while (await p.evaluate(() => !!(window as any).orihime.view()?.scene)) {
    await p.waitForTimeout(600);
    await p.keyboard.press('Space');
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

/** First launch: title, new voyage, prologue, the harbor, a second player on the same keyboard, saving. */
async function solo(): Promise<void> {
  const a = await open();
  await a.waitForTimeout(1500);
  await shot(a, '01-title');
  await a.getByRole('button', { name: 'Begin voyage' }).click();
  await shot(a, '02-new-voyage');
  await a.getByRole('button', { name: /Officer/ }).click();
  await inScene(a, true);
  await a.waitForTimeout(4200);
  await shot(a, '03-prologue');
  await skip(a);
  await a.waitForTimeout(1600);
  await a.keyboard.press('NumpadEnter');
  await a.waitForTimeout(700);
  await shot(a, '04-harbor');
  await a.mouse.move(800, 200);
  await a.keyboard.down('w');
  await a.keyboard.down('ArrowUp');
  await a.waitForTimeout(3300);
  await a.mouse.down();
  await a.waitForTimeout(160);
  await shot(a, '05-harbor-fight');
  await a.mouse.up();
  await a.keyboard.up('w');
  await a.keyboard.up('ArrowUp');
  console.log('solo', JSON.stringify(await state(a)), await pace(a));
  await a.keyboard.press('Escape');
  await a.getByRole('button', { name: 'Save and leave' }).click();
  await a.getByRole('button', { name: 'Continue voyage' }).waitFor();
}

/** Change keys on the title screen, find them kept after a reload, play with them, and put them back in the game. */
async function controls(): Promise<void> {
  const a = await open(URL_, true);
  const expect = (ok: boolean, what: string) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) errors.push(what); };
  const key = (name: string, n = 0) => a.locator('.bind', { has: a.getByText(name, { exact: true }) }).locator('.key').nth(n);
  const reads = async (name: string, want: string, n = 0) => expect((await key(name, n).textContent()) === want, `${name} reads ${want}`);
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
  await a.waitForSelector('.hero canvas');
  await a.getByRole('button', { name: 'Continue voyage' }).click();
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
  await a.getByRole('button', { name: 'Continue voyage' }).click();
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
  for (const [i, tab] of ['Training', 'Workshop', 'Star chart', 'Difficulty', 'Jukebox', 'Settings', 'Controls'].entries()) {
    await a.getByRole('button', { name: tab, exact: true }).click();
    await a.waitForTimeout(150);
    if (tab === 'Training') await a.getByRole('button', { name: 'Train' }).nth(2).click();
    if (tab === 'Workshop') await a.locator('.rows .btn:not(:disabled)').first().click();
    await a.waitForTimeout(200);
    await shot(a, `14-${i}-${tab.toLowerCase().replace(' ', '-')}`);
  }
  await a.getByRole('button', { name: 'Star chart', exact: true }).click();
  await a.getByRole('button', { name: /Nightforge/ }).click();
  await a.getByRole('button', { name: 'Set course' }).click();
  await inScene(a, true);
  await a.waitForTimeout(2600);
  await shot(a, '15-course');
  await skip(a);
  await a.waitForTimeout(3200);
  await shot(a, '16-nightforge');
  console.log('ship', JSON.stringify(await state(a)), await pace(a));
}

/** Two browsers, one room, over the real server. */
async function online(): Promise<void> {
  const host = await open(URL_, true);
  await host.getByRole('button', { name: 'Host online' }).click();
  await host.waitForFunction(() => location.search.includes('room='));
  const guest = await open(host.url());
  await guest.getByRole('button', { name: /Juno/ }).click();
  await guest.getByRole('button', { name: 'Join', exact: true }).click();
  await guest.waitForFunction(() => (window as any).orihime.view()?.players.length === 2);
  await guest.keyboard.down('d');
  await guest.waitForTimeout(700);
  await guest.keyboard.up('d');
  await guest.waitForTimeout(700);
  const [h, g] = [await state(host), await state(guest)];
  await shot(host, '20-online-host');
  if (h?.players.length !== 2 || Math.abs(h.players[1].x - g!.players[1].x) > 4) errors.push(`host and guest disagree about where the guest is: ${JSON.stringify([h, g])}`);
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
  await host.getByRole('button', { name: 'Set course' }).click();
  // No scene before this one: the launch that leads into it has already been shown.
  await guest.waitForFunction(() => (window as any).orihime.view()?.stage === 'moon');
  await guest.waitForTimeout(1800);
  await shot(guest, '21-online-battle');
  console.log('online', JSON.stringify(await state(guest)), await pace(guest));
}

/** The whole act in the real client, with a heavy thumb on the scale: every room, boss, scene, secret level and the ending. */
async function voyage(): Promise<void> {
  const a = await open();
  await a.getByRole('button', { name: 'Begin voyage' }).click();
  await a.getByRole('button', { name: /Cadet/ }).click();
  await skip(a);
  await a.keyboard.press('NumpadEnter');
  await a.waitForFunction(() => (window as any).orihime.view()?.players.length === 2);
  for (const id of ['harbor', 'moon', 'mars', 'box', 'jupiter', 'penelope', 'nightforge', 'reef', 'kharis', 'choir', 'vault', 'gate']) {
    if (id !== 'harbor') {
      await a.evaluate((to) => {
        const { session } = (window as any).orihime;
        const w = session().debugWorld;
        // The secret levels are normally found on foot; see test/missions.test.ts for that.
        if (['box', 'penelope', 'vault'].includes(to) && !w.campaign.found.includes(to)) w.campaign.found.push(to);
        session().act(session().locals[0].pid, { a: 'travel', to });
      }, id);
    }
    const there = () => a.waitForFunction((s) => (window as any).orihime.view()?.stage === s && !(window as any).orihime.view().scene, id, { timeout: 800 }).then(() => true, () => false);
    for (let i = 0; i < 20 && !(await there()); i++) await a.keyboard.press('Space');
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
          if (r) w.players.forEach((p: any, k: number) => Object.assign(p, { x: (r.kind === 'circle' ? r.x : (r.x0 + r.x1) / 2) + k * 60, y: (r.kind === 'circle' ? r.y : (r.y0 + r.y1) / 2) + 90, vx: 0, vy: 0 }));
        } else if (!w.scene && i % 5 === 0) {
          // Bosses go down in steps, so every phase gets its turn on screen.
          for (const e of [...w.enemies]) if (e.room === w.active && !['dead', 'sleep', 'wake'].includes(e.state)) damageEnemy(w, e, e.maxHp > 900 ? e.maxHp * 0.22 : 1e6, 0, w.players[0], e);
        }
        for (const p of w.players) Object.assign(p, { hp: p.d.maxHp, iframes: 5, stamina: 100, meter: 100 });
        await wait(110);
        if (w.scene) (window as any).orihime.cinema.skip();
      }
      return { complete: w.complete, active: w.active, done: w.done, left: w.enemies.filter((e: any) => e.state !== 'dead').length };
    }, id).catch((e) => ({ complete: false, error: String(e) }));
    await shot(a, `40-${id}`);
    if (!done.complete) errors.push(`${id} was not finished: ${JSON.stringify(done)}`);
    await a.evaluate(async (want) => {
      const { STAGES } = await import('/src/sim/stages.ts' as string);
      const w = (window as any).orihime.session().debugWorld;
      const out = STAGES[want].exits.find((x: any) => x.secret === undefined);
      for (const p of w.players) Object.assign(p, { x: out.x, y: out.y, state: 'free', t: 0 });
    }, id);
    const home = () => a.waitForFunction(() => (window as any).orihime.view()?.stage === 'orihime' && !(window as any).orihime.view().scene, undefined, { timeout: 800 }).then(() => true, () => false);
    let back = false;
    for (let i = 0; i < 25 && !(back = await home()); i++) await a.keyboard.press('Space');
    if (!back) errors.push(`${id} did not lead home: ${JSON.stringify(await state(a))}`);
    console.log('voyage', id, JSON.stringify(done));
  }
  await a.keyboard.press('Tab');
  await a.getByRole('button', { name: 'Star chart', exact: true }).click();
  await shot(a, '41-act-complete');
  await a.getByRole('button', { name: /Sail again/ }).click();
  await a.waitForFunction(() => (window as any).orihime.view().campaign.loop === 1);
}

const runs = { solo, controls, ship, online, voyage };
const want = process.argv.slice(2);
for (const [name, r] of Object.entries(runs)) {
  if (want.length && !want.includes(name)) continue;
  try {
    await r();
  } catch (e) {
    errors.push(`${name}: ${(e as Error).stack}`);
    for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await shot(p, `failed-${name}-${i}`);
  }
}
await browser.close();
if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n${[...new Set(errors)].join('\n')}`);
  process.exit(1);
}
console.log('\nNo page errors. Screenshots in shots/.');
