/** Settings, live graphics and save isolation. Use a clean browser profile every run. */
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import pkg from '../package.json' with { type: 'json' };
import type { Video } from '../src/client/video.ts';

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error' || /INVALID_|CONTEXT_LOST/i.test(m.text())) errors.push(m.text().slice(-800));
});
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
});
page.setDefaultTimeout(22000);
const button = (name: string) => page.getByRole('button', { name, exact: true });
const tab = (name: string) => page.getByRole('tab', { name, exact: true });
const setting = (name: string) => page.locator('.preferences [data-k="' + name + '"]');
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('orihime:display')!) as Video);
const key = (name: string) => page.keyboard.press(name);
const shot = async (name: string) => {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(230);
  await page.screenshot({ path: join(import.meta.dirname, '../shots/settings-' + name + '.png') });
};
const inspect = async () => {
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.preferences *')]
      .filter((e) => e.clientWidth > 0 && !e.matches('canvas,input') && e.scrollWidth > e.clientWidth + 2)
      .map((e) => [e.className, e.scrollWidth - e.clientWidth]),
  );
  assert.deepEqual(bad, []);
};
try {
  await page.goto(process.env.SILK_URL ?? 'http://localhost:' + pkg.config.webPort);
  await button('Settings').click();
  assert.equal(await page.getByRole('tab').count(), 5);
  assert.equal(await tab('Gameplay').getAttribute('aria-selected'), 'true');
  await shot('gameplay');
  await key('ArrowRight');
  assert.equal(await tab('Display').getAttribute('aria-selected'), 'true');
  await setting('scaling').focus();
  await key('ArrowLeft');
  assert.equal((await saved()).scaling, 'fsr');
  await page.waitForFunction(() => document.querySelector('.resolution')?.textContent === '1280 × 720 → 1920 × 1080');
  await setting('generation').click();
  await setting('performance').locator('.prev').click();
  assert.equal((await saved()).performance, 'detailed');
  assert.equal((await saved()).generation, true);
  await shot('display');
  await inspect();
  await key('PageDown');
  assert.equal(await tab('Graphics').getAttribute('aria-selected'), 'true');
  await key('ArrowDown');
  await key('ArrowRight');
  assert.equal((await saved()).trace, 'reflections');
  assert.equal((await saved()).shadows, 4096);
  await setting('trace').focus();
  await shot('graphics');
  await inspect();
  await setting('shadows').click();
  assert.equal((await saved()).shadows, 0);
  assert.ok(await setting('softness').isDisabled());
  assert.equal(await setting('preset').locator('.option-value').innerText(), 'Custom');
  await button('Reset graphics').click();
  assert.equal((await saved()).shadows, 2048);
  assert.equal((await saved()).scaling, 'fsr', 'reset stays on one tab');
  await tab('Accessibility').click();
  await button('Large').click();
  await setting('captions').click();
  await setting('shake').focus();
  await key('ArrowLeft');
  assert.ok((await saved()).shake < 100);
  await shot('accessibility');
  await tab('Audio').click();
  await setting('vol-effects').focus();
  await key('ArrowLeft');
  await setting('mix').click();
  await button('Test voice').click();
  await shot('audio');
  await button('Test weapons').click();
  await key('Escape');
  await page.reload();
  await button('Settings').click();
  await tab('Audio').click();
  assert.equal(await setting('mix').locator('.option-value').textContent(), 'Dialogue');
  assert.ok(Number(await setting('vol-effects').inputValue()) < 80);
  await button('Reset audio').click();
  await tab('Accessibility').click();
  assert.equal(await button('Large').getAttribute('aria-pressed'), 'true');
  await button('Reset accessibility').click();
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const name of ['Gameplay', 'Display', 'Graphics', 'Audio', 'Accessibility']) {
      await tab(name).click();
      await inspect();
      if (width === 1280) assert.ok(await page.locator('.settings-list').evaluate((e) => e.scrollHeight - e.clientHeight <= 1));
      if (name === 'Graphics' && width === 390) await shot('phone');
      if (name === 'Display' && width === 844) {
        await setting('generation').focus();
        await shot('landscape');
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await key('Escape');
  assert.equal(await page.evaluate(() => localStorage.getItem('orihime:voyage')), null);
  await button('Film archive').click();
  await page.locator('.play-reel').click();
  await page.waitForFunction(() => /·\s+[1-9]\d* generated/.test(document.querySelector('.fps-counter')?.textContent ?? ''));
  assert.ok(
    await page.locator('.fps-counter').evaluate((e) => {
      const box = e.getBoundingClientRect();
      const skip = document.querySelector('.cinema .skip')?.getBoundingClientRect();
      return box.width > 0 && (!skip || box.right < skip.left) && e.parentElement === document.body;
    }),
    'Performance readout above the film border and clear of the skip control',
  );
  await shot('counter');
  const counter = await page.locator('.fps-counter').textContent();
  const rates = counter!.match(/\d+/g)!.map(Number);
  assert.equal(rates[0], rates[1]! + rates[2]!);
  console.log('Counter', counter);
  await key('Escape');
  await button('Back').click();
  await button('Settings').click();
  await tab('Display').click();
  await button('Reset display').click();
  assert.equal((await saved()).generation, false);
  assert.equal((await saved()).scaling, 'adaptive');
  await key('Escape');
  assert.equal(await page.evaluate(() => localStorage.getItem('orihime:voyage')), null);
  // The first radio call, status plate and orders all need to stay readable with the counter on.
  await button('Settings').click();
  await tab('Display').click();
  await setting('performance').locator('.prev').click();
  await key('Escape');
  await button('New voyage').click();
  await button('Begin voyage').click();
  await page.locator('.cinema .subtitle').waitFor();
  await button('Skip film').click();
  await page.locator('#hud .radio.on').waitFor();
  await page.locator('.fps-counter:not(:empty)').waitFor();
  await shot('combat');
  const overlap = await page.evaluate(() => {
    const a = document.querySelector('.fps-counter')!.getBoundingClientRect();
    return [...document.querySelectorAll('#hud .radio.on, #hud .plate, #hud .corner, #hud .hints.on')].filter((e) => {
      const b = e.getBoundingClientRect();
      return b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top;
    }).map(e=>e.className);
  });
  assert.deepEqual(overlap, []);
  assert.deepEqual(errors, []);
  console.log('PASS — tabs, device preferences, scoped resets, frame generation, phone layout and replay isolation.');
} finally {
  if (errors.length) console.error(errors.slice(0, 3));
  await browser.close();
}
