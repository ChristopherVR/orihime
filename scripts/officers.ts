/** Reference diptychs using the live 3D renderer. Run while pnpm dev:up is serving. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import pkg from '../package.json' with { type: 'json' };

const [tag = 'check', view = 'portrait', ...who] = process.argv.slice(2);
const base = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1520, height: 960 }, reducedMotion: 'reduce', deviceScaleFactor: Number(process.env.DPR || 1) });
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(new URL('/crew.html', base).href);
  await page.locator('nav button').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const id of who.length ? who : ['kaito', 'mira', 'juno', 'reyes']) {
    await page.locator(`[data-id="${id}"]`).click();
    await page.locator(`[data-view="${view}"]`).click();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await page.locator(view === 'portrait' ? '.diptych' : '#studio canvas').screenshot({ path: join(out, `officer-${tag}-${id}.png`) });
  }
  if (errors.length) throw new Error(errors.join('\n'));
} finally {
  await browser.close();
}
