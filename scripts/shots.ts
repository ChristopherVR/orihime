/**
 * Plays the real game in headless Chrome and saves screenshots to ./shots.
 * Needs the dev build running (pnpm dev:up). Exits non-zero on any page error.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const URL_ = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const errors: string[] = [];

async function open(url = URL_): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
  await page.goto(url);
  await page.waitForSelector('.card');
  return page;
}
const shot = (p: Page, name: string) => p.screenshot({ path: join(out, `${name}.png`) });
const state = (p: Page) =>
  p.evaluate(() => {
    const v = (window as any).silk.view();
    const boss = v?.enemies.find((e: any) => e.kind === 'baron');
    return v && {
      tick: v.tick, fight: v.fight,
      players: v.players.map((q: any) => ({ x: Math.round(q.x), y: Math.round(q.y), hp: q.hp, state: q.state })),
      boss: boss && { hp: boss.hp, state: boss.state, move: boss.move, t: Math.round(boss.t) },
    };
  });
/** Reach into the loopback room to skip the walk. Offline only. */
const cheat = (p: Page, code: string) => p.evaluate(code);

/** Menu, lamp room, lint, two players on one keyboard. */
async function couch(): Promise<void> {
  const a = await open();
  await a.waitForTimeout(500);
  await shot(a, '01-menu');
  await a.getByRole('button', { name: 'Play here' }).click();
  await a.waitForTimeout(900);
  await a.keyboard.press('NumpadEnter');
  await a.waitForTimeout(900);
  await shot(a, '02-lamp');
  await a.keyboard.down('w');
  await a.keyboard.down('ArrowUp');
  await a.waitForTimeout(1200);
  await a.mouse.move(800, 200);
  await a.mouse.down();
  await a.waitForTimeout(170);
  await shot(a, '03-lint');
  await a.mouse.up();
  console.log('couch', JSON.stringify(await state(a)));

}

/** Couch duo dropped straight into the arena. */
async function boss(): Promise<void> {
  const a = await open();
  await a.getByRole('button', { name: 'Play here' }).click();
  await a.waitForTimeout(300);
  await a.keyboard.press('NumpadEnter');
  await a.waitForFunction(() => (window as any).silk.view()?.players.length === 2);
  await cheat(a, `{
    const w = window.silk.session().debugWorld;
    w.enemies = w.enemies.filter((e) => e.kind === 'baron');
    w.players.forEach((p, i) => { p.x = i * 260 - 130; p.y = -330; p.stats.vigor = 20; p.hp = 340; p.state = 'free'; });
  }`);
  for (let i = 0; i < 6; i++) {
    await a.waitForTimeout(i === 0 ? 1300 : 700);
    await a.mouse.click(800, 250);
    await a.waitForTimeout(110);
    await shot(a, `04-boss-${i}`);
    console.log(i, JSON.stringify(await state(a)));
  }
  const gaps = await a.evaluate(() => new Promise<number[]>((done) => {
    const out: number[] = [];
    let last = performance.now();
    const tick = (now: number) => {
      out.push(now - last);
      last = now;
      if (out.length < 90) requestAnimationFrame(tick);
      else done(out.sort((x, y) => x - y));
    };
    requestAnimationFrame(tick);
  }));
  console.log(`frame ms: median ${gaps[45]!.toFixed(1)}, 95th ${gaps[85]!.toFixed(1)}, worst ${gaps[89]!.toFixed(1)}`);
  await a.keyboard.down('ShiftLeft');
  await a.keyboard.down('NumpadDecimal');
  await a.waitForTimeout(300);
  await shot(a, '05-thread');
  await a.keyboard.up('ShiftLeft');
  await a.keyboard.up('NumpadDecimal');
}

/** Two browsers, one room, over the real server. */
async function online(): Promise<void> {
  const host = await open();
  await host.getByRole('button', { name: 'Host online' }).click();
  await host.waitForFunction(() => location.search.includes('room='));
  const guest = await open(host.url());
  await guest.getByRole('button', { name: 'Thimble' }).click();
  await guest.getByRole('button', { name: 'Join', exact: true }).click();
  await guest.waitForTimeout(800);
  await guest.keyboard.down('a');
  await guest.waitForTimeout(700);
  await guest.keyboard.up('a');
  await guest.waitForTimeout(500);
  const [h, g] = [await state(host), await state(guest)];
  console.log('host ', JSON.stringify(h));
  console.log('guest', JSON.stringify(g));
  await shot(host, '06-online-host');
  if (h?.players.length !== 2 || Math.abs(h.players[1].x - g!.players[1].x) > 3) errors.push('host and guest disagree about where the guest is');
}

for (const r of await Promise.allSettled([couch(), boss(), online()])) if (r.status === 'rejected') errors.push(String(r.reason));
await browser.close();
if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n${[...new Set(errors)].join('\n')}`);
  process.exit(1);
}
console.log('\nNo page errors. Screenshots in shots/.');
