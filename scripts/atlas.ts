/** Exercise actual star chart gestures, journal links and travel in Chrome.
 * Requires the running web client. Uses a disposable campaign per input type. */
import { continueVoyage } from './depart.ts';
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };
import type { Pin } from '../src/client/three/chart.ts';

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const voyage = {
  done: ['saturn', 'mars', 'harbor', 'moon', 'jupiter'],
  found: ['penelope'],
  seen: ['firstJump'],
  told: { maro1: 0 },
  errands: { music: 0, penelope: 0 },
};
const failures: string[] = [];
async function start(mobile: boolean) {
  const p = await browser.newPage(
    mobile ? { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 900 } },
  );
  p.setDefaultTimeout(6500);
  p.on('pageerror', (e) => failures.push(e.message));
  await p.addInitScript((v) => localStorage.setItem('orihime:voyage', v), JSON.stringify(voyage));
  await p.goto(process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`);
  await continueVoyage(p, mobile);
  await p.waitForFunction(() => {
    const view = (window as any).orihime.view();
    return view?.players.length && !view.scene;
  });
  if (mobile) {
    await p.getByRole('button', { name: 'Menu', exact: true }).tap();
    await p.getByRole('button', { name: 'Star chart', exact: true }).tap();
  } else {
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.pause-actions button').count(), 6);
    await p.getByRole('button', { name: 'Star chart', exact: true }).click();
  }
  assert.equal(await p.locator('.panel .tab, .atlas-scales').count(), 0);
  await expectChart(p, 'sol');
  return p;
}
async function state(p: Page) {
  return p.evaluate(() => {
    const stars = (window as any).orihime.panels.stars;
    const c = stars.chart;
    return {
      goal: c.goal,
      subject: c.subject,
      flight: !!c.flight,
      pins: c.pins.filter((pin: Pin) => pin.on) as Pin[],
      zoom: c.eye.dist as number,
      yaw: c.eye.yaw as number,
      center: c.eye.at.toArray() as number[],
      roads: Object.values(c.layers).reduce((s: number, l: any) => s + l.road.children.length, 0),
    };
  });
}
async function expectChart(p: Page, goal: string, subject: string | null = null) {
  try {
    await p.waitForFunction(
      ([scale, focus]) => {
        const o = (window as any).orihime.panels;
        const c = o.stars.chart;
        return o.charting && !c.flight && c.scale === scale && c.subject === focus && c.pins.some((pin: Pin) => pin.on);
      },
      [goal, subject],
    );
  } catch (e) {
    console.error({ expected: { goal, subject }, actual: await state(p) });
    throw e;
  }
  console.log(goal, subject ?? 'overview');
}
async function desktop() {
  const p = await start(false);
  const b = (k: string) => p.locator(`[data-k="${k}"]`);
  const base = await state(p);
  assert.equal(base.roads, 0);
  await p.mouse.move(263, 210);
  await p.mouse.down();
  await p.mouse.move(468, 249, { steps: 12 });
  await p.mouse.up();
  assert.notDeepEqual((await state(p)).center, base.center, 'pan changes the centre of the chart');
  await b('recenter').click();
  await expectChart(p, 'sol', 'jupiter');
  await b('wide').click();
  await expectChart(p, 'sol');
  assert.deepEqual((await state(p)).center, base.center);
  await p.mouse.move(223, 223);
  for (const s of ['near', 'galaxy', 'group']) {
    await p.mouse.wheel(0, 150);
    await expectChart(p, s);
  }
  assert.equal(await b('mark-andromeda').isVisible(), true);
  await b('mark-andromeda').click();
  await expectChart(p, 'group', 'andromeda');
  assert.equal(await b('go').count(), 0, 'Lys has no direct crossing on the star chart');
  await p.keyboard.press('Escape');
  await expectChart(p, 'group');
  for (const [k, s] of [
    ['milkyWay', 'galaxy'],
    ['local', 'near'],
    ['sol', 'sol'],
  ] as const) {
    await b('mark-' + k).click();
    await expectChart(p, s);
  }
  await b('star-saturn').hover();
  await p.mouse.wheel(0, -260);
  await expectChart(p, 'sol', 'saturn');
  assert.equal(await b('go').getAttribute('data-to'), 'saturn');
  assert.ok((await state(p)).roads);
  const saturn = (await state(p)).pins.find((pin) => pin.id === 'saturn')!;
  await p.mouse.click(saturn.x, saturn.y);
  await expectChart(p, 'sol', 'saturn');
  const yaw = (await state(p)).yaw;
  await p.mouse.move(578, 458);
  await p.mouse.down();
  await p.mouse.move(724, 525, { steps: 7 });
  await p.mouse.up();
  assert.ok(Math.abs((await state(p)).yaw - yaw) > 0.2, 'orbital camera follows a drag');
  await p.keyboard.press('Escape');
  await expectChart(p, 'sol');
  const jupiter = (await state(p)).pins.find((pin) => pin.id === 'jupiter')!;
  await p.mouse.click(jupiter.x, jupiter.y);
  await expectChart(p, 'sol', 'jupiter');
  const escort = (await state(p)).pins.find((pin) => pin.id === 'penelope');
  assert.ok(escort, 'Jupiter opens with the Penelope on the visible side of the planet');
  await p.mouse.click(escort.x, escort.y);
  await expectChart(p, 'sol', 'penelope');
  await b('related-jupiter').click();
  await expectChart(p, 'sol', 'jupiter');
  await p.evaluate(() => (window as any).orihime.panels.pad({ back: true }));
  await expectChart(p, 'sol');
  await p.keyboard.press('Minus');
  await expectChart(p, 'near');
  await p.keyboard.press('Equal');
  await expectChart(p, 'sol');
  await b('exit-chart').click();
  await b('open-journal').click();
  assert.ok(await b('log-stop-nightforge').isVisible());
  await b('log-crew').click();
  await b('request-music').click();
  await expectChart(p, 'sol', 'mars');
  assert.equal(await p.locator('.atlas-brief h2').innerText(), 'Faint melody');
  assert.equal(await b('go').getAttribute('data-to'), 'mars');
  assert.equal(await b('go').evaluate((b) => document.activeElement === b), true, 'Journal links focus the proposed course');
  await b('wide').click();
  await expectChart(p, 'sol');
  await b('star-penelope').click();
  await expectChart(p, 'sol', 'penelope');
  assert.equal(await b('go').getAttribute('data-to'), 'penelope');
  await b('go').click();
  await p.waitForFunction(() => {
    const o = (window as any).orihime;
    return o.view().scene?.next === 'penelope' || o.view().stage === 'penelope';
  });
  assert.deepEqual(await p.evaluate(() => (window as any).orihime.view().campaign.done), voyage.done);
  console.log('Side mission launched with the original chapter progress');
  await p.close();
}
async function touch() {
  const p = await start(true);
  const c = await p.context().newCDPSession(p);
  const pinch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', span: number) => {
    await c.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        type === 'touchEnd'
          ? []
          : [
              { id: 0, x: 180 - span, y: 258 },
              { id: 1, x: 180 + span, y: 258 },
            ],
    });
  };
  await pinch('touchStart', 105);
  for (const span of [100, 93, 85, 80]) await pinch('touchMove', span);
  await pinch('touchEnd', 0);
  await expectChart(p, 'near');
  await p.locator('[data-k="mark-sol"]').tap();
  await expectChart(p, 'sol');
  await p.locator('[data-k="star-nightforge"]').tap();
  await expectChart(p, 'sol', 'nightforge');
  assert.equal(await p.locator('[data-k="go"]').getAttribute('data-to'), 'nightforge');
  await p.setViewportSize({ width: 800, height: 380 });
  await p.locator('[data-k="wide"]').tap();
  await expectChart(p, 'sol');
  await p.locator('[data-k="star-nightforge"]').tap();
  await expectChart(p, 'sol', 'nightforge');
  await p.close();
}

try {
  await desktop();
  await touch();
  assert.deepEqual(failures, []);
  console.log('Atlas controls OK');
} finally {
  await browser.close();
}
