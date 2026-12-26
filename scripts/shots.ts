/**
 * Plays the real game in headless Chrome and saves screenshots to ./shots.
 * Needs the dev build running (pnpm dev:up). Exits non-zero on any page error.
 *   node scripts/shots.ts [solo] [controls] [ship] [online] [crew] [battle] [phone] [voyage | opening near far last]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type BrowserContextOptions, type Page } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const URL_ = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errors: string[] = [];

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

async function open(url = URL_, save = false, at?: object, like: BrowserContextOptions = { viewport: { width: 1600, height: 900 } }): Promise<Page> {
  const context = await browser.newContext(like);
  if (save) await context.addInitScript(([v, c]) => {
    localStorage.setItem('orihime:voyage', v!);
    for (const h of ['kaito', 'mira', 'juno', 'reyes']) for (const s of [0, 1, 2, 3]) localStorage.setItem(`orihime:crew:${s}:${h}`, c!);
  }, [JSON.stringify(VOYAGE), JSON.stringify(CREW)]);
  if (at) await context.addInitScript((v) => localStorage.setItem('orihime:voyage', v), JSON.stringify(at));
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
    await p.keyboard.press('Enter');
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

/** First launch: title, new voyage, the opening, the battle at Saturn, a second player on the same keyboard, saving. */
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

const pullAt = (p: Page, knot: number) => p.evaluate((n) => new Promise<void>((done) => {
  const o = (window as any).orihime;
  const wait = () => (o.jump.t >= n ? (dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })), done()) : requestAnimationFrame(wait));
  wait();
}), knot);
/** Fly a whole jump: pull every knot from the page's own clock, as a good player would, and picture each part of it. */
async function jump(p: Page): Promise<void> {
  const at = (t: number) => p.waitForFunction((n) => { const s = (window as any).orihime.view()?.scene; return s?.id === 'jump' && s.t >= n; }, t, { polling: 'raf' });
  const best = () => p.evaluate(() => (window as any).orihime.view().scene?.stitch?.best);
  await at(200);
  await shot(p, '15-jump-1');
  for (const knot of [400, 590, 760]) {
    await pullAt(p, knot);
    if (knot !== 760) await shot(p, `15-jump-${knot === 400 ? 2 : 3}`);
  }
  await at(840);
  console.log('jump', JSON.stringify(await best()));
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
  for (const [i, tab] of ['Training', 'Workshop', 'Star chart', 'Journal', 'Difficulty', 'Jukebox', 'Settings', 'Controls'].entries()) {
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
    const s = STAGES.orihime.spots.find((q: any) => q.who === id || q.look === id);
    Object.assign(w.players[0], { x: s.x, y: s.y + 60, vx: 0, vy: 0 });
    return { x: s.x, y: s.y };
  }, who);
  // Not before the picture has caught up, or it is the last person who answers
  await page.waitForFunction((s) => { const p = (window as any).orihime.view().players[0]; return Math.hypot(p.x - s.x, p.y - s.y) < 100; }, at);
  await page.waitForTimeout(200);
  await page.keyboard.press('e', { delay: 120 });
  await page.waitForFunction(() => (window as any).orihime.talk.isOpen);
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
  await a.getByRole('button', { name: 'Continue voyage' }).click();
  await a.waitForFunction(() => (window as any).orihime.view()?.stage === 'orihime' && !(window as any).orihime.view().scene);
  await a.waitForTimeout(1500);
  const expect = (ok: boolean, what: string) => void (ok || errors.push(`aboard: ${what}`));
  const tabs = async () => {
    await a.keyboard.press('Tab');
    await a.locator('.panel').waitFor();
    const all = await a.locator('.panel .tab').allInnerTexts();
    await a.keyboard.press('Escape');
    return all;
  };
  const before = await tabs();
  expect(!before.includes('Star chart') && !before.includes('Workshop') && !before.includes('Jukebox') && !before.includes('Journal'), `too much is open at first: ${before}`);
  await meet(a, 'maro');
  await a.waitForTimeout(700);
  await shot(a, '17-captain');
  for (let i = 0; i < 12 && !(await a.locator('.talk .reply').count()); i++) { await a.waitForTimeout(320); await a.keyboard.press('Enter'); }
  await shot(a, '17-captain-answers');
  await hear(a);
  await a.waitForTimeout(700);
  await shot(a, '17-chart-opens');
  expect((await tabs()).includes('Star chart'), 'the captain did not hand over the chart');
  await meet(a, 'mira');
  await hear(a);
  const after = await tabs();
  expect(after.includes('Workshop'), `Mira did not open the workshop: ${after}`);
  const told = await a.evaluate(() => JSON.stringify((window as any).orihime.view().campaign.told));
  expect(/maro1/.test(told) && /mira1/.test(told), `not remembered: ${told}`);
  console.log('aboard', told, await pace(a));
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

