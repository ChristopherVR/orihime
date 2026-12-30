/** Raster companions to the vector game mark for Windows, home screens and pinned sites. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const root = join(import.meta.dirname, '..');
const svg = readFileSync(join(root, 'src/client/art/insignia.svg'), 'utf8');
const chrome = await chromium.launch({ channel: 'chrome' });
try {
  const page = await chrome.newPage({ viewport: { width: 512, height: 512 } });
  await page.setContent('<style>body{margin:0}</style>' + svg);
  const sizes = [16, 24, 32, 48, 64, 128, 256, 180, 192, 512];
  const images = new Map<number, Buffer>();
  for (const n of sizes) {
    await page.setViewportSize({ width: n, height: n });
    const img = await page.screenshot({ omitBackground: true });
    if (n === 180 || n === 192 || n === 512) writeFileSync(join(root, n === 180 ? 'src/client/art/touch.png' : `public/orihime-${n}.png`), img);
    else images.set(n, img);
  }
  // One directory, including the 256px PNG (stored as a zero-width entry).
  const header = Buffer.alloc(6 + images.size * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.size, 4);
  let entry = 6, offset = header.length;
  for (const [n, data] of images) {
    header[entry] = header[entry + 1] = n % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
    entry += 16;
  }
  writeFileSync(join(root, 'public/favicon.ico'), Buffer.concat([header, ...images.values()]));
} finally {
  await chrome.close();
}
