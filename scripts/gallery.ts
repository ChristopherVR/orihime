/** Saves contact sheets of the art to ./shots: node scripts/gallery.ts cast 'reel&id=saturn&t=0.6' 'folds&to=mars' … */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import pkg from '../package.json' with { type: 'json' };

const out = join(import.meta.dirname, '../shots');
mkdirSync(out, { recursive: true });
const base = process.env.SILK_URL ?? `http://localhost:${pkg.config.webPort}`;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
await Promise.all(process.argv.slice(2).map(async (sheet) => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels') && console.error(sheet, m.text().slice(0, 900)));
  // A sheet that throws will never be ready, so say so at once instead of waiting out the clock.
  const broke = new Promise<never>((_, no) => page.on('pageerror', (e) => no(new Error(`${sheet}: ${e.stack}`))));
  await page.goto(`${base}/gallery.html?sheet=${sheet}`);
  await Promise.race([broke, page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 45000 })]);
  if (sheet === 'difficulty' && process.env.SAVE_CARDS === '1') {
    const images = await page.locator('canvas').evaluateAll((cards: HTMLCanvasElement[]) =>
      cards.map(c => c.toDataURL('image/webp', .95).split(',')[1]!));
    if (images.length !== 4) throw new Error('Expected all four difficulty cards.');
    images.forEach((data, i) => writeFileSync(join(import.meta.dirname, `../src/client/art/difficulty-${i}.webp`), Buffer.from(data, 'base64')));
  }
  await page.screenshot({ path: join(out, `sheet-${sheet.replace(/&id=/, '-').replace(/&(?!tag).*?(?=&tag|$)/, '').replace('&tag=', '-')}.png`) });
}));
await browser.close();