/** A jump shared over the real server: the host pulls the first knot, the guest the other two, and both see the same stitch. */
async function crew(): Promise<void> {
  const host = await open(URL_, true);
  await host.getByRole('button', { name: 'Host online' }).click();
  await host.waitForFunction(() => location.search.includes('room='));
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
  await page.keyboard.press('f');
  await page.waitForSelector('.cutin.on', { timeout: 4000 });
  await page.waitForTimeout(500);
  await shot(page, '51-cutin');
  await page.waitForTimeout(1500);
  await shot(page, '52-cannon');
  await page.waitForTimeout(1800);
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

/** The whole act in the real client, with a heavy thumb on the scale: every room, boss, scene, secret level and the ending. */
/** A phone, upright and on its side, played with thumbs. */
async function phone(): Promise<void> {
  const hold = async (page: Page) => {
    const cdp = await page.context().newCDPSession(page);
    const pts = new Map<number, { x: number; y: number }>();
    const send = (type: string) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: [...pts].map(([id, p]) => ({ id, ...p })) });
    return {
      down: (id: number, x: number, y: number) => (pts.set(id, { x, y }), send('touchStart')),
      move: (id: number, x: number, y: number) => (pts.set(id, { x, y }), send('touchMove')),
      up: (id: number) => (pts.delete(id), send('touchEnd')),
    };
  };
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
    await page.getByRole('button', { name: 'Continue voyage' }).tap();
    await page.waitForFunction(() => (window as any).orihime.view()?.players.length > 0 && !(window as any).orihime.view().scene);
    await page.waitForTimeout(800);
    await shot(page, `60-${name}-ship`);
    await page.getByRole('button', { name: 'Gear', exact: true }).tap();
    await page.waitForTimeout(400);
    await shot(page, `60-${name}-gear`);
    await page.getByRole('button', { name: 'Star chart', exact: true }).tap();
    await page.waitForTimeout(400);
    await shot(page, `60-${name}-chart`);
    await page.getByRole('button', { name: 'Close' }).tap();
    for (const to of ['moon', 'mars']) {
      if (to === 'mars') await page.evaluate(() => { const s = (window as any).orihime.session(); s.act(s.locals[0].pid, { a: 'home' }); });
      if (to === 'mars') await page.waitForFunction(() => (window as any).orihime.view().stage === 'orihime');
      await go(to);
      const at = () => page.evaluate(() => { const v = (window as any).orihime.view(); return { x: v.players[0].x, y: v.players[0].y, shots: v.shots.filter((s: any) => s.owner).length }; });
      const a = await at();
      const t = await hold(page);
      await t.down(1, width * 0.2, height * 0.75);
      await t.move(1, width * 0.2 + 50, height * 0.75);
      const guns = (await page.locator('.touch .attack').boundingBox())!;
      await t.down(2, guns.x + 40, guns.y + 40);
      let shots = 0;
      for (let i = 0; i < 12; i++) { await page.waitForTimeout(150); shots = Math.max(shots, (await at()).shots); }
      const b = await at();
      await shot(page, `60-${name}-${to}`);
      await t.up(2);
      await t.up(1);
      if (Math.hypot(b.x - a.x, b.y - a.y) < 60) errors.push(`${name}, ${to}: the left thumb did not move the player: ${JSON.stringify([a, b])}`);
      if (!shots) errors.push(`${name}, ${to}: Guns did not fire`);
    }
    console.log('phone', name, await pace(page));
  }));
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
  await a.getByRole('button', { name: later ? 'Continue voyage' : 'Begin voyage' }).click();
  if (!later) {
    await a.getByRole('button', { name: /Cadet/ }).click();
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
    for (let i = 0; i < 20 && !(await there()); i++) await a.keyboard.press('Enter');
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
        // Outlasting the Carrion takes most of a minute; two seconds of it will do here.
        if (w.siege > 120) w.siege = 120;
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
    const next = CHAIN[CHAIN.indexOf(id) + 1] ?? 'orihime';
    const home = () => a.waitForFunction((to) => (window as any).orihime.view()?.stage === to && !(window as any).orihime.view().scene, CHAIN.includes(id) ? next : 'orihime', { timeout: 800 }).then(() => true, () => false);
    let back = false;
    for (let i = 0; i < 25 && !(back = await home()); i++) await a.keyboard.press('Enter');
    if (!back) errors.push(`${id} did not lead on: ${JSON.stringify(await state(a))}`);
    console.log('voyage', id, JSON.stringify(done));
  }
  if (!route.includes('gate')) return;
  await a.keyboard.press('Tab');
  await a.getByRole('button', { name: 'Star chart', exact: true }).click();
  await shot(a, '41-act-complete');
  await a.getByRole('button', { name: /Sail again/ }).click();
  await a.waitForFunction(() => (window as any).orihime.view().campaign.loop === 1);
}

const runs: Record<string, () => Promise<void>> = { solo, controls, ship, aboard, online, crew, battle, phone, voyage, ...Object.fromEntries(Object.entries(LEGS).map(([k, v]) => [k, () => voyage(v)])) };
const want = process.argv.slice(2);
for (const [name, r] of Object.entries(runs)) {
  // With no names given, `voyage` already covers its four parts.
  if (want.length ? !want.includes(name) : name in LEGS) continue;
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
