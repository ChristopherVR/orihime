/** Plays with pretend gamepads in headless Chrome: menus by pad, four players on one screen, frame times. */
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.stack ?? e.message));
await page.addInitScript(() => {
  const pads = [0, 1, 2, 3].map((index) => ({ index, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }));
  (window as any).pads = pads;
  navigator.getGamepads = () => pads as any;
});
await page.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
await page.waitForSelector('.hero canvas');
const tap = async (pad: number, button: number) => {
  await page.evaluate(([p, b]) => ((window as any).pads[p!].buttons[b!].pressed = true), [pad, button]);
  await page.waitForTimeout(90);
  await page.evaluate(([p, b]) => ((window as any).pads[p!].buttons[b!].pressed = false), [pad, button]);
  await page.waitForTimeout(120);
};
const view = () => page.evaluate(() => { const v = (window as any).orihime.view(); return v && { stage: v.stage, scene: v.scene?.id, n: v.players.length, at: v.players.map((p: any) => [Math.round(p.x), Math.round(p.y)]) }; });
const expect = (ok: boolean, what: string) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) errors.push(what); };

await page.waitForTimeout(400);
await tap(0, 13);
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Begin voyage')!.focus());
await tap(0, 0);
expect(await page.locator('.tier').count() === 4, 'A on Begin voyage asks for a difficulty');
await tap(0, 0);
await page.waitForFunction(() => (window as any).orihime.view()?.scene);
expect(true, 'A on a difficulty starts the prologue');
await page.waitForTimeout(700);
for (let i = 0; i < 6 && (await view())?.scene; i++) {
  await tap(0, 0);
  await page.waitForTimeout(600);
}
expect(!(await view())?.scene, 'A skips the scenes');
for (const p of [1, 2, 3]) {
  await tap(p, 9);
  await page.waitForTimeout(300);
}
expect((await view())!.n === 4, 'Start on three more pads makes four players');
const before = (await view())!.at;
await page.evaluate(() => (window as any).pads.forEach((p: any, i: number) => (p.axes[0] = i % 2 ? 1 : -1)));
// The voyage opens in space now, and a cruiser takes a moment to get going
await page.waitForTimeout(1000);
await page.evaluate(() => (window as any).pads.forEach((p: any) => (p.axes[0] = 0)));
const after = (await view())!.at;
console.log('moved', JSON.stringify(after.map((a: number[], i: number) => a[0]! - before[i]![0]!)));
expect(after.every((a: number[], i: number) => Math.abs(a[0]! - before[i]![0]!) > 40), 'every stick moves its own player');
await tap(2, 8);
expect(!(await page.locator('.panel').isVisible()), 'the loadout stays shut in the first battle');
// It opens once Saturn is behind you
await page.evaluate(() => { (window as any).orihime.session().debugWorld.campaign.done = ['saturn']; });
await page.waitForFunction(() => (window as any).orihime.view().campaign.done.includes('saturn'));
await tap(2, 8);
expect(await page.locator('.panel .purse b').textContent() === (await page.evaluate(() => (window as any).orihime.view().players[2].name)), 'Back opens that player\'s own loadout');
await tap(2, 5);
expect(await page.locator('.tab[aria-current=true]').textContent() === 'Training', 'RB turns the page');
await tap(2, 1);
expect(!(await page.locator('.panel').isVisible()), 'B closes it');

await tap(2, 9);
await page.getByRole('button', { name: 'Controls', exact: true }).click();
expect(await page.locator('.device[aria-pressed=true]').textContent() === 'Gamepad 3', 'Controls opens on the asking pad');
await page.locator('[data-k=bind-dodge-0]').focus();
await tap(2, 0);
await tap(2, 1);
expect(await page.locator('[data-k=bind-dodge-0]').textContent() === 'B' && await page.locator('[data-k=bind-heal-0]').textContent() === 'A', 'B answers instead of closing, and trades with A');
await page.screenshot({ path: join(import.meta.dirname, '../shots/31-pad-controls.png') });
await tap(2, 1);
expect(!(await page.locator('.panel').isVisible()), 'B still closes menus');
const rolled = page.waitForFunction(() => (window as any).orihime.session().locals[2].now.state === 'dodge', undefined, { timeout: 3000 }).then(() => true, () => false);
await tap(2, 1);
expect(await rolled, 'B now rolls');

// Everyone in the middle of the last battle.
await page.evaluate(() => {
  const w = (window as any).orihime.session().debugWorld;
  Object.assign(w.campaign, { done: ['saturn', 'mars', 'harbor'] });
  w.scene = { id: 'gateIn', t: 0, ready: w.players.map((p: any) => p.id), queue: [], next: 'gate' };
});
await page.waitForFunction(() => (window as any).orihime.view()?.stage === 'gate' && !(window as any).orihime.view().scene);
await page.evaluate(() => {
  const w = (window as any).orihime.session().debugWorld;
  w.done = 3;
  w.players.forEach((p: any, i: number) => Object.assign(p, { x: 5300 + (i % 2) * 90, y: i * 130 - 200, iframes: 99999 }));
  (window as any).pads.forEach((p: any) => { p.buttons[2].pressed = true; p.axes[2] = 1; });
});
await page.waitForTimeout(4000);
const gaps = await page.evaluate(() => new Promise<number[]>((done) => {
  const out: number[] = [];
  let last = performance.now();
  const tick = (now: number) => { out.push(now - last); last = now; if (out.length < 300) requestAnimationFrame(tick); else done(out.sort((a, b) => a - b)); };
  requestAnimationFrame(tick);
}));
console.log(`four players, final battle, 1080p: median ${gaps[150]!.toFixed(1)} ms, 95th ${gaps[285]!.toFixed(1)}, worst ${gaps[299]!.toFixed(1)}`);
await page.screenshot({ path: join(import.meta.dirname, '../shots/30-four-players.png') });
await browser.close();
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exit(1);
}
